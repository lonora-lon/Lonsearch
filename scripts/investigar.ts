// Varredura completa com o motor v2 (roda no GitHub Actions, onde Internet Archive e Common Crawl respondem).
// Uso: npx tsx scripts/investigar.ts [vascular urologia cardiologia oncologia]
import { todayBR } from "../lib/crawler/dates";
import { readAll } from "../lib/supa";
import { gw1 } from "../lib/gateway";
import { investigate, persistInvestigation } from "../lib/crawler/hunt/investigate";
import { staleProgram } from "../lib/crawler/run";
import { withArea } from "../lib/crawler/areas";

(async () => {
  const areas = process.argv.slice(2).length ? process.argv.slice(2) : ["cardiologia", "vascular", "urologia", "ortopedia", "oncologia", "endocrinologia", "hematologia"];
  const tot = { olhados: 0, encontradas: 0, revisar: 0, arquivos: 0 };
  for (const area of areas) {
    const cs = await readAll<any>("ls_congresses", "id,name,start_date,end_date,official_url,ticket_url,program_url,status,raw,sources", (q) => q.eq("area", area).neq("status", "descartado"));
    const files = await readAll<any>("ls_program_files", "congress_id,hash,status", (q) => q.eq("area", area));
    const known = new Set<string>(files.map((f) => f.hash));
    const ok = new Set(files.filter((f) => f.status !== "revisar").map((f) => f.congress_id));
    // prioridade: o que ainda vai acontecer (mais próximo primeiro), depois o passado mais recente — é o que o cliente usa
    const today = todayBR();
    // quem já foi investigado nos últimos 5 dias fica para depois (a fila anda entre execuções)
    const fresh = (c: any) => c.raw?.files_checked_at && Date.now() - Date.parse(c.raw.files_checked_at) < 5 * 864e5;
    const queue = cs.filter((c) => !ok.has(c.id) && !fresh(c)).sort((a, b) => {
      const fa = (a.start_date || "") >= today, fb = (b.start_date || "") >= today;
      if (fa !== fb) return fa ? -1 : 1;
      return fa ? (a.start_date || "").localeCompare(b.start_date || "") : (b.start_date || "").localeCompare(a.start_date || "");
    });
    console.log(`[${area}] ${queue.length} congressos sem programação aprovada`);
    const work = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const R = await withArea(area as any, () => investigate(c, area, { isStale: (d) => staleProgram(d, c.start_date, c.end_date), budgetMs: 150_000, maxPages: 60, known })).catch((e) => { console.log("erro", c.name, e?.message); return null; });
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, raw: { ...(c.raw || {}), files_checked_at: new Date().toISOString() } } }).catch(() => {});
        if (!R) continue;
        const saved = await persistInvestigation(c, area, R);
        tot.olhados++; if (R.result === "encontrada") tot.encontradas++; if (R.result === "revisar") tot.revisar++; tot.arquivos += saved;
        console.log(`[${area}] ${R.result.padEnd(14)} ${String(Math.round(R.stats.ms / 1000)).padStart(3)}s · ${c.name} (${c.start_date})${R.accepted[0] ? ` → ${R.accepted[0].kind} nota ${R.accepted[0].score} via ${R.accepted[0].method}` : ""}${R.browser.length ? " · navegador" : ""}`);
      }
    };
    await Promise.all([work(), work(), work()]);
    // o que foi guardado vira grade + palestras (portão de qualidade em readFiles.gradeOk)
    const { readStoredPrograms } = await import("../lib/crawler/readFiles");
    const rf = await withArea(area as any, () => readStoredPrograms(area, { log: (m) => console.log(`[${area}] ${m}`) }));
    console.log(`[${area}] ${rf.done} grades lidas · ${rf.talks} atividades`);
  }
  console.log("FIM", JSON.stringify(tot));
})();
