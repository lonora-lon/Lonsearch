import { after, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { conf, ipOf } from "@/lib/conformidade";
import { gwSession } from "@/lib/session";
import { whoIs } from "@/lib/quem";
import { PREVIEW, PREVIEW_ME } from "@/lib/preview";

export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  if (PREVIEW) return NextResponse.json(PREVIEW_ME);
  const r = await gwSession({ action: "me" });
  if (!r.role) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const token = (await cookies()).get(COOKIE)?.value, ip = ipOf(req.headers);
  const q = r.role === "cliente" && token ? await whoIs(token) : null; // linhas do contrato: a tela só monta o que o servidor entrega
  after(() => conf({ action: "acesso", kind: "uso", token, ip })); // registro de acesso (Marco Civil, art. 15)
  return NextResponse.json({ role: r.role, user: r.user, org: r.org ? { ...r.org, families: q?.fams ?? null } : null }, { headers: { "cache-control": "no-store, private" } });
}
