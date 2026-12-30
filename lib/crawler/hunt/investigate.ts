import { todayBR } from "../dates";
// Motor de investigação v2: fila central de candidatos alimentada por várias estratégias, com prioridade
// recalculada pelas evidências, expansão progressiva (o que se descobre vira nova pista) e registro completo.
// Sem IA: só regras, expressões regulares, pontuação e algoritmos clássicos.
import { createHash } from "node:crypto";
import { fetchDoc, sniff, directDownload, robotsOf, type Doc } from "./net";
import { identityOf, judge, linkPriority, PROG_WORD, type Identity, type Verdict } from "./classify";
import { textOf } from "./extract";
import { waybackList, waybackNear, commonCrawlList, commonCrawlFetch, type Capture } from "./archive";
import { braveKey, buildQueries, braveSearch, rrf } from "./websearch";
import { decode, norm, slug, CONGRESS_NAME_RE, cleanName } from "../text";
import { parseProgram } from "../program";
import { htmlToLines } from "../text";
import { gw1 } from "../../gateway";
import { supa } from "../../supa";

export type FileKind = "pdf" | "imagem" | "planilha" | "documento" | "pagina" | "dados";
type Cong = { id: string; name: string; start_date?: string | null; end_date?: string | null; official_url?: string | null; ticket_url?: string | null; program_url?: string | null; raw?: any; sources?: string[] | null };
type Item = { url: string; prio: number; depth: number; foundOn: string; text: string; method: string; ts?: string; cap?: Capture; site?: string };
export type DocOut = { url: string; foundOn: string; method: string; kind: FileKind; ext: string; mime: string; bytes: number; hash: string; score: number; type: Verdict["type"]; completeness: Verdict["completeness"]; evidence: string[]; title: string; archiveUrl?: string; etag?: string; lastModified?: string; buf?: Uint8Array };
export type InvestigationResult = {
  result: "encontrada" | "revisar" | "nao_localizada";
  accepted: DocOut[]; review: DocOut[]; rejected: { url: string; motivo: string }[];
  discovered: { name?: string; url: string; why: string }[];
  browser: { url: string; why: string }[];
  strategies: { nome: string; status: string; achados: number; ms: number; nota?: string }[];
  queries: string[]; visited: string[]; stats: { requisicoes?: number; paginas: number; documentos: number; ms: number; consultas_web: number };
};

const AGGREGATOR = /sympla\.com|even3\.com|doity\.com|news\.google|usebip\.com|bvsalud\.org|direve|portal\.cardiol\.br\/eventos|agenda|\/eventos\/?$|\/events\/?$/i;
const DOC_HOST = /drive\.google|docs\.google|dropbox|s3[.-]|amazonaws|cloudfront|blob\.core|wp-content|uploads|issuu|calameo|flipsnack|heyzine|yumpu|1drv|sharepoint|onedrive/i;
const SOCIAL = /instagram|facebook|youtube|linkedin|twitter|x\.com|tiktok|whatsapp|wa\.me|maps\.google|goo\.gl\/maps|spotify|apple\.com|play\.google/i;
const FILE_EXT = /\.(pdf|docx?|xlsx?|pptx?|csv|png|jpe?g|webp)($|\?)/i;
const BAD_IMG = /logo|icon|favicon|banner|patrocin|sponsor|apoio|avatar|whatsapp|instagram|facebook|selo|bandeira|flag|qr.?code|perfil|foto|palestrante|speaker|thumb|miniatura|background|fundo/i;
const FLIPBOOK = /(fliphtml5|issuu|calameo|flipsnack|heyzine|yumpu|publitas|flipbookpdf|anyflip)\./i;
const SECOND_LEVEL = /\.(com|org|net|gov|edu|med|art|ind|adv|eng|blog|tur)\.br$/;

