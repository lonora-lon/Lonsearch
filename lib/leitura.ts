import { headers } from "next/headers";
import { gwPublic, serverReadKey } from "@/lib/gateway";
import { SUPABASE_URL, SUPABASE_ANON } from "@/lib/supa";

/** Leitura do banco feita só no servidor, com a chave do dia (nunca chega ao navegador). */
/** token que a Vercel assina para este projeto a cada pedido; vazio fora dela */
export const servidor = async (): Promise<string> => { try { return (await headers()).get("x-vercel-oidc-token") || process.env.VERCEL_OIDC_TOKEN || ""; } catch { return process.env.VERCEL_OIDC_TOKEN || ""; } };
let key: { d: string; p: Promise<string | null> } | null = null;
export function readKey(token?: string) {
  const d = new Date().toISOString().slice(0, 10); // AUDIT-OK: a chave do dia é em UTC no banco
  if (key?.d === d) return key.p;
  // o site se identifica pela assinatura da Vercel; o acesso da pessoa (token) só serve de reserva para o dono: cliente nunca recebe a chave
  const p = (token ? servidor().then(async (vercel) => (vercel ? ((await gwPublic({ vercel, action: "read_key" })).key as string) : "") || ((await gwPublic({ token, action: "read_key" })).key as string) || null) : serverReadKey()).catch(() => null);
  key = { d, p }; p.then((v) => { if (!v) key = null; });
  return p;
}
const heads = (k: string) => ({ apikey: SUPABASE_ANON, authorization: `Bearer ${SUPABASE_ANON}`, "x-ls-read": k });
/** tabela inteira em páginas, sempre em ordem fixa; falha em qualquer página = erro (nunca devolve metade) */
export async function lerTudo<T = any>(k: string, tabela: string, qs: string, ordem: string): Promise<T[]> {
  const out: T[] = [];
  for (let from = 0; ; from += 1000) {
    const r = await fetch(`${SUPABASE_URL}/rest/v1/${tabela}?${qs}&order=${ordem}&offset=${from}&limit=1000`, { headers: heads(k), cache: "no-store", signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw new Error(`${tabela}: ${r.status}`);
    const l = (await r.json()) as T[]; out.push(...l); if (l.length < 1000) return out;
  }
}
export async function rpc<T = any>(k: string, fn: string, body: Record<string, unknown>): Promise<T[]> {
  const r = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${fn}`, { method: "POST", headers: { ...heads(k), "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(20_000) });
  if (!r.ok) throw new Error(`${fn}: ${r.status}`); return r.json();
}
