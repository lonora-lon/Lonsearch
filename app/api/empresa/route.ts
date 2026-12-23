import { NextResponse } from "next/server";
import { GUARDA_CLIENTE, GRAVA, RECUSA } from "@/lib/guarda";
import { empresaSession } from "@/lib/empresa";
export const dynamic = "force-dynamic";
// Área da empresa. Só passam as ações e os campos desta lista; a empresa vem do token, nunca do pedido.
const ACOES = new Set(["feedback_list", "feedback_set", "feedback_remove", "stage_list", "stage_set", "report_list", "report_get", "report_save", "report_remove", "admin_plans", "admin_plan_set"]);
const CAMPOS = ["id", "area", "family", "sig_id", "title", "cnes", "verdict", "decision", "stage", "next_action", "next_at", "owner_name", "kind", "filters", "rules", "snapshot", "ref", "name", "start_date", "patch", "facts", "org_id", "max_users", "families", "focus_ufs", "ends_at"];
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({})), action = String(b?.action || "");
  if (!ACOES.has(action)) return NextResponse.json({ error: "ação inválida" }, { status: 400 });
  if (!GUARDA_CLIENTE && GRAVA.has(action)) return NextResponse.json({ error: RECUSA }, { status: 403 });
  const body: Record<string, unknown> = { action };
  for (const k of CAMPOS) if (b[k] !== undefined) body[k] = b[k];
  const { httpStatus, ...r } = await empresaSession(body);
  return NextResponse.json(r, { status: r.error ? (httpStatus === 401 ? 401 : 400) : 200, headers: { "cache-control": "no-store, private" } });
}
