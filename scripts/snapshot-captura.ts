/** Foto da base para a landing de captura (landing-captura/). Só agregados por linha × estado, sem nome de hospital ou pessoa. */
import { ligada } from "../lib/intel/ativas";
import { writeFileSync } from "fs";
import { FAMILIES } from "../components/lonora";
import { readAll } from "../lib/supa";

(async () => {
  const rows = await readAll<any>("lo_v_hospital", "family,cnes,uf,q12,qprev,v12,ref_comp");
  const agg: Record<string, Record<string, { n: number; q: number; p: number; v: number; top: number[] }>> = {};
  let ref = "";
  for (const r of rows) {
    ref = r.ref_comp > ref ? r.ref_comp : ref;
    for (const uf of [r.uf || "?", "BR"]) {
      const a = ((agg[r.family] ||= {})[uf] ||= { n: 0, q: 0, p: 0, v: 0, top: [] });
      if ((r.q12 || 0) > 0) { a.n++; a.top.push(r.q12); }
      a.q += r.q12 || 0; a.p += r.qprev || 0; a.v += Number(r.v12 || 0);
    }
  }
  const fams: any[] = [];
  for (const [area, list] of Object.entries(FAMILIES).filter(([a]) => ligada(a))) for (const f of list || []) {
    if (f.members) continue;
    const by = agg[f.id]; if (!by || !by.BR || by.BR.q < 1) continue;
    const ufs: Record<string, number[]> = {};
    for (const [uf, a] of Object.entries(by)) {
      if (uf === "?") continue;
      a.top.sort((x, y) => y - x);
      const share = a.q ? a.top.slice(0, 5).map((x) => Math.round((x / a.q) * 1000) / 10) : [];
      ufs[uf] = [a.n, a.q, a.p, Math.round(a.v), ...share];
    }
    fams.push({ id: f.id, area, short: f.short, label: f.label, trade: f.trade || "", ufs });
  }
  writeFileSync("landing-captura/data/mercado.json", JSON.stringify({ ref, rows: rows.length, fams }));
  console.log("ok", ref, rows.length, fams.length);
})();
