import { NextResponse } from "next/server";
import { crawl } from "@/lib/crawler/run";
import { gwPublic } from "@/lib/gateway";
import { isArea } from "@/lib/crawler/areas";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

// A busca automática pede um "ticket" ao gateway: ele só libera 1 busca automática a cada 12h.
export async function GET(req: Request) {
  const a = new URL(req.url).searchParams.get("area");
  const area = isArea(a) ? a : "vascular";
  const mode = new URL(req.url).searchParams.get("modo") === "programas" ? "programas" : "completa";
  const t = await gwPublic({ action: "cron_ticket", area, mode });
  if (t.skip) return NextResponse.json({ skip: true, reason: "busca automática já rodou nas últimas 12h" });
  if (!t.token) return NextResponse.json({ error: "sem ticket" }, { status: 503 });
  try {
    const r = await crawl("cron", { auth: t.token, area, mode });
    return NextResponse.json(r);
  } catch (e: any) {
    return NextResponse.json({ error: String(e?.message || e) }, { status: 500 });
  }
}
