import { chaveDe, mesmoNome, nomeInteiro } from "./quemE";
import { tidyLog } from "./tidy";
import { withNetDeadline } from "./hunt/net";
import { todayBR } from "./dates";
import { gw, gw1, setAuth, type Op } from "../gateway";
import { withArea, AREA_SOURCES, AREA_LABEL } from "./areas";
import type { AreaId } from "./text";
import { readAll } from "../supa";
import { stats, get, pool } from "./http";
import type { Adapter, Candidate, Signal, Source } from "./types";
import { sympla } from "./sources/sympla";
import { investigate, persistInvestigation } from "./hunt/investigate";
import { waybackSnapshots } from "./hunt/archive";
import { direve } from "./sources/direve";
import { tribe } from "./sources/tribe";
import { eventbrite } from "./sources/eventbrite";
import { site } from "./sources/site";
import { rss } from "./sources/rss";
import { brave } from "./sources/brave";
import { cleanTalk } from "./cleanTalk";
import { slug, cleanName, eventKind, junkEventName, CONGRESS_KINDS, vascularScore, scopeOf, sizeOf, hostOf, links, hash, titleOf, norm, notPersonName } from "./text";
import { cleanCity, detectGeo, regionOf, ufFromName } from "./geo";
import { congressKey, findMatch, jaccard } from "./dedupe";
import { fetchProgram, personKey, waybackSnapshot, type Item } from "./program";
import { verifyCongress } from "./verify";
import { acertaVinculos } from "./vinculos";
import { dedupePeople } from "./peopleSync";
import { readDay } from "./progDay";
import { gradeOk } from "./readFiles";
import { provaEdicao } from "../intel/edicao";
import { normalizePersonName } from "./people";
import { fetchSponsors } from "./sponsors";
import { readOfficialSite } from "./sources/site";
import { HISTORY_FROM } from "./dates"; // (todayBR importado acima)

const ADAPTERS: Record<string, Adapter> = { sympla, tribe, eventbrite, site, rss, brave, direve };

export const DEFAULT_SOURCES: Partial<Source>[] = [
  { name: "Sympla", kind: "sympla", layer: "plataforma", query: "vascular, angiologia, endovascular, cirurgia vascular, flebologia, ecografia vascular, doppler vascular, aorta, pé diabético, linfedema, varizes, acesso vascular, angiorradiologia, trombose, radiologia intervencionista", config: {} },
  { name: "Eventbrite", kind: "eventbrite", layer: "plataforma", query: "cirurgia-vascular, angiologia, endovascular, vascular", enabled: false, config: {} },
  { name: "SBACV Nacional", kind: "site", layer: "sociedade", url: "https://sbacv.org.br/profissionais-da-saude/agenda-vascular/", config: { agenda: true, trusted: true } },
  { name: "SBACV-SP", kind: "tribe", layer: "sociedade", url: "https://sbacvsp.com.br", config: { trusted: true } },
  { name: "SBACV-RJ", kind: "tribe", layer: "sociedade", url: "https://sbacvrj.com.br", config: { trusted: true } },
  { name: "SBACV-PE", kind: "tribe", layer: "sociedade", url: "https://sbacv-pe.com.br", config: { trusted: true } },
  { name: "SBACV-PR · agenda", kind: "site", layer: "sociedade", url: "https://www.sbacvpr.com.br/agenda", config: { agenda: true, trusted: true } },
  { name: "SBACV-RS · eventos", kind: "site", layer: "sociedade", url: "https://www.sbacvrs.com.br/eventos", config: { agenda: true, trusted: true } },
  { name: "SBACV-MG · site", kind: "site", layer: "sociedade", url: "https://www.sbacvmg.com.br/", config: { agenda: true, trusted: true } },
  { name: "SBACV-GO · site", kind: "site", layer: "sociedade", url: "https://www.sbacv-go.com.br/", config: { agenda: true, trusted: true } },
  { name: "SBACV-SC · site", kind: "site", layer: "sociedade", url: "https://www.sbacvsc.com.br/", config: { agenda: true, trusted: true } },
  { name: "SBACV-BA · site", kind: "site", layer: "sociedade", url: "https://sbacvba.com.br/", config: { agenda: true, trusted: true } },
  { name: "Levita · agenda de congressos (vascular)", kind: "site", layer: "agregador", url: "https://www.levitatur.com.br/congressos-e-eventos/vascular", config: { agenda: true, trusted: false } },
  { name: "Levita · agenda de congressos (endovascular)", kind: "site", layer: "agregador", url: "https://www.levitatur.com.br/congressos-e-eventos/endovascular", config: { agenda: true, trusted: false } },
  { name: "ABM Educação Permanente (BA) · agenda", kind: "site", layer: "agregador", url: "https://www.abmeducacaopermanente.org.br/eventos/", config: { agenda: true, trusted: false } },
  { name: "SBACV-SP · eventos", kind: "site", layer: "sociedade", url: "https://sbacvsp.com.br/eventos", config: { agenda: true, trusted: true } },
  { name: "SBACV-RJ · eventos", kind: "site", layer: "sociedade", url: "https://sbacvrj.com.br/eventos", config: { agenda: true, trusted: true } },
  { name: "AMB · agenda de eventos médicos", kind: "site", layer: "sociedade", url: "https://amb.org.br", config: { wpEvents: "evento", trusted: false } },
  { name: "SOBRICE · eventos", kind: "site", layer: "sociedade", url: "https://sobrice.org.br/eventos/", config: { agenda: true, trusted: false } },
  { name: "Calendário de congressos médicos (bip)", kind: "site", layer: "agregador", url: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-2027", config: { calendar: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-{y}" } },
  { name: "DIREVE · diretório de eventos em saúde (BVS)", kind: "direve", layer: "agregador", query: "angiologia, cirurgia vascular, endovascular, flebologia, ecografia vascular, linfologia", config: {} },
  { name: "Google Notícias · regionais", kind: "rss", layer: "noticias", query: "encontro mineiro de angiologia, encontro pernambucano de angiologia, encontro de angiologia rio de janeiro, encontro paranaense de angiologia, congresso norte nordeste de angiologia, encontro sul brasileiro de angiologia, simpósio cirurgia vascular interior, simpósio de flebologia, congresso de linfologia, congresso de ecografia vascular, encontro goiano de angiologia, encontro catarinense de angiologia, jornada gaúcha de cirurgia vascular, simpósio de cirurgia endovascular, congresso brasileiro de angiologia e cirurgia vascular", config: { days: 2250 } },
  { name: "Google Notícias", kind: "rss", layer: "noticias", query: "congresso cirurgia vascular, congresso angiologia, simpósio endovascular, encontro cirurgia vascular, congresso vascular 2027, jornada angiologia, simpósio cirurgia vascular, congresso endovascular", config: { days: 2250 } },
  { name: "Busca web (Brave)", kind: "brave", layer: "web", query: "congresso cirurgia vascular 2027, simpósio endovascular 2027, encontro angiologia 2027", enabled: false, config: {} },
  { name: "Sentinela de domínios", kind: "domain", layer: "sentinela", config: {} },
];

type Row = Record<string, any>;
const today = () => todayBR();
const fmt = (d?: string | null) => {
  if (!d) return "s/ data";
  const [y, m, dd] = d.split("-");
  return `${dd}/${m}/${y}`;
};

