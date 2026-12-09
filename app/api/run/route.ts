import { NextResponse, after } from "next/server";
import { cookies } from "next/headers";
import { crawl } from "@/lib/crawler/run";
import { readAll } from "@/lib/supa";
import { COOKIE } from "@/lib/auth";
import { isArea } from "@/lib/crawler/areas";
import { gwPublic } from "@/lib/gateway";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  const area = isArea(body?.area) ? body.area : "vascular";
  const token = (await cookies()).get(COOKIE)?.value;
  // só o dono dispara busca (empresa cliente só lê)
  const v = token ? await gwPublic({ action: "verify", token }) : { ok: false };
  if (!v.ok || v.role !== "dono") return NextResponse.json({ error: "sem permissão" }, { status: 403 });
  const running = await readAll<any>("ls_runs", "id,started_at", (q) => q.eq("status", "running").eq("area", area));
  const fresh = running.find((r) => Date.now() - Date.parse(r.started_at) < 8 * 60 * 1000);
  if (fresh) return NextResponse.json({ busy: true, runId: fresh.id });
  after(async () => {
    try { await crawl("manual", { auth: token, area }); } catch (e) { console.error("crawl", e); }
  });
  return NextResponse.json({ ok: true });
}
