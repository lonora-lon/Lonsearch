import { NextResponse } from "next/server";
import { conf } from "@/lib/conformidade";
export const dynamic = "force-dynamic";
// Canal público do titular (LGPD, art. 18). Sem login: quem pede pode não ser cliente.
export async function GET() { const r = await conf({ action: "status" }); return NextResponse.json({ ready: r.ready === true }, { headers: { "cache-control": "no-store" } }); }
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const r = await conf({ action: "titular_new", nome: b?.nome, email: b?.email, tipo: b?.tipo, citado: b?.citado, mensagem: b?.mensagem, site: b?.site, t: b?.t });
  const { httpStatus, ...out } = r;
  return NextResponse.json(out, { status: httpStatus });
}