export const siteOf = (u: string) => { try { const h = new URL(u).hostname.replace(/^www\./, ""); const parts = h.split("."); return SECOND_LEVEL.test(h) ? parts.slice(-3).join(".") : parts.slice(-2).join("."); } catch { return ""; } };
const hostOf = (u: string) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };
const kindFromSniff: Record<string, [FileKind, string]> = { pdf: ["pdf", "pdf"], docx: ["documento", "docx"], doc: ["documento", "doc"], pptx: ["documento", "pptx"], xlsx: ["planilha", "xlsx"], xls: ["planilha", "xls"], csv: ["planilha", "csv"], png: ["imagem", "png"], jpg: ["imagem", "jpg"], webp: ["imagem", "webp"], gif: ["imagem", "gif"], json: ["dados", "json"], html: ["pagina", "html"] };

function linksOf(html: string, base: string): { href: string; text: string }[] {
  const out: { href: string; text: string }[] = [];
  const push = (h: string, t: string) => { try { const u = new URL(decode(h.trim()), base); if (/^https?:$/.test(u.protocol)) out.push({ href: u.toString().split("#")[0], text: t }); } catch {} };
  for (const m of html.matchAll(/<a\b[^>]*?href\s*=\s*["']([^"'#][^"']*)["'][^>]*>([\s\S]*?)<\/a>/gi)) push(m[1], decode(m[2].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().slice(0, 200));
  for (const m of html.matchAll(/<(?:iframe|embed|source)\b[^>]*?src\s*=\s*["']([^"']+)["']/gi)) push(m[1], "documento incorporado");
  for (const m of html.matchAll(/<object\b[^>]*?data\s*=\s*["']([^"']+)["']/gi)) push(m[1], "documento incorporado");
  for (const m of html.matchAll(/data-(?:src|href|file|url|pdf|download)\s*=\s*["']([^"']+)["']/gi)) if (FILE_EXT.test(m[1])) push(m[1], "arquivo");
  for (const m of html.matchAll(/https?:\\?\/\\?\/[^"'\s<>()]+?\.(?:pdf|docx?|xlsx?)(?=[?"'\s<>)])/gi)) push(m[0].replace(/\\\//g, "/"), "arquivo citado na página");
  return out;
}

async function sitemapUrls(origin: string, max = 1500): Promise<string[]> {
  const r = await robotsOf(origin);
  const maps = [...new Set([...r.sitemaps, `${origin}/sitemap.xml`, `${origin}/sitemap_index.xml`, `${origin}/wp-sitemap.xml`])].slice(0, 5);
  const out: string[] = [];
  const seen = new Set<string>();
  const queue = [...maps];
  while (queue.length && out.length < max && seen.size < 12) {
    const sm = queue.shift()!;
    if (seen.has(sm)) continue; seen.add(sm);
    const d = await fetchDoc(sm, { timeout: 15000, max: 10_000_000 });
    if (!d.ok || !d.buf) continue;
    const x = new TextDecoder().decode(d.buf);
    const locs = [...x.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => decode(m[1]));
    if (/<sitemapindex/i.test(x)) {
      // índices: prioriza os mapas de páginas, eventos e anexos
      queue.push(...locs.sort((a, b) => Number(/page|event|attach|media|program|post/.test(b)) - Number(/page|event|attach|media|program|post/.test(a))).slice(0, 8));
    } else out.push(...locs);
  }
  return out.slice(0, max);
}

/** Investiga uma edição até achar a programação ou esgotar o orçamento. */
export async function investigate(c: Cong, area: string, o: { dryRun?: boolean; isStale: (d: string[]) => boolean; budgetMs?: number; maxPages?: number; webQueries?: number; known?: Set<string>; etags?: Map<string, { etag?: string; lastModified?: string }>; log?: (m: string) => void }): Promise<InvestigationResult> {
  const t0 = Date.now();
  const deadline = t0 + (o.budgetMs ?? 90_000);
  const maxPages = o.maxPages ?? 45;
  const id: Identity = identityOf(c.name, c.start_date);
  const today = todayBR();
  const past = !!c.start_date && (c.end_date || c.start_date) < today;
  const days = c.start_date && c.end_date ? Math.round((Date.parse(c.end_date) - Date.parse(c.start_date)) / 86400000) + 1 : undefined;
  const R: InvestigationResult = { result: "nao_localizada", accepted: [], review: [], rejected: [], discovered: [], browser: [], strategies: [], queries: [], visited: [], stats: { paginas: 0, documentos: 0, ms: 0, consultas_web: 0 } };
  const frontier: Item[] = [];
  const seenUrl = new Set<string>();
  const seenHash = new Set<string>(o.known || []);
  const sitesExplored = new Set<string>();
  const pagesPerSite = new Map<string, number>();
  const aliases = new Set<string>();
  const hosts = new Set<string>();
  let pages = 0;
  const time = () => Date.now() < deadline;
  const best = () => Math.max(0, ...R.accepted.map((a) => a.score));

  const enqueue = (it: Item) => {
    const key = (it.cap?.raw || it.url).replace(/\/$/, "");
    if (seenUrl.has(key) || it.prio <= 0) return;
    if (SOCIAL.test(hostOf(it.url))) return;
    const ex = frontier.find((f) => (f.cap?.raw || f.url).replace(/\/$/, "") === key);
    if (ex) { ex.prio = Math.max(ex.prio, it.prio); return; }
    frontier.push(it);
  };
  const sameSiteOrDoc = (u: string, site: string) => siteOf(u) === site || DOC_HOST.test(u) || FILE_EXT.test(u);
  // site cujo endereço tem o ano ou a sigla da edição = site exclusivo dela
  // site só DESTE evento: o endereço traz a sigla ou uma palavra própria do nome (lugar e instituição não contam: "santacasasp" não é de um congresso só)
  const dedicated = (u: string) => { const h = norm(hostOf(u)).replace(/[^a-z0-9]/g, ""); return (id.proprios || []).some((t) => h.includes(t)) || (!!id.acronym && id.acronym.length >= 4 && h.includes(id.acronym)); };

  // ---------- avaliação de um documento candidato ----------
  async function evaluate(it: Item, d: Doc | { ok: boolean; buf?: Uint8Array; mime?: string; url?: string; status?: number }, pageTitle = "") {
    if (!d.ok || !d.buf) { R.rejected.push({ url: it.url, motivo: `não abriu (${(d as any).error || (d as any).status || "falha"})` }); return; }
    const sn = sniff(d.buf, d.mime || "", it.url);
    if (!sn) { R.rejected.push({ url: it.url, motivo: "formato não reconhecido" }); return; }
    const [kind, ext] = kindFromSniff[sn];
    if (kind === "imagem" && (d.buf.byteLength < 60_000 || BAD_IMG.test(decodeURIComponent(it.url)))) return; // ícones, logos, fotos, miniaturas
    const hash = createHash("sha256").update(d.buf).digest("hex");
    if (seenHash.has(hash)) { R.rejected.push({ url: it.url, motivo: "mesmo arquivo já guardado" }); return; }
    seenHash.add(hash);
    R.stats.documentos++;
    const { text, days: dl } = kind === "imagem" ? { text: "", days: [] as string[] } : await textOf(sn, d.buf);
    const stale = dl.length ? o.isStale(dl) : false;
    const official = dedicated(it.url) || dedicated(it.foundOn) || (!!c.official_url && siteOf(it.url) === siteOf(c.official_url));
    const ctx = `${it.text} ${decodeURIComponent(it.url)} ${pageTitle}`;
    const v = judge(text, ctx, id, { official, days, isStale: stale, kind });
    // edição passada vista em site sem o ano no endereço: precisa provar o ano
    const strict = past && !dedicated(it.url) && it.method !== "Internet Archive" && it.method !== "Common Crawl";
    let motivo = v.reject;
    if (!motivo && strict && !v.yearOk) motivo = "não prova ser desta edição (ano ausente)";
    // nem o site oficial dispensa a prova: o site cadastrado pode estar errado (caso cofen.gov.br × Simpósio Vascular Entre Nós, 29/12/2026)
    if (!motivo && !v.identity && !dedicated(it.url) && !dedicated(it.foundOn)) motivo = "não prova ser deste congresso (cidade, tema ou ano não bastam)";
    const doc: DocOut = { url: it.url, foundOn: it.foundOn, method: it.method, kind, ext, mime: d.mime || "", bytes: d.buf.byteLength, hash, score: v.score, type: v.type, completeness: v.completeness, evidence: v.evidence, title: (it.text || pageTitle || "").slice(0, 200), archiveUrl: it.cap?.raw || undefined, etag: (d as Doc).etag, lastModified: (d as Doc).lastModified, buf: d.buf };
    if (motivo) { R.rejected.push({ url: it.url, motivo }); return; }
    if (v.score >= 70) { R.accepted.push(doc); o.log?.(`✓ ${kind} nota ${v.score} · ${it.url}`); }
    else if (v.score >= 45) R.review.push(doc);
    else R.rejected.push({ url: it.url, motivo: `nota baixa (${v.score}): ${v.evidence.join(", ") || "sem evidências de programação"}` });
  }

  // ---------- leitura de página: extrai links, pistas e, se for a própria programação, guarda ----------
  async function visitPage(it: Item, html: string, finalUrl: string) {
    const title = decode(((html.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1] || "") + " " + ((html.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i) || [])[1] || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    const site = siteOf(finalUrl);
    // pista: nomes alternativos do congresso no título
    const alt = title.match(CONGRESS_NAME_RE)?.[1];
    if (alt && norm(alt) !== norm(c.name) && id.tokens.some((t) => norm(alt).includes(t))) aliases.add(cleanName(alt).slice(0, 80));
    const lines = htmlToLines(html);
    const parsed = parseProgram(lines.slice(0, 4000));
    const progPage = /programac|grade|cronograma|schedule|programme/.test(norm(`${title} ${finalUrl} ${it.text}`));
    if (progPage && parsed.items.length < 3 && !/em breve|sera divulgad|aguarde|coming soon/.test(norm(lines.join(" ").slice(0, 20000))) && (/__next|react|vue|angular|app-root|data-reactroot|iweventos|swapcard|even3|eventmobi|whova|cvent|sched\.com/i.test(html) || it.prio >= 85)) {
      if (!R.browser.some((x) => x.url === finalUrl) && R.browser.length < 6) R.browser.push({ url: finalUrl, why: "página de programação que monta o conteúdo no navegador" });
    }
    if (parsed.items.length >= 6 && (PROG_WORD.test(norm(`${title} ${finalUrl} ${it.text}`)) || parsed.items.length >= 15)) {
      await evaluate({ ...it, url: finalUrl }, { ok: true, buf: new TextEncoder().encode(html), mime: "text/html", url: finalUrl }, title);
    }
    for (const l of linksOf(html, finalUrl)) {
      let href = directDownload(l.href);
      if (it.cap?.source === "wayback" && !/web\.archive\.org/.test(href)) {
        // dentro de uma cópia arquivada: segue os links na mesma época
        const p = linkPriority(href, l.text, id, it.depth + 1);
        if (p >= 55 && (sameSiteOrDoc(href, siteOf(it.url)))) enqueue({ url: href, prio: p, depth: it.depth + 1, foundOn: it.url, text: l.text, method: "Internet Archive", cap: { url: href, ts: it.cap.ts, mime: "", length: 0, raw: waybackNear(it.cap.ts, href), source: "wayback" } });
        continue;
      }
      const h = hostOf(href);
      if (!h || SOCIAL.test(h)) continue;
      const p = linkPriority(href, l.text, id, it.depth + 1);
      if (sameSiteOrDoc(href, site)) { if (p >= 20) enqueue({ url: href, prio: p, depth: it.depth + 1, foundOn: finalUrl, text: l.text, method: it.method }); continue; }
      // site externo: congresso desta edição (expansão progressiva) ou outro congresso (descoberta)
      const ext = norm(`${l.text} ${h}`);
      const looksThis = dedicated(href) || (id.tokens.some((t) => t.length >= 4 && ext.includes(t)) && ext.includes(String(id.year)));
      if (looksThis) { hosts.add(h); enqueue({ url: href, prio: Math.max(p, 78), depth: 0, foundOn: finalUrl, text: l.text, method: "site descoberto na investigação" }); }
      else if (/congresso|simposio|jornada|encontro|summit|forum/.test(ext) && /20[12]\d/.test(ext) && R.discovered.length < 30 && !AGGREGATOR.test(href)) R.discovered.push({ name: l.text.slice(0, 160), url: href, why: `citado em ${hostOf(finalUrl)}` });
    }
  }

  // ---------- executa a fila ----------
  async function drain(label: string, untilPrio = 0) {
    const t = Date.now(); let found = R.accepted.length;
    while (frontier.length && time() && pages < maxPages) {
      frontier.sort((a, b) => b.prio - a.prio);
      const it = frontier.shift()!;
      if (it.prio < untilPrio) break;
      if (best() >= 85 && it.prio < 80) break; // já tem uma programação forte: não gasta orçamento à toa
      const key = (it.cap?.raw || it.url).replace(/\/$/, "");
      if (seenUrl.has(key)) continue;
      seenUrl.add(key);
      const site = siteOf(it.url);
      const n = pagesPerSite.get(site) || 0;
      if (n >= 18 && !FILE_EXT.test(it.url)) continue;
      pagesPerSite.set(site, n + 1);
      if (FLIPBOOK.test(it.url)) { if (!R.browser.some((x) => x.url === it.url)) R.browser.push({ url: it.url, why: "revista digital (flipbook)" }); R.rejected.push({ url: it.url, motivo: "revista digital: vai para o robô de navegador" }); continue; }
      pages++; R.stats.paginas++;
      if (R.visited.length < 250) R.visited.push(it.cap?.raw || it.url);
      let d: any;
      if (it.cap?.source === "commoncrawl") { const r = await commonCrawlFetch(it.cap); d = { ...r, url: it.url, ok: r.ok && !r.truncated }; if (r.truncated) { R.rejected.push({ url: it.url, motivo: "cópia do Common Crawl incompleta" }); continue; } }
      else {
        const et = o.etags?.get(it.url);
        d = await fetchDoc(it.cap?.raw || it.url, { timeout: 35000, etag: et?.etag, lastModified: et?.lastModified, skipRobots: !!it.cap });
        if (d.notModified) { R.rejected.push({ url: it.url, motivo: "sem mudança desde a última captura" }); continue; }
      }
      if (!d.ok || !d.buf) { R.rejected.push({ url: it.url, motivo: `não abriu (${d.error || d.status || "falha"})` }); continue; }
      const sn = sniff(d.buf, d.mime || "", it.url);
      if (sn === "html") { if (!it.site) sitesExplored.add(siteOf(d.url || it.url)); await visitPage(it, new TextDecoder().decode(d.buf), it.cap ? it.url : d.url || it.url); }
      else await evaluate(it, d);
    }
    R.strategies.push({ nome: label, status: R.accepted.length > found ? "achou" : "nada", achados: R.accepted.length - found, ms: Date.now() - t });
  }

  const seedSite = async (u: string, method: string, prio: number) => {
    if (!u || SOCIAL.test(u)) return;
    hosts.add(hostOf(u));
    enqueue({ url: directDownload(u), prio, depth: 0, foundOn: u, text: "", method });
    // mapa do site: páginas e arquivos que nem aparecem no menu
    if (!AGGREGATOR.test(u) && time()) {
      try {
        const origin = new URL(u).origin;
        if (sitesExplored.has(origin)) return;
        sitesExplored.add(origin);
        const locs = await sitemapUrls(origin);
        let added = 0;
        for (const loc of locs) {
          const p = linkPriority(loc, "", id, 1);
          if (p >= 60) { enqueue({ url: loc, prio: p - 2, depth: 1, foundOn: `${origin} (mapa do site)`, text: "", method: "mapa do site" }); added++; }
        }
        if (locs.length) R.queries.push(`mapa do site ${hostOf(origin)}: ${locs.length} endereços, ${added} promissores`);
      } catch {}
    }
  };

  // 1) fontes diretas: programação já apontada, site oficial, página do evento e as fontes de onde o congresso veio
  const t1 = Date.now();
  if (c.program_url && !AGGREGATOR.test(c.program_url)) await seedSite(c.program_url, "endereço de programação conhecido", 100);
  if (c.official_url) await seedSite(c.official_url, "site oficial", 92);
  if (c.ticket_url) await seedSite(c.ticket_url, AGGREGATOR.test(c.ticket_url) ? "fonte secundária" : "página do evento", AGGREGATOR.test(c.ticket_url) ? 60 : 85);
  for (const og of (c.raw?.origins || []) as { s: string; u?: string }[]) if (og.u && og.u !== c.ticket_url) enqueue({ url: og.u, prio: 58, depth: 0, foundOn: og.u, text: og.s, method: "fonte secundária" });
  R.strategies.push({ nome: "fontes diretas e mapas do site", status: "ok", achados: 0, ms: Date.now() - t1 });
  await drain("site oficial e páginas do evento");

  // 2) Internet Archive: lista completa do que foi guardado dos sites da edição, perto da data
  if ((!R.accepted.length || past) && time() && best() < 85) {
    const t = Date.now();
    const from = new Date(Date.parse(c.start_date || today) - 420 * 86400000), to = new Date(Date.parse(c.end_date || c.start_date || today) + 120 * 86400000);
    const hostsNow = [...hosts].filter((h) => h && !/sympla|even3|doity|google|bvsalud|usebip|web\.archive/.test(h)).slice(0, 4);
    let n = 0;
    for (const h of hostsNow) {
      if (!time()) break;
      const docs = await waybackList(h, from, to, "docs", 600);
      const pagesL = await waybackList(h, from, to, "pages", 300);
      R.queries.push(`Internet Archive ${h}: ${docs.length} arquivos e ${pagesL.length} páginas no período`);
      for (const cap of [...docs, ...pagesL]) {
        const p = linkPriority(cap.url, "", id, 1);
        if (p >= 50) { enqueue({ url: cap.url, prio: p, depth: 1, foundOn: `Internet Archive (${cap.ts.slice(0, 8)})`, text: "", method: "Internet Archive", ts: cap.ts, cap }); n++; }
      }
    }
    R.strategies.push({ nome: "Internet Archive (índice completo)", status: n ? "candidatos" : "nada", achados: 0, ms: Date.now() - t, nota: `${n} candidatos` });
    await drain("cópias do Internet Archive");
  }

  // 3) Common Crawl: outra coleção histórica, complementar
  if (!R.accepted.length && past && time()) {
    const t = Date.now();
    const from = new Date(Date.parse(c.start_date || today) - 420 * 86400000), to = new Date(Date.parse(c.end_date || c.start_date || today) + 180 * 86400000);
    let n = 0;
    for (const h of [...hosts].filter((h) => h && !/sympla|even3|google|bvsalud|usebip/.test(h)).slice(0, 3)) {
      if (!time()) break;
      const caps = await commonCrawlList(h, from, to, 3);
      R.queries.push(`Common Crawl ${h}: ${caps.length} capturas`);
      for (const cap of caps) { const p = linkPriority(cap.url, "", id, 1); if (p >= 50) { enqueue({ url: cap.url, prio: p, depth: 1, foundOn: `Common Crawl (${cap.ts.slice(0, 8)})`, text: "", method: "Common Crawl", cap }); n++; } }
    }
    R.strategies.push({ nome: "Common Crawl", status: n ? "candidatos" : "nada", achados: 0, ms: Date.now() - t, nota: `${n} candidatos` });
    await drain("cópias do Common Crawl");
  }

  // 4) Busca web (Brave) com consultas progressivas — só se houver chave
  if (!R.accepted.length && time()) {
    const key = await braveKey();
    if (!key) R.strategies.push({ nome: "busca web", status: "desligada (sem chave)", achados: 0, ms: 0 });
    else {
      const t = Date.now();
      const qs = buildQueries(id, c.name, { hosts: [...hosts].slice(0, 2), aliases: [...aliases] }).slice(0, o.webQueries ?? 4);
      const lists: any[] = [];
      for (const q of qs) { if (!time()) break; R.queries.push(`web: ${q}`); R.stats.consultas_web++; lists.push(await braveSearch(q, key)); }
      for (const f of rrf(lists).slice(0, 12)) {
        const h = f.hits[0];
        const p = Math.max(linkPriority(f.url, `${h.title} ${h.snippet}`, id, 0), Math.round(f.score * 3000));
        if (p >= 40) enqueue({ url: directDownload(f.url), prio: Math.min(98, p), depth: 0, foundOn: `busca web: ${h.query}`, text: h.title, method: "busca web" });
      }
      await drain("resultados da busca web");
      R.strategies.push({ nome: "busca web (Brave + RRF)", status: R.accepted.length ? "achou" : "nada", achados: 0, ms: Date.now() - t });
    }
  }

  // 5) expansão progressiva: sites novos descobertos no caminho ganham mapa do site e mais uma rodada
  if (!R.accepted.length && time() && frontier.length) await drain("pistas descobertas no caminho");

  R.result = R.accepted.length ? "encontrada" : R.review.length ? "revisar" : "nao_localizada";
  R.stats.ms = Date.now() - t0;
  R.accepted.sort((a, b) => b.score - a.score);
  if (R.review.length > 5) R.review = R.review.sort((a, b) => b.score - a.score).slice(0, 5);
  if (R.rejected.length > 120) R.rejected = R.rejected.slice(0, 120);
  return R;
}

/** Guarda na pasta os documentos aceitos (e os "a conferir") e registra a investigação. */
export async function persistInvestigation(c: Cong, area: string, R: InvestigationResult): Promise<number> {
  let saved = 0;
  for (const d of [...R.accepted, ...R.review]) {
    if (!d.buf) continue;
    const { data: other } = await supa().from("ls_program_files").select("congress_id").eq("hash", d.hash).limit(1);
    if (other && other.length) continue; // o mesmo arquivo já está em algum congresso
    const path = `${area}/${slug(c.name).slice(0, 70) || "congresso"}-${c.id.slice(0, 8)}/${(c.start_date || "sem-data").slice(0, 10)}-${d.hash.slice(0, 10)}.${d.ext}`;
    try {
      const up = await gw1({ action: "upload_url", payload: { path } });
      const put = await fetch(up.signedUrl, { method: "PUT", headers: { "content-type": d.mime || "application/octet-stream", "x-upsert": "true" }, body: d.buf as any });
      if (!put.ok) continue;
      await gw1({ action: "insert", table: "ls_program_files", payload: {
        congress_id: c.id, area, source_url: d.url, found_on: d.foundOn, storage_path: path, public_url: up.publicUrl, kind: d.kind, mime: d.mime, bytes: d.bytes, hash: d.hash,
        title: d.title || null, status: d.score >= 70 ? "aprovado" : "revisar", score: d.score, doc_type: d.type, completeness: d.completeness, evidence: d.evidence, method: d.method, archive_url: d.archiveUrl || null, etag: d.etag || null, last_modified: d.lastModified || null,
      } });
      saved++;
    } catch {}
  }
  const strip = (l: DocOut[]) => l.map(({ buf, ...x }) => x);
  await gw1({ action: "insert", table: "ls_investigations", payload: {
    congress_id: c.id, area, engine: "v2", finished_at: new Date().toISOString(), result: R.result, strategies: R.strategies, queries: R.queries, visited: R.visited.slice(0, 120),
    candidates: strip([...R.accepted, ...R.review]), rejected: R.rejected.slice(0, 80), accepted: strip(R.accepted), stats: { ...R.stats, descobertos: R.discovered.slice(0, 30), navegador: R.browser },
  } }).catch(() => {});
  return saved;
}
