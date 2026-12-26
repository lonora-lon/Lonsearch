// Junção automática com segunda prova (roda todo dia pelo Guardião e pelo script unificar-nomes): só junta o que lib/crawler/provaNome.ts consegue provar.
import { gw, type Op } from "../gateway";
import { readAll } from "../supa";
import { AREA_CBO } from "../intel/escopo";
import { sameBrand } from "../../components/ui";
import { findDuplicates, nameTokens, pairKey } from "./people";
import { cabe, prova, type Cadastro, type Ficha } from "./provaNome";
import { FIRST_NAMES as FIRST } from "./firstNames";

type Log = (level: any, stage: string, msg: string) => void;
export type Provado = { src: string; dst: string; a: string; b: string; por: string; nome?: string };

export async function acharProvados(): Promise<{ provados: Provado[]; duvida: [string, string, string][] }> {
  const [pp, pairs, ap, cg, st] = [await readAll<any>("ls_people", "id,name,merged_into,opt_out"), await readAll<any>("ls_people_pairs", "a,b,status"), await readAll<any>("ls_appearances", "person_id,congress_id,day,start_time,session,talk"), await readAll<any>("ls_congresses", "id,name,area,state,start_date"), await readAll<any>("lo_staff", "pkey,name,cbo")];
  const C = new Map(cg.map((c) => [c.id, c])), reps: Record<string, any[]> = {}, marca = new Map<string, string>();
  for (const c of cg) { const l = (reps[c.area] ||= []); let r = l.find((x) => sameBrand(x, c)); if (!r) { r = c; l.push(c); } marca.set(c.id, r.id); }
  const cad: Record<string, Cadastro[]> = {}, nomeCad = new Map<string, string>();
  for (const a of Object.keys(AREA_CBO)) { const m = new Map<string, Cadastro>(); for (const s of st) if ((AREA_CBO as any)[a][s.cbo] && !m.has(s.pkey)) { m.set(s.pkey, { pkey: s.pkey, t: nameTokens(s.name) }); nomeCad.set(s.pkey, s.name); } cad[a] = [...m.values()]; }
  const F = new Map<string, Ficha>(), N = new Map(pp.map((p) => [p.id, p.name as string]));
  for (const p of pp) if (!p.merged_into && !p.opt_out) F.set(p.id, { id: p.id, t: nameTokens(p.name), areas: new Set(), marcas: new Set(), edicoes: new Set(), ufs: new Set(), vez: new Set() });
  for (const a of ap) { const f = F.get(a.person_id), c = C.get(a.congress_id); if (!f || !c) continue; f.areas.add(c.area); f.marcas.add(marca.get(c.id)!); f.edicoes.add(c.id); if (c.state) f.ufs.add(c.state); const d = a.day || ""; if (a.start_time) f.vez.add(`${c.id}|${d}|${a.start_time}`); if (a.session) f.vez.add(`${c.id}|${d}|s|${a.session.toLowerCase()}`); if (!a.start_time && !a.session) f.vez.add(`${c.id}|t|${(a.talk || "").toLowerCase()}`); }
  const decided = new Set(pairs.filter((p) => p.status !== "sugerido").map((p) => pairKey(p.a, p.b)));
  const { review } = findDuplicates(pp.filter((p) => !p.merged_into && !p.opt_out), decided);
  const K = new Map<string, [string, string]>(); for (const r of review) K.set(pairKey(r.a, r.b), [r.a, r.b]); for (const p of pairs) if (p.status === "sugerido" && F.has(p.a) && F.has(p.b)) K.set(pairKey(p.a, p.b), [p.a, p.b]);
  // mesmo primeiro e último nome, em fichas separadas: também passa pela prova
  const pu = new Map<string, string[]>(); for (const f of F.values()) if (f.t.length > 1) { const k = `${f.t[0]}|${f.t[f.t.length - 1]}`; pu.get(k)?.push(f.id) ?? pu.set(k, [f.id]); }
  for (const l of pu.values()) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const k = pairKey(l[i], l[j]); if (!decided.has(k)) K.set(k, [l[i], l[j]]); }
  const provados: Provado[] = [], duvida: [string, string, string][] = [];
  for (const [x, y] of K.values()) {
    let A = F.get(x)!, B = F.get(y)!; if (!A || !B) continue; if (A.t.length > B.t.length || (A.t.length === B.t.length && A.t.join("").length > B.t.join("").length)) [A, B] = [B, A];
    let v = { ok: false, por: "especialidades diferentes" }, area = "";
    for (const ar of A.areas) { if (!B.areas.has(ar) || !cad[ar]) continue; v = prova(A, B, cad[ar], [...F.values()].filter((f) => f.areas.has(ar))); area = ar; if (v.ok) break; }
    // primeiro nome diferente e os dois existem como nome de gente (Marco e Marcos): pode ser outra pessoa
    if (v.ok && A.t[0] !== B.t[0] && A.t[0].length > 1 && B.t[0].length > 1 && FIRST.has(A.t[0]) && FIRST.has(B.t[0])) v = { ok: false, por: "primeiro nome diferente" };
    if (!v.ok) { duvida.push([N.get(A.id)!, N.get(B.id)!, v.por]); continue; }
    // grafia trocada: fica a que existe no cadastro oficial
    let nome: string | undefined; if (!cabe(A.t, B.t, true)) { const a = cad[area].some((c) => cabe(A.t, c.t)); nome = N.get(a ? A.id : B.id); }
    provados.push({ src: A.id, dst: B.id, a: N.get(A.id)!, b: N.get(B.id)!, por: v.por, nome });
  }
  return { provados, duvida };
}

export async function juntarProvados(log: Log, opts: { dry?: boolean } = {}) {
  const { provados, duvida } = await acharProvados(); let n = 0; const foi = new Map<string, string>(); const raiz = (id: string): string => (foi.has(id) ? raiz(foi.get(id)!) : id);
  if (!opts.dry) for (const p of provados) {
    const s = raiz(p.src), d = raiz(p.dst); if (s === d) continue;
    const [r] = await gw([{ action: "merge_people", payload: { src: s, dst: d } } as Op]); if (!r || r.error) continue; foi.set(s, d); n++;
    // corrigiu a grafia: a que está escrita na fonte fica como apelido, senão a aula perde a prova e some da tela
    if (p.nome) { const [f] = await readAll<any>("ls_people", "id,name,aliases", (q: any) => q.eq("id", d)); if (f && f.name !== p.nome) await gw([{ action: "update", table: "ls_people", payload: { id: d, name: p.nome, aliases: [...new Set([...(f.aliases || []), f.name])].filter((x) => x !== p.nome) } } as Op]); }
  }
  log("info", "palestrantes", `Nomes com segunda prova: ${opts.dry ? provados.length : n} fichas unificadas · ${duvida.length} pares seguem em dúvida`);
  return { provados, duvida, n };
}
