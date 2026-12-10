import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";
import { PREVIEW } from "@/lib/preview";

export const dynamic = "force-dynamic";
// Itens salvos da empresa logada. A empresa vem do token (gateway), nunca do pedido.
export async function GET() {
  if (PREVIEW) return NextResponse.json({ results: [] });
  const r = await gwSession({ action: "saved_list" });
  return NextResponse.json({ results: r.results || [] }, { status: r.status === 401 ? 401 : 200, headers: { "cache-control": "no-store, private" } });
}
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const r = await gwSession({ action: "saved_add", kind: b?.kind, ref: b?.ref, label: b?.label, note: b?.note });
  return NextResponse.json(r, { status: r.error ? 400 : 200 });
}
export async function DELETE(req: Request) {
  const id = new URL(req.url).searchParams.get("id") || "";
  const r = await gwSession({ action: "saved_remove", id });
  return NextResponse.json(r, { status: r.error ? 400 : 200 });
}
