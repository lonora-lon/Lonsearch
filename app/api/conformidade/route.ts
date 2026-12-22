import { NextResponse } from "next/server";
import { confSession } from "@/lib/conformidade";
export const dynamic = "force-dynamic";
// Pedidos de titulares: só o dono (a função recusa qualquer outro papel).
export async function GET() {
  const { httpStatus, ...r } = await confSession({ action: "admin_titular" });
  return NextResponse.json(r, { status: httpStatus, headers: { "cache-control": "no-store, private" } });
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const body = b?.bloquear ? { action: "admin_bloquear_nome", nome: String(b.bloquear) } : b?.person_id ? { action: "admin_ocultar", person_id: String(b.person_id) } : { action: "admin_titular_set", id: String(b?.id || ""), status: String(b?.status || ""), ...(b?.resposta !== undefined ? { resposta: b.resposta } : {}) };
  const { httpStatus, ...r } = await confSession(body);
  return NextResponse.json(r, { status: httpStatus, headers: { "cache-control": "no-store, private" } });
}
