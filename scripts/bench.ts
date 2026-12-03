// Teste de desempenho do caçador de programações (base fixa de 40 edições, 5 níveis).
// Uso: npx tsx scripts/bench.ts v1|v2 [rótulo]   — não grava arquivos, só mede.
import { readFileSync } from "node:fs";
import { supa } from "../lib/supa";
import { gw1 } from "../lib/gateway";
import { stats } from "../lib/crawler/http";
import { staleProgram } from "../lib/crawler/run";
import { withArea } from "../lib/crawler/areas";

type Item = { nivel: number; id: string; rotulo: string; publica: string; pista: string };
const bench = JSON.parse(readFileSync("bench/congressos.json", "utf8")) as { congressos: Item[]; niveis: Record<string, string> };
const engine = process.argv[2] || "v1";
const label = process.argv[3] || `${engine} ${new Date().toISOString().slice(0, 16)}`;
const env = process.env.GITHUB_ACTIONS ? "github-actions" : "local";

async function runEngine(c: any, area: string): Promise<{ found: { url: string; kind: string; score?: number; method?: string }[]; extra?: any }> {
  const isStale = (d: string[]) => staleProgram(d, c.start_date, c.end_date);
  if (engine === "v1") {
    const { archiveProgram } = await import("../lib/crawler/programFiles");
    const r = await archiveProgram(c, area, new Set(), isStale, { wayback: () => true, dryRun: true });
    return { found: r.found || [] };
  }
  const { investigate } = await import("../lib/crawler/hunt/investigate");
  const r = await investigate(c, area, { dryRun: true, isStale, budgetMs: 150_000 });
  return { found: r.accepted.map((a) => ({ url: a.url, kind: a.kind, score: a.score, method: a.method })), extra: { result: r.result, strategies: r.strategies, review: r.review.length, discovered: r.discovered.length, rejected: r.rejected.length } };
}

(async () => {
  const ids = bench.congressos.map((x) => x.id);
  const { data } = await supa().from("ls_congresses").select("id,area,name,start_date,end_date,official_url,ticket_url,program_url,sources,raw").in("id", ids);
  const byId = new Map((data || []).map((c: any) => [c.id, c]));
  const results: any[] = [];
  for (const it of bench.congressos) {
    const c = byId.get(it.id);
    if (!c) { results.push({ ...it, erro: "congresso não encontrado no banco" }); continue; }
    const r0 = stats.requests, t0 = Date.now();
    let out: any;
    try { out = await withArea(c.area, () => runEngine(c, c.area)); } catch (e: any) { out = { found: [], erro: String(e?.message || e) }; }
    const ms = Date.now() - t0, req = stats.requests - r0;
    const pista = it.pista.toLowerCase();
    const urls = out.found.map((f: any) => decodeURIComponent(f.url).toLowerCase());
    const status = !out.found.length ? (it.publica === "sim" ? "perdeu" : "nada") : pista ? (urls.some((u: string) => u.includes(pista)) ? "acerto" : "conferir") : "achou (conferir)";
    results.push({ ...it, status, ms, requisicoes: req, achados: out.found, extra: out.extra, erro: out.erro });
    console.log(`[N${it.nivel}] ${status.padEnd(16)} ${String(Math.round(ms / 1000)).padStart(3)}s ${String(req).padStart(4)} req · ${it.rotulo}${out.found.length ? " → " + out.found.map((f: any) => `${f.kind}${f.score != null ? "(" + f.score + ")" : ""} ${f.url}`).join(" | ") : ""}`);
  }
  const sim = results.filter((r) => r.publica === "sim");
  const summary: any = {
    engine, label, env,
    total: results.length,
    com_documento: results.filter((r) => r.achados?.length).length,
    recuperacao_conhecidas: `${sim.filter((r) => r.status === "acerto").length}/${sim.length}`,
    perdidas_conhecidas: sim.filter((r) => r.status === "perdeu").map((r) => r.rotulo),
    tempo_medio_s: Math.round(results.reduce((a, r) => a + (r.ms || 0), 0) / results.length / 1000),
    requisicoes_media: Math.round(results.reduce((a, r) => a + (r.requisicoes || 0), 0) / results.length),
    por_nivel: Object.fromEntries([1, 2, 3, 4, 5].map((n) => { const l = results.filter((r) => r.nivel === n); return [n, `${l.filter((r) => r.achados?.length).length}/${l.length}`]; })),
  };
  console.log("\nRESUMO", JSON.stringify(summary, null, 1));
  try { await gw1({ action: "insert", table: "ls_bench", payload: { label, engine, env, summary, results } }); console.log("resultado gravado em ls_bench"); }
  catch (e: any) { console.log("não gravou no banco:", e?.message || e); }
})();
