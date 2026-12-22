import { cookies } from "next/headers";
import { COOKIE } from "./auth";
import { PREVIEW } from "./preview";

const URL_ = "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/lonora-conformidade";
export async function conf(body: Record<string, unknown>): Promise<any> {
  try {
    const r = await fetch(URL_, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), cache: "no-store", signal: AbortSignal.timeout(8000) });
    return { httpStatus: r.status, ...(await r.json().catch(() => ({}))) };
  } catch { return { httpStatus: 503, error: "indisponivel" }; }
}
/** com a sessão de quem está logado (na prévia local do dono, com a chave da máquina) */
export async function confSession(body: Record<string, unknown>) {
  if (PREVIEW && process.env.LONORA_PREVIEW_ROLE === "dono" && process.env.LS_SECRET) return conf({ ...body, secret: process.env.LS_SECRET });
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? conf({ ...body, token }) : { httpStatus: 401, error: "unauthorized" };
}
export const ipOf = (h: Headers) => (h.get("x-forwarded-for") || "").split(",")[0].trim() || h.get("x-real-ip") || "";
