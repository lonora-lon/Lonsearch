// Varredura única: procura o arquivo da programação de todos os congressos já cadastrados.
import { readAll } from "../lib/supa";
import { archiveProgram } from "../lib/crawler/programFiles";
import { staleProgram } from "../lib/crawler/run";
import { gw1 } from "../lib/gateway";
(async () => {
  const areas = process.argv.slice(2).length ? process.argv.slice(2) : ["vascular", "urologia", "cardiologia"];
  for (const area of areas) {
    const cs = await readAll<any>("ls_congresses", "id,name,start_date,end_date,official_url,ticket_url,program_url,status,raw", (q) => q.eq("area", area).neq("status", "descartado"));
    const files = await readAll<any>("ls_program_files", "congress_id,hash", (q) => q.eq("area", area));
    const shared = new Map<string, number>();
    for (const c of cs) if (c.ticket_url) shared.set(c.ticket_url, (shared.get(c.ticket_url) || 0) + 1);
    let saved = 0, done = 0;
    const queue = cs.filter((c) => c.official_url || c.ticket_url);
    const work = async () => {
      for (let c = queue.shift(); c; c = queue.shift()) {
        const known = new Set<string>(files.filter((f) => f.congress_id === c.id).map((f) => f.hash));
        const cc = { ...c, ticket_url: (shared.get(c.ticket_url || "") || 0) > 1 ? null : c.ticket_url };
        const r = await archiveProgram(cc, area, known, (d) => staleProgram(d, c.start_date, c.end_date), { wayback: () => true }).catch((e) => ({ saved: 0, where: String(e) }));
        await gw1({ action: "update", table: "ls_congresses", payload: { id: c.id, raw: { ...(c.raw || {}), files_checked_at: new Date().toISOString() } } });
        done++; saved += r.saved;
        if (r.saved) console.log(`[${area}] ✓ ${c.name} (${c.start_date}) · ${r.saved} arquivo(s) · ${r.where}`);
      }
    };
    await Promise.all([work(), work(), work(), work()]);
    console.log(`[${area}] fim · ${done} congressos olhados · ${saved} arquivos guardados`);
  }
})();
