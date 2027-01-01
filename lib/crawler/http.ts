import { safeFetch, netLeft, allowedByRobots } from "./hunt/net";
const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 LonSearch/1.0";

export const stats = { requests: 0 };
const MAX_BYTES = 40_000_000;
/** lê a resposta com teto de tamanho (evita estourar memória com arquivo gigante). */
async function readCapped(r: Response, max: number): Promise<Uint8Array | null> {
  const len = Number(r.headers.get("content-length") || 0);
  if (len && len > max) { r.body?.cancel().catch(() => {}); return null; }
  const reader = r.body?.getReader();
  if (!reader) return new Uint8Array(0);
  const parts: Uint8Array[] = []; let size = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; size += value.byteLength; if (size > max) { reader.cancel().catch(() => {}); return null; } parts.push(value); }
  const out = new Uint8Array(size); let off = 0; for (const p of parts) { out.set(p, off); off += p.byteLength; }
  return out;
}

export type Res = { ok: boolean; status: number; url: string; type: string; text: string; buf?: ArrayBuffer; ms: number };

export async function get(url: string, opts: { timeout?: number; binary?: boolean; headers?: Record<string, string>; retry?: number } = {}): Promise<Res> {
  // o site decide o que robô pode ler (robots.txt): o que ele fecha, a Lonora não lê (1/1/2027; antes só o caçador de programações respeitava)
  if (!(await allowedByRobots(url))) return { ok: false, status: 0, url, type: "", text: "bloqueado pelo robots.txt", ms: 0 };
  const r = await get1(url, opts);
  if ((r.status === 0 || r.status === 429 || r.status >= 500) && (opts.retry ?? 1) > 0 && netLeft() > 5000) {
    await new Promise((res) => setTimeout(res, r.status === 429 ? 3000 : 1200));
    return get1(url, { ...opts, timeout: (opts.timeout ?? 15000) * 1.5 });
  }
  return r;
}

async function get1(url: string, opts: { timeout?: number; binary?: boolean; headers?: Record<string, string> } = {}): Promise<Res> {
  const t0 = Date.now();
  if (netLeft() < 1000) return { ok: false, status: 0, url, type: "", text: "prazo da busca atingido", ms: 0 };
  stats.requests++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), Math.min(opts.timeout ?? 15000, netLeft()));
  try {
    // endereço público + redirecionamentos conferidos um a um (sem acesso a rede interna)
    const sf = await safeFetch(url, {
      signal: ctrl.signal,
      headers: { "user-agent": UA, accept: "text/html,application/json,application/xml;q=0.9,*/*;q=0.8", "accept-language": "pt-BR,pt;q=0.9,en;q=0.8", ...(opts.headers || {}) },
    });
    if (!sf) return { ok: false, status: 0, url, type: "", text: "endereço bloqueado ou inexistente", ms: Date.now() - t0 };
    const r = sf.res;
    const type = r.headers.get("content-type") || "";
    const isPdf = /pdf/i.test(type) || /\.pdf($|\?)/i.test(sf.url);
    const buf = await readCapped(r, MAX_BYTES);
    if (!buf) return { ok: false, status: r.status, url: sf.url, type, text: "arquivo grande demais", ms: Date.now() - t0 };
    if (opts.binary || isPdf) return { ok: r.ok, status: r.status, url: sf.url, type: isPdf ? "application/pdf" : type, text: "", buf: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, ms: Date.now() - t0 };
    let dec: TextDecoder;
    try { dec = new TextDecoder(/charset=["']?([\w-]+)/i.exec(type)?.[1] || "utf-8"); } catch { dec = new TextDecoder("utf-8"); }
    const text = dec.decode(buf);
    return { ok: r.ok, status: r.status, url: sf.url, type, text, ms: Date.now() - t0 };
  } catch (e: any) {
    return { ok: false, status: 0, url, type: "", text: e?.name === "AbortError" ? "timeout" : String(e?.message || e), ms: Date.now() - t0 };
  } finally {
    clearTimeout(timer);
  }
}

export async function getJson<T = any>(url: string, headers?: Record<string, string>, timeout?: number): Promise<{ ok: boolean; status: number; data?: T; error?: string; ms: number }> {
  const r = await get(url, { timeout, headers: { accept: "application/json", ...(headers || {}) } });
  if (!r.ok) return { ok: false, status: r.status, error: r.status ? `HTTP ${r.status}` : r.text, ms: r.ms };
  try {
    return { ok: true, status: r.status, data: JSON.parse(r.text), ms: r.ms };
  } catch {
    return { ok: false, status: r.status, error: "resposta não é JSON", ms: r.ms };
  }
}

export async function pool<T, R>(items: T[], n: number, fn: (x: T, i: number) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k], k);
    }
  });
  await Promise.all(workers);
  return out;
}
