// Unificação automática de palestrantes (roda no fim de cada busca e pelo script scripts/unificar-nomes.ts).
import { gw, type Op } from "../gateway";
import { readAll } from "../supa";
import { findDuplicates, normalizePersonName, pairKey } from "./people";
import { notPersonName } from "./text";

type Log = (level: any, stage: string, msg: string) => void;

export async function dedupePeople(log: Log, opts: { dry?: boolean; limit?: number } = {}) {
  const limit = opts.limit ?? 400;
  let people = await readAll<{ id: string; name: string; merged_into: string | null; opt_out?: boolean }>("ls_people", "id,name,merged_into,opt_out");
  // 0) "palestrantes" que são título de aula, rótulo de site ou lugar ("Câncer de Bexiga", "Política de Privacidade", "São Paulo"): saem das telas
  const junk = people.filter((p) => !p.merged_into && !p.opt_out && notPersonName(p.name) && !/\sX\s/.test(p.name));
  // nada é apagado: a ficha fica oculta (mesmo mecanismo da exclusão, reversível) e o robô não volta a gravar com esse nome
  if (!opts.dry) for (let i = 0; i < junk.length; i += 40) await gw(junk.slice(i, i + 40).map((p) => ({ action: "update", table: "ls_people", payload: { id: p.id, opt_out: true, title: "rótulo lido como nome" } } as Op)));
  people = people.filter((p) => !junk.includes(p));
  // 1) limpa nomes gravados com sujeira (Dr., -RJ, CRM, caixa alta…)
  const renames = people.filter((p) => !p.merged_into && normalizePersonName(p.name) !== p.name && normalizePersonName(p.name).split(" ").length >= 2);
  if (!opts.dry) for (let i = 0; i < renames.length; i += 50) await gw(renames.slice(i, i + 50).map((p) => ({ action: "update", table: "ls_people", payload: { id: p.id, name: normalizePersonName(p.name) } } as Op)));
  people = people.map((p) => (renames.includes(p) ? { ...p, name: normalizePersonName(p.name) } : p));
  // 2) duplicatas
  const pairs = await readAll<{ a: string; b: string; status: string }>("ls_people_pairs", "a,b,status");
  const decided = new Set(pairs.filter((p) => p.status !== "sugerido").map((p) => pairKey(p.a, p.b)));
  const pending = new Set(pairs.filter((p) => p.status === "sugerido").map((p) => pairKey(p.a, p.b)));
  const { auto, review } = findDuplicates(people, decided);
  const byId = new Map(people.map((p) => [p.id, p.name]));
  if (opts.dry) return { renames: renames.map((p) => [p.name, normalizePersonName(p.name)]), auto: auto.map((d) => [byId.get(d.src), "→", byId.get(d.dst), d.reason]), review: review.map((r) => [byId.get(r.a), "×", byId.get(r.b), r.reason]) };
  let merged = 0;
  for (const d of auto.slice(0, limit)) {
    const [r] = await gw([{ action: "merge_people", payload: { src: d.src, dst: d.dst } }]);
    if (r && !r.error) merged++;
  }
  const fresh = review.filter((r) => !pending.has(pairKey(r.a, r.b))).map((r) => ({ a: r.a < r.b ? r.a : r.b, b: r.a < r.b ? r.b : r.a, reason: r.reason, status: "sugerido" }));
  for (let i = 0; i < fresh.length; i += 200) await gw([{ action: "upsert", table: "ls_people_pairs", onConflict: "a,b", payload: fresh.slice(i, i + 200) }]);
  log("info", "palestrantes", `Nomes: ${junk.length} rótulos ocultados · ${renames.length} limpos · ${merged} fichas unificadas · ${fresh.length} pares novos para revisar`);
  return { junk: junk.length, renames: renames.length, merged, review: fresh.length };
}
