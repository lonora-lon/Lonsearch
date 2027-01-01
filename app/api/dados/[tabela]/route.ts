import { NextResponse } from "next/server";
import { cookies, headers } from "next/headers";
import { COOKIE } from "@/lib/auth";
import { readKey, lerTudo } from "@/lib/leitura";
import { normNome } from "@/lib/intel/foraDosPalcos";
import { whoIs, linhas, linhasDe, type Quem } from "@/lib/quem";
import { PREVIEW, PREVIEW_ME, localHost } from "@/lib/preview";
import { SUPABASE_URL, SUPABASE_ANON } from "@/lib/supa";
import { AREA_CBO } from "@/lib/intel/escopo";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Porta de leitura das telas. O navegador não fala mais com o banco: pede aqui, e o servidor
 *  1. confere quem é (o middleware já barra quem não tem sessão) e o que a empresa contratou;
 *  2. lê o banco com a chave do dia, que nunca chega ao navegador;
 *  3. guarda a resposta por alguns minutos: dez pessoas na mesma tela viram uma leitura no banco.
 * Só leitura, só tabelas desta lista. Os motores e robôs não passam por aqui.
 */
type Regra = { ttl: number; dono?: true; por?: "area" | "families" | "family" | "cbo" | "proc" | "congress_id"; soColunas?: string };
const M = 600, C = 60; // segundos: bases dos motores mudam no máximo uma vez por dia; congressos, ao longo do dia
const T: Record<string, Regra> = {
  lo_r_hospital: { ttl: M, por: "family" }, lo_r_month: { ttl: M, por: "family" }, lo_procedures: { ttl: M, por: "family" }, lo_purchases: { ttl: M, por: "family" }, lo_works: { ttl: M, por: "family" },
  lo_trials: { ttl: M, por: "family" }, lo_r_ans_uf: { ttl: M, por: "family" }, lo_signals: { ttl: C, por: "family" }, lo_digests: { ttl: M, por: "family" }, lo_pulse: { ttl: M, por: "family" },
  lo_techvig: { ttl: M, por: "family" }, lo_device_counts: { ttl: M, por: "family" }, lo_conitec: { ttl: M, por: "family" }, lo_comex: { ttl: M, por: "families" }, lo_purchase_docs: { ttl: M, por: "family" },
  lo_purchase_changes: { ttl: C, por: "family" },
  lo_r_staff_count: { ttl: M, por: "cbo" }, lo_staff: { ttl: M, por: "cbo" }, lo_r_staff_people: { ttl: M, por: "area" }, lo_r_staff_hosp: { ttl: M, por: "area" }, lo_r_est_linked: { ttl: M, por: "area" },
  lo_r_est_prod: { ttl: M }, lo_r_capacity: { ttl: M }, lo_establishments: { ttl: M }, lo_sus_production: { ttl: M, por: "proc" }, lo_amb_production: { ttl: M, por: "proc" }, lo_ciha_production: { ttl: M, por: "proc" }, lo_payer_flags: { ttl: M }, lo_ans_benef: { ttl: M }, lo_ans_files: { ttl: M },
  lo_motor_runs: { ttl: 0 }, lo_quarantine: { ttl: 0, soColunas: "id,motor,at" },
  ls_congresses: { ttl: C, por: "area" }, ls_v_people: { ttl: C, por: "area" }, ls_v_apps: { ttl: C, por: "area" }, ls_program_files: { ttl: C, por: "area" }, ls_signals: { ttl: 0, por: "area" }, ls_runs: { ttl: 0 }, ls_programs: { ttl: C, por: "congress_id" },
  ls_sources: { ttl: 0, dono: true }, ls_logs: { ttl: 0, dono: true }, ls_investigations: { ttl: 0, dono: true }, ls_people: { ttl: 0, dono: true }, ls_people_pairs: { ttl: 0, dono: true },
};
const no = (error: string, s: number) => NextResponse.json({ message: error }, { status: s, headers: { "cache-control": "no-store" } });

