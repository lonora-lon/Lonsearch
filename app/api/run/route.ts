import { NextResponse, after } from "next/server";
import { crawl } from "@/lib/crawler/run";
import { readAll } from "@/lib/supa";

export const runtime = "nodejs";
export const maxDuration = 300;
export const dynamic = "force-dynamic";

export async function POST() {
  const running = await readAll<any>("ls_runs", "id,started_at", (q) => q.eq("status", "running"));
  const fresh = running.find((r) => Date.now() - Date.parse(r.started_at) < 8 * 60 * 1000);
  if (fresh) return NextResponse.json({ busy: true, runId: fresh.id });
  after(async () => {
    try { await crawl("manual"); } catch (e) { console.error("crawl", e); }
  });
  return NextResponse.json({ ok: true });
}
