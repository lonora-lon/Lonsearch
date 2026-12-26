/**
 * Lê as programações guardadas na pasta (ls_program_files) e transforma em grade + palestras (sem IA):
 * PDF ou página → linhas → parseProgram → ls_programs + ls_appearances (savePeople).
 * Regras: edição anterior nunca entra (staleProgram); grade revisada/importada (origin='ia') não é substituída;
 * só grava se a leitura tiver ao menos 6 atividades e for melhor que a grade que já existe.
 */
import { safeFetch } from "./hunt/net";
import { parseProgram, pdfLines } from "./program";
import { htmlToLines, hash } from "./text";
import { readAll, SUPABASE_URL } from "../supa";
import { gw1 } from "../gateway";
import { savePeople, foraDaEdicao, programTakenBy } from "./run";

type F = { congress_id: string; public_url: string; storage_path?: string | null; source_url?: string | null; mime: string | null; kind: string | null; status: string; score: number | null; captured_at?: string };
type C = { id: string; name: string; start_date: string | null; end_date: string | null; program_status: string | null; raw: any };

/** página antiga em ISO-8859-1 lida como UTF-8 virava "Imp�e limites": respeita o charset declarado e, sem ele, testa UTF-8 */
export function decodeHtml(buf: ArrayBuffer): string {
  const head = new TextDecoder("latin1").decode(buf.slice(0, 3000)), cs = head.match(/charset=["']?\s*([\w-]+)/i)?.[1]?.toLowerCase();
  if (cs && cs !== "utf-8" && cs !== "utf8") { try { return new TextDecoder(cs).decode(buf); } catch {} }
  try { return new TextDecoder("utf-8", { fatal: true }).decode(buf); } catch { return new TextDecoder("windows-1252").decode(buf); }
}
/**
 * Portão de qualidade da grade lida (sem IA). Barra: modelo vazio ("Atividade", "Intervalo" repetidos),
 * lista de referências bibliográficas (doi, et al.), poucas atividades com palestrante, leitura fraca.
 */
export function gradeOk(p: { items: { title: string; speakers?: any[] }[]; quality: number }): string | null {
  const it = p.items.filter((x: any) => !x.pause);
  if (it.length < 6) return "menos de 6 atividades";
  if (p.quality < 60) return `leitura fraca (${p.quality}%)`;
  const titles = it.map((x) => (x.title || "").toLowerCase().replace(/\s+/g, " ").trim());
  const isGen = (t: string) => /^(atividade|intervalo|palestra|aula|sess[aã]o|mesa|abertura|encerramento|coffee|almo[cç]o|discuss[aã]o|discussion|debate|perguntas|q ?& ?a|tra[cç]ado \d+|caso \d+)\b.{0,14}$/.test(t);
  const generic = titles.filter(isGen).length;
  if (generic / titles.length > 0.4) return "títulos genéricos (modelo de página)";
  const real = titles.filter((t) => !isGen(t));
  if (real.length >= 6 && new Set(real).size / real.length < 0.35) return "títulos repetidos (modelo de página, não grade)";
  const biblio = titles.filter((t) => /\bdoi\b|\d{2}\.\d{4,}\/|\bet al\b|^\d+\/[a-z]|\bj\.? ?[a-z]+\.? ?\d{4}/.test(t)).length;
  if (biblio / titles.length > 0.15) return "lista de referências bibliográficas";
  const withSp = it.filter((x) => (x.speakers || []).length).length;
  if (withSp < 6 || withSp / it.length < 0.25) return "poucas atividades com palestrante";
  return null;
}

export async function readStoredPrograms(area: string, opts: { only?: Set<string>; log?: (s: string) => void; deadline?: number } = {}) {
  const log = opts.log || (() => {});
  const files = (await readAll<F>("ls_program_files", "congress_id,public_url,storage_path,source_url,mime,kind,status,score,captured_at", (q) => q.eq("area", area)))
    .filter((f) => f.public_url && f.status === "aprovado" && /pdf|pagina|html/i.test(`${f.kind} ${f.mime}`));
  const progs = await readAll<{ congress_id: string; item_count: number }>("ls_programs", "congress_id,item_count");
  const have = new Map(progs.map((p) => [p.congress_id, p.item_count || 0]));
  const cs = new Map((await readAll<C>("ls_congresses", "id,name,start_date,end_date,program_status,raw", (q) => q.eq("area", area).neq("status", "descartado"))).map((c) => [c.id, c]));
  const byC = new Map<string, F[]>();
  for (const f of files) if (cs.has(f.congress_id) && (!opts.only || opts.only.has(f.congress_id))) byC.set(f.congress_id, [...(byC.get(f.congress_id) || []), f]);
  let done = 0, talks = 0;
  for (const [cid, fs] of byC) {
    if (opts.deadline && Date.now() > opts.deadline) break;
    const c = cs.get(cid)!;
    if (c.raw?.manual_program) continue; // conferida pela equipe: o robô não troca
    if (c.raw?.files_read_at && (have.get(cid) || 0) > 0) continue; // já lido
    let best: { items: any[]; days: string[]; quality: number; url: string; format: "pdf" | "html"; text: string } | null = null;
    for (const f of fs.sort((a, b) => (b.score || 0) - (a.score || 0))) {
      try {
        // só a pasta pública da própria Lonora (nunca um endereço de fora)
        if (!f.public_url.startsWith(`${SUPABASE_URL}/storage/v1/object/public/ls-programas/`)) continue;
        // o armazenamento é fechado: o gateway dá um endereço que vale 5 minutos
        const as = f.storage_path ? await gw1({ action: "file_url", payload: { path: f.storage_path } }).catch(() => null) : null;
        const r = (await safeFetch(as?.url || f.public_url))?.res;
        if (!r?.ok) continue;
        const isPdf = /pdf/i.test(`${f.mime} ${f.kind}`);
        const lines = isPdf ? await pdfLines(await r.arrayBuffer()) : htmlToLines(decodeHtml(await r.arrayBuffer()));
        const p = parseProgram(lines);
        if (gradeOk(p) || foraDaEdicao({ days: p.days, url: f.source_url || f.public_url, text: lines.join("\n") }, c)) continue; // sem prova de que é desta edição, não lê
        if (!best || p.items.length * p.quality > best.items.length * best.quality) best = { ...p, url: f.public_url, format: isPdf ? "pdf" : "html", text: lines.join("\n").slice(0, 60000) };
      } catch {}
    }
    const now = new Date().toISOString();
    const stamp = () => gw1({ action: "update", table: "ls_congresses", payload: { id: cid, raw: { ...(c.raw || {}), files_read_at: now } } }).catch(() => {});
    if (!best || best.items.length <= (have.get(cid) || 0)) { await stamp(); continue; }
    const h = hash(JSON.stringify(best.items));
    if (await programTakenBy(h, cid)) { await stamp(); log(`grade repetida de outro congresso, não usada: ${c.name}`); continue; }
    await savePeople(cid, best.items as any); // antes do selo "encontrada": se cair no meio, a próxima rodada refaz
    await gw1({ action: "upsert", table: "ls_programs", onConflict: "congress_id", payload: { congress_id: cid, url: best.url, format: best.format, items: best.items, days: best.days, item_count: best.items.length, raw_text: best.text, hash: h, quality: best.quality, fetched_at: now } });
    await gw1({ action: "update", table: "ls_congresses", payload: { id: cid, program_status: "encontrada", program_url: best.url, program_checked_at: now, raw: { ...(c.raw || {}), files_read_at: now, program_hash: h } } });
    done++; talks += best.items.length;
    log(`grade lida: ${c.name} · ${best.items.length} atividades · leitura ${best.quality}%`);
  }
  return { done, talks };
}
