import { NextResponse } from "next/server";
import { COOKIE } from "@/lib/auth";
import { gwPublic } from "@/lib/gateway";

export async function POST(req: Request) {
  const { password } = await req.json().catch(() => ({}));
  const r = password ? await gwPublic({ action: "login", password }) : { status: 401 };
  if (!(r as any).token) return NextResponse.json({ error: "Senha incorreta" }, { status: 401 });
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, (r as any).token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 60 });
  return res;
}
