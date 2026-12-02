const UA = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36 LonSearch/1.0";

export const stats = { requests: 0 };

export type Res = { ok: boolean; status: number; url: string; type: string; text: string; buf?: ArrayBuffer; ms: number };

export async function get(url: string, opts: { timeout?: number; binary?: boolean; headers?: Record<string, string>; retry?: number } = {}): Promise<Res> {
  const r = await get1(url, opts);
  if ((r.status === 0 || r.status === 429 || r.status >= 500) && (opts.retry ?? 1) > 0) {
    await new Promise((res) => setTimeout(res, r.status === 429 ? 3000 : 1200));
    return get1(url, { ...opts, timeout: (opts.timeout ?? 15000) * 1.5 });
  }
  return r;
}

async function get1(url: string, opts: { timeout?: number; binary?: boolean; headers?: Record<string, string> } = {}): Promise<Res> {
  const t0 = Date.now();
  stats.requests++;
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), opts.timeout ?? 15000);
  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      redirect: "follow",
      headers: { "user-agent": UA, accept: "text/html,application/json,application/xml;q=0.9,*/*;q=0.8", "accept-language": "pt-BR,pt;q=0.9,en;q=0.8", ...(opts.headers || {}) },
    });
    const type = r.headers.get("content-type") || "";
    const isPdf = /pdf/i.test(type) || /\.pdf($|\?)/i.test(r.url);
    if (opts.binary || isPdf) {
      const buf = await r.arrayBuffer();
      return { ok: r.ok, status: r.status, url: r.url, type: isPdf ? "application/pdf" : type, text: "", buf, ms: Date.now() - t0 };
    }
    const text = await r.text();
    return { ok: r.ok, status: r.status, url: r.url, type, text, ms: Date.now() - t0 };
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
