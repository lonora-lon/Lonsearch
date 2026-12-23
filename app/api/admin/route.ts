import { NextResponse } from "next/server";
import { gw, gwPublic, type Op } from "@/lib/gateway";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { isArea } from "@/lib/crawler/areas";

export const runtime = "nodejs";

const RULES: Record<string, { actions: string[]; fields?: string[] }> = {
  ls_sources: { actions: ["insert", "update", "remove"], fields: ["id", "area", "name", "kind", "layer", "url", "query", "region", "config", "enabled"] },
  ls_congresses: { actions: ["update"], fields: ["id", "status", "official_url", "name", "start_date", "end_date", "city", "state"] },
  ls_signals: { actions: ["update"], fields: ["id", "status"] },
  ls_investigations: { actions: ["update"], fields: ["id"] }, // só dar por visto um aviso do Vigia
  ls_people_pairs: { actions: ["upsert"], fields: ["a", "b", "status", "decided_at"] },
};

export async function POST(req: Request) {
  const token = (await cookies()).get(COOKIE)?.value;
  const v = token ? await gwPublic({ action: "verify", token }) : { ok: false };
  if (!v.ok || v.role !== "dono") return NextResponse.json({ error: "sem permissão" }, { status: 403 });
  const { ops } = await req.json().catch(() => ({ ops: [] }));
  if (!Array.isArray(ops) || !ops.length || ops.length > 50) return NextResponse.json({ error: "ops" }, { status: 400 });
  const clean: Op[] = [];
  for (const op of ops) {
    if (op?.action === "merge_people") { clean.push({ action: "merge_people", payload: { src: String(op.payload?.src || ""), dst: String(op.payload?.dst || "") } }); continue; }
    const rule = RULES[op?.table];
    if (!rule || !rule.actions.includes(op.action)) return NextResponse.json({ error: "não permitido" }, { status: 403 });
    const payload: any = {};
    for (const [k, v] of Object.entries(op.payload || {})) if (!rule.fields || rule.fields.includes(k)) payload[k] = v;
    if (payload.area !== undefined && !isArea(payload.area)) return NextResponse.json({ error: "área inválida" }, { status: 400 });
    if ((op.action === "update" || op.action === "remove") && op.table !== "ls_people_pairs" && !payload.id) return NextResponse.json({ error: "sem id" }, { status: 400 });
    if (op.table === "ls_investigations") payload.result = "visto";
    clean.push(op.table === "ls_people_pairs" ? { action: "upsert", table: op.table, payload, onConflict: "a,b" } : { action: op.action, table: op.table, payload, match: "id" });
  }
  const results = await gw(clean, (await cookies()).get(COOKIE)?.value);
  return NextResponse.json({ results });
}