function makeLogger(runId: string) {
  let buf: Row[] = [];
  let timer: any = null;
  let chain: Promise<any> = Promise.resolve();
  const flush = async () => {
    if (timer) { clearTimeout(timer); timer = null; }
    if (!buf.length) return chain;
    const batch = buf; buf = [];
    chain = chain.then(() => gw([{ action: "insert", table: "ls_logs", payload: batch }])).catch(() => {});
    return chain;
  };
  const log = (level: string, stage: string, message: string, meta?: any, sourceId?: string) => {
    buf.push({ run_id: runId, source_id: sourceId ?? null, level, stage, message: tidyLog(message), meta: meta ?? null, at: new Date().toISOString() });
    if (process.env.LS_VERBOSE) console.log(`[${level}] ${stage} · ${message}`);
    if (buf.length >= 25) flush();
    else if (!timer) timer = setTimeout(() => { timer = null; flush(); }, 300);
  };
  return { log, flush };
}

/** A grade é de outra edição? Sim quando os dias que ela traz caem fora da janela do congresso (±3 dias) e nenhum cai dentro. */
/** programação que não prova ser desta edição (ano, dias, endereço ou texto) é tratada como de outra edição */
export const foraDaEdicao = (p: { days: string[]; url?: string; text?: string }, c: { start_date?: string | null; end_date?: string | null }): boolean => staleProgram(p.days, c.start_date, c.end_date) || !!provaEdicao(c, { source_url: p.url, days: p.days, text: p.text });

export function staleProgram(days: string[], start?: string | null, end?: string | null): boolean {
  if (!start || !days.length) return false;
  const y = Number(start.slice(0, 4));
  const r = days.map((d) => readDay(d, start, end));
  if (r.some((x) => x.iso && !x.outside)) return false;
  if (days.some((d) => { const yr = d.match(/\b(20\d\d)\b/); return yr && Number(yr[1]) < y; })) return true;
  return r.some((x) => x.outside);
}

/** A mesma grade já está em outro congresso? (site reaproveitado para várias edições ou eventos vizinhos) */
export async function programTakenBy(h: string, congressId: string): Promise<string | null> {
  const o = await readAll<Row>("ls_programs", "congress_id", (q) => q.eq("hash", h).neq("congress_id", congressId));
  return o[0]?.congress_id ?? null;
}

function nameRank(c: Candidate): number {
  const p = c.raw?.platform;
  if (p === "site") return c.raw?.named ? 4 : 2;
  if (p === "tribe") return 3;
  if (p === "sympla" || p === "eventbrite") return 1;
  return 0;
}

function guessOfficial(html: string, base: string, name: string): string | null {
  const acr = (name.match(/\b[A-Z]{3,8}\b/g) || []).map((s) => s.toLowerCase());
  const toks = norm(name).split(/\W+/).filter((w) => w.length >= 6);
  for (const l of links(html, base)) {
    const h = hostOf(l.href);
    if (!h || /sympla|facebook|instagram|youtube|whatsapp|wa\.me|google|linkedin|twitter|x\.com|tiktok|apple|spotify|bit\.ly|linktr|eventbrite|zoom|vimeo|maps/.test(h)) continue;
    const stem = h.split(".")[0];
    if (acr.some((a) => stem.includes(a)) || toks.some((t) => stem.includes(t.slice(0, 6))) || /20\d\d/.test(stem)) return `https://${h}/`;
  }
  return null;
}

export async function crawl(trigger: "cron" | "manual" | "local", opts: { budgetMs?: number; auth?: string; area?: AreaId; mode?: "completa" | "programas" } = {}) {
  const area: AreaId = opts.area || "vascular";
  // teto do servidor = 300 s. A rede para 25 s antes do prazo; o que faltar fica para a próxima busca (a fila é por antiguidade).
  const budgetMs = opts.budgetMs ?? 255_000;
  return withArea(area, () => withNetDeadline(Date.now() + budgetMs - 25_000, () => crawlArea(trigger, area, { ...opts, budgetMs })));
}

