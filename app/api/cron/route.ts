import { NextResponse, after } from "next/server";
import { crawl } from "@/lib/crawler/run";
import { gwPublic } from "@/lib/gateway";
import { isArea } from "@/lib/crawler/areas";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

// Busca automática: quem dispara é o próprio Supabase (pg_cron → ls_fire_cron), com um token de 15 min
// assinado com o segredo do gateway. Sem token válido, nada roda. Não existe mais porta pública de ticket.
export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const token = typeof body?.token === "string" ? body.token : "";
  if (!isArea(body?.area)) return NextResponse.json({ error: "área inválida" }, { status: 400 });
  const area = body.area;
  const mode = body?.mode === "programas" ? "programas" : "completa";
  const v = token ? await gwPublic({ action: "verify", token }) : { ok: false };
  if (!v.ok || v.role !== "robo") return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  after(async () => {
    try { await crawl("cron", { auth: token, area, mode }); } catch (e) { console.error("cron", e); }
  });
  return NextResponse.json({ ok: true, area, mode });
}
