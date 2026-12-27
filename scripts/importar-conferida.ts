// Troca a programação de um congresso por uma leitura conferida (a fonte é a mesma; muda a qualidade da leitura).
// Uso: npx tsx --env-file=.env.local scripts/importar-conferida.ts lido.json (DRY=1 só mostra; PROVA="frase da fonte com as datas" quando a edição ainda não tem prova)
// Formato: { "<começo do id do congresso>": [{ dia, hora, fim, sessao, tema, papel, medico }] }
// Guarda uma cópia do que havia antes, passa pela mesma porta de verificação e só então retira a leitura antiga.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { readAll } from "../lib/supa";
import { gw, type Op } from "../lib/gateway";
import { hash, notPersonName } from "../lib/crawler/text";
import { personKey } from "../lib/crawler/program";
import { mesmoNome } from "../lib/crawler/quemE";
import { COMMON, nameTokens, normalizePersonName } from "../lib/crawler/people";

const dry = !!process.env.DRY;
const lotes = async (ops: Op[], n = 60) => { for (let i = 0; i < ops.length; i += n) await gw(ops.slice(i, i + n)); };

(async () => {
  const R = JSON.parse(readFileSync(process.argv[2], "utf8")) as Record<string, any[]>;
  const [C, P, A, F] = [await readAll<any>("ls_congresses", "*"), await readAll<any>("ls_people", "id,key,name,aliases,merged_into,opt_out"), await readAll<any>("ls_appearances", "*"), await readAll<any>("ls_program_files", "congress_id,source_url,status")];
  const viva = new Map(P.map((p) => [p.id, p]));
  const area = new Map<string, Set<string>>(), ca = new Map(C.map((c) => [c.id, c.area]));
  for (const a of A) area.set(a.person_id, (area.get(a.person_id) || new Set()).add(ca.get(a.congress_id)));
  const exato = new Map<string, any[]>(), chave = new Map(P.map((p) => [p.key, p]));
  for (const p of P) for (const n of [p.name, ...(p.aliases || [])]) { const k = nameTokens(n).join(" "), v = p.merged_into ? viva.get(p.merged_into) : p; if (v) exato.set(k, [...new Set([...(exato.get(k) || []), v])]); }
  for (const [ini, lista] of Object.entries(R)) {
    const c = C.find((x) => x.id.startsWith(ini)); if (!c) throw new Error("congresso não encontrado: " + ini);
    const velhas = A.filter((a) => a.congress_id === c.id), fonte = F.find((f) => f.congress_id === c.id && f.status === "aprovado")?.source_url || c.program_url || velhas.find((a) => a.source_url)?.source_url;
    if (!/^https?:/.test(fonte || "")) throw new Error("sem link da fonte: " + c.name);
    const daqui = [...new Set(velhas.map((a) => a.person_id))].map((i) => viva.get(i)).filter(Boolean).map((p) => (p.merged_into ? viva.get(p.merged_into) : p));
    const quem = new Map<string, any>(), novos: any[] = [], como = { exato: 0, daqui: 0, chave: 0, novo: 0 }; const amostra: string[] = [];
    for (const nome0 of [...new Set(lista.map((x) => x.medico as string))]) {
      const nome = normalizePersonName(nome0), t = nameTokens(nome); if (t.length < 2 || notPersonName(nome)) { amostra.push("fora: " + nome0); continue; }
      let p: any; const ex = (exato.get(t.join(" ")) || []);
      if (ex.length === 1) { p = ex[0]; como.exato++; }
      else if (ex.length > 1) { p = ex.find((x) => area.get(x.id)?.has(c.area)) || ex[0]; como.exato++; }
      if (!p) { const s = daqui.filter((x) => { return mesmoNome(nome, x.name); }); if (s.length === 1) { p = s[0]; como.daqui++; amostra.push(`${nome} = ${p.name}`); } }
      if (!p && !COMMON.has(t[t.length - 1])) { // sobrenome comum: ficha separada; quem une é a segunda prova, todo dia
        const q = chave.get(personKey(nome)), v = q?.merged_into ? viva.get(q.merged_into) : q; if (v && area.get(v.id)?.has(c.area) && mesmoNome(nome, v.name)) { p = v; como.chave++; amostra.push(`${nome} ~ ${p.name}`); } }
      if (!p) { let key = personKey(nome); if (chave.has(key)) key = t.join("|"); p = { key, name: nome, novo: true }; if (chave.has(key)) p = chave.get(key); else { novos.push(p); chave.set(key, p); exato.set(t.join(" "), [p]); } como.novo++; }
      quem.set(nome0, p);
    }
    console.log(`\n${c.name}: ${velhas.length} → ${lista.length} participações, ${quem.size} pessoas`, JSON.stringify(como)); if (dry) { console.log(amostra.slice(0, 60).join(" · ")); continue; }
    mkdirSync("/home/claude/copia", { recursive: true }); writeFileSync(`/home/claude/copia/leitura-antiga-${ini}.json`, JSON.stringify({ c, velhas }));
    if (process.env.PROVA && !c.raw?.prova_edicao) { c.raw = { ...(c.raw || {}), prova_edicao: process.env.PROVA }; await gw([{ action: "update", table: "ls_congresses", payload: { id: c.id, raw: c.raw } }]); }
    for (let i = 0; i < novos.length; i += 100) { const [r] = await gw([{ action: "upsert", table: "ls_people", onConflict: "key", payload: novos.slice(i, i + 100).map(({ key, name }) => ({ key, name })) }]); for (const x of r as any[]) Object.assign(chave.get(x.key)!, x, { novo: undefined }); }
    const linhas = [...new Map(lista.filter((x) => quem.get(x.medico)?.id && !quem.get(x.medico).opt_out).map((x) => { const pid = quem.get(x.medico).id, k = hash(`${c.id}|${pid}|${x.dia || ""}|${x.hora || ""}|${x.tema}|${x.papel}`); return [k, { key: k, person_id: pid, congress_id: c.id, role: x.papel, talk: x.tema, session: x.sessao || null, day: x.dia || null, start_time: x.hora || null, end_time: x.fim || null, source_url: fonte, source_name: x.medico, origin: "ia" }]; })).values()];
    for (let i = 0; i < linhas.length; i += 200) { const [r] = await gw([{ action: "upsert", table: "ls_appearances", onConflict: "key", payload: linhas.slice(i, i + 200) } as Op]); if (r?.error || r?.barrado) throw new Error("a porta recusou: " + JSON.stringify(r).slice(0, 300)); }
    const nova = new Set(linhas.map((l) => l.key)); const gravadas = (await readAll<any>("ls_appearances", "id,key", (q) => q.eq("congress_id", c.id))); if (gravadas.filter((g) => nova.has(g.key)).length !== linhas.length) throw new Error("gravação incompleta: nada foi retirado");
    await lotes(gravadas.filter((g) => !nova.has(g.key)).map((g) => ({ action: "remove", table: "ls_appearances", payload: { id: g.id } }) as Op), 100);
    await gw([{ action: "update", table: "ls_congresses", payload: { id: c.id, program_status: "encontrada", raw: { ...(c.raw || {}), manual_program: true } } }]);
    console.log(`  gravadas ${linhas.length}, leitura antiga retirada (cópia guardada)`);
  }
  if (!dry) { const { acertaVinculos } = await import("../lib/crawler/vinculos"); console.log(`${await acertaVinculos()} vínculos de hospital acertados`); }
})();
