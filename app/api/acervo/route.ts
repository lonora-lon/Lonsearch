import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { gwPublic, setAuth } from "@/lib/gateway";
import { PREVIEW, localHost } from "@/lib/preview";
import { SUPABASE_URL } from "@/lib/supa";
import { lerArquivo, gravarGrade, type Linha } from "@/lib/acervo";

export const dynamic = "force-dynamic";
export const maxDuration = 120;
// Leitor do acervo: só o dono. "ler" devolve uma proposta; "gravar" recebe a versão revisada na tela.
export async function POST(req: Request) {
  const local = PREVIEW && process.env.LS_SECRET && localHost((await headers()).get("host")), token = (await cookies()).get(COOKIE)?.value;
  const cred: Record<string, string | undefined> = local ? { secret: process.env.LS_SECRET } : { token };
  if (!local) { const v = token ? await gwPublic({ action: "verify", token }) : { ok: false }; if (!v.ok || v.role !== "dono") return NextResponse.json({ error: "sem permissão" }, { status: 403 }); setAuth(token); }
  const b = await req.json().catch(() => ({})), id = String(b?.id || "");
  if (!/^[0-9a-f-]{36}$/.test(id)) return NextResponse.json({ error: "arquivo inválido" }, { status: 400 });
  try {
    if (b.action === "ler") {
      const p = await gwPublic({ ...cred, action: "acervo_preview", id });
      if (!p.url || !String(p.url).startsWith(`${SUPABASE_URL}/storage/`)) return NextResponse.json({ error: p.error || "arquivo não encontrado" }, { status: 404 });
      const r = await fetch(p.url, { signal: AbortSignal.timeout(30_000), cache: "no-store" }); // supabase storage
      if (!r.ok || Number(r.headers.get("content-length") || 0) > 25_000_000) return NextResponse.json({ error: r.ok ? "Arquivo acima de 25 MB: divida em partes." : "o arquivo não abriu" }, { status: 400 });
      return NextResponse.json(await lerArquivo(new Uint8Array(await r.arrayBuffer()), r.headers.get("content-type") || "", String(b.nome || "")), { headers: { "cache-control": "no-store" } });
    }
    if (b.action === "gravar") {
      if (!/^[0-9a-f-]{36}$/.test(String(b.congress_id || "")) || !Array.isArray(b.linhas) || b.linhas.length > 3000) return NextResponse.json({ error: "pedido inválido" }, { status: 400 });
      const g = await gravarGrade(b.congress_id, b.linhas as Linha[], String(b.nome || "arquivo"), local ? undefined : token);
      if (!g.ok) return NextResponse.json(g, { status: 400 });
      await gwPublic({ ...cred, action: "acervo_update", id, status: "publicado", published_ref: String(b.congresso || b.congress_id).slice(0, 300), note: `${g.gravadas} participações aprovadas` });
      return NextResponse.json(g);
    }
  } catch (e) { console.error("acervo", e); return NextResponse.json({ error: "Não consegui terminar agora. Tente de novo em instantes." }, { status: 500 }); }
  return NextResponse.json({ error: "ação inválida" }, { status: 400 });
}
