import { NextResponse } from "next/server";
import { COOKIE } from "@/lib/auth";
import { gwSession } from "@/lib/session";
import { confSession, ipOf } from "@/lib/conformidade";
import { LEGAL } from "@/lib/legal";
export const dynamic = "force-dynamic";
// Conta de quem está logado: aceite dos termos e troca de senha.
export async function GET() {
  const r = await confSession({ action: "terms_status", version: LEGAL.version });
  return NextResponse.json({ accepted: r.accepted !== false }, { headers: { "cache-control": "no-store, private" } });
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  if (b?.accept === LEGAL.version) {
    const r = await confSession({ action: "terms_accept", version: LEGAL.version, ip: ipOf(req.headers) });
    return NextResponse.json(r.ok ? { ok: true } : { error: "Não consegui registrar o aceite. Tente de novo." }, { status: r.ok ? 200 : 503 });
  }
  if (typeof b?.password === "string" && typeof b?.new_password === "string") {
    const r = await gwSession({ action: "change_password", password: b.password, new_password: b.new_password });
    if (r.ok) { // os outros aparelhos saem; quem trocou recebe um acesso novo
      const res = NextResponse.json({ ok: true });
      if (r.token) res.cookies.set(COOKIE, r.token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
      return res;
    }
    return NextResponse.json({ error: r.error === "unauthorized" ? "Sua sessão terminou. Entre de novo." : r.error || "Não consegui trocar a senha." }, { status: 400 });
  }
  return NextResponse.json({ error: "pedido inválido" }, { status: 400 });
}
