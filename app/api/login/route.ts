import { servidor } from "@/lib/leitura";
import { after, NextResponse } from "next/server";
import { COOKIE } from "@/lib/auth";
import { gwPublic } from "@/lib/gateway";
import { conf } from "@/lib/conformidade";

// Freio contra tentativa de senha em série: 8 erros em 15 min bloqueiam o endereço por 15 min.
// (por instância do servidor; o gateway também atrasa cada erro)
const fails = new Map<string, { n: number; first: number; until: number }>();
const WINDOW = 15 * 60_000, LIMIT = 8;

export async function POST(req: Request) {
  const ip = (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() || req.headers.get("x-real-ip") || "?";
  const now = Date.now();
  const f = fails.get(ip);
  if (f && f.until > now) return NextResponse.json({ error: "Muitas tentativas. Tente de novo em alguns minutos." }, { status: 429 });
  const { password, email } = await req.json().catch(() => ({}));
  const em = typeof email === "string" ? email.trim().toLowerCase().slice(0, 254) : "";
  const r = typeof password === "string" && password && password.length < 200 ? await gwPublic({ action: "login", password, client_ip: ip, vercel: await servidor(), ...(em ? { email: em } : {}) }) : { status: 401 };
  if ((r as any).status === 429) return NextResponse.json({ error: (r as any).error || "Muitas tentativas. Tente de novo em alguns minutos." }, { status: 429 });
  if (!(r as any).token) {
    const cur = f && now - f.first < WINDOW ? f : { n: 0, first: now, until: 0 };
    cur.n++;
    if (cur.n >= LIMIT) cur.until = now + WINDOW;
    fails.set(ip, cur);
    if (fails.size > 5000) for (const [k, v] of fails) if (now - v.first > WINDOW && v.until < now) fails.delete(k);
    return NextResponse.json({ error: em ? "E-mail ou senha incorretos" : "Senha incorreta" }, { status: 401 });
  }
  fails.delete(ip);
  // registro de acesso à aplicação (Marco Civil, art. 15), depois da resposta: nunca atrasa nem impede a entrada
  after(() => conf({ action: "acesso", kind: "login", token: (r as any).token, ip: ip === "?" ? "" : ip }));
  const res = NextResponse.json({ ok: true });
  res.cookies.set(COOKIE, (r as any).token, { httpOnly: true, secure: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return res;
}
