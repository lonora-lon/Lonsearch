import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";

export const dynamic = "force-dynamic";
export async function GET() {
  const r = await gwSession({ action: "me" });
  if (!r.role) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json({ role: r.role, user: r.user, org: r.org }, { headers: { "cache-control": "no-store, private" } });
}
