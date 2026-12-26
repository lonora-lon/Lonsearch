import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { gwSession } from "@/lib/session";
import { readKey } from "@/lib/leitura";
import { whoIs } from "@/lib/quem";
import { SUPABASE_URL, SUPABASE_ANON } from "@/lib/supa";
export const dynamic = "force-dynamic";
// Cópia de trabalho da programação: só o dono baixa, por um endereço que vale 5 minutos. O cliente abre o arquivo na página de quem publicou.
export async function GET(req: Request) {
  const no = (e: string, s: number) => new NextResponse(e, { status: s, headers: { "cache-control": "no-store", "content-type": "text/plain; charset=utf-8" } });
  const token = (await cookies()).get(COOKIE)?.value, me = token ? await whoIs(token) : null;
  if (!me || me.role !== "dono") return no("não disponível", 403);
  const q = new URL(req.url).searchParams, id = q.get("id") || "";
  if (!/^[0-9a-f-]{36}$/.test(id)) return no("pedido inválido", 400);
  const k = await readKey(token); if (!k) return no("base indisponível agora", 503);
  const r = await fetch(`${SUPABASE_URL}/rest/v1/ls_program_files?select=storage_path&id=eq.${id}`, { headers: { apikey: SUPABASE_ANON, authorization: `Bearer ${SUPABASE_ANON}`, "x-ls-read": k }, cache: "no-store" });
  const path = r.ok ? (await r.json())[0]?.storage_path : null; if (!path) return no("arquivo não encontrado", 404);
  const nome = (q.get("nome") || "").replace(/[\\/:*?"<>|\r\n]+/g, " ").slice(0, 150);
  const g: any = await gwSession({ ops: [{ action: "file_url", payload: { path, download: nome || undefined } }] }), url = g?.results?.[0]?.url;
  return typeof url === "string" && url.startsWith(SUPABASE_URL) ? NextResponse.redirect(url, { status: 302, headers: { "cache-control": "no-store" } }) : no("arquivo indisponível agora", 503);
}
