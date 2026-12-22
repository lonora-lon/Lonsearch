// Rede do caçador de programações: só HTTP(S) público, ritmo por site, robots.txt e revalidação condicional.
import { lookup } from "node:dns/promises";
import { AsyncLocalStorage } from "node:async_hooks";
import { stats } from "../http";

/** Prazo da execução em andamento: nenhum acesso começa nem continua depois dele (o servidor corta em 300 s).
 *  Fica no contexto assíncrono, então duas áreas rodando juntas não misturam os prazos. */
const netCtx = new AsyncLocalStorage<{ deadline: number }>();
export const withNetDeadline = <T>(deadline: number, fn: () => Promise<T>): Promise<T> => netCtx.run({ deadline }, fn);
export const netLeft = () => { const c = netCtx.getStore(); return c ? c.deadline - Date.now() : Infinity; };

const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 LonSearch/1.0";
export const MAX_BYTES = 40_000_000;

export type Doc = { ok: boolean; status: number; url: string; mime: string; buf?: Uint8Array; etag?: string; lastModified?: string; notModified?: boolean; error?: string };

// ---------- proteção contra endereços internos (SSRF) ----------
const PRIVATE_V4 = [/^10\./, /^127\./, /^0\./, /^169\.254\./, /^192\.168\./, /^172\.(1[6-9]|2\d|3[01])\./, /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./];
const v4ok = (ip: string) => !PRIVATE_V4.some((r) => r.test(ip)) && !/^(22[4-9]|2[3-5]\d)\./.test(ip); // sem rede interna nem multicast
const ipOk = (ip: string) => {
  if (!ip.includes(":")) return v4ok(ip);
  const m = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i); // IPv4 dentro de IPv6
  if (m) return v4ok(m[1]);
  return !/^(::1?$|fc|fd|fe[89ab]|ff|::ffff:)/i.test(ip);
};
const hostChecked = new Map<string, boolean>();
/** fetch que segue redirecionamentos um a um e recusa qualquer salto para endereço interno (SSRF). */
export async function safeFetch(u: string, init: RequestInit = {}, hops = 6): Promise<{ res: Response; url: string } | null> {
  let url = u;
  for (let i = 0; i <= hops; i++) {
    if (!(await safeUrl(url))) return null;
    const res = await fetch(url, { ...init, redirect: "manual" });
    const loc = res.status >= 300 && res.status < 400 ? res.headers.get("location") : null;
    if (!loc) return { res, url };
    res.body?.cancel().catch(() => {});
    url = new URL(loc, url).toString();
  }
  return null;
}
export async function safeUrl(u: string): Promise<boolean> {
  let url: URL;
  try { url = new URL(u); } catch { return false; }
  if (!/^https?:$/.test(url.protocol)) return false;
  const h = url.hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || h === "metadata.google.internal") return false;
  if (hostChecked.has(h)) return hostChecked.get(h)!;
  let ok = false;
  try { const addrs = await lookup(h, { all: true }); ok = addrs.length > 0 && addrs.every((a) => ipOk(a.address)); } catch { ok = false; }
  hostChecked.set(h, ok);
  return ok;
}

// ---------- ritmo por site (no máx. 2 ao mesmo tempo e 350 ms entre pedidos) ----------
const slots = new Map<string, { busy: number; last: number }>();
async function acquire(host: string) {
  for (;;) {
    if (netLeft() < 1000) return false;
    const s = slots.get(host) || { busy: 0, last: 0 };
    if (s.busy < 2 && Date.now() - s.last >= 350) { s.busy++; s.last = Date.now(); slots.set(host, s); return true; }
    await new Promise((r) => setTimeout(r, 120));
  }
}
const release = (host: string) => { const s = slots.get(host); if (s) s.busy = Math.max(0, s.busy - 1); };

