import { obraDaLinha } from "@/lib/intel/obraDaLinha";
import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { PREVIEW, PREVIEW_ME, localHost } from "@/lib/preview";
import { whoIs, linhasDe } from "@/lib/quem";
import { readKey, lerTudo, rpc } from "@/lib/leitura";
import { AREA_CBO } from "@/lib/intel/escopo";
import { foraDosPalcos, type Fora } from "@/lib/intel/foraDosPalcos";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
// Quem publica sobre a linha e não foi localizado nas programações lidas. O cálculo é todo no servidor: a lista de exclusão
// (LGPD) nunca chega ao navegador. Sem nota, sem posição: A a Z, só fatos com fonte.
const memo = new Map<string, { t: number; p: Promise<Fora> }>();
export async function GET(req: Request) {
  const u = new URL(req.url), area = u.searchParams.get("area") || "", pedidas = (u.searchParams.get("linhas") || "").split(",").filter((x) => /^[a-z_]{2,20}$/.test(x)).slice(0, 20);
  const local = PREVIEW && localHost((await headers()).get("host")), token = (await cookies()).get(COOKIE)?.value;
  const me = local ? { role: PREVIEW_ME.role, areas: PREVIEW_ME.org?.areas || [], fams: null } : token ? await whoIs(token) : null;
  if (!me) return NextResponse.json({ error: "sessão encerrada" }, { status: 401 });
  if (!pedidas.length || !AREA_CBO[area]) return NextResponse.json({ error: "pedido inválido" }, { status: 400 });
  if (me.role !== "dono" && (!(me.areas as string[]).includes(area) || !pedidas.every((f) => linhasDe(me as any, area).includes(f)))) return NextResponse.json({ error: "fora do plano contratado" }, { status: 403 });
  const k = await readKey(local ? undefined : token); if (!k) return NextResponse.json({ error: "base indisponível agora" }, { status: 503 });
  const ck = `${area}|${[...pedidas].sort().join()}`; let h = memo.get(ck);
  if (!h || Date.now() - h.t > 600_000) {
    const p = (async () => {
      const [works, people] = await Promise.all([
        lerTudo<any>(k, "lo_works", `select=id,family,title,year,url,authors,institutions&family=in.(${pedidas.join(",")})`, "id.asc").then((l) => l.filter((w) => obraDaLinha(w.family, w.title))),
        lerTudo<any>(k, "ls_people", "select=name,aliases,opt_out", "id.asc"),
      ]);
      return foraDosPalcos(works, people, (nomes) => rpc<any>(k, "lo_cnes_por_nome", { cbos: Object.keys(AREA_CBO[area]), nomes }));
    })();
    h = { t: Date.now(), p }; if (memo.size > 60) memo.clear(); memo.set(ck, h); p.catch(() => memo.delete(ck));
  }
  try { return NextResponse.json(await h.p, { headers: { "cache-control": "private, max-age=300" } }); } catch { return NextResponse.json({ error: "a base não respondeu" }, { status: 503 }); }
}
