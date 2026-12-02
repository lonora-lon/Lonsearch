import { gw } from "../lib/gateway";
import { readAll } from "../lib/supa";
(async () => {
  for (const [t, k] of [["ls_appearances","id"],["ls_people","id"],["ls_programs","congress_id"],["ls_signals","id"],["ls_congresses","id"],["ls_logs","id"],["ls_runs","id"],["ls_sources","id"]] as const) {
    const rows = await readAll<any>(t, k);
    for (let i = 0; i < rows.length; i += 50) await gw(rows.slice(i, i + 50).map((r) => ({ action: "remove", table: t, match: k, payload: { [k]: r[k] } })));
    console.log(t, rows.length);
  }
})();
