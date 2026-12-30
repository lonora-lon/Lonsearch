/**
 * A PORTA (26/12/2026): toda gravação de programação, aula e arquivo passa por aqui, venha do robô, de uma importação ou do Claude.
 * Não provou que é daquela edição, não entra. O robô segue e o caso vai para a fila da Sala de controle; importação da equipe para na hora.
 */
import { readAll } from "../supa";
import { defeitoLinha, limpo } from "../intel/leituraBoa";
import { aulaBarrada, outraEdicao, outroEvento, provaEdicao } from "../intel/edicao";
import { mesmoNome } from "./quemE";
import type { Op } from "../gateway";

type C = { id: string; name: string; area: string; start_date: string | null; end_date: string | null; raw?: any };
const lista = (p: any): any[] => (Array.isArray(p) ? p : p ? [p] : []);
const um = async (id: string) => (await readAll<C>("ls_congresses", "id,name,area,start_date,end_date,raw", (q) => q.eq("id", id)))[0];

/** um caso por congresso, motivo e link: não repete todo dia, e o que você já resolveu não volta */
export async function barrar(gravar: (ops: Op[]) => Promise<any[]>, c: C | undefined, id: string, motivo: string, link: string | null, amostra: any = {}) {
  const ja = await readAll<any>("ls_investigations", "id,stats", (q) => q.eq("engine", "barreira").eq("congress_id", id));
  if (ja.some((x) => x.stats?.motivo === motivo && (x.stats?.link || null) === (link || null))) return;
  const t = new Date().toISOString();
  await gravar([{ action: "insert", table: "ls_investigations", payload: { congress_id: id, area: c?.area || "vascular", engine: "barreira", started_at: t, finished_at: t, result: "barrada", stats: { nome: c?.name, data: c?.start_date, motivo, link, amostra } } }]);
}

const TAB = new Set(["ls_programs", "ls_appearances", "ls_program_files"]);
export const vigiada = (ops: Op[]) => ops.some((o) => TAB.has(o.table || "") && /insert|upsert|update/.test(o.action));

/** devolve as operações que podem seguir; o que foi barrado sai da lista (posição mantida com null) */
export async function porta(ops: Op[], gravar: (ops: Op[]) => Promise<any[]>): Promise<(Op | null)[]> {
  const cs = new Map<string, C | undefined>(), de = async (id: string) => { if (!cs.has(id)) cs.set(id, await um(id)); return cs.get(id); };
  const out: (Op | null)[] = [];
  for (const o of ops) {
    if (!TAB.has(o.table || "") || !/insert|upsert|update/.test(o.action)) { out.push(o); continue; }
    if (o.table === "ls_program_files") {
      // arquivo de OUTRO evento (outra edição numerada ou outra sigla) não entra nem como "a conferir": vai para "Barradas na entrada"
      const fica: any[] = [];
      for (const f of lista(o.payload)) { const c = f.congress_id ? await de(f.congress_id) : undefined, x = c ? outroEvento(f, c) : null;
        if (x) { await barrar(gravar, c, f.congress_id, `Arquivo ${x}`, f.source_url || null, { titulo: f.title, achado_em: f.found_on }); continue; }
        if (f.status === "aprovado" && c) { const m = outraEdicao(f, c); if (m) { f.status = "revisar"; f.evidence = { ...(f.evidence && !Array.isArray(f.evidence) ? f.evidence : {}), barrado: m }; } }
        fica.push(f); }
      if (!fica.length) { out.push(null); continue; }
      out.push(Array.isArray(o.payload) ? { ...o, payload: fica } : o); continue;
    }
    if (o.table === "ls_programs") {
      const p = o.payload; if (!p?.congress_id || !p.items) { out.push(o); continue; }
      const c = await de(p.congress_id), src = /\/ls-programas\//.test(p.url || "") ? (await readAll<any>("ls_program_files", "source_url", (q) => q.eq("public_url", p.url)))[0]?.source_url || p.url : p.url;
      const m = c ? provaEdicao(c, { source_url: src, days: p.days, text: p.raw_text }) : "congresso não encontrado";
      if (m) { await barrar(gravar, c, p.congress_id, m, src || null, { dias: p.days, itens: p.item_count, texto: String(p.raw_text || "").slice(0, 300) }); out.push(null); } else out.push(o);
      continue;
    }
    // aulas
    // A LEITURA ESTÁ BOA? (leituraBoa.ts): nome cortado, título que é nome de pessoa, texto de modelo de site e banca não entram
    const novas = o.action === "update" ? [] : lista(o.payload).filter((l) => l.person_id && l.congress_id), nome = new Map<string, string>(), grafias = new Map<string, string[]>(), ids = [...new Set(novas.map((l) => l.person_id))];
    for (let i = 0; i < ids.length; i += 80) for (const p of await readAll<any>("ls_people", "id,name,aliases", (q) => q.in("id", ids.slice(i, i + 80)))) { nome.set(p.id, p.name); grafias.set(p.id, [p.name, ...(p.aliases || [])]); }
    const nomes = new Set([...nome.values()].map(limpo));
    const ok: any[] = [], fora: { l: any; m: string }[] = [];
    for (const l of lista(o.payload)) {
      if (!l.congress_id) { ok.push(l); continue; }
      const c = await de(l.congress_id), ia = l.origin === "ia";
      let m = c ? aulaBarrada(l, c) : "congresso não encontrado";
      if (!m && nome.has(l.person_id)) { const d = defeitoLinha({ nome: nome.get(l.person_id)!, talk: l.talk, session: l.session, role: l.role }, nomes); if (d) m = `${d} (${nome.get(l.person_id)})`; }
      // SEM PROVA, NÃO ENTRA: o nome escrito na fonte tem de vir junto e caber na ficha onde a aula vai ficar
      if (!m && nome.has(l.person_id)) { const n = String(l.source_name || ""); if (!n) m = "aula sem o nome como está escrito na fonte"; else if (!grafias.get(l.person_id)!.some((g) => mesmoNome(n, g) || limpo(n) === limpo(g))) m = `a fonte diz "${n}" e a ficha é de "${nome.get(l.person_id)}"`; }
      if (!m && ia && o.action !== "update" && !l.source_url) m = "aula sem o link de onde veio";
      if (!m && ia && o.action !== "update" && c && !c.raw?.prova_edicao && provaEdicao(c, { source_url: l.source_url })) m = "falta dizer onde a fonte prova a edição (raw.prova_edicao)";
      if (m && ia) throw Object.assign(new Error(`Padrão de verificação: ${c?.name || l.congress_id} · ${m}`), { fatal: true });
      if (m) fora.push({ l, m }); else ok.push(l);
    }
    if (fora.length) { const por = new Map(fora.map((x) => [`${x.l.congress_id}|${x.m}`, x])); for (const x of por.values()) await barrar(gravar, cs.get(x.l.congress_id), x.l.congress_id, x.m, x.l.source_url || null, { aula: String(x.l.talk || "").slice(0, 160), aulas: fora.length }); }
    out.push(ok.length ? { ...o, payload: Array.isArray(o.payload) ? ok : ok[0] } : null);
  }
  return out;
}