async function crawlArea(trigger: "cron" | "manual" | "local", area: AreaId, opts: { budgetMs?: number; auth?: string; mode?: "completa" | "programas" }) {
  setAuth(opts.auth);
  const t0 = Date.now();
  const deadline = t0 + (opts.budgetMs ?? 255_000);
  stats.requests = 0;
  const run = await gw1({ action: "start_run", table: "ls_runs", payload: { trigger: opts.mode === "programas" && trigger === "cron" ? "cron_prog" : trigger, area } });
  if (run?.busy) return { busy: true, runId: run.id };
  const runId: string = run.id;
  const { log, flush } = makeLogger(runId);
  let closed = false, waiting = 0;
  // trava final: aconteça o que acontecer, a execução nunca fica "rodando" para sempre
  const guard = setTimeout(() => { if (!closed) gw1({ action: "update", table: "ls_runs", payload: { id: runId, status: "partial", finished_at: new Date().toISOString(), duration_ms: Date.now() - t0, requests: stats.requests } }).catch(() => {}); }, deadline - t0 + 25_000);
  const S = { sources_total: 0, sources_ok: 0, sources_error: 0, candidates: 0, accepted: 0, new_count: 0, updated_count: 0, programs_found: 0, signals: 0 };

  try {
    // ---------- Fontes ----------
    let sources = await readAll<Source>("ls_sources", "*", (q) => q.eq("area", area));
    if (sources.length) {
      // Fontes novas do catálogo padrão entram sozinhas (não reativa as que foram desligadas no painel)
      const defs = area === "vascular" ? DEFAULT_SOURCES : AREA_SOURCES[area];
      const have = new Set(sources.map((s) => s.name));
      const missing = defs.filter((d) => d.name && !have.has(d.name));
      if (missing.length) {
        const res = await gw(missing.map((s) => ({ action: "insert", table: "ls_sources", payload: { ...s, area } } as Op)));
        const okN = missing.filter((_, i) => !res[i]?.error);
        if (okN.length) log("info", "início", `${okN.length} fontes novas instaladas: ${okN.map((m) => m.name).join(", ")}`);
        missing.forEach((m, i) => { if (res[i]?.error) log("warn", "início", `Não foi possível instalar a fonte ${m.name}: ${res[i].error}`); });
        sources = await readAll<Source>("ls_sources", "*", (q) => q.eq("area", area));
      }
    }
    if (!sources.length) {
      const defs = area === "vascular" ? DEFAULT_SOURCES : AREA_SOURCES[area];
      await gw(defs.map((s) => ({ action: "insert", table: "ls_sources", payload: { ...s, area } } as Op)));
      sources = await readAll<Source>("ls_sources", "*", (q) => q.eq("area", area));
      log("info", "setup", `Fontes padrão instaladas (${sources.length})`);
    }
    const programsOnly = opts.mode === "programas";
    const active = programsOnly ? [] : sources.filter((s) => s.enabled && s.kind !== "domain");
    const sentinel = programsOnly ? undefined : sources.find((s) => s.kind === "domain" && s.enabled);
    S.sources_total = active.length + (sentinel ? 1 : 0);
    if (programsOnly) log("info", "início", `Busca de programações ${AREA_LABEL[area]} iniciada`);
    else log("info", "início", `Busca ${AREA_LABEL[area]} iniciada · ${S.sources_total} fontes ativas em ${new Set(active.map((s) => s.layer)).size + (sentinel ? 1 : 0)} camadas`);

    const existing = await readAll<Row>("ls_congresses", "*", (q) => q.eq("area", area));
    const signalKeys = new Set((await readAll<Row>("ls_signals", "key", (q) => q.eq("area", area))).map((r) => r.key));
    log("info", "início", `Base atual: ${existing.length} congressos cadastrados`);

    // ---------- Coleta (camadas em paralelo, 4 por vez) ----------
    const order = ["sociedade", "plataforma", "oficial", "noticias", "web"];
    active.sort((a, b) => order.indexOf(a.layer) - order.indexOf(b.layer));
    const allCands: Candidate[] = [];
    const allSignals: Signal[] = [];
    const perSource = new Map<string, { found: number; ms: number; status: string; error?: string }>();

    await pool(active, 4, async (src) => {
      const ts = Date.now();
      const slog = (lv: any, st: string, msg: string, meta?: any) => log(lv, st, msg, meta, src.id);
      const ad = ADAPTERS[src.kind];
      if (!ad) return;
      slog("info", "coleta", `Consultando ${src.name}…`);
      try {
        const r = await ad(src, slog);
        allCands.push(...r.candidates);
        allSignals.push(...r.signals);
        perSource.set(src.id, { found: r.candidates.length + r.signals.length, ms: Date.now() - ts, status: r.note === "sem chave" ? "pausada" : r.candidates.length + r.signals.length ? "ok" : "vazio" });
        S.sources_ok++;
      } catch (e: any) {
        S.sources_error++;
        perSource.set(src.id, { found: 0, ms: Date.now() - ts, status: "erro", error: String(e?.message || e) });
        slog("error", "coleta", `${src.name} falhou: ${e?.message || e}`);
      }
    });
    S.candidates = allCands.length;
    log("info", "filtro", `Coleta concluída · ${allCands.length} eventos brutos e ${allSignals.length} sinais de notícia para analisar`);

    const td = today();
    const pool_: Row[] = existing.map((r) => ({ ...r }));
    const ingest = async (cands: Candidate[], label: string) => {
      // ---------- Filtro + classificação ----------
      const rejects = new Map<string, Record<string, number>>();
      const rej = (src: string, why: string) => {
        const m = rejects.get(src) ?? {}; m[why] = (m[why] ?? 0) + 1; rejects.set(src, m);
      };
      const accepted: (Candidate & Row)[] = [];
      for (const c of cands) {
        const name = cleanName(c.name || "");
        if (!name) { rej(c.sourceName, "sem nome"); continue; }
        if (!c.start_date) { rej(c.sourceName, "sem data"); continue; }
        const end = c.end_date || c.start_date;
        if (end < HISTORY_FROM) { rej(c.sourceName, "anterior a 2021"); continue; }
        // "SINTOMA 2026" com data de 2027 = edição passada que a agenda publicou sem ano
        const ny = name.match(/\b(20\d\d)\b/)?.[1];
        if (ny && Number(ny) < Number(c.start_date.slice(0, 4)) && c.start_date >= td) { rej(c.sourceName, "edição passada (ano do nome diferente da data)"); continue; }
        const kind = eventKind(name, c.kindHint);
        const vsName = vascularScore(name);
        const vsAll = vascularScore(`${name} ${(c.description || "").slice(0, 800)}`);
        const congressLike = /congress|simp[oó]sio|encontro|jornada|f[oó]rum|summit|meeting|symposium/i.test(name);
        if (/^(la[a-z]{2,4}\b|liga acad|mutir[aã]o|check ?up|pulse ia|campanha|a[cç][aã]o (social|solid)|dia (nacional|mundial)|caminhada|corrida)/i.test(name) || /\bliga acad[eê]mica\b|[–|-]\s*tema\s*:/i.test(name)) { rej(c.sourceName, "liga acadêmica / ação de saúde"); continue; }
        if (/^\[?online\]?\b|fisioterap|enfermagem|nutricionist|t[eé]cnicos? em|farmac[eê]utic|odontolog|veterin/i.test(name)) { rej(c.sourceName, "não é congresso médico da área"); continue; }
        if (/^(departamento|reuni[aã]o|webinar|live|aula|sess[aã]o|pemc|clube de revista|grand round)\b/i.test(name)) { rej(c.sourceName, "reunião / sessão (não é congresso)"); continue; }
        if (!congressLike && (/^(sbacv|sobrice|sbacvsp|sociedade|associa[cç][aã]o|regional|diretoria|agenda|eventos?)\b/i.test(name) || name.length < 18)) { rej(c.sourceName, "nome genérico (não é congresso)"); continue; }
        const junk = junkEventName(name);
        if (junk) { rej(c.sourceName, junk); continue; }
        if (!CONGRESS_KINDS.has(kind) && !(c.trusted && (congressLike || c.raw?.named))) { rej(c.sourceName, "curso/workshop"); continue; }
        const society = c.raw?.platform === "tribe" && c.trusted;
        const okArea = c.raw?.specialty ? vascularScore(c.raw.specialty) >= 3 : society ? vsAll >= 0 : vsName >= 3 || (vsName >= 1 && vsAll >= 5) || (c.trusted && vsAll >= 6 && vsName >= 0);
        if (!okArea) { rej(c.sourceName, "fora da área"); continue; }
        let state = c.state ? (c.state.length === 2 ? c.state.toUpperCase() : ufFromName(c.state)) : undefined;
        let city = c.city || undefined;
        let country = c.country || undefined;
        if (!city || !state) {
          const g = detectGeo(`${name} ${c.venue || ""} ${c.city || ""}`);
          city = city || g.city; state = state || g.state; country = country || g.country;
        }
        city = cleanCity(city, state, `${name} ${c.venue || ""}`) || undefined;
        if (state && !country) country = "Brasil";
        if (country && /^(brasil|brazil|br)$/i.test(country.trim())) country = "Brasil";
        if (country && country !== "Brasil") { rej(c.sourceName, "fora do Brasil"); continue; }
        if (!country && scopeOf(name) === "Internacional" && !/[ãçõáéíóú]/i.test(name)) { rej(c.sourceName, "fora do Brasil"); continue; }
        const scope = scopeOf(name, country);
        let score = 20 + (c.structured ? 25 : 5) + (c.trusted ? 15 : 0) + (c.official_url ? 15 : 0) + (vsName >= 4 ? 10 : vsName >= 3 ? 5 : 0) + (["Congresso", "Simpósio", "Encontro", "Summit", "Meeting"].includes(kind) ? 10 : 0);
        accepted.push({
          ...c, name, kind, start_date: c.start_date, end_date: end, city: city || null, state: state || null, country: country || null,
          region: regionOf(state, country) || null, scope, size: sizeOf(kind, scope, c.start_date, end), score: Math.min(100, score),
        });
      }
      for (const [src, m] of rejects) {
        const parts = Object.entries(m).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${v} ${k}`);
        log("info", "filtro", `${src} · descartados: ${parts.join(", ")}`);
      }
      S.accepted += accepted.length;
      log("info", "filtro", `${accepted.length} eventos passaram no filtro de área + atividade`);

      // ---------- Deduplicação + gravação ----------
      const touched = new Map<string, Row>(); // key -> row a gravar
      const newKeys = new Set<string>();
      for (const c of accepted) {
        const match = findMatch(c as any, pool_ as any[]) as Row | undefined;
        if (match) {
          const srcs: string[] = Array.from(new Set([...(match.sources || []), c.sourceName]));
          const addedSource = srcs.length > (match.sources || []).length;
          const upd: Row = { ...match };
          const prefer = c.trusted && c.structured;
          if (prefer && (c.start_date !== match.start_date || c.end_date !== match.end_date)) {
            if (match.start_date && !newKeys.has(match.key)) log("info", "gravação", `Datas atualizadas: ${match.name} · ${fmt(match.start_date)} → ${fmt(c.start_date)}`);
            upd.start_date = c.start_date; upd.end_date = c.end_date;
          }
          const rk = nameRank(c);
          if (rk > (match.raw?.name_rank ?? 0) && match.name !== c.name) { upd.name = c.name; upd.raw = { ...(match.raw || {}), name_rank: rk }; }
          for (const f of ["city", "state", "country", "region", "venue", "official_url", "ticket_url", "image_url"]) if (!upd[f] && (c as any)[f]) upd[f] = (c as any)[f];
          upd.sources = srcs;
          {
            const base = upd.raw || match.raw || {};
            const og: { s: string; u?: string }[] = Array.isArray(base.origins) ? [...base.origins] : [];
            if (c.ticket_url && !og.some((o) => o.u === c.ticket_url)) og.push({ s: c.sourceName, u: c.ticket_url });
            else if (!og.some((o) => o.s === c.sourceName)) og.push({ s: c.sourceName });
            upd.raw = { ...base, origins: og.slice(0, 12) };
          }
          upd.source_count = srcs.length;
          upd.score = Math.min(100, Math.max(match.score || 0, c.score) + (srcs.length - 1) * 10);
          if (upd.status !== "descartado" && !match.raw?.verify) upd.status = upd.score >= 70 ? "confirmado" : "a_confirmar";
          upd.kind = upd.kind || c.kind; upd.scope = upd.scope || c.scope; upd.size = sizeOf(upd.kind, upd.scope, upd.start_date, upd.end_date);
          upd.last_seen_at = new Date().toISOString(); upd.last_run_id = runId; upd.updated_at = new Date().toISOString();
          Object.assign(match, upd);
          touched.set(match.key, match);
          if (addedSource && !newKeys.has(match.key)) { S.updated_count++; log("info", "dedup", `Confirmado por mais uma fonte: ${match.name} (+${c.sourceName}, agora ${srcs.length} fontes)`); }
        } else {
          const row: Row = {
            area, key: (area === "vascular" ? "" : area + ":") + congressKey(c.name, c.start_date), name: c.name, kind: c.kind, start_date: c.start_date, end_date: c.end_date,
            city: c.city, state: c.state, country: c.country, region: c.region, venue: c.venue || null, scope: c.scope, size: c.size,
            official_url: c.official_url || null, ticket_url: c.ticket_url || null, image_url: c.image_url || null,
            score: c.score, status: c.score >= 70 ? "confirmado" : "a_confirmar", sources: [c.sourceName], source_count: 1,
            last_run_id: runId, raw: { ...(c.raw || {}), name_rank: nameRank(c), origins: [{ s: c.sourceName, u: c.ticket_url || undefined }] },
          };
          if (pool_.some((p) => p.key === row.key)) row.key += "-" + hash(c.name).slice(0, 4);
          pool_.push(row); touched.set(row.key, row); newKeys.add(row.key);
        }
      }

      // Sympla → descobrir site oficial na página do evento
      const needSite = [...touched.values()].filter((r) => !r.official_url && /sympla\.com/.test(r.ticket_url || "")).slice(0, 12);
      if (needSite.length) log("info", "extração", `Procurando site oficial de ${needSite.length} congressos a partir da página de inscrição`);
      await pool(needSite, 4, async (r) => {
        const res = await get(r.ticket_url);
        if (!res.ok) return;
        const off = guessOfficial(res.text, res.url, r.name);
        if (off) { r.official_url = off; r.score = Math.min(100, (r.score || 0) + 10); if (r.status !== "descartado") r.status = r.score >= 70 ? "confirmado" : "a_confirmar"; log("info", "extração", `Site oficial encontrado: ${r.name} → ${hostOf(off)}`); }
      });

      const rows = [...touched.values()].map((r) => { const { id, ...rest } = r; return id ? { id, ...rest } : rest; });
      for (let i = 0; i < rows.length; i += 15) {
        const chunk = rows.slice(i, i + 15);
        const res = await gw(chunk.map((p) => ({ action: "upsert", table: "ls_congresses", payload: p, onConflict: "key" } as Op)));
        res.forEach((saved: any, k: number) => {
          const row = chunk[k];
          if (saved?.error) { log("error", "gravação", `Erro ao gravar ${row.name}: ${saved.error}`); return; }
          const inPool = pool_.find((p) => p.key === row.key); if (inPool && saved?.id) inPool.id = saved.id;
          if (newKeys.has(row.key)) {
            S.new_count++;
            log("success", "gravação", `Novo congresso: ${row.name} · ${[row.city, row.state].filter(Boolean).join("/") || row.country || "local a definir"} · ${fmt(row.start_date)}`, { congress_id: saved?.id });
          }
        });
      }
      log("info", "gravação", `${label}: ${[...newKeys].length} novos · ${S.updated_count} confirmados por nova fonte · ${touched.size - S.new_count} revistos`);

    };
    await ingest(allCands, "Coleta");

    // ---------- Verificação profunda: é congresso mesmo? ----------
    const knownHosts = new Set(pool_.map((p) => hostOf(p.official_url)).filter(Boolean) as string[]);
    const toVerify = pool_
      .filter((p) => p.id && p.status !== "descartado" && (p.official_url || p.ticket_url))
      .filter((p) => !p.raw?.verify?.at || Date.now() - Date.parse(p.raw.verify.at) > 7 * 86400000)
      .sort((a, b) => (a.raw?.verify ? 1 : 0) - (b.raw?.verify ? 1 : 0))
      .slice(0, 40);
    const neighborUrls = new Set<string>();
    if (toVerify.length) log("info", "verificação", `Verificando a fundo ${toVerify.length} eventos: página oficial, programação, inscrições, comissão, datas, local`);
    await pool(toVerify, 4, async (c) => {
      if (Date.now() > deadline - 60_000) return;
      const v = await verifyCongress(c as any, { knownHosts });
      v.neighbors.forEach((u) => neighborUrls.add(u));
      const upd: Row = { id: c.id, score: Math.round((c.score || 0) * 0.4 + v.score * 0.6), raw: { ...(c.raw || {}), verify: { at: new Date().toISOString(), score: v.score, checks: v.checks, pages: v.pages } } };
      const official = (c.sources || []).some((x: string) => /^SBACV|^AMB/.test(x));
      const hasNeg = v.checks.some((x) => x.w < 0);
      if (c.status !== "descartado") upd.status = v.status === "descartado" ? "descartado" : !hasNeg && (v.status === "confirmado" || official || ((c.source_count || 1) >= 2 && v.score >= 40)) ? "confirmado" : "a_confirmar";
      if (official && !hasNeg) upd.score = Math.max(upd.score, 70);
      if (v.geo?.state) {
        if (v.geo.state !== c.state || (v.geo.city && v.geo.city !== c.city)) log("info", "verificação", `Local corrigido: ${c.name} → ${[v.geo.city, v.geo.state].filter(Boolean).join("/")}`);
        upd.state = v.geo.state; upd.city = v.geo.city ?? (v.geo.state === c.state ? c.city : null); upd.region = v.geo.region; upd.country = "Brasil";
      }
      await gw1({ action: "update", table: "ls_congresses", payload: upd });
      Object.assign(c, upd);
      const lv = upd.status === "descartado" ? "warn" : "info";
      const okList = v.checks.filter((x) => x.ok && x.w > 0).length;
      log(lv as any, "verificação", `${upd.status === "confirmado" ? "Confirmado" : upd.status === "descartado" ? "Descartado" : "A confirmar"} (${v.score}/100): ${c.name} · ${okList} de ${v.checks.filter((x) => x.w > 0).length} evidências${v.checks.filter((x) => x.w < 0).map((x) => " · " + x.label).join("")}`, { congress_id: c.id });
    });

    // ---------- Vizinhança: congressos citados nos sites oficiais ----------
    const nb = [...neighborUrls].filter((u) => !knownHosts.has(hostOf(u))).slice(0, 12);
    if (nb.length && Date.now() < deadline - 50_000) {
      log("info", "vizinhança", `Seguindo ${nb.length} links de outros congressos encontrados nos sites oficiais`);
      const found: Candidate[] = [];
      await pool(nb, 4, async (u) => {
        const s2 = await readOfficialSite(u);
        if (s2.ok && s2.start_date && s2.name) found.push({ ...(s2 as any), official_url: u, trusted: false, sourceName: "Vizinhança (links de sites oficiais)", sourceId: "vizinhanca", raw: { platform: "site" } });
      });
      if (found.length) await ingest(found, "Vizinhança");
    }

    // ---------- Sinais (notícias / web) ----------
    if (allSignals.length) {
      const sigRows = allSignals.map((s) => {
        const m = s.detected_name ? pool_.filter((p) => p.id).map((p) => ({ p, sim: jaccard(s.detected_name!, p.name) })).sort((a, b) => b.sim - a.sim)[0] : undefined;
        return { ...s, area, key: (area === "vascular" ? "" : area + ":") + s.key, congress_id: m && m.sim >= 0.6 ? m.p.id : null, last_seen_at: new Date().toISOString() };
      });
      const fresh = sigRows.filter((s) => !signalKeys.has(s.key));
      for (let i = 0; i < sigRows.length; i += 20) await gw(sigRows.slice(i, i + 20).map((p) => ({ action: "upsert", table: "ls_signals", payload: p, onConflict: "key" } as Op)));
      S.signals = fresh.length;
      for (const s of fresh.slice(0, 15)) log(s.congress_id ? "info" : "success", "radar", `${s.congress_id ? "Notícia sobre congresso já cadastrado" : "Novo sinal no radar"}: ${s.detected_name}${s.publisher ? ` (${s.publisher})` : ""}`);
      log("info", "radar", `Radar: ${fresh.length} sinais novos · ${sigRows.filter((s) => s.congress_id).length} ligados a congressos cadastrados`);
    }

    // ---------- Sentinela de domínios ----------
    if (sentinel) {
      const ts = Date.now();
      const hosts = new Set(pool_.map((p) => hostOf(p.official_url)).filter(Boolean));
      const targets = Array.from(new Set(pool_.map((p) => hostOf(p.official_url)).filter((h) => /20\d\d/.test(h))))
        .flatMap((h) => { const y = Number(h.match(/20\d\d/)![0]); return [1, 2].map((k) => ({ from: h, to: h.replace(String(y), String(y + k)), y: y + k })); })
        .filter((t) => !hosts.has(t.to) && !signalKeys.has((area === "vascular" ? "" : area + ":") + "d-" + t.to));
      log("info", "sentinela", `Sentinela · testando ${targets.length} domínios de próximas edições`, undefined);
      let hits = 0;
      await pool(targets, 5, async (t) => {
        const r = await get(`https://${t.to}/`, { timeout: 8000 });
        if (r.ok && r.text && r.text.includes(String(t.y))) {
          hits++;
          const title = titleOf(r.text) || t.to;
          await gw1({ action: "upsert", table: "ls_signals", onConflict: "key", payload: { area, key: (area === "vascular" ? "" : area + ":") + "d-" + t.to, kind: "dominio", title: `Site da próxima edição no ar: ${t.to}`, url: `https://${t.to}/`, publisher: t.to, detected_name: cleanName(title).slice(0, 140), last_seen_at: new Date().toISOString() } });
          log("success", "sentinela", `Site da próxima edição detectado: ${t.to} (a partir de ${t.from})`, undefined, sentinel.id);
        }
      });
      // edições anteriores pelo padrão do domínio (cbev2027 → cbev2025, cbev2023…): procura a cópia guardada no Internet Archive
      const pastT = Array.from(new Set(pool_.map((p) => hostOf(p.official_url)).filter((h) => /20\d\d/.test(h))))
        .flatMap((h) => { const y = Number(h.match(/20\d\d/)![0]); return [1, 2, 3, 4].map((k) => ({ from: h, to: h.replace(String(y), String(y - k)), y: y - k })); })
        .filter((t) => t.y >= 2021 && !hosts.has(t.to) && !signalKeys.has((area === "vascular" ? "" : area + ":") + "d-" + t.to))
        .slice(0, 12);
      if (pastT.length && Date.now() < deadline - 90_000) {
        const found: Candidate[] = [];
        await pool(pastT, 3, async (t) => {
          const caps = await waybackSnapshots(`${t.to}/`, new Date(`${t.y - 1}-01-01`), new Date(`${t.y}-12-31`), 4).catch(() => []);
          if (!caps.length) return;
          const s2 = await readOfficialSite(caps[caps.length - 1].raw).catch(() => ({ ok: false } as any));
          if (s2.ok && s2.start_date?.startsWith(String(t.y)) && s2.name) {
            found.push({ ...(s2 as any), official_url: `https://${t.to}/`, ticket_url: caps[caps.length - 1].raw, trusted: false, sourceName: "Edições vizinhas (Internet Archive)", sourceId: sentinel.id, raw: { platform: "site", archived: caps[caps.length - 1].ts } });
            await gw1({ action: "upsert", table: "ls_signals", onConflict: "key", payload: { area, key: (area === "vascular" ? "" : area + ":") + "d-" + t.to, kind: "dominio", title: `Edição anterior encontrada no Internet Archive: ${t.to}`, url: caps[caps.length - 1].raw, publisher: t.to, detected_name: cleanName(s2.name).slice(0, 140), last_seen_at: new Date().toISOString() } }).catch(() => {});
          }
        });
        if (found.length) { log("success", "sentinela", `Edições anteriores recuperadas pelo padrão do domínio: ${found.map((f) => f.name).join(", ")}`, undefined, sentinel.id); await ingest(found, "Edições vizinhas"); }
      }
      S.signals += hits;
      perSource.set(sentinel.id, { found: hits, ms: Date.now() - ts, status: "ok" });
      S.sources_ok++;
    }

    // ---------- Programação científica ----------
    const progCands = pool_
      .filter((p) => p.id && (p.official_url || p.ticket_url) && p.status !== "descartado" && !p.raw?.manual_program)
      .filter((p) => (p.end_date || p.start_date) >= td || !p.program_checked_at || (p.program_status !== "encontrada" && Date.now() - Date.parse(p.program_checked_at) > 7 * 86400000))
      .filter((p) => {
        const age = p.program_checked_at ? (Date.now() - Date.parse(p.program_checked_at)) / 86400000 : 999;
        return p.program_status === "encontrada" ? age > 4 : age > 1.5;
      })
      .sort((a, b) => (a.program_checked_at ? 1 : 0) - (b.program_checked_at ? 1 : 0));
    if (progCands.length) log("info", "programação", `Verificando programação científica de ${progCands.length} congressos`);
    let waybackBudget = 10;
    await pool(progCands, 3, async (c) => {
      if (Date.now() > deadline - 25_000) return;
      let r: any = c.official_url ? await fetchProgram(c.official_url).catch((e) => ({ note: String(e?.message || e) } as any)) : { note: "sem site oficial" };
      if ((!r.program || foraDaEdicao(r.program, c)) && c.ticket_url && c.ticket_url !== c.official_url) {
        const r2: any = await fetchProgram(c.ticket_url).catch(() => ({} as any));
        if (r2.program && !foraDaEdicao(r2.program, c)) r = r2;
        else if (!r.link && r2.link) r.link = r2.link;
      }
      // Edição passada sem programação válida → tenta a cópia do site guardada no Internet Archive perto da data do evento
      if ((!r.program || foraDaEdicao(r.program, c)) && c.start_date && c.start_date < td && waybackBudget > 0) {
        for (const base of [c.official_url, c.ticket_url].filter(Boolean) as string[]) {
          if (waybackBudget-- <= 0) break;
          const before = new Date(Date.parse(c.start_date) - 10 * 86400000).toISOString().slice(0, 10);
          const snap = await waybackSnapshot(base, before).catch(() => null);
          if (!snap) continue;
          const r3: any = await fetchProgram(snap).catch(() => ({} as any));
          if (r3.program && !foraDaEdicao(r3.program, c)) {
            r = r3; r.program.archived = true;
            log("success", "programação", `Programação recuperada do Internet Archive: ${c.name}`, { congress_id: c.id, snapshot: snap });
            break;
          }
          await new Promise((res) => setTimeout(res, 1500));
        }
      }
      const now = new Date().toISOString();
      if (r.program && foraDaEdicao(r.program, c)) {
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, program_status: "nao_publicada", program_url: null, program_checked_at: now } });
        await gw([{ action: "upsert", table: "ls_programs", onConflict: "congress_id", payload: { congress_id: c.id, url: r.program.url, format: r.program.format, items: r.program.items, days: r.program.days, item_count: r.program.items.length, raw_text: r.program.text } }]); // a porta barra e abre o caso na fila de verificação
        await removeRobotApps(c.id); // a grade importada/revisada (origin='ia') não é apagada pelo robô
        await gw([{ action: "remove", table: "ls_programs", match: "congress_id", payload: { congress_id: c.id } }]);
        log("warn", "programação", `${c.name}: a programação achada não prova ser desta edição; barrada e enviada para verificação`);
        return;
      }
      if (r.program) {
        const pr = r.program;
        const h = hash(JSON.stringify(pr.items));
        // releitura nunca troca grade boa por pior: site em reforma ou página parcial não apaga o que já foi lido
        const cur = c.program_status === "encontrada" ? (await readAll<{ item_count: number; quality: number; hash: string }>("ls_programs", "congress_id,item_count,quality,hash", (q) => q.eq("congress_id", c.id)))[0] : null;
        const bad = gradeOk(pr);
        if (cur && cur.hash !== h && (bad || pr.items.length * pr.quality < (cur.item_count || 0) * (cur.quality || 0) * 0.8)) {
          await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, program_checked_at: now } });
          log("info", "programação", `${c.name}: a leitura de hoje veio menor que a grade guardada; a grade completa foi mantida`, { congress_id: c.id });
          return;
        }
        const other = await programTakenBy(h, c.id!);
        if (other) {
          await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, program_status: "link", program_url: pr.url, program_checked_at: now } });
          log("warn", "programação", `${c.name}: a grade publicada nesse endereço já pertence a outro congresso; não foi repetida`, { congress_id: c.id });
          return;
        }
        const changed = c.program_status !== "encontrada" || (c.raw?.program_hash && c.raw.program_hash !== h);
        // participações antes do selo: se o processo cair no meio, a próxima busca refaz (o selo "lida" é a última gravação)
        if (changed) await savePeople(c.id, pr.items);
        await gw1({ action: "upsert", table: "ls_programs", onConflict: "congress_id", payload: { congress_id: c.id, url: pr.url, format: pr.format, items: pr.items, days: pr.days, item_count: pr.items.length, raw_text: pr.text, hash: h, quality: pr.quality, fetched_at: now } });
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, program_status: "encontrada", program_url: pr.url, program_checked_at: now, raw: (c.raw = { ...(c.raw || {}), program_hash: h }) } });
        S.programs_found++;
        log("success", "programação", `${changed ? "Programação encontrada" : "Programação revisada"}: ${c.name} · ${pr.items.length} atividades · leitura ${pr.quality}%`, { congress_id: c.id });
      } else if (/indisponível|fetch failed|timeout|abort|network|socket|ECONN|prazo/i.test(r.note || "") && !r.link) {
        // o site não respondeu: não é "programação não publicada". Nada muda e a próxima busca tenta de novo
        log("info", "programação", `${c.name}: o site não respondeu agora; nova tentativa na próxima busca`);
      } else if (c.program_status === "encontrada") {
        // grade já lida continua valendo mesmo que a página tenha saído do ar
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, program_checked_at: now } });
      } else {
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, program_status: r.link ? "link" : "nao_publicada", program_url: r.link || null, program_checked_at: now } });
        log("info", "programação", `${c.name}: ${r.note}`);
      }
    });

    // ---------- Investigação de programações (motor v2: fila central, várias estratégias, registro de evidências) ----------
    if (Date.now() < deadline - 40_000) {
      const files = await readAll<{ congress_id: string; hash: string; source_url: string; etag: string | null; last_modified: string | null }>("ls_program_files", "congress_id,hash,source_url,etag,last_modified", (q) => q.eq("area", area));
      const known = new Set(files.map((f) => f.hash));
      const etags = new Map(files.filter((f) => f.etag || f.last_modified).map((f) => [f.source_url, { etag: f.etag || undefined, lastModified: f.last_modified || undefined }]));
      const has = new Set(files.map((f) => f.congress_id));
      const age = (p: Row) => (p.raw?.files_checked_at ? (Date.now() - Date.parse(p.raw.files_checked_at)) / 86400000 : 999);
      const invCands = pool_
        .filter((p) => p.id && p.status !== "descartado")
        .filter((p) => {
          const future = (p.end_date || p.start_date || "") >= td;
          if (future) return age(p) > (has.has(p.id!) ? 4 : 2);
          return !has.has(p.id!) && age(p) > 12;
        })
        .sort((a, b) => Number((b.end_date || b.start_date || "") >= td) - Number((a.end_date || a.start_date || "") >= td) || age(b) - age(a))
        .slice(0, opts.mode === "programas" ? 60 : 24);
      if (invCands.length) log("info", "programação", `Investigando a programação de ${invCands.length} congressos (site oficial, mapa do site, Internet Archive, Common Crawl, fontes secundárias)`);
      const discovered: { name?: string; url: string }[] = [];
      await pool(invCands, 3, async (c) => {
        const left = deadline - Date.now() - 25_000;
        if (left < 20_000) { waiting++; return; }
        const R = await investigate(c as any, area, { isStale: (d) => staleProgram(d, c.start_date, c.end_date), budgetMs: Math.min(80_000, left), known, etags }).catch((e) => null);
        c.raw = { ...(c.raw || {}), files_checked_at: new Date().toISOString() };
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, raw: c.raw } });
        if (!R) return;
        const saved = await persistInvestigation(c as any, area, R);
        discovered.push(...R.discovered);
        const est = R.strategies.filter((x) => x.status !== "ok").map((x) => x.nome).join(", ");
        if (saved) { S.programs_found++; log("success", "programação", `Programação guardada: ${c.name} · ${saved} arquivo(s) · nota ${R.accepted[0]?.score ?? R.review[0]?.score} · via ${R.accepted[0]?.method || R.review[0]?.method}`, { congress_id: c.id }); }
        else if (R.result === "nao_localizada") log("info", "programação", `${c.name}: não localizada nas fontes investigadas (${R.stats.paginas} páginas · ${est})${R.browser.length ? " · enviada ao robô de navegador" : ""}`, { congress_id: c.id });
      });
      if (waiting) log("info", "programação", `Prazo da busca: ${waiting} congressos ficam para a próxima rodada (os mais antigos primeiro)`);
      // pistas de outros congressos encontradas no caminho → leitura do site e cadastro pelos filtros de sempre
      const nb2 = [...new Map(discovered.map((d) => [hostOf(d.url) + new URL(d.url).pathname, d])).values()].filter((d) => !knownHosts.has(hostOf(d.url))).slice(0, 10);
      if (nb2.length && Date.now() < deadline - 30_000) {
        log("info", "vizinhança", `Investigação encontrou ${nb2.length} pistas de outros congressos · conferindo`);
        const found: Candidate[] = [];
        await pool(nb2, 4, async (d) => {
          const s2 = await readOfficialSite(d.url);
          if (s2.ok && s2.start_date && s2.name) found.push({ ...(s2 as any), official_url: d.url, trusted: false, sourceName: "Pistas da investigação", sourceId: "investigacao", raw: { platform: "site" } });
        });
        if (found.length) await ingest(found, "Pistas da investigação");
      }
    }

    // ---------- Leitura das programações guardadas na pasta → grade + palestras (com portão de qualidade) ----------
    if (Date.now() < deadline - 30_000) {
      const { readStoredPrograms } = await import("./readFiles");
      const rf = await readStoredPrograms(area, { deadline: deadline - 25_000, log: (m) => log("success", "programação", m) }).catch(() => ({ done: 0, talks: 0 }));
      S.programs_found += rf.done;
    }

    // ---------- Patrocinadores ----------
    const spCands = pool_
      .filter((p) => p.id && p.official_url && p.status !== "descartado" && !/sympla|instagram|facebook/.test(p.official_url))
      .filter((p) => !p.raw?.sponsors_at || Date.now() - Date.parse(p.raw.sponsors_at) > 14 * 86400000)
      .slice(0, 30);
    if (spCands.length && Date.now() < deadline - 45_000) {
      log("info", "patrocínio", `Procurando patrocinadores de ${spCands.length} congressos`);
      const sRows = await readAll<Row>("ls_sponsors", "id,key,name");
      const sByKey = new Map(sRows.map((r) => [r.key, r]));
      let wb = 6;
      await pool(spCands, 3, async (c) => {
        if (Date.now() > deadline - 35_000) return;
        const past = (c.end_date || c.start_date || "9") < td;
        const yearInHost = c.start_date && hostOf(c.official_url).includes(c.start_date.slice(0, 4));
        let res: { sponsors: any[]; pages: string[] } = { sponsors: [], pages: [] };
        let archived = false;
        if (!past || yearInHost) res = await fetchSponsors(c.official_url).catch(() => res);
        if (!res.sponsors.length && past && c.start_date && wb-- > 0) {
          const snap = await waybackSnapshot(c.official_url, new Date(Date.parse(c.start_date) - 10 * 86400000).toISOString().slice(0, 10)).catch(() => null);
          if (snap) { res = await fetchSponsors(snap).catch(() => res); archived = true; }
        }
        const now = new Date().toISOString();
        if (res.sponsors.length) {
          const fresh = res.sponsors.filter((x) => !sByKey.has(slug(x.name)));
          if (fresh.length) {
            const [saved] = await gw([{ action: "upsert", table: "ls_sponsors", onConflict: "key", payload: fresh.map((x) => ({ key: slug(x.name), name: x.name, website: x.website ?? null })) }]);
            for (const r of Array.isArray(saved) ? saved : []) sByKey.set(r.key, r);
          }
          await gw([{ action: "remove", table: "ls_sponsorships", match: "congress_id", payload: { congress_id: c.id } }]);
          const rows = res.sponsors.map((x) => ({ key: `${c.id}|${slug(x.name)}`, sponsor_id: sByKey.get(slug(x.name))?.id, congress_id: c.id, tier: x.tier ?? null, source_url: res.pages[0] ?? null, archived })).filter((r) => r.sponsor_id);
          if (rows.length) await gw([{ action: "upsert", table: "ls_sponsorships", onConflict: "key", payload: rows }]);
          log("success", "patrocínio", `${c.name}: ${rows.length} ${rows.length === 1 ? "patrocinador" : "patrocinadores"} no site oficial${archived ? " (Internet Archive)" : ""}`, { congress_id: c.id });
        }
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, raw: { ...(c.raw || {}), sponsors_at: now, sponsor_count: res.sponsors.length } } });
      });
      // contagem por empresa
      const ships = await readAll<Row>("ls_sponsorships", "sponsor_id,congress_id");
      const cnt = new Map<string, Set<string>>();
      for (const r of ships) { const st = cnt.get(r.sponsor_id) ?? new Set(); st.add(r.congress_id); cnt.set(r.sponsor_id, st); }
      const all = await readAll<Row>("ls_sponsors", "id,key,name,congress_count");
      const upd = all.filter((x) => (cnt.get(x.id)?.size ?? 0) !== x.congress_count).map((x) => ({ id: x.id, key: x.key, name: x.name, congress_count: cnt.get(x.id)?.size ?? 0 }));
      if (upd.length) await gw([{ action: "upsert", table: "ls_sponsors", onConflict: "id", payload: upd }]);
    }

    // ---------- Contadores de palestrantes ----------
    await recountPeople(log);

    // ---------- Status das fontes ----------
    const srcOps: Op[] = [];
    for (const [id, p] of perSource) {
      srcOps.push({ action: "update", table: "ls_sources", payload: { id, last_run_at: new Date().toISOString(), last_status: p.status, last_found: p.found, last_error: p.error ?? null, last_ms: p.ms } });
    }
    for (let i = 0; i < srcOps.length; i += 20) await gw(srcOps.slice(i, i + 20));

    const dur = Date.now() - t0;
    log("success", "fim", `Busca concluída em ${(dur / 1000).toFixed(1)}s · ${stats.requests} requisições · ${S.new_count} novos · ${S.programs_found} programações · ${S.signals} sinais`);
    await flush();
    closed = true; clearTimeout(guard);
    await gw1({ action: "update", table: "ls_runs", payload: { id: runId, status: S.sources_error ? "partial" : "success", finished_at: new Date().toISOString(), duration_ms: dur, requests: stats.requests, ...S } });
    return { runId, ...S, duration_ms: dur };
  } catch (e: any) {
    closed = true; clearTimeout(guard);
    log("error", "fim", `Busca interrompida: ${e?.message || e}`);
    await flush();
    await gw1({ action: "update", table: "ls_runs", payload: { id: runId, status: "error", finished_at: new Date().toISOString(), duration_ms: Date.now() - t0, requests: stats.requests, ...S } }).catch(() => {});
    throw e;
  }
}

