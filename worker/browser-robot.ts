// Robô de navegador (Chromium sem tela). Independente da infraestrutura: roda no GitHub Actions hoje e
// em qualquer servidor amanhã (só precisa de Node, Chromium e a credencial LS_TOKEN ou LS_SECRET).
// Faz o que a leitura simples não consegue: clica em abas de dias/salas, escuta os dados que a página
// carrega por trás (JSON, PDFs), monta revistas digitais (flipbook) e gera PDF de páginas de programação.
import { createHash } from "node:crypto";
import { chromium, type Page, type Response } from "playwright-core";
import { readAll, supa } from "../lib/supa";
import { identityOf, judge } from "../lib/crawler/hunt/classify";
import { textOf } from "../lib/crawler/hunt/extract";
import { persistInvestigation, type DocOut, type InvestigationResult } from "../lib/crawler/hunt/investigate";
import { staleProgram } from "../lib/crawler/run";
import { parseProgram } from "../lib/crawler/program";
import { withArea } from "../lib/crawler/areas";
import { todayBR } from "../lib/crawler/dates";

const MAX_TARGETS = Number(process.env.MAX_TARGETS || 30);
const AGENDA_KEYS = /session|sessao|speaker|palestr|agenda|program|grade|atividad|schedule|lecture|room|sala|track/i;
const CLICK_TEXT = /^(dia|day)\s*\d|^\d{1,2}\s*(de\s*)?(jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez)|^(quarta|quinta|sexta|s[aá]bado|domingo|segunda|ter[cç]a)|programa[cç][aã]o|^grade|ver mais|ver programa|expandir|carregar mais|load more|show more|todas as atividades/i;

type Target = { c: any; area: string; urls: { url: string; why: string }[] };

async function targets(): Promise<Target[]> {
  // modo de teste: TARGET_URLS="id|url,id|url"
  if (process.env.TARGET_URLS) {
    const pairs = process.env.TARGET_URLS.split(",").map((x) => x.split("|"));
    const { data: cs } = await supa().from("ls_congresses").select("id,area,name,start_date,end_date,official_url,ticket_url,program_url,raw").in("id", pairs.map((p) => p[0]));
    return (cs || []).map((c: any) => ({ c, area: c.area, urls: pairs.filter((p) => p[0] === c.id).map((p) => ({ url: p[1], why: "teste" })) }));
  }
  const since = new Date(Date.now() - 20 * 86400000).toISOString();
  const { data: inv } = await supa().from("ls_investigations").select("congress_id,area,stats,started_at").gte("started_at", since).order("started_at", { ascending: false }).limit(800);
  const want = new Map<string, { area: string; urls: { url: string; why: string }[] }>();
  for (const x of inv || []) {
    const nav = (x.stats?.navegador || []) as { url: string; why: string }[];
    if (!nav.length || want.has(x.congress_id)) continue;
    want.set(x.congress_id, { area: x.area, urls: nav });
  }
  const files = await readAll<any>("ls_program_files", "congress_id,status");
  const ok = new Set(files.filter((f) => f.status !== "revisar").map((f) => f.congress_id));
  // também: congressos futuros com site oficial e sem programação (sites modernos que montam tudo no navegador)
  const today = todayBR();
  const fut = await readAll<any>("ls_congresses", "id,area,official_url,end_date,start_date,status", (q) => q.neq("status", "descartado").gte("start_date", today));
  for (const c of fut) if (c.official_url && !ok.has(c.id) && !want.has(c.id) && !/instagram|facebook|sympla/.test(c.official_url)) want.set(c.id, { area: c.area, urls: [{ url: c.official_url, why: "site oficial sem programação lida" }] });
  const ids = [...want.keys()].filter((id) => !ok.has(id)).slice(0, MAX_TARGETS);
  if (!ids.length) return [];
  const { data: cs } = await supa().from("ls_congresses").select("id,area,name,start_date,end_date,official_url,ticket_url,program_url,raw").in("id", ids);
  return (cs || []).map((c: any) => ({ c, area: c.area, urls: want.get(c.id)!.urls }));
}

