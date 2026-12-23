import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";
import { PREVIEW } from "@/lib/preview";

export const dynamic = "force-dynamic";
// Participação do próprio cliente nos resultados homologados (só totais: a empresa e "o resto do mercado").
export async function GET(req: Request) {
  if (PREVIEW) return NextResponse.json({ configured: false });
  const family = new URL(req.url).searchParams.get("family") || "";
  if (!/^[a-z_]{2,20}$/.test(family)) return NextResponse.json({ error: "família inválida" }, { status: 400 });
  const r = await gwSession({ action: "my_share", family });
  return NextResponse.json(r, { status: r.error ? 400 : 200, headers: { "cache-control": "no-store, private" } });
}
