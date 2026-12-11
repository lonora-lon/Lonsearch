import { NextResponse } from "next/server";
import { gwSession } from "@/lib/session";
import { gwPublic } from "@/lib/gateway";
import { PREVIEW, localHost } from "@/lib/preview";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
// Sala de Controle: estado vivo do sistema. Só o dono (o gateway recusa qualquer outro papel).
export async function GET() {
  const r = PREVIEW && process.env.LS_SECRET && localHost((await headers()).get("host")) ? await gwPublic({ secret: process.env.LS_SECRET, action: "admin_system" }) : await gwSession({ action: "admin_system" });
  if (r.error || !r.status) return NextResponse.json({ error: r.error || "sem permissão" }, { status: 403 });
  return NextResponse.json(r.status, { headers: { "cache-control": "no-store, private" } });
}