/** valores de um filtro simples do PostgREST (eq.x ou in.(a,b)); outro operador não serve como trava */
const vals = (v: string | null) => { const m = v?.match(/^eq\.(.+)$/), i = v?.match(/^in\.\((.+)\)$/); return m ? [m[1]] : i ? i[1].split(",").map((x) => x.replace(/^"|"$/g, "")) : null; };

/** conjunto do que a empresa pode ver (códigos das linhas dela, congressos das áreas dela), 10 min em memória */
const esc = new Map<string, { t: number; p: Promise<Set<string>> }>();
function escopo(tab: string, col: string, by: string, ok: string[], token?: string, local?: boolean) {
  const k = `${tab}|${ok.join()}`, h = esc.get(k); if (h && Date.now() - h.t < M * 1000) return h.p;
  const p = (async () => {
    const key = await readKey(local ? undefined : token), out = new Set<string>(); if (!key || !ok.length) return out;
    for (let from = 0; ; from += 1000) {
      const r = await fetch(`${SUPABASE_URL}/rest/v1/${tab}?select=${col}&${by}=in.(${ok.join(",")})&order=${col}.asc&offset=${from}&limit=1000`, { headers: { apikey: SUPABASE_ANON, authorization: `Bearer ${SUPABASE_ANON}`, "x-ls-read": key }, cache: "no-store", signal: AbortSignal.timeout(20_000) });
      if (!r.ok) throw new Error(String(r.status)); const l = (await r.json()) as any[]; for (const x of l) out.add(String(x[col])); if (l.length < 1000) return out;
    }
  })();
  esc.set(k, { t: Date.now(), p }); p.catch(() => esc.delete(k)); return p.catch(() => new Set<string>());
}
/** nomes retirados a pedido (LGPD): saem também da lista de autores. A lista fica só no servidor */
let fora: { t: number; p: Promise<Set<string>> } | null = null;
const retirados = (k: string) => { if (!fora || Date.now() - fora.t > M * 1000) { const p = lerTudo<{ name: string }>(k, "ls_people", "select=name&opt_out=is.true", "id.asc").then((l) => new Set(l.map((x) => normNome(x.name)))); fora = { t: Date.now(), p }; p.catch(() => { fora = null; }); } return fora.p; };
/** a leitura inteira viaja comprimida (4 a 12 vezes menor): no celular com sinal fraco, é a diferença entre abrir e esperar.
 * O Next retira o cabeçalho content-encoding, então o corpo vai comprimido só quando a tela pede (x-gz) e é ela que abre (lib/supa.ts) */
