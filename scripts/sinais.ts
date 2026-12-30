/**
 * Motor de sinais da Lonora (sem IA): recalcula os sinais de cada família com as mesmas regras das telas,
 * guarda a MEMÓRIA (nasce, continua, encerra), a foto diária (pulso) e o Boletim de Inteligência semanal.
 * Roda no GitHub Actions depois dos motores de dados (credencial OIDC) ou local com LS_SECRET.
 *   npx tsx scripts/sinais.ts            (todas as famílias)
 *   DRY=1 npx tsx scripts/sinais.ts      (só mostra)
 */
import { ligada } from "../lib/intel/ativas";
import { FAMILIES, loadLonoraRaw, deriveLonora, talkOf } from "../components/lonora";
import { buildInsights, diversify, type Insight } from "../components/insights";
import { congressIntel, lessons } from "../components/congressIntel";
import { readAll } from "../lib/supa";
import { falas } from "../lib/intel/falas";
import { gw } from "../lib/gateway";
import { todayBR } from "../lib/crawler/dates";

const DRY = process.env.DRY === "1";
// PURGE=1: recálculo de regra (não é mudança de mercado) — apaga em vez de encerrar e refaz o boletim da semana
const PURGE = process.env.PURGE === "1";
// BASE=1: a regra ou a base mudou por NOSSA causa (correção), não o mercado: o que nasce entra na linha de base e o que some não vira notícia. Nada é apagado.
const BASE = process.env.BASE === "1";
// REFAZ=1: reescreve o boletim DESTA semana com as contas de hoje (mesma edição, mesmos "novos" e "encerrados"); usar só quando a regra de cálculo mudou
const REFAZ = process.env.REFAZ === "1";
const chunk = <T,>(l: T[], n: number) => Array.from({ length: Math.ceil(l.length / n) }, (_, i) => l.slice(i * n, i * n + n));

async function write(table: string, rows: any[], onConflict: string) {
  if (DRY || !rows.length) return;
  for (const part of chunk(rows, 300)) {
    const [r] = await gw([{ action: "upsert", table, payload: part, onConflict }]);
    if (r && (r as any).error) throw new Error(`${table}: ${(r as any).error}`);
  }
}
/** segunda-feira da semana (horário de Brasília) */
function weekStart(day: string) {
  const d = new Date(day + "T12:00:00Z"); const wd = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - wd * 864e5).toISOString().slice(0, 10);
}

