// Escrita no banco via gateway protegido (Edge Function no Supabase com service role).
const GATEWAY = process.env.LS_GATEWAY_URL || "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/ls-gateway";

export type Op = { action: "insert" | "upsert" | "update" | "remove" | "start_run"; table?: string; payload?: any; match?: string; onConflict?: string };

export async function gw(ops: Op[]): Promise<any[]> {
  const secret = process.env.LS_SECRET;
  if (!secret) throw new Error("LS_SECRET ausente");
  let lastErr: any;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(GATEWAY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret, ops }) });
      const j = await r.json();
      if (!r.ok) throw new Error(j?.error || `gateway ${r.status}`);
      return j.results;
    } catch (e) {
      lastErr = e;
      await new Promise((res) => setTimeout(res, 400 * (attempt + 1)));
    }
  }
  throw lastErr;
}

export async function gw1(op: Op): Promise<any> {
  const [r] = await gw([op]);
  if (r && typeof r === "object" && "error" in r && r.error) throw new Error(String(r.error));
  return r;
}
