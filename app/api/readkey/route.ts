import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { gwPublic, serverReadKey } from "@/lib/gateway";
import { PREVIEW } from "@/lib/preview";

export const dynamic = "force-dynamic";

// Chave de leitura do banco, só para quem está logado (o middleware já barra quem não tem sessão).
export async function GET() {
  if (PREVIEW) return NextResponse.json({ key: await serverReadKey() });
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const r = await gwPublic({ token, action: "read_key" });
  if (!r.key) return NextResponse.json({ error: "sem chave" }, { status: 503 });
  return NextResponse.json({ key: r.key }, { headers: { "cache-control": "no-store, private" } });
}