async function main() {
  if (!DRY) await gw([{ action: "refresh_aggregates" } as any]).catch(() => {}); // agregados em dia antes de calcular
  const today = todayBR(), now = new Date().toISOString(), week = weekStart(today);
  for (const [area, fams] of Object.entries(FAMILIES)) {
    if (!fams?.length || !ligada(area)) continue;
    // base de congressos da área (o que o painel mostra)
    const congresses = await readAll<any>("ls_congresses", "id,name,start_date,end_date,city,state,status,first_seen_at,official_url,venue,area", (q: any) => (area === "vascular" ? q.or("area.eq.vascular,area.is.null") : q.eq("area", area)).neq("status", "descartado"));
    const people = await readAll<any>("ls_people", "id,name", (q: any) => q.is("merged_into", null).eq("opt_out", false));
    const pname = new Map(people.map((p) => [p.id, p.name]));
    const byId = new Map(congresses.map((c) => [c.id, c]));
    const apps: any[] = [];
    for (const ids of chunk([...byId.keys()], 80)) apps.push(...await readAll<any>("ls_appearances", "person_id,congress_id,role,talk,session,day,start_time,end_time", (q: any) => q.in("congress_id", ids.slice(0, 80))));
    const talks = falas(apps.filter((a) => pname.has(a.person_id))).map((a) => ({ ...a, c: byId.get(a.congress_id), medico: pname.get(a.person_id) }));
    const files = (await readAll<any>("ls_program_files", "congress_id,captured_at")).filter((f) => byId.has(f.congress_id));
    // programação LIDA = 20+ participações reais (igual a ls.gradeIds nas telas); lista de convidados sem aula não conta
    const nApps = new Map<string, number>(); for (const a of talks) nApps.set(a.congress_id, (nApps.get(a.congress_id) || 0) + 1);
    const gradeIds = new Set([...nApps].filter(([, n]) => n >= 20).map(([id]) => id));
    const ls = { area, congresses, byId, files, gradeIds } as any;
    for (const fam of fams) {
      let raw: any = null;
      for (let i = 0; i < 3 && !raw; i++) { try { raw = await loadLonoraRaw(area as any, fam); } catch (e: any) { console.log(`  ${fam.id}: nova tentativa (${e?.message || e})`); await new Promise((r) => setTimeout(r, 5000 * (i + 1))); } }
      if (!raw) { console.log(`${area}/${fam.id}: sem dados agora, fica para a próxima execução`); continue; }
      const lo = deriveLonora(raw, area as any, fam, fams);
      const ci = congressIntel(congresses, talks as any, lo, today);
      const ins: Insight[] = buildInsights(ls, lo, talks as any, today, ci);
      // memória: o que já existia continua (first_seen preservado), o que sumiu é encerrado
      const prev = await readAll<any>("lo_signals", "id,k,k_prev,status,first_seen", (q: any) => q.eq("family", fam.id).eq("status", "ativo"));
      const pm = new Map(prev.map((p) => [p.id, p]));
      // recálculo por mudança de REGRA (PURGE) não é notícia: sinal que nasce do recálculo entra na linha de base
      const base = prev.map((p) => p.first_seen).filter(Boolean).sort()[0] || now;
      const dayStart = now.slice(0, 10);
      const rows = ins.map((x) => {
        const id = `${fam.id}:${x.id}`, p = pm.get(id);
        // first_seen sempre preenchido (lote misto vira nulo no banco): mantém o antigo; novo = agora; recálculo = linha de base
        const fs = { first_seen: BASE && !p ? base : PURGE && (!p || (p.first_seen || "").slice(0, 10) >= dayStart) ? base : p?.first_seen || now };
        return { ...fs, id, family: fam.id, area, sig: x.id, tone: x.tone, k: x.k, k_prev: p ? (p.k !== x.k ? p.k : p.k_prev) : null, kl: x.kl, title: x.title, body: x.body, chips: x.chips, go: x.go, uf: x.uf || null, cnes: x.cnes || null, w: Math.round(x.w), status: "ativo", last_seen: now, ended_at: null, updated_at: now };
      });
      const live = new Set(rows.map((r) => r.id));
      const ended = prev.filter((p) => !live.has(p.id)).map((p) => ({ id: p.id, status: "encerrado", ended_at: BASE ? "2026-01-01T00:00:00Z" : now, updated_at: now }));
      await write("lo_signals", rows, "id");
      if (ended.length && !DRY) for (const part of chunk(ended, 50)) await gw(part.map((e) => (PURGE ? { action: "remove" as const, table: "lo_signals", payload: { id: e.id } } : { action: "update" as const, table: "lo_signals", payload: e })));
      // pulso do dia (para "+N esta semana")
      const stats = {
        q12: lo.hospitals.reduce((a, h) => a + h.q12, 0), hospitais: lo.hospitals.filter((h) => h.q12).length,
        especialistas: lo.peopleBR.n, editais: lo.buys.length, precos: lo.buys.reduce((a, b) => a + (b.prices?.length || 0), 0),
        publicacoes: lo.works.length, estudos: lo.trials.length, congressos: congresses.length,
        palestras_tema: lessons(talks as any).filter((t) => talkOf(fam, t.talk, t.session)).length, sinais: rows.length,
      };
      await write("lo_pulse", [{ family: fam.id, day: today, stats }], "family,day");
      // boletim semanal: a 1ª execução da semana congela a edição
      const did = `${fam.id}:${week}`;
      if (PURGE && !DRY) await gw([{ action: "remove", table: "lo_digests", payload: { id: did } }]);
      const digs = await readAll<any>("lo_digests", "id,edition,week_start,stats", (q: any) => q.eq("family", fam.id)), atual = digs.find((d) => d.id === did);
      if (!atual || REFAZ) {
        const firstSeen = new Map(prev.map((p) => [p.id, p.first_seen]));
        const novos = BASE ? 0 : rows.filter((r) => !firstSeen.has(r.id)).length;
        const top = diversify(ins, 5).map((x) => ({ id: x.id, tone: x.tone, k: x.k, kl: x.kl, title: x.title, body: x.body, chips: x.chips, go: x.go }));
        // próximos congressos com o tema na programação, por DATA (a Lonora não classifica congressos)
        const nextCong = ci.filter((x) => x.future && !x.partial && x.famTalks > 0 && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 4).map((x) => ({ id: x.c.id, name: x.c.name, start: x.c.start_date, uf: x.c.state, famTalks: x.famTalks, hosp: x.famHosp.length, status: x.status, base: null }));
        await write("lo_digests", [{ id: did, family: fam.id, area, edition: atual?.edition ?? Math.max(0, ...digs.map((d) => d.edition || 0)) + 1, week_start: week, stats: { ...stats, novos: atual?.stats?.novos ?? novos, encerrados: atual?.stats?.encerrados ?? (PURGE || BASE ? 0 : ended.length), ativos: rows.length }, items: { top, congressos: nextCong } }], "id");
      }
      console.log(`${area}/${fam.id}: ${rows.length} sinais (${rows.filter((r) => !pm.has(r.id)).length} novos, ${ended.length} encerrados)`);
    }
  }
}
main().then(() => process.exit(0)).catch((e) => { console.error(e); process.exit(1); });
