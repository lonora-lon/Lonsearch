import { NextResponse } from "next/server";
import { GUARDA_CLIENTE, GRAVA, RECUSA } from "@/lib/guarda";
import { gwSession } from "@/lib/session";
import { gwPublic } from "@/lib/gateway";
import { PREVIEW, localHost } from "@/lib/preview";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";
// Área privada (Fase B): registros Anvisa da própria empresa, portfólio, carteira e Central de acervo (dono).
// A empresa vem SEMPRE do token no gateway; aqui só passa a ação permitida e os campos dela.
const ACTIONS = new Set(["my_devices", "portfolio_list", "portfolio_add", "portfolio_remove", "accounts_list", "accounts_set", "accounts_remove", "acervo_list", "acervo_upload", "acervo_preview", "acervo_update", "lines_list", "lines_save", "lines_remove", "line_decide"]);
const FIELDS = ["family", "product", "reg", "note", "id", "cnes", "status", "label", "hash", "ext", "kind", "title", "area", "size", "mime", "published_ref", "org_id", "line", "line_id", "talk_key", "decision"];
export async function POST(req: Request) {
  const b = await req.json().catch(() => ({}));
  const action = String(b?.action || "");
  if (!ACTIONS.has(action)) return NextResponse.json({ error: "ação inválida" }, { status: 400 });
  if (!GUARDA_CLIENTE && GRAVA.has(action)) return NextResponse.json({ error: RECUSA }, { status: 403 });
  const body: Record<string, unknown> = { action };
  for (const k of FIELDS) if (b[k] !== undefined) body[k] = b[k];
  const local = PREVIEW && process.env.LS_SECRET && localHost((await headers()).get("host"));
  const r = local ? await gwPublic({ secret: process.env.LS_SECRET, ...body }) : await gwSession(body);
  return NextResponse.json(r, { status: r.error ? (r.status === 401 ? 401 : 400) : 200, headers: { "cache-control": "no-store, private" } });
}
