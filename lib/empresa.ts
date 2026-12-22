import { cookies } from "next/headers";
import { COOKIE } from "./auth";
import { PREVIEW } from "./preview";

const URL_ = "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/lonora-empresa";
/** Função da área da empresa (retornos, etapas, relatórios congelados, limites do contrato). */
export async function empresa(body: Record<string, unknown>): Promise<any> {
  try {
    const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(10_000) });
    return { httpStatus: r.status, ...(await r.json().catch(() => ({}))) };
  } catch { return { httpStatus: 503, error: "Não consegui falar com a base agora. Tente de novo." }; }
}
/** só na prévia local do cliente: guarda em memória, para conferir as telas sem gravar em empresa nenhuma */
const mem = { fb: [] as any[], st: new Map<string, any>(), rel: [] as any[] };
function previa(b: any) {
  const now = new Date().toISOString(), id = Math.random().toString(36).slice(2);
  if (b.action === "feedback_list") return { results: mem.fb };
  if (b.action === "feedback_set") { const r = { id, created_at: now, updated_at: now, decision: null, cnes: null, ...b }; mem.fb = [r, ...mem.fb.filter((x) => x.sig_id !== b.sig_id)]; return { result: r }; }
  if (b.action === "feedback_remove") { mem.fb = mem.fb.filter((x) => x.id !== b.id); return { ok: true }; }
  if (b.action === "stage_list") return { results: [...mem.st.values()] };
  if (b.action === "stage_set") { const r = { cnes: b.cnes, status: "alvo", label: null, stage: b.stage, next_action: b.next_action, next_at: b.next_at || null, owner_name: b.owner_name, updated_at: now }; mem.st.set(b.cnes, r); return { result: r }; }
  if (b.action === "report_save") { const r = { ...b, id, hash: "previa0000000000", created_at: now }; mem.rel.unshift(r); return { result: r }; }
  if (b.action === "report_list") return { results: mem.rel };
  if (b.action === "report_get") return { result: mem.rel.find((x) => x.id === b.id) };
  return { results: [] };
}
export async function empresaSession(body: Record<string, unknown>) {
  if (PREVIEW) return process.env.LONORA_PREVIEW_ROLE === "dono" && process.env.LS_SECRET ? empresa({ ...body, secret: process.env.LS_SECRET }) : { httpStatus: 200, ...previa(body) };
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? empresa({ ...body, token }) : { httpStatus: 401, error: "unauthorized" };
}
