/**
 * Limpeza das grades já gravadas (sem IA): letras quebradas, ruído de diagramação e nome de empresa em simpósio satélite.
 * Atualiza ls_appearances (talk, session) e ls_programs (items[].title/session). DRY=1 só mostra.
 */
import { buildVocab, cleanTalk } from "../lib/crawler/cleanTalk";
import { readAll } from "../lib/supa";
import { gw } from "../lib/gateway";

const DRY = process.env.DRY === "1";
(async () => {
  const apps = await readAll<any>("ls_appearances", "key,talk,session");
  const progs = await readAll<any>("ls_programs", "congress_id,items");
  const vocab = buildVocab([...apps.flatMap((a) => [a.talk, a.session]), ...progs.flatMap((p) => (p.items || []).flatMap((i: any) => [i.title, i.session]))].filter((x) => x && !x.includes("�")));
  const upd: any[] = [];
  let ex = 0;
  for (const a of apps) {
    const t = cleanTalk(a.talk, vocab), s = cleanTalk(a.session, vocab);
    if (t !== a.talk || s !== a.session) { upd.push({ key: a.key, talk: t, session: s }); if ((a.talk || "").includes("�") && ex++ < 30) console.log(`· ${a.talk}\n  → ${t}`); }
  }
  const pu: any[] = [];
  for (const p of progs) {
    let ch = false;
    const items = (p.items || []).map((i: any) => { const t = cleanTalk(i.title, vocab), s = cleanTalk(i.session, vocab); if (t !== i.title || s !== i.session) ch = true; return { ...i, title: t, session: s }; });
    if (ch) pu.push({ congress_id: p.congress_id, items });
  }
  const left = upd.filter((u) => `${u.talk}${u.session}`.includes("�")).length;
  console.log(`\npalestras alteradas: ${upd.length} (ainda com �: ${left}) · grades alteradas: ${pu.length}`);
  if (DRY) return;
  for (let i = 0; i < upd.length; i += 200) await gw(upd.slice(i, i + 200).map((p) => ({ action: "update" as const, table: "ls_appearances", match: "key", payload: p })));
  for (const p of pu) await gw([{ action: "update" as const, table: "ls_programs", match: "congress_id", payload: p }]);
  console.log("aplicado");
})();