async function flipbookPdf(page: Page, url: string): Promise<Uint8Array | null> {
  // Revista digital: abre no navegador, folheia página a página e junta as imagens que o próprio site carrega
  const imgs: string[] = [];
  const onResp = (r: Response) => {
    const u = r.url();
    if (r.status() === 200 && /\.(webp|jpe?g|png)(\?|$)/i.test(u) && /\/files\/(large|page|mobile|shot)\/|\/page[_-]?\d+|\/pages?\/\d+/i.test(u) && !imgs.includes(u)) imgs.push(u);
  };
  page.on("response", onResp);
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(5000);
  let still = 0, last = 0;
  for (let i = 0; i < 90 && still < 4; i++) {
    await page.keyboard.press("ArrowRight").catch(() => {});
    await page.locator("[class*=next], [aria-label*=ext], [title*=ext], [title*=róxima]").first().click({ timeout: 800 }).catch(() => {});
    await page.waitForTimeout(700);
    still = imgs.length === last ? still + 1 : 0; last = imgs.length;
  }
  page.off("response", onResp);
  if (imgs.length < 2) return null;
  const order = (u: string) => Number((u.match(/(\d+)\.(?:webp|jpe?g|png)/i) || [])[1] || 0);
  const list = [...new Set(imgs)].sort((a, b) => order(a) - order(b)).slice(0, 120);
  await page.setContent(`<html><body style="margin:0">${list.map((s) => `<img src="${s}" style="width:100%;display:block;page-break-after:always">`).join("")}</body></html>`, { waitUntil: "networkidle", timeout: 120000 }).catch(() => {});
  return await page.pdf({ format: "A4", printBackground: true }).catch(() => null);
}

async function explore(page: Page, url: string): Promise<{ files: { url: string; buf: Uint8Array; mime: string; via: string }[]; text: string; title: string; pdf?: Uint8Array; html: string }> {
  const files: { url: string; buf: Uint8Array; mime: string; via: string }[] = [];
  const onResp = async (r: Response) => {
    try {
      const ct = (r.headers()["content-type"] || "").toLowerCase();
      const u = r.url();
      if (r.status() !== 200 || files.length > 12) return;
      if (/application\/pdf/.test(ct) || /\.pdf($|\?)/i.test(u)) { const b = await r.body(); if (b.length > 5000) files.push({ url: u, buf: new Uint8Array(b), mime: "application/pdf", via: "arquivo carregado pela página" }); }
      else if (/json/.test(ct)) { const b = await r.body(); if (b.length > 3000 && AGENDA_KEYS.test(b.subarray(0, 20000).toString("utf8"))) files.push({ url: u, buf: new Uint8Array(b), mime: "application/json", via: "dados da programação (rede)" }); }
    } catch {}
  };
  page.on("response", onResp);
  page.on("download", async (d) => { try { const p = await d.path(); if (p) { const fs = await import("node:fs"); files.push({ url: d.url(), buf: new Uint8Array(fs.readFileSync(p)), mime: "application/octet-stream", via: "download" }); } } catch {} });
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(3500);
  // clica em abas/dias/“ver mais” (limitado), esperando o conteúdo mudar
  const seen = new Set<string>();
  for (let round = 0; round < 3; round++) {
    const handles = await page.$$("button, [role=tab], a, li, span, div[onclick]");
    let clicks = 0;
    for (const h of handles) {
      if (clicks >= 10) break;
      const t = ((await h.innerText().catch(() => "")) || "").trim();
      if (!t || t.length > 40 || !CLICK_TEXT.test(t) || seen.has(t)) continue;
      const href = (await h.getAttribute("href").catch(() => null)) || "";
      if (href && !href.startsWith("#") && !href.startsWith("javascript")) continue; // não sai da página
      seen.add(t);
      await h.click({ timeout: 2500 }).catch(() => {});
      await page.waitForTimeout(1300);
      clicks++;
    }
    if (!clicks) break;
  }
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight)).catch(() => {});
  await page.waitForTimeout(1200);
  const text = await page.evaluate(() => document.body?.innerText || "").catch(() => "");
  const title = await page.title().catch(() => "");
  const html = await page.content().catch(() => "");
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  let pdf: Uint8Array | undefined;
  if (parseProgram(lines).items.length >= 6) pdf = (await page.pdf({ format: "A4", printBackground: true }).catch(() => null)) || undefined;
  page.off("response", onResp);
  return { files, text, title, pdf, html };
}

