import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";
import { gwPublic } from "@/lib/gateway";
import { PREVIEW, localHost } from "@/lib/preview";
import { COOKIE } from "@/lib/auth";
import { headers, cookies } from "next/headers";

export const dynamic = "force-dynamic";
/**
 * Sala de Controle: estado vivo do sistema. Só o dono (o gateway recusa qualquer outro papel).
 * O resumo (lo_system_status) leva ~6 s no banco: guardado 60 s por sessão de dono, para a sala aberta
 * não pesar no banco que as telas dos clientes usam (31/12/2026). Uma sessão nunca recebe o resumo de outra.
 */
const guarda = new Map<string, { t: number; v: any }>();
const VALE = 60_000;
export async function GET() {
  const local = PREVIEW && process.env.LS_SECRET && localHost((await headers()).get("host"));
  const chave = local ? "local" : (await cookies()).get(COOKIE)?.value || "";
  const g = chave ? guarda.get(chave) : undefined;
  if (g && Date.now() - g.t < VALE) return NextResponse.json(g.v, { headers: { "cache-control": "no-store, private" } });
  const r = local ? await gwPublic({ secret: process.env.LS_SECRET, action: "admin_system" }) : await gwSession({ action: "admin_system" });
  if (r.error || !r.status) return NextResponse.json({ error: r.error || "sem permissão" }, { status: 403 });
  if (chave) { if (guarda.size > 50) guarda.clear(); guarda.set(chave, { t: Date.now(), v: r.status }); }
  return NextResponse.json(r.status, { headers: { "cache-control": "no-store, private" } });
}
