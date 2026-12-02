import { NextResponse } from "next/server";
import { gw, type Op } from "@/lib/gateway";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/auth";

export const runtime = "nodejs";

const RULES: Record<string, { actions: string[]; fields?: string[] }> = {
  ls_sources: { actions: ["insert", "update", "remove"], fields: ["id", "name", "kind", "layer", "url", "query", "region", "config", "enabled"] },
  ls_congresses: { actions: ["update"], fields: ["id", "status", "official_url", "name", "start_date", "end_date", "city", "state"] },
  ls_signals: { actions: ["update"], fields: ["id", "status"] },
};

export async function POST(req: Request) {
  const { ops } = await req.json().catch(() => ({ ops: [] }));
  if (!Array.isArray(ops) || !ops.length || ops.length > 50) return NextResponse.json({ error: "ops" }, { status: 400 });
  const clean: Op[] = [];
  for (const op of ops) {
    const rule = RULES[op?.table];
    if (!rule || !rule.actions.includes(op.action)) return NextResponse.json({ error: "não permitido" }, { status: 403 });
    const payload: any = {};
    for (const [k, v] of Object.entries(op.payload || {})) if (!rule.fields || rule.fields.includes(k)) payload[k] = v;
    clean.push({ action: op.action, table: op.table, payload, match: "id" });
  }
  const results = await gw(clean, (await cookies()).get(COOKIE)?.value);
  return NextResponse.json({ results });
}