/** Apaga só as participações gravadas pelo robô; as que vieram de lista revisada (origin='ia') ficam. */
async function removeRobotApps(congressId: string) {
  const rows = await readAll<Row>("ls_appearances", "id,origin", (q) => q.eq("congress_id", congressId));
  const ids = rows.filter((r) => r.origin !== "ia").map((r) => r.id);
  for (let i = 0; i < ids.length; i += 100) await gw(ids.slice(i, i + 100).map((id) => ({ action: "remove", table: "ls_appearances", payload: { id } } as Op)));
  return rows.some((r) => r.origin === "ia");
}

export async function savePeople(congressId: string, items: Item[]) {
  // grade revisada (origin='ia') tem prioridade: o robô não duplica nem substitui; senão limpa só o que ele mesmo gravou
  if (await removeRobotApps(congressId)) return;
  const people = new Map<string, { key: string; name: string; title?: string }>();
  const cg = (await readAll<Row>("ls_congresses", "id,start_date,end_date", (q) => q.eq("id", congressId)))[0];
  const apps: Row[] = [];
  // QUEM É (quemE.ts): primeiro e último nome iguais não bastam; a ficha só é a mesma se o nome inteiro couber
  const bases = [...new Set(items.flatMap((it) => (it.pause ? [] : it.speakers.map((sp) => personKey(normalizePersonName(sp.name))))).filter((k) => k.includes("-")))], donas = new Map<string, Row>();
  for (let i = 0; i < bases.length; i += 80) for (const p of await readAll<Row>("ls_people", "id,key,name,aliases,merged_into", (q) => q.in("key", bases.slice(i, i + 80)))) donas.set(p.key, p);
  const pontes = [...new Set([...donas.values()].filter((p) => p.merged_into).map((p) => p.merged_into))];
  for (let i = 0; i < pontes.length; i += 80) for (const d of await readAll<Row>("ls_people", "id,name,aliases", (q) => q.in("id", pontes.slice(i, i + 80)))) for (const p of donas.values()) if (p.merged_into === d.id) p.aliases = [...(p.aliases || []), d.name, ...(d.aliases || [])];
  for (const it of items) {
    if (it.pause) continue;
    // curso de pré-congresso (dia fora da janela do congresso) não é aula do congresso
    const day = readDay(it.day, cg?.start_date, cg?.end_date).iso;
    if (day && cg?.start_date && (day < cg.start_date || day > (cg.end_date || cg.start_date))) continue;
    for (const sp of it.speakers) {
      sp.name = normalizePersonName(sp.name);
      const base = personKey(sp.name);
      if (!base.includes("-") || notPersonName(sp.name)) continue;
      let key = chaveDe(sp.name, donas.get(base) as any);
      if (people.has(key) && !mesmoNome(people.get(key)!.name, sp.name)) key = nomeInteiro(sp.name); // duas pessoas parecidas na mesma programação
      const prev = people.get(key);
      if (!prev || sp.name.length > prev.name.length) people.set(key, { key, name: sp.name, title: sp.title || prev?.title });
      apps.push({ pkey: key, lido: sp.name, role: (sp.role || "palestrante").toLowerCase(), talk: (cleanTalk(it.title) || "").slice(0, 400), session: cleanTalk(it.session)?.slice(0, 200) || null, day, start_time: it.start || null, end_time: it.end || null });
    }
  }
  if (!people.size) return;
  // consulta em lotes de 80 (lista longa estoura o tamanho do endereço da consulta)
  const keys = [...people.keys()]; const existing: Row[] = [];
  for (let i = 0; i < keys.length; i += 80) existing.push(...(await readAll<Row>("ls_people", "id,key,name,title,opt_out,merged_into", (q) => q.in("key", keys.slice(i, i + 80)))));
  // ficha unificada: a variação do nome aponta para a ficha principal (merged_into)
  const byKey = new Map(existing.map((p) => [p.key, p.merged_into ? { ...p, id: p.merged_into, merged: true } : p]));
  // LGPD: quem pediu exclusão/oposição não volta a ser gravado (a linha fica só como lista de supressão)
  const blocked = new Set(existing.filter((p) => p.opt_out).map((p) => p.key));
  const dstIds = [...new Set(existing.filter((p) => p.merged_into).map((p) => p.merged_into))];
  if (dstIds.length) { const dst: Row[] = []; for (let i = 0; i < dstIds.length; i += 80) dst.push(...(await readAll<Row>("ls_people", "id,opt_out", (q) => q.in("id", dstIds.slice(i, i + 80))))); const out = new Set(dst.filter((d) => d.opt_out).map((d) => d.id)); for (const p of existing) if (p.merged_into && out.has(p.merged_into)) blocked.add(p.key); }
  const toSave = [...people.values()].filter((p) => !blocked.has(p.key)).filter((p) => !byKey.get(p.key)?.merged).filter((p) => !byKey.has(p.key) || (p.name.length > byKey.get(p.key)!.name.length));
  for (let i = 0; i < toSave.length; i += 200) {
    const [res] = await gw([{ action: "upsert", table: "ls_people", onConflict: "key", payload: toSave.slice(i, i + 200).map((p) => ({ key: p.key, name: p.name, title: p.title ?? null, updated_at: new Date().toISOString() })) }]);
    for (const r of (Array.isArray(res) ? res : [])) byKey.set(r.key, r);
  }

  const rows = apps.map((a) => ({
    key: hash(`${congressId}|${a.pkey}|${a.day}|${a.start_time}|${a.talk}|${a.role}`), person_id: byKey.get(a.pkey)?.id, congress_id: congressId,
    role: a.role, talk: a.talk, session: a.session, day: a.day, start_time: a.start_time, end_time: a.end_time, source_name: a.lido,
  })).filter((r, i) => r.person_id && !blocked.has(apps[i].pkey));
  const uniq = [...new Map(rows.map((r) => [r.key, r])).values()];
  for (let i = 0; i < uniq.length; i += 300) await gw([{ action: "upsert", table: "ls_appearances", onConflict: "key", payload: uniq.slice(i, i + 300) }]);
}

