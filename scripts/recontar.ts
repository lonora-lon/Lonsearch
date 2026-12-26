/** Refaz a contagem de congressos e participações de cada pessoa. Não apaga ninguém: ficha sem participação fica com zero e some das telas. */
import { readAll } from "../lib/supa"; import { gw } from "../lib/gateway";
(async () => {
  const a = await readAll<any>("ls_appearances", "id,person_id,congress_id"), p = (await readAll<any>("ls_people", "id,key,name,congress_count,appearance_count,merged_into")).filter((x) => !x.merged_into), g = new Map<string, { c: Set<string>; n: number }>();
  for (const x of a) { const o = g.get(x.person_id) || { c: new Set<string>(), n: 0 }; o.c.add(x.congress_id); o.n++; g.set(x.person_id, o); }
  const m = p.map((x) => ({ x, c: g.get(x.id)?.c.size || 0, n: g.get(x.id)?.n || 0 })).filter((o) => o.c !== o.x.congress_count || o.n !== o.x.appearance_count).map((o) => ({ id: o.x.id, key: o.x.key, name: o.x.name, congress_count: o.c, appearance_count: o.n }));
  for (let i = 0; i < m.length; i += 300) { const r = await gw([{ action: "upsert", table: "ls_people", onConflict: "id", payload: m.slice(i, i + 300) }]); if ((r[0] as any)?.error) throw new Error((r[0] as any).error); }
  console.log(`${m.length} contagens refeitas`);
})();
