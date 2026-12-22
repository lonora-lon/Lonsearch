import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";
import { empresaSession } from "@/lib/empresa";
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
  // novo acesso ou desbloqueio: respeita o número de pessoas do contrato
  const nu = b?.user, reabre = nu?.id && nu.active === true && !nu.reset;
  if (nu && nu.role !== "dono" && nu.org_id && (!nu.id || reabre)) {
    const l = await empresaSession({ action: "admin_can_add", org_id: String(nu.org_id) });
    if (l.httpStatus !== 200) return NextResponse.json({ error: l.error || "Não consegui conferir o limite do contrato." }, { status: 400 });
    if (!l.ok) return NextResponse.json({ error: `O contrato permite ${l.limit} acesso${l.limit === 1 ? "" : "s"} e já há ${l.users}. Aumente o limite em "Contrato" ou bloqueie um acesso.` }, { status: 400 });
  }
  const r = await gwSession(body);
  return NextResponse.json(r, { status: r.error ? 400 : 200, headers: { "cache-control": "no-store, private" } });
}