// ---------- robots.txt (regras para todos os robôs) + mapas do site declarados ----------
const robots = new Map<string, Promise<{ disallow: string[]; allow: string[]; sitemaps: string[] }>>();
export function robotsOf(origin: string) {
  if (!robots.has(origin)) {
    robots.set(origin, (async () => {
      const r = await rawGet(`${origin}/robots.txt`, { timeout: 8000, max: 300_000 });
      const out = { disallow: [] as string[], allow: [] as string[], sitemaps: [] as string[] };
      if (!r.ok || !r.buf || /html/.test(r.mime)) return out;
      let applies = false;
      for (const line of new TextDecoder().decode(r.buf).split(/\r?\n/)) {
        const [k, ...rest] = line.split(":"); const v = rest.join(":").trim(); const key = k.trim().toLowerCase();
        if (key === "user-agent") applies = v === "*" || /lonsearch/i.test(v);
        else if (key === "sitemap" && v) out.sitemaps.push(v);
        else if (applies && key === "disallow" && v) out.disallow.push(v);
        else if (applies && key === "allow" && v) out.allow.push(v);
      }
      return out;
    })());
  }
  return robots.get(origin)!;
}
export async function allowedByRobots(u: string): Promise<boolean> {
  try {
    const url = new URL(u);
    if (/web\.archive\.org|commoncrawl\.org|googleapis|google\.com|dropbox/.test(url.hostname)) return true;
    const r = await robotsOf(url.origin);
    const p = url.pathname + url.search;
    const match = (rules: string[]) => rules.filter((x) => p.startsWith(x.replace(/\*.*$/, ""))).reduce((m, x) => Math.max(m, x.length), -1);
    return match(r.allow) >= match(r.disallow);
  } catch { return false; }
}

async function rawGet(u: string, o: { timeout?: number; max?: number; headers?: Record<string, string> } = {}): Promise<Doc> {
  if (netLeft() < 1000) return { ok: false, status: 0, url: u, mime: "", error: "prazo da busca atingido" };
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.min(o.timeout ?? 30000, netLeft()));
  stats.requests++;
  try {
    const sf = await safeFetch(u, { signal: ctrl.signal, headers: { "user-agent": UA, accept: "*/*", "accept-language": "pt-BR,pt;q=0.9,en;q=0.8", ...(o.headers || {}) } });
    if (!sf) return { ok: false, status: 0, url: u, mime: "", error: "endereço bloqueado" };
    const r = sf.res;
    const mime = (r.headers.get("content-type") || "").split(";")[0].trim().toLowerCase();
    const base = { status: r.status, url: sf.url, mime, etag: r.headers.get("etag") || undefined, lastModified: r.headers.get("last-modified") || undefined };
    if (r.status === 304) return { ok: false, notModified: true, ...base };
    if (!r.ok) { r.body?.cancel().catch(() => {}); return { ok: false, ...base }; }
    const len = Number(r.headers.get("content-length") || 0);
    const max = o.max ?? MAX_BYTES;
    if (len && len > max) { r.body?.cancel().catch(() => {}); return { ok: false, error: "arquivo grande demais", ...base }; }
    // leitura em partes com teto de tamanho
    const reader = r.body?.getReader();
    const parts: Uint8Array[] = []; let size = 0;
    if (reader) for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > max) { reader.cancel().catch(() => {}); return { ok: false, error: "arquivo grande demais", ...base }; } parts.push(value); }
    const buf = new Uint8Array(size); let off = 0; for (const p of parts) { buf.set(p, off); off += p.byteLength; }
    return { ok: true, buf, ...base };
  } catch (e: any) {
    return { ok: false, status: 0, url: u, mime: "", error: e?.name === "AbortError" ? "tempo esgotado" : String(e?.message || e) };
  } finally { clearTimeout(timer); }
}