async function recountPeople(log: (l: any, s: string, m: string) => void) {
  const apps = await readAll<Row>("ls_appearances", "person_id,congress_id");
  const people = (await readAll<Row>("ls_people", "id,key,name,congress_count,appearance_count,opt_out,merged_into")).filter((p) => !p.merged_into); // variações unificadas ficam só como ponte
  const agg = new Map<string, { c: Set<string>; n: number }>();
  for (const a of apps) {
    const g = agg.get(a.person_id) ?? { c: new Set(), n: 0 };
    g.c.add(a.congress_id); g.n++; agg.set(a.person_id, g);
  }
  const changes = people
    .map((p) => ({ p, g: agg.get(p.id) }))
    .filter(({ p, g }) => (g?.c.size ?? 0) !== p.congress_count || (g?.n ?? 0) !== p.appearance_count)
    .map(({ p, g }) => ({ id: p.id, key: p.key, name: p.name, congress_count: g?.c.size ?? 0, appearance_count: g?.n ?? 0 }));
  for (let i = 0; i < changes.length; i += 300) await gw([{ action: "upsert", table: "ls_people", onConflict: "id", payload: changes.slice(i, i + 300) }]);
  const orphans = people.filter((p) => !agg.has(p.id) && !p.opt_out); // supressão LGPD não é apagada (fichas-ponte já ficaram fora da lista)
  for (let i = 0; i < orphans.length; i += 50) await gw(orphans.slice(i, i + 50).map((p) => ({ action: "remove", table: "ls_people", payload: { id: p.id } } as Op)));
  log("info", "palestrantes", `Palestrantes: ${people.length} médicos mapeados · ${apps.length} participações`);
  await dedupePeople(log).catch((e) => log("warn", "palestrantes", `Unificação de nomes falhou: ${e?.message || e}`));
  await acertaVinculos().catch((e) => log("warn", "palestrantes", `Vínculo com hospital não foi acertado: ${e?.message || e}`));
}
