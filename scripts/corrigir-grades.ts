/**
 * Consistência das grades (sem IA) — mesmas regras do robô:
 *  1. grade de outra edição ou repetida de outro congresso → sai (o congresso volta a "endereço localizado");
 *  2. dia da palestra em texto solto → data ISO (readDay); ambíguo fica sem dia;
 *  3. congresso cadastrado com 1 dia só, mas com grade em dias vizinhos → datas completadas pela própria grade.
 * Uso: DRY=1 npx tsx --env-file=.env.local scripts/corrigir-grades.ts   (mostra)  ·  sem DRY grava e guarda cópia em BACKUP.
 */
import { writeFileSync } from "fs";
import { readAll } from "../lib/supa";
import { gw, gw1, type Op } from "../lib/gateway";
import { readDay } from "../lib/crawler/progDay";
import { staleProgram } from "../lib/crawler/run";

const DRY = process.env.DRY === "1", BACKUP = process.env.BACKUP || "/tmp/lonora-grades-antes.json";
(async () => {
  const cs = (await readAll<any>("ls_congresses", "*")).filter((c) => c.status !== "descartado");
  const byId = new Map(cs.map((c) => [c.id, c]));
  const progs = await readAll<any>("ls_programs", "*");
  const apps = await readAll<any>("ls_appearances", "*");
  const appsOf = new Map<string, any[]>(); for (const a of apps) { const l = appsOf.get(a.congress_id) || []; l.push(a); appsOf.set(a.congress_id, l); }
  const backup: any = { congresses: [], programs: [], appearances: [] };

  // 1) grade de outra edição / repetida
  const drop = new Map<string, string>(), byHash = new Map<string, any[]>();
  for (const p of progs) { const c = byId.get(p.congress_id); if (!c) continue;
    if (staleProgram(p.days || [], c.start_date, c.end_date)) drop.set(c.id, "dias fora da data do congresso");
    if (/anais/i.test(p.url || "")) drop.set(c.id, "anais de trabalhos, não é programação");
    const l = byHash.get(p.hash) || []; l.push(p); byHash.set(p.hash, l); }
  for (const l of byHash.values()) if (l.length > 1) {
    // dono = quem tem mais dias da grade dentro da própria data; empate fica com quem tem o site mais específico
    const fit = (p: any) => { const c = byId.get(p.congress_id); if (!c || drop.has(c.id)) return -1; const inn = (p.days || []).filter((d: string) => { const r = readDay(d, c.start_date, c.end_date).iso; return r && r >= c.start_date && r <= (c.end_date || c.start_date); }).length; return inn; };
    const own = [...l].sort((a, b) => fit(b) - fit(a))[0];
    for (const p of l) if (p !== own && byId.has(p.congress_id) && !drop.has(p.congress_id)) drop.set(p.congress_id, `grade repetida de "${byId.get(own.congress_id)?.name}"`);
  }
  for (const [id, why] of drop) { const c = byId.get(id), rob = (appsOf.get(id) || []).filter((a) => a.origin !== "ia"); console.log(`- grade sai: ${c.name} (${c.start_date}) · ${rob.length} participações · ${why}`);
    backup.programs.push(...progs.filter((p) => p.congress_id === id)); backup.appearances.push(...rob); backup.congresses.push(c); }

  // 2) dias
  const fix = new Map<string, any[]>(); let ok = 0, nul = 0;
  for (const a of apps) { const c = byId.get(a.congress_id); if (!c || !a.day || /^\d{4}-\d{2}-\d{2}$/.test(a.day) || (drop.has(c.id) && a.origin !== "ia")) continue;
    const r = readDay(a.day, c.start_date, c.end_date).iso; r ? ok++ : nul++; backup.appearances.push(a); const l = fix.get(c.id) || []; l.push({ ...a, day: r }); fix.set(c.id, l); }
  console.log(`- dias: ${ok} viram data · ${nul} ficam sem dia`);

  // 3) congresso de "1 dia" com grade em dias vizinhos (10+ participações no dia)
  const range: any[] = [];
  for (const c of cs) { if (!c.start_date || (c.end_date && c.end_date !== c.start_date) || drop.has(c.id)) continue;
    const n = new Map<string, number>(); for (const a of [...(fix.get(c.id) || []), ...(appsOf.get(c.id) || [])]) if (/^\d{4}-/.test(a.day || "")) n.set(a.day, (n.get(a.day) || 0) + 1);
    const ds = [...n].filter(([, k]) => k >= 10).map(([d]) => d).concat(c.start_date).sort(); const s = ds[0], e = ds[ds.length - 1];
    if ((s !== c.start_date || e !== c.start_date) && Date.parse(e) - Date.parse(s) <= 4 * 864e5) { range.push({ c, s, e }); backup.congresses.push(c); console.log(`- datas: ${c.name} ${c.start_date} → ${s} a ${e}`); } }

  if (DRY) return;
  writeFileSync(BACKUP, JSON.stringify(backup)); console.log("cópia:", BACKUP);
  for (const id of drop.keys()) {
    const c = byId.get(id), rob = (appsOf.get(id) || []).filter((a) => a.origin !== "ia").map((a) => a.id);
    for (let i = 0; i < rob.length; i += 100) await gw(rob.slice(i, i + 100).map((x) => ({ action: "remove", table: "ls_appearances", payload: { id: x } } as Op)));
    await gw([{ action: "remove", table: "ls_programs", match: "congress_id", payload: { congress_id: id } } as Op]);
    const raw = { ...(c.raw || {}) }; delete raw.program_hash;
    await gw1({ action: "update", table: "ls_congresses", payload: { id, program_status: "link", raw } });
  }
  const all = [...fix.values()].flat().map((a) => ({ id: a.id, key: a.key, person_id: a.person_id, congress_id: a.congress_id, role: a.role, talk: a.talk, day: a.day }));
  for (let i = 0; i < all.length; i += 300) { const [r] = await gw([{ action: "upsert", table: "ls_appearances", onConflict: "id", payload: all.slice(i, i + 300) } as Op]); if ((r as any)?.error) throw new Error((r as any).error); }
  for (const x of range) await gw1({ action: "update", table: "ls_congresses", payload: { id: x.c.id, start_date: x.s, end_date: x.e } });
  console.log("gravado");
})();