/** GET seguro: endereço público, robots.txt, ritmo por site, teto de tamanho, revalidação condicional (ETag/Last-Modified). */
export async function fetchDoc(u: string, o: { timeout?: number; max?: number; etag?: string; lastModified?: string; skipRobots?: boolean } = {}): Promise<Doc> {
  if (!(await safeUrl(u))) return { ok: false, status: 0, url: u, mime: "", error: "endereço bloqueado" };
  if (!o.skipRobots && !(await allowedByRobots(u))) return { ok: false, status: 0, url: u, mime: "", error: "bloqueado pelo robots.txt" };
  const host = new URL(u).hostname;
  const headers: Record<string, string> = {};
  if (o.etag) headers["if-none-match"] = o.etag;
  if (o.lastModified) headers["if-modified-since"] = o.lastModified;
  if (!(await acquire(host))) return { ok: false, status: 0, url: u, mime: "", error: "prazo da busca atingido" };
  try {
    let r = await rawGet(u, { timeout: o.timeout, max: o.max, headers });
    if (!r.ok && !r.notModified && netLeft() > 6000 && (r.status === 0 || r.status === 429 || r.status >= 500)) {
      await new Promise((res) => setTimeout(res, r.status === 429 ? 4000 : 1500));
      r = await rawGet(u, { timeout: (o.timeout ?? 30000) * 1.4, max: o.max, headers });
    }
    if (r.ok && r.url !== u && !(await safeUrl(r.url))) return { ok: false, status: 0, url: r.url, mime: "", error: "redirecionado para endereço bloqueado" };
    return r;
  } finally { release(host); }
}

/** Tipo real pelo conteúdo (não pela extensão). */
export function sniff(buf: Uint8Array, mime: string, url: string): "pdf" | "docx" | "xlsx" | "pptx" | "doc" | "xls" | "png" | "jpg" | "webp" | "gif" | "html" | "json" | "csv" | null {
  const b = buf.subarray(0, 16);
  const s = String.fromCharCode(...b);
  if (s.startsWith("%PDF")) return "pdf";
  if (b[0] === 0x89 && s.slice(1, 4) === "PNG") return "png";
  if (b[0] === 0xff && b[1] === 0xd8) return "jpg";
  if (s.startsWith("GIF8")) return "gif";
  if (s.startsWith("RIFF") && s.slice(8, 12) === "WEBP") return "webp";
  if (b[0] === 0xd0 && b[1] === 0xcf && b[2] === 0x11 && b[3] === 0xe0) return /xls/i.test(url) || /excel/.test(mime) ? "xls" : "doc";
  if (s.startsWith("PK")) {
    const head = new TextDecoder("latin1").decode(buf.subarray(0, Math.min(buf.length, 200_000)));
    if (head.includes("word/")) return "docx";
    if (head.includes("xl/")) return "xlsx";
    if (head.includes("ppt/")) return "pptx";
    return /docx/i.test(url) ? "docx" : /xlsx/i.test(url) ? "xlsx" : /pptx/i.test(url) ? "pptx" : null;
  }
  const t = new TextDecoder().decode(buf.subarray(0, 600)).trimStart().toLowerCase();
  if (/^(<!doctype html|<html|<head|<body|<meta|<div|<script)/.test(t) || /html/.test(mime)) return "html";
  if ((t.startsWith("{") || t.startsWith("[")) && /json/.test(mime)) return "json";
  if (/csv/.test(mime) || /\.csv($|\?)/i.test(url)) return "csv";
  return null;
}

/** Links públicos de documentos compartilhados → endereço de download direto. */
export function directDownload(u: string): string {
  try {
    const url = new URL(u);
    const h = url.hostname;
    let m: RegExpMatchArray | null;
    if (/drive\.google\.com$/.test(h)) {
      if ((m = url.pathname.match(/\/file\/d\/([\w-]{10,})/))) return `https://drive.google.com/uc?export=download&id=${m[1]}`;
      const id = url.searchParams.get("id"); if (id && /open|uc/.test(url.pathname)) return `https://drive.google.com/uc?export=download&id=${id}`;
    }
    if (/docs\.google\.com$/.test(h)) {
      if ((m = url.pathname.match(/\/document\/d\/([\w-]{10,})/))) return `https://docs.google.com/document/d/${m[1]}/export?format=pdf`;
      if ((m = url.pathname.match(/\/spreadsheets\/d\/([\w-]{10,})/))) return `https://docs.google.com/spreadsheets/d/${m[1]}/export?format=xlsx`;
      if ((m = url.pathname.match(/\/presentation\/d\/([\w-]{10,})/))) return `https://docs.google.com/presentation/d/${m[1]}/export/pdf`;
    }
    if (/dropbox\.com$/.test(h)) { url.searchParams.set("dl", "1"); return url.toString(); }
    return u;
  } catch { return u; }
}