(async () => {
  const list = await targets();
  const dry = !!process.env.DRY_RUN;
  console.log(`Robô de navegador · ${list.length} congressos para abrir`);
  const browser = await chromium.launch({ args: ["--no-sandbox"] });
  let total = 0;
  for (const t of list) {
    const c = t.c;
    const id = identityOf(c.name, c.start_date);
    const days = c.start_date && c.end_date ? Math.round((Date.parse(c.end_date) - Date.parse(c.start_date)) / 86400000) + 1 : undefined;
    const R: InvestigationResult = { result: "nao_localizada", accepted: [], review: [], rejected: [], discovered: [], browser: [], strategies: [], queries: [], visited: [], stats: { paginas: 0, documentos: 0, ms: 0, consultas_web: 0 } };
    const t0 = Date.now();
    const ctx = await browser.newContext({ userAgent: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 LonSearch/1.0", locale: "pt-BR", acceptDownloads: true });
    const page = await ctx.newPage();
    const seenHash = new Set<string>();
    const consider = async (buf: Uint8Array, kind: DocOut["kind"], ext: string, mime: string, url: string, via: string, generated: boolean, pageText = "", title = "", judgeAs?: string) => {
      const hash = createHash("sha256").update(buf).digest("hex");
      if (seenHash.has(hash)) return;
      seenHash.add(hash);
      const tx = judgeAs === "imagem" ? "" : pageText || (await textOf(ext === "json" ? "json" : ext, buf)).text;
      const dl = parseProgram(tx.split("\n")).days;
      const v = judge(tx, `${title} ${url} ${via}`, id, { official: true, days, isStale: dl.length ? staleProgram(dl, c.start_date, c.end_date) : false, kind: judgeAs || kind });
      const doc: DocOut = { url, foundOn: url, method: generated ? "robô de navegador (PDF gerado)" : `robô de navegador · ${via}`, kind, ext, mime, bytes: buf.byteLength, hash, score: v.score, type: v.type, completeness: v.completeness, evidence: v.evidence, title: (title || via).slice(0, 200), buf };
      if (v.reject) R.rejected.push({ url, motivo: v.reject });
      else if (!v.identity) R.rejected.push({ url, motivo: "não prova ser deste congresso (cidade, tema ou ano não bastam)" });
      else if (v.score >= 70) R.accepted.push(doc);
      else if (v.score >= 45) R.review.push(doc);
      else R.rejected.push({ url, motivo: `nota baixa (${v.score})` });
    };
    for (const u of t.urls.slice(0, 3)) {
      R.visited.push(u.url); R.stats.paginas++;
      try {
        if (/(fliphtml5|issuu|calameo|flipsnack|heyzine|yumpu|anyflip)\./.test(u.url)) {
          const pdf = await flipbookPdf(page, u.url);
          // revista em imagens: sem texto para conferir, a nota vem do contexto (página de programação do congresso) → fica "a conferir"
          if (pdf) await consider(pdf, "pdf", "pdf", "application/pdf", u.url, "revista digital montada em PDF", true, "", `Programação ${c.name} ${id.year}`, "imagem");
          continue;
        }
        const ex = await explore(page, u.url);
        if (/security verification|verify you are human|checking your browser|cf-chl|attention required/i.test(ex.text.slice(0, 2000))) { R.rejected.push({ url: u.url, motivo: "site com verificação anti-robô (não contornamos)" }); continue; }
        for (const f of ex.files) await consider(f.buf, f.mime.includes("json") ? "dados" : "pdf", f.mime.includes("json") ? "json" : "pdf", f.mime, f.url, f.via, false);
        if (ex.pdf) await consider(ex.pdf, "pdf", "pdf", "application/pdf", u.url, "página de programação impressa em PDF", true, ex.text, ex.title);
      } catch (e: any) { R.rejected.push({ url: u.url, motivo: `navegador falhou: ${e?.message || e}` }); }
    }
    await ctx.close();
    R.result = R.accepted.length ? "encontrada" : R.review.length ? "revisar" : "nao_localizada";
    R.stats.ms = Date.now() - t0;
    R.strategies.push({ nome: "robô de navegador", status: R.accepted.length ? "achou" : "nada", achados: R.accepted.length, ms: R.stats.ms });
    // PDF gerado leva a marca "gerado pelo robô"
    if (dry) { console.log(R.accepted.map((a) => `  ✓ ${a.score} ${a.kind} ${a.method} ${a.url} | ${a.evidence.join(", ")}`).join("\n"), R.review.map((a) => `  ? ${a.score} ${a.url}`).join("\n"), R.rejected.slice(0, 5)); }
    const saved = dry ? 0 : await withArea(t.area as any, () => persistInvestigation(c, t.area, R));
    if (saved) {
      total += saved;
      for (const d of R.accepted.filter((x) => /PDF gerado/.test(x.method))) await supa().from("ls_program_files").select("id").eq("hash", d.hash).then(async ({ data }) => {
        const { gw1 } = await import("../lib/gateway");
        for (const r of data || []) await gw1({ action: "update", table: "ls_program_files", payload: { id: r.id, generated: true } }).catch(() => {});
      });
    }
    console.log(`${R.result.padEnd(14)} ${Math.round(R.stats.ms / 1000)}s · ${c.name}${R.accepted[0] ? ` → nota ${R.accepted[0].score} · ${R.accepted[0].method}` : ""}`);
  }
  await browser.close();
  console.log(`FIM · ${total} arquivos guardados`);
})();
