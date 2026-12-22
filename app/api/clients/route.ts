import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";
import { gwPublic } from "@/lib/gateway";
import { PREVIEW, localHost } from "@/lib/preview";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
// Administração de clientes: só o dono (o gateway recusa qualquer outro papel).
export async function GET() {
  const pv = PREVIEW && process.env.LS_SECRET && localHost((await headers()).get("host"));
  const ask = (action: string) => (pv ? gwPublic({ secret: process.env.LS_SECRET, action }) : gwSession({ action }));
  const [a, l] = await Promise.all([ask("admin_list"), ask("admin_leads")]);
  const r = { ...a, leads: l.leads ?? [] };
  return NextResponse.json(r, { status: r.error ? 403 : 200, headers: { "cache-control": "no-store, private" } });
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const body = b?.org ? { action: "admin_org", org: b.org } : b?.user ? { action: "admin_user", user: b.user } : b?.lead?.id ? { action: "admin_lead_status", id: String(b.lead.id), status: String(b.lead.status || "") } : Array.isArray(b?.lookup) ? { action: "cnpj_lookup", cnpjs: b.lookup } : null;
  if (!body) return NextResponse.json({ error: "pedido inválido" }, { status: 400 });
  const r = await gwSession(body);
  return NextResponse.json(r, { status: r.error ? 400 : 200, headers: { "cache-control": "no-store, private" } });
}
