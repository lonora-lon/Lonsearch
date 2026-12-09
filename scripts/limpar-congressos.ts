/**
 * Limpeza de congressos (sem IA): descarta da base nomes que não são de congresso (frase de notícia, promoção,
 * evento estrangeiro, título em espanhol, "evento" sem tipo/ano/edição) e completa a UF pelo nome/cidade/fonte.
 * Congresso com programação lida nunca é descartado automaticamente (vai para a lista de revisão).
 * Uso: npx tsx scripts/limpar-congressos.ts   (DRY=1 só mostra)
 */
import { todayBR } from "../lib/crawler/dates";
import { junkEventName } from "../lib/crawler/text";
import { detectGeo } from "../lib/crawler/geo";

const GW = "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/ls-gateway";
const SECRET = process.env.LS_SECRET!;
const DRY = process.env.DRY === "1";
async function gw(body: any) {
  const r = await fetch(GW, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ secret: SECRET, ...body }) });
  if (!r.ok) throw new Error(`gateway ${r.status}: ${await r.text()}`);
  return r.json();
}
const SRC_UF: [RegExp, string, string?][] = [
  [/SOCERGS/i, "RS"], [/SPC \(Paran[aá]\)|prcardio/i, "PR"], [/SBACV-SC/i, "SC"], [/SBACV-RJ|SOCERJ/i, "RJ"],
  [/SBACV-PE/i, "PE"], [/SBACV-BA/i, "BA"], [/SBACV-MG/i, "MG"], [/SBACV-PR/i, "PR"], [/SBACV-GO/i, "GO"], [/SBACV-RS/i, "RS"],
  [/sul.?mato.?grossense|pantaneiro/i, "MS"], [/\bEinstein\b/i, "SP", "São Paulo"], [/\bHCPA\b/i, "RS", "Porto Alegre"], [/de Picos\b/i, "PI", "Picos"],
];
(async () => {
  const { readAll } = await import("../lib/supa");
  const cs = await readAll<any>("ls_congresses", "id,name,area,status,state,city,venue,official_url,raw");
  const files = await readAll<any>("ls_program_files", "congress_id");
  const withGrade = new Set(files.map((f: any) => f.congress_id));
  const upd: any[] = [], review: string[] = [];
  let disc = 0, uf = 0;
  for (const c of cs) {
    if (c.status === "descartado") continue;
    const why = junkEventName(c.name || "");
    if (why) {
      if (withGrade.has(c.id) && /^sem tipo/.test(why)) { review.push(`${c.area} · ${c.name} (${why})`); continue; }
      upd.push({ id: c.id, status: "descartado", raw: { ...(c.raw || {}), descartado_por: why, descartado_em: todayBR() } });
      disc++; console.log(`descartar [${c.area}] ${c.name} — ${why}`);
      continue;
    }
    if (!c.state) {
      // fonte estadual (sociedade regional) ou instituição com sede única = UF conhecida
      const src = JSON.stringify(c.raw?.origins || "");
      const bySrc = SRC_UF.find(([re]) => re.test(src) || re.test(c.name || ""));
      if (bySrc) { upd.push({ id: c.id, state: bySrc[1], ...(bySrc[2] && !c.city ? { city: bySrc[2] } : {}) }); uf++; console.log(`UF [${c.area}] ${c.name} → ${bySrc[1]} (fonte/instituição)`); continue; }
      const g = detectGeo(`${c.name} ${c.venue || ""} ${c.city || ""}`);
      if (g.state) { upd.push({ id: c.id, state: g.state, city: c.city || g.city || null }); uf++; console.log(`UF [${c.area}] ${c.name} → ${g.state}${g.city ? " · " + g.city : ""}`); }
    }
  }
  console.log(`\n${disc} descartados · ${uf} com UF completada · ${review.length} para revisão manual`);
  for (const r of review) console.log("  revisar:", r);
  if (!DRY) for (let i = 0; i < upd.length; i += 80) await gw({ ops: upd.slice(i, i + 80).map((p) => ({ action: "update", table: "ls_congresses", payload: p })) });
})();
