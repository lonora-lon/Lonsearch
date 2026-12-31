import { NextResponse, type NextRequest } from "next/server";
import { validSession, COOKIE } from "./lib/auth";
import { PREVIEW, localHost } from "./lib/preview";

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  // contra CSRF: escrita só a partir do próprio site (navegador sempre manda Origin em POST de outro site)
  if (pathname.startsWith("/api/") && !["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    const origin = req.headers.get("origin");
    let host = "";
    try { host = origin ? new URL(origin).host : ""; } catch {}
    if (origin && origin !== req.nextUrl.origin && host !== req.headers.get("host")) return NextResponse.json({ error: "origem não permitida" }, { status: 403 });
  }
  // landing de captura (estática em public/raio-x): pública, sem sessão
  if (pathname === "/raio-x" || pathname === "/raio-x/") { const u = req.nextUrl.clone(); u.pathname = "/raio-x/index.html"; return NextResponse.rewrite(u); }
  if (pathname.startsWith("/raio-x/")) return NextResponse.next();
  if (pathname.startsWith("/login") || pathname.startsWith("/conheca") || pathname.startsWith("/privacidade") || pathname.startsWith("/termos") || pathname === "/seguranca" || pathname.startsWith("/api/titular") || pathname.startsWith("/api/login") || pathname.startsWith("/api/cron")) return NextResponse.next();
  if ((PREVIEW && localHost(req.headers.get("host"))) || (await validSession(req.cookies.get(COOKIE)?.value, !pathname.startsWith("/api/")))) return NextResponse.next();
  if (pathname.startsWith("/api/")) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const url = req.nextUrl.clone();
  // quem chega sem conta na página inicial vê a apresentação; o resto vai para o login
  url.pathname = pathname === "/" ? "/conheca" : "/login";
  return NextResponse.redirect(url);
}

export const config = { matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.svg|apple-icon.png).*)"] };
