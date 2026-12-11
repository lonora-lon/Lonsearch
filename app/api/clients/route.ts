import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";

export const dynamic = "force-dynamic";
// Administração de clientes: só o dono (o gateway recusa qualquer outro papel).
export async function GET() {
  const r = await gwSession({ action: "admin_list" });
  return NextResponse.json(r, { status: r.error ? 403 : 200, headers: { "cache-control": "no-store, private" } });
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const body = b?.org ? { action: "admin_org", org: b.org } : b?.user ? { action: "admin_user", user: b.user } : Array.isArray(b?.lookup) ? { action: "cnpj_lookup", cnpjs: b.lookup } : null;
  if (!body) return NextResponse.json({ error: "pedido inválido" }, { status: 400 });
  const r = await gwSession(body);
  return NextResponse.json(r, { status: r.error ? 400 : 200, headers: { "cache-control": "no-store, private" } });
}
