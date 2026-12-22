// Recuperação histórica: Internet Archive (índice CDX completo) e Common Crawl (índice + trecho do WARC).
import { gunzipSync } from "node:zlib";
import { fetchDoc, netLeft } from "./net";

export type Capture = { url: string; ts: string; mime: string; length: number; raw: string; source: "wayback" | "commoncrawl"; cc?: { filename: string; offset: number; length: number } };

const ymd = (d: Date) => d.toISOString().slice(0, 10).replace(/-/g, "");

/** Lista o que o Internet Archive guardou de um domínio (ou prefixo) num período. */
export async function waybackList(prefix: string, from: Date, to: Date, kind: "docs" | "pages" | "all" = "all", limit = 800): Promise<Capture[]> {
  const q = new URLSearchParams({ url: prefix.replace(/^https?:\/\//, "").replace(/\/?$/, "/*"), from: ymd(from), to: ymd(to), output: "json", collapse: "urlkey", fl: "timestamp,original,mimetype,length,statuscode", limit: String(limit) });
  q.append("filter", "statuscode:200");
  if (kind === "docs") q.append("filter", "mimetype:(application/pdf|application/msword|application/vnd.*|image/jpeg|image/png)");
  if (kind === "pages") { q.append("filter", "mimetype:text/html"); q.append("filter", "original:.*(program|grade|cronograma|agenda|schedule|evento|congresso|edic).*"); }
  const r = await fetchDoc(`https://web.archive.org/cdx/search/cdx?${q}`, { timeout: 45000, max: 8_000_000, skipRobots: true });
  if (!r.ok || !r.buf) return [];
  try {
    const rows = JSON.parse(new TextDecoder().decode(r.buf)) as string[][];
    return rows.slice(1).map(([ts, url, mime, len]) => ({ url, ts, mime, length: Number(len) || 0, raw: `https://web.archive.org/web/${ts}id_/${url}`, source: "wayback" as const }));
  } catch { return []; }
}

/** Cópias de UMA página ao longo do tempo (uma por mês), para reler agendas antigas. */
export async function waybackSnapshots(url: string, from: Date, to: Date, limit = 60): Promise<Capture[]> {
  const q = new URLSearchParams({ url: url.replace(/^https?:\/\//, ""), from: ymd(from), to: ymd(to), output: "json", collapse: "timestamp:6", fl: "timestamp,original,mimetype,length", limit: String(limit) });
  q.append("filter", "statuscode:200");
  const r = await fetchDoc(`https://web.archive.org/cdx/search/cdx?${q}`, { timeout: 45000, max: 4_000_000, skipRobots: true });
  if (!r.ok || !r.buf) return [];
  try {
    const rows = JSON.parse(new TextDecoder().decode(r.buf)) as string[][];
    return rows.slice(1).map(([ts, u, mime, len]) => ({ url: u, ts, mime, length: Number(len) || 0, raw: `https://web.archive.org/web/${ts}id_/${u}`, source: "wayback" as const }));
  } catch { return []; }
}

/** Endereço de um link citado numa página arquivada, servido pelo Internet Archive perto da mesma data. */
export const waybackNear = (ts: string, url: string) => `https://web.archive.org/web/${ts}id_/${url}`;

// ---------- Common Crawl ----------
let collinfo: Promise<{ id: string; from: number; to: number; api: string }[]> | null = null;
function crawls() {
  if (!collinfo) collinfo = (async () => {
    const r = await fetchDoc("https://index.commoncrawl.org/collinfo.json", { timeout: 30000, max: 2_000_000, skipRobots: true });
    if (!r.ok || !r.buf) return [];
    try {
      const list = JSON.parse(new TextDecoder().decode(r.buf)) as any[];
      return list.map((c) => ({ id: c.id, from: Date.parse(c.from || c["from"] || 0), to: Date.parse(c.to || 0), api: c["cdx-api"] })).filter((c) => c.api);
    } catch { return []; }
  })();
  return collinfo;
}

/** Procura no Common Crawl capturas de um domínio no período (PDFs e páginas de programação). */
export async function commonCrawlList(host: string, from: Date, to: Date, maxCrawls = 3): Promise<Capture[]> {
  const cs = (await crawls()).filter((c) => c.to >= from.getTime() && c.from <= to.getTime()).slice(0, maxCrawls);
  const out: Capture[] = [];
  for (const c of cs) {
    const q = new URLSearchParams({ url: `${host}/*`, output: "json", limit: "400" });
    const r = await fetchDoc(`${c.api}?${q}`, { timeout: 45000, max: 8_000_000, skipRobots: true });
    if (!r.ok || !r.buf) continue;
    for (const line of new TextDecoder().decode(r.buf).split("\n")) {
      if (!line.trim()) continue;
      try {
        const j = JSON.parse(line);
        if (j.status !== "200") continue;
        const mime = j.mime || j["mime-detected"] || "";
        if (!(/pdf|msword|officedocument/.test(mime) || /program|grade|cronograma|agenda/i.test(j.url))) continue;
        out.push({ url: j.url, ts: j.timestamp, mime, length: Number(j.length) || 0, raw: "", source: "commoncrawl", cc: { filename: j.filename, offset: Number(j.offset), length: Number(j.length) } });
      } catch {}
    }
  }
  return out;
}

/** Busca só o pedaço do arquivo WARC que contém a resposta guardada (pedido por intervalo de bytes). */
export async function commonCrawlFetch(cap: Capture): Promise<{ ok: boolean; buf?: Uint8Array; mime?: string; truncated?: boolean }> {
  if (!cap.cc) return { ok: false };
  const end = cap.cc.offset + cap.cc.length - 1;
  const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), Math.min(45000, Math.max(1, netLeft())));
  try {
    const r = await fetch(`https://data.commoncrawl.org/${cap.cc.filename}`, { headers: { range: `bytes=${cap.cc.offset}-${end}` }, signal: ctrl.signal });
    if (r.status !== 206 && r.status !== 200) return { ok: false };
    const rec = gunzipSync(Buffer.from(await r.arrayBuffer()));
    // WARC: cabeçalhos do registro \r\n\r\n cabeçalhos HTTP \r\n\r\n corpo
    const a = rec.indexOf("\r\n\r\n"); const b = rec.indexOf("\r\n\r\n", a + 4);
    if (a < 0 || b < 0) return { ok: false };
    const warcHead = rec.subarray(0, a).toString("latin1");
    const httpHead = rec.subarray(a + 4, b).toString("latin1");
    const mime = (httpHead.match(/content-type:\s*([^;\r\n]+)/i) || [])[1]?.trim().toLowerCase();
    return { ok: true, buf: new Uint8Array(rec.subarray(b + 4)), mime, truncated: /WARC-Truncated/i.test(warcHead) };
  } catch { return { ok: false }; } finally { clearTimeout(timer); }
}