const leve = (req: Request, r: Response) => {
  if (!r.body || req.headers.get("x-gz") !== "1") return r;
  const h = new Headers(r.headers); h.set("content-type", "application/octet-stream"); h.set("vary", "x-gz"); h.delete("content-length");
  return new Response(r.body.pipeThrough(new CompressionStream("gzip") as unknown as TransformStream<Uint8Array, Uint8Array>), { status: r.status, headers: h });
};
async function handle(req: Request, tabela: string, head: boolean) {
  const r = T[tabela]; if (!r) return no("não disponível", 404);
  const local = PREVIEW && localHost((await headers()).get("host"));
  const token = (await cookies()).get(COOKIE)?.value;
  const me: Quem | null = local ? { role: PREVIEW_ME.role, areas: PREVIEW_ME.org?.areas || [], fams: null } : token ? await whoIs(token) : null;
  if (!me) return no("sessão encerrada", 401);
  const url = new URL(req.url), q = url.searchParams, all = q.get("_tudo") === "1"; q.delete("_tudo");
  if ([...q.keys()].some((k) => /select/i.test(k) && k !== "select")) return no("pedido inválido", 400);

  let filtra: ((l: any[]) => any[]) | null = null;
  if (me.role !== "dono") {
    if (r.dono) return NextResponse.json([]); // controle interno da equipe: para o cliente, nada
    if (r.soColunas) q.set("select", r.soColunas);
    if (/\(/.test(q.get("select") || "")) return no("pedido inválido", 400); // sem tabela embutida
    // sem filtro, entra o do contrato; com filtro, ele tem de caber no contrato
    if ((r.por === "area" || r.por === "family") && !q.has(r.por)) q.set(r.por, `in.(${(r.por === "area" ? me.areas : linhas(me)).join(",") || "-"})`);
    if (r.por === "proc") { // produção: só procedimentos das linhas contratadas (sem filtro, só a lista de meses)
      const pedidos = vals(q.get("proc")), dele = await escopo("lo_procedures", "code", "family", linhas(me), token, local);
      if (pedidos ? !pedidos.every((x) => dele.has(x)) : q.get("select") !== "comp") return no("fora do plano contratado", 403);
    } else if (r.por === "congress_id") { // grade: só de congresso das áreas contratadas
      const dele = await escopo("ls_congresses", "id", "area", me.areas, token, local), um = vals(q.get("congress_id"));
      if (um) { if (!um.every((x) => dele.has(x))) return no("fora do plano contratado", 403); }
      else { if (/\*|items|raw/.test(q.get("select") || "*")) return no("fora do plano contratado", 403); filtra = (l) => l.filter((x) => dele.has(x.congress_id)); }
    } else if (r.por === "families") { // coluna em lista (uma mercadoria serve a mais de uma linha)
      const dele = linhas(me), v = q.get("families"), um = v?.match(/^ov\.\{(.+)\}$/)?.[1].split(",");
      if (!v) q.set("families", `ov.{${dele.join(",") || "-"}}`); else if (!um || !um.every((f) => dele.includes(f))) return no("fora do plano contratado", 403);
    } else if (r.por) {
      const ok = r.por === "area" ? vals(q.get("area"))?.every((a) => me.areas.includes(a))
        : r.por === "family" ? vals(q.get("family"))?.every((f) => me.areas.some((a) => linhasDe(me, a).includes(f)))
        : vals(q.get("cbo"))?.every((c) => me.areas.some((a) => !!AREA_CBO[a]?.[c])) || (tabela === "lo_staff" && vals(q.get("person_id"))?.length === 1);
      if (!ok) return no("fora do plano contratado", 403);
    }
  }
  if (me.role !== "dono") {
    // programações: o cliente vê só o que está conferido, com o endereço de quem publicou; a nossa cópia de trabalho não sai daqui
    if (tabela === "ls_program_files") { q.set("status", "eq.aprovado"); filtra = (l) => l.map((x) => ({ ...x, ...("public_url" in x ? { public_url: "" } : {}), ...("storage_path" in x ? { storage_path: "" } : {}), ...(/\/ls-programas\//.test(x.source_url || "") ? { source_url: null } : {}) })); }
    if (tabela === "lo_staff") q.set("opt_out", "eq.false");
    // nome retirado a pedido (LGPD) não viaja: vai só a marca de que saiu
    if (tabela === "ls_v_people") filtra = (l) => l.map((x) => (x.opt_out ? { ...x, name: "", aliases: [], title: null, key: "" } : x));
  }
  const k = await readKey(local ? undefined : token); if (!k) return no("base indisponível agora", 503);
  if (tabela === "lo_works" && !head) {
    let sai: Set<string>; try { sai = await retirados(k); } catch { return no("o banco não respondeu", 503); }
    filtra = (l) => l.map((w) => (Array.isArray(w.authors) ? { ...w, authors: w.authors.filter((a: any) => !sai.has(normNome(a?.name || ""))) } : w));
  }
  // o cliente vê quando foi conferido, nunca o detalhe interno do que o Guardião achou
  if (tabela === "lo_motor_runs" && me.role !== "dono" && !head) filtra = (l) => l.map((x) => (/^(Guardião|Vigia)/.test(x.motor || "") || !x.motor ? { ...x, ...(x.notes ? { notes: x.notes.itens || x.notes.retidos ? null : x.notes } : {}) } : x));
  const h: Record<string, string> = { apikey: SUPABASE_ANON, authorization: `Bearer ${SUPABASE_ANON}`, "x-ls-read": k };
  for (const n of ["accept", "prefer"]) { const v = req.headers.get(n); if (v && (n !== "accept" || /pgrst/.test(v))) h[n] = v; }
  // o cache do Next entrega a cópia VENCIDA a quem chega primeiro e só depois busca a nova (em 26/12/2026 a tela mostrava nome e programação já corrigidos no banco).
  // com a janela de tempo no pedido, cópia vencida nunca é entregue e as páginas de uma tabela são todas da mesma janela
  if (r.ttl) h["x-janela"] = String(Math.floor(Date.now() / 1000 / r.ttl));
  const get = async (qs: URLSearchParams): Promise<Response> => {
    let last: Response | null = null;
    for (let i = 0; i < 2; i++) {
      last = await fetch(`${SUPABASE_URL}/rest/v1/${tabela}?${qs}`, { method: head ? "HEAD" : "GET", headers: h, signal: AbortSignal.timeout(20_000), ...(r.ttl && !head ? { next: { revalidate: r.ttl, tags: [tabela] } } : { cache: "no-store" as const }) }).catch(() => null);
      if (last && last.status < 500) return last;
      await new Promise((x) => setTimeout(x, 600));
    }
    return last || new Response(JSON.stringify({ message: "o banco não respondeu" }), { status: 503 });
  };
  const keep = r.ttl >= M ? `private, max-age=${M / 2}` : r.ttl ? `private, max-age=${r.ttl / 2}` : "private, no-store";
  if (!all) {
    const x = await get(q), o = new Headers({ "content-type": x.headers.get("content-type") || "application/json", "cache-control": x.ok ? keep : "no-store" });
    const cr = x.headers.get("content-range"); if (cr) o.set("content-range", cr);
    if (filtra && x.ok && !head) { const j = await x.json(); return new Response(JSON.stringify(Array.isArray(j) ? filtra(j) : j), { status: x.status, headers: o }); }
    return new Response(head ? null : await x.text(), { status: x.status, headers: o });
  }
  // tabela inteira: o servidor lê as páginas (sempre na ordem fixa pedida) e devolve uma resposta só
  if (!q.get("order")) return no("leitura inteira precisa de ordem", 400);
  const page = async (from: number) => { const p = new URLSearchParams(q); p.set("offset", String(from)); p.set("limit", "1000"); const x = await get(p); if (!x.ok) throw new Error(String(x.status)); return (await x.text()).trim(); };
  const rows = (t: string) => { const j = JSON.parse(t); if (!Array.isArray(j)) throw new Error("formato"); return j.length; };
  let first: string; try { first = await page(0); } catch (e) { return no("o banco não respondeu", Number((e as Error).message) === 403 ? 403 : 503); }
  if (filtra) { // recorte por contrato exige ler inteiro antes de responder
    try { const l: any[] = []; for (let from = 0, t = first; ; ) { const j = JSON.parse(t) as any[]; l.push(...j); if (j.length < 1000) break; from += 1000; t = await page(from); } return leve(req, NextResponse.json(filtra(l), { headers: { "cache-control": keep } })); } catch { return no("o banco não respondeu", 503); }
  }
  const enc = new TextEncoder(), body = (t: string) => t.slice(1, -1);
  const stream = new ReadableStream({
    async start(c) {
      try {
        c.enqueue(enc.encode("[" + body(first)));
        if (rows(first) === 1000) for (let from = 1000; ; from += 3000) {
          const ps = await Promise.all([page(from), page(from + 1000), page(from + 2000)]);
          let end = false; for (const p of ps) { const n = rows(p); if (n) c.enqueue(enc.encode("," + body(p))); if (n < 1000) { end = true; break; } }
          if (end) break;
        }
        c.enqueue(enc.encode("]")); c.close();
      } catch (e) { c.error(e); } // resposta cortada não fecha o JSON: a tela tenta de novo, nunca mostra metade
    },
  });
  return leve(req, new Response(stream, { headers: { "content-type": "application/json", "cache-control": keep } }));
}
export async function GET(req: Request, ctx: { params: Promise<{ tabela: string }> }) { return handle(req, (await ctx.params).tabela, false); }
export async function HEAD(req: Request, ctx: { params: Promise<{ tabela: string }> }) { return handle(req, (await ctx.params).tabela, true); }
