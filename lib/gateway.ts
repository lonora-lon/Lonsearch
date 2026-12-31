// Escrita no banco via gateway protegido (Edge Function no Supabase com service role).
// Autenticação: chave LS_SECRET (uso local) ou token assinado pelo próprio gateway (login / busca automática).
export const GATEWAY = process.env.LS_GATEWAY_URL || "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/ls-gateway";

export type Op = { action: "insert" | "upsert" | "update" | "remove" | "start_run" | "upload_url" | "remove_file" | "file_url" | "merge_people"; table?: string; payload?: any; match?: string; onConflict?: string };

let authToken: string | undefined = process.env.LS_TOKEN || undefined;
export function setAuth(token?: string) { if (token) authToken = token; }

export async function gwPublic(body: Record<string, any>): Promise<any> {
  const r = await fetch(GATEWAY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store" });
  return { status: r.status, ...(await r.json().catch(() => ({}))) };
}

export async function gw(ops: Op[], token?: string): Promise<any[]> {
  // programação, aula e arquivo só entram depois do Padrão de verificação (lib/crawler/porta.ts)
  const { porta, vigiada } = await import("./crawler/porta");
  if (!vigiada(ops)) return envia(ops, token);
  const pode = await porta(ops, (o) => envia(o, token)), vao = pode.filter((o): o is Op => !!o), r = vao.length ? await envia(vao, token) : [];
  let k = 0; return pode.map((o) => (o ? r[k++] : { barrado: true }));
}
async function envia(ops: Op[], token?: string): Promise<any[]> {
  const secret = process.env.LS_SECRET;
  const tk = token || authToken;
  if (!secret && !tk) throw new Error("sem credencial para gravar");
  let lastErr: any;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const r = await fetch(GATEWAY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(secret ? { secret, ops } : { token: tk, ops }) });
      const j = await r.json();
      if (r.status === 401) throw Object.assign(new Error("não autorizado"), { fatal: true });
      if (!r.ok) throw new Error(j?.error || `gateway ${r.status}`);
      return j.results;
    } catch (e: any) {
      lastErr = e;
      if (e?.fatal) break;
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

/** Configuração do robô guardada no Supabase (ex.: chave da busca web). */
let confCache: Promise<{ brave_key?: string | null }> | null = null;
export function robotConf(): Promise<{ brave_key?: string | null }> {
  if (!confCache) confCache = (async () => {
    const secret = process.env.LS_SECRET;
    const tk = authToken;
    if (!secret && !tk) return {};
    try {
      const r = await fetch(GATEWAY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(secret ? { secret, action: "conf" } : { token: tk, action: "conf" }) });
      return r.ok ? await r.json() : {};
    } catch { return {}; }
  })();
  return confCache;
}

/** Chave de leitura (servidor/robô): pedida ao gateway com a credencial do robô. */
export async function serverReadKey(): Promise<string | null> {
  const secret = process.env.LS_SECRET;
  const tk = authToken;
  if (!secret && !tk) return null;
  try {
    const r = await fetch(GATEWAY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(secret ? { secret, action: "read_key" } : { token: tk, action: "read_key" }), cache: "no-store" });
    const j = r.ok ? await r.json() : {};
    return j.key || null;
  } catch { return null; }
}
