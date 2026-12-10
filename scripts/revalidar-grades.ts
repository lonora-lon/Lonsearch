// Revalida as grades gravadas a partir da pasta de programações (portão gradeOk) e desfaz as que não passam.
import { readAll } from "../lib/supa";
import { gw } from "../lib/gateway";
import { gradeOk } from "../lib/crawler/readFiles";
(async () => {
  // só as grades lidas da pasta de programações (as do robô e as importadas já passaram pela revisão delas)
  const ps = (await readAll<any>("ls_programs", "congress_id,url,items,quality,item_count")).filter((p: any) => /\/storage\/v1\/object\/public\/ls-programas\//.test(p.url || ""));
  const cs = new Map((await readAll<any>("ls_congresses", "id,name,raw")).map((c: any) => [c.id, c]));
  let bad = 0;
  for (const p of ps) {
    const why = gradeOk({ items: p.items || [], quality: p.quality || 0 });
    if (!why) continue;
    const c = cs.get(p.congress_id);
    console.log(`desfazer: ${c?.name} — ${why} (${p.item_count} itens)`);
    bad++;
    if (process.env.DRY === "1") continue;
    await gw([
      { action: "remove", table: "ls_appearances", match: "congress_id", payload: { congress_id: p.congress_id } } as any,
      { action: "remove", table: "ls_programs", match: "congress_id", payload: { congress_id: p.congress_id } },
      { action: "update", table: "ls_congresses", payload: { id: p.congress_id, program_status: "link", raw: { ...(c?.raw || {}), grade_recusada: why } } },
    ]);
  }
  console.log(`${bad} grades desfeitas de ${ps.length}`);
  process.exit(0);
})();
