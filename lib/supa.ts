import { createClient, SupabaseClient } from "@supabase/supabase-js";

export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL || "https://xaadhhcqkgwnbizclmqx.supabase.co";
// chave pública (anon): só permite leitura, protegida por RLS
export const SUPABASE_ANON = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InhhYWRoaGNxa2d3bmJpemNsbXF4Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODIyNzE1MDAsImV4cCI6MjA5Nzg0NzUwMH0.GoBYjzIl0ZKAteYoqr6Ct-LmF_2H0pbsAiykc_sHNho";

// Dados só saem do banco com a chave de leitura (cabeçalho x-ls-read). No navegador ela vem de /api/readkey
// (exige login); no servidor/robô, do gateway com a credencial do robô. Sem chave, o banco devolve vazio.
let readKey: string | null = null;
let keyAt = 0;
let keyP: Promise<string | null> | null = null;
export function setReadKey(k: string | null) { readKey = k; keyAt = Date.now(); keyP = null; }
async function getReadKey(): Promise<string | null> {
  // a chave muda todo dia (o banco aceita a de hoje e a de ontem): renova a cada 6 h
  if (readKey && Date.now() - keyAt < 6 * 3600_000) return readKey;
  if (readKey && !keyP) { readKey = null; }
  if (!keyP) keyP = (async () => {
    try {
      if (typeof window !== "undefined") {
        const r = await fetch("/api/readkey", { cache: "no-store", credentials: "same-origin" });
        const j = r.ok ? await r.json() : {};
        readKey = j.key || null;
      } else {
        const { serverReadKey } = await import("./gateway");
        readKey = await serverReadKey();
      }
    } catch { readKey = null; }
    keyAt = Date.now();
    keyP = null; // sem chave: tenta de novo na próxima consulta
    return readKey;
  })();
  return keyP;
}
const keyedFetch: typeof fetch = async (input: any, init?: any) => {
  const url = typeof input === "string" ? input : input?.url || "";
  if (url.includes("/rest/v1/")) {
    const k = await getReadKey();
    if (k) {
      const h = new Headers(init?.headers || (typeof input !== "string" ? input.headers : undefined));
      h.set("x-ls-read", k);
      init = { ...(init || {}), headers: h };
    }
  }
  return fetch(input, init);
};

let client: SupabaseClient | null = null;
export function supa(): SupabaseClient {
  if (!client) client = createClient(SUPABASE_URL, SUPABASE_ANON, { auth: { persistSession: false }, realtime: { params: { eventsPerSecond: 30 } }, global: { fetch: keyedFetch } });
  return client;
}

export async function readAll<T = any>(table: string, select = "*", build?: (q: any) => any): Promise<T[]> {
  const page = async (from: number): Promise<T[]> => {
    let q: any = supa().from(table).select(select).range(from, from + 999);
    if (build) q = build(q);
    const { data, error } = await q;
    if (error) throw error;
    return (data as T[]) || [];
  };
  // 1ª página sozinha (a maioria das tabelas cabe nela); se vier cheia, as próximas vão de 2 em 2
  const out: T[] = await page(0);
  if (out.length < 1000) return out;
  for (let from = 1000; ; from += 2000) {
    const parts = await Promise.all([page(from), page(from + 1000)]);
    for (const p of parts) out.push(...p);
    if (parts.some((p) => p.length < 1000)) break;
  }
  return out;
}
