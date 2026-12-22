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

/**
 * Ordem fixa por chave única de cada tabela/visão. Sem ORDER BY o Postgres não garante a mesma ordem entre
 * páginas: a leitura em páginas podia repetir e pular linhas, e o mesmo número mudava de uma carga para outra.
 */
const ORDER: Record<string, string[]> = {
  lo_capacity: ["cnes", "comp"], lo_r_capacity: ["cnes"], lo_r_ans_uf: ["family", "comp", "uf", "rule"], lo_digests: ["id"], lo_procedures: ["code"], lo_pulse: ["family", "day"], lo_purchases: ["id"],
  lo_r_est_linked: ["area", "cnes"], lo_r_est_prod: ["cnes"], lo_r_hospital: ["family", "cnes"], lo_r_month: ["family", "comp", "uf", "rule"],
  lo_r_staff_count: ["cnes", "cbo"], lo_r_staff_hosp: ["area", "cnes"], lo_r_staff_people: ["area", "uf"], lo_signals: ["id"], lo_staff: ["cnes", "pkey"],
  lo_trials: ["id"], lo_works: ["id"], lo_establishments: ["cnes"], lo_sus_production: ["cnes", "comp", "proc"], lo_v_hospital: ["family", "cnes"],
  lo_v_month: ["family", "comp", "uf", "rule"], lo_v_staff_count: ["cnes", "cbo"], lo_v_staff_hosp: ["area", "cnes"], lo_v_staff_people: ["area", "uf"],
  lo_v_person_areas: ["person_id"], lo_motor_runs: ["id"], lo_quarantine: ["id"], lo_saved: ["id"], lo_orgs: ["id"], lo_users: ["id"],
  ls_people_pairs: ["a", "b"], ls_private: ["k"], ls_programs: ["congress_id"], lo_v_ans_uf: ["family", "comp", "uf", "rule"], lo_ans_files: ["file"],
  lo_amb_production: ["cnes", "comp", "proc"], lo_ciha_production: ["cnes", "comp", "proc", "payer_code"], lo_comex: ["ncm", "ym", "flow"], lo_techvig: ["family", "year", "kind", "tech_name"],
  lo_device_counts: ["family", "risk"], lo_conitec: ["id"], lo_ans_benef: ["uf", "period"], lo_purchase_docs: ["id"], lo_payer_flags: ["cnes"], lo_mantenedoras: ["cnpj"],
};
const orderOf = (t: string) => ORDER[t] || (/^ls_/.test(t) ? ["id"] : []);
export async function readAll<T = any>(table: string, select = "*", build?: (q: any) => any): Promise<T[]> {
  const page = async (from: number): Promise<T[]> => {
    let q: any = supa().from(table).select(select).range(from, from + 999);
    if (build) q = build(q);
    for (const c of orderOf(table)) q = q.order(c, { ascending: true }); // desempate estável (depois de qualquer ordem pedida)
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
