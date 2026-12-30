/**
 * Prova dos números: recalcula por outro caminho o que as telas mostram, linha por linha, e compara.
 * Só leitura. Uso: npx tsx --env-file=.env.local scripts/prova.ts   (sai com erro se algo não bater)
 */
// Leitura gentil: no máximo 2 pedidos por vez e nunca o mesmo pedido duas vezes. O banco é o mesmo das telas: a prova não pode deixá-lo lento.
const real = globalThis.fetch, memo = new Map<string, Promise<string>>(); let run = 0; const wait: (() => void)[] = [];
globalThis.fetch = (async (u: any, i: any) => {
  const k = String(u?.url || u); if (!k.includes("/rest/v1/")) return real(u, i);
  if (!memo.has(k)) memo.set(k, (async () => { if (run >= 2) await new Promise<void>((r) => wait.push(r)); run++; try { for (let n = 0; ; n++) { const r = await real(u, i); if (r.ok) return await r.text(); if (n >= 3) throw new Error(`banco ${r.status}`); await new Promise((x) => setTimeout(x, 3000 * (n + 1))); } } finally { run--; await new Promise((x) => setTimeout(x, 60)); wait.shift()?.(); } })());
  return new Response(await memo.get(k)!, { status: 200, headers: { "content-type": "application/json" } });
}) as any;
import { ligada } from "../lib/intel/ativas";
import { readAll } from "../lib/supa";
import { FAMILIES, loadLonoraRaw, deriveLonora, isOpen, talkOf, combineFams, itemsValue } from "../components/lonora";
import { naoAula } from "../lib/intel/naoAula";
import { congressIntel, lessons } from "../components/congressIntel";
import { buildInsights, priceGroups } from "../components/insights";
import { OSCILA } from "../lib/intel/firme";
import { lugar, variaUF, temaPorAno, quemFalou } from "../components/livro";
import { falas } from "../lib/intel/falas";
import { todayBR } from "../lib/crawler/dates";

let ok = 0; const bad: string[] = [];
const eq = (n: string, a: number, b: number, tol = 0) => { if (Math.abs(a - b) <= tol) ok++; else bad.push(`${n}: ${a} ≠ ${b}`); };
const is = (n: string, c: boolean, d = "") => { if (c) ok++; else bad.push(`${n}${d ? `: ${d}` : ""}`); };
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const out: Record<string, any> = {};

async function main() {
  const today = todayBR();
  const people = await readAll<any>("ls_people", "id,name", (q: any) => q.is("merged_into", null).eq("opt_out", false));
  const pn = new Map(people.map((p) => [p.id, p.name]));
  const allApps = await readAll<any>("ls_appearances", "id,person_id,congress_id,role,talk,session,day,start_time,end_time");
  const allC = await readAll<any>("ls_congresses", "id,name,start_date,end_date,city,state,status,first_seen_at,official_url,venue,area");
  const files = await readAll<any>("ls_program_files", "congress_id,captured_at,status");
  for (const [area, fams] of Object.entries(FAMILIES) as [any, any[]][]) {
    if (!fams?.length || !ligada(area)) continue;
    const cong = allC.filter((c) => c.status !== "descartado" && (c.area || "vascular") === area), byId = new Map(cong.map((c) => [c.id, c]));
    const talks = falas(allApps.filter((a) => byId.has(a.congress_id) && pn.has(a.person_id))).map((a: any) => ({ ...a, c: byId.get(a.congress_id), medico: pn.get(a.person_id) }));
    const cnt = new Map<string, number>(); for (const a of talks) cnt.set(a.congress_id, (cnt.get(a.congress_id) || 0) + 1);
    const gradeIds = new Set([...cnt].filter(([, n]) => n >= 20).map(([i]) => i));
    const ls: any = { area, congresses: cong, byId, files, gradeIds };
    let areaQ = 0, areaP = 0, areaV = 0; const areaH = new Set<string>(), areaB = new Set<string>();
    for (const fam of [...fams, combineFams(area, fams)!]) {
      const multi = !!fam.members, tag = `${area}/${multi ? "TODAS" : fam.id}`;
      const lo: any = deriveLonora(await loadLonoraRaw(area, fam), area, fam, fams);
      is(`${tag} bases responderam`, !lo.miss.length, lo.miss.join(","));
      const H = lo.hospitals, q12 = sum(H.map((h: any) => h.q12)), qp = sum(H.map((h: any) => h.qprev)), v12 = sum(H.map((h: any) => Number(h.v12)));
      const w = lo.comps.slice(-24), l12 = new Set(w.slice(-12)), p12 = new Set(w.slice(0, -12));
      // 1 · soma dos hospitais = soma dos meses = soma dos estados
      eq(`${tag} hospitais × meses (12 m)`, q12, sum(lo.month.filter((m: any) => l12.has(m.comp)).map((m: any) => m.qty)));
      if (lo.full) eq(`${tag} hospitais × meses (12 m antes)`, qp, sum(lo.month.filter((m: any) => p12.has(m.comp)).map((m: any) => m.qty)));
      eq(`${tag} valor hospitais × meses`, v12, sum(lo.month.filter((m: any) => l12.has(m.comp)).map((m: any) => Number(m.value))), 1);
      if (H.length) is(`${tag} janela termina no mês da base`, w[w.length - 1] === H[0].ref_comp, `${w[w.length - 1]} × ${H[0].ref_comp}`);
      is(`${tag} meses corridos sem repetição`, new Set(lo.comps).size === lo.comps.length);
      // 2 · variação: refeita à mão, só com base e estado completo
      const osc = Math.max(1, ...(fam.members || [fam.id]).map((id: string) => (OSCILA as any)[id] || 1)), vari = (q: number, p: number) => (p < 30 ? null : Math.abs(q - p) < 1.96 * Math.sqrt(osc * (q + p)) ? 0 : (q - p) / p), igual = (a: number | null, b: number | null) => (a == null) === (b == null) && (a == null || Math.abs(a - b!) < 1e-9);
      for (const h of H) { if (!igual(lo.full && !lo.gapUF.has(h.uf || "") ? vari(h.q12, h.qprev) : null, h.growth)) bad.push(`${tag} variação de ${h.cnes}`); else ok++; }
      // 2b · Livro dos números: cada estado, e o Brasil, refeitos por outro caminho (laço simples, sem usar o Livro)
      const porUF = new Map<string, { q: number; p: number; h: number }>(); for (const h of H) { const u = h.uf || "", o = porUF.get(u) || { q: 0, p: 0, h: 0 }; o.q += h.q12; o.p += h.qprev; if (h.q12 > 0) o.h++; porUF.set(u, o); }
      for (const [u, o] of porUF) { if (!u) continue; const b = lugar(lo, [u]); eq(`${tag} ${u} volume`, b.vol, o.q); eq(`${tag} ${u} hospitais`, b.hosp, o.h); eq(`${tag} ${u} parte do Brasil`, b.share, q12 ? o.q / q12 : 0, 1e-9); is(`${tag} ${u} variação`, igual(variaUF(lo, u), lo.full && !lo.gapUF.has(u) ? vari(o.q, o.p) : null)); }
      eq(`${tag} Brasil no Livro`, lugar(lo).vol, q12); is(`${tag} variação do Brasil`, igual(lugar(lo).g, lo.natG));
      is(`${tag} hospital único`, new Set(H.map((h: any) => h.cnes)).size === H.length);
      is(`${tag} aberta + endovascular ≤ total`, H.every((h: any) => h.endo12 + h.open12 <= h.q12 && h.q12 >= 0 && h.qprev >= 0));
      if (!multi) { areaQ += q12; areaP += qp; areaV += v12; H.filter((h: any) => h.q12 > 0).forEach((h: any) => areaH.add(h.cnes)); lo.buys.forEach((b: any) => areaB.add(b.id.split(":").slice(1).join(":"))); }
      else { eq(`${tag} = soma das linhas`, q12, areaQ); eq(`${tag} anterior = soma das linhas`, qp, areaP); eq(`${tag} valor = soma das linhas`, v12, areaV, 1); eq(`${tag} hospitais distintos`, H.filter((h: any) => h.q12 > 0).length, areaH.size); eq(`${tag} editais distintos`, lo.buys.length, areaB.size); }
      // 3 · editais
      const op = lo.buys.filter(isOpen);
      is(`${tag} aberto = prazo de hoje em diante e sem resultado`, op.every((b: any) => b.closes_at.slice(0, 10) >= today && !b.prices?.length));
      is(`${tag} valor dos itens não negativo`, lo.buys.every((b: any) => !(itemsValue(b)! < 0)));
      for (const g of priceGroups(lo)) { const u = g.rows.map((r) => r.unit).sort((a, b) => a - b), m = u.length % 2 ? u[(u.length - 1) / 2] : (u[u.length / 2 - 1] + u[u.length / 2]) / 2; eq(`${tag} preço do meio de ${g.label}`, g.med, m, 1e-6); is(`${tag} faixa de ${g.label}`, g.min <= g.p25 && g.p25 <= g.med && g.med <= g.p75 && g.p75 <= g.max); is(`${tag} um voto por edital em ${g.label}`, new Set(g.rows.map((r) => r.b.id)).size === g.n); }
      // 4 · congressos: aula distinta recontada do zero, base certa, passado nunca vira notícia
      const ci = congressIntel(cong, talks as any, lo, today), L = lessons(talks as any);
      const nk = (s: any) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
      const mine = new Set(talks.filter((t: any) => t.talk && !["moderador", "coordenador", "presidente", "debatedor", "secret"].some((r) => (t.role || "").includes(r)) && !naoAula(t.talk)).map((t: any) => [t.congress_id, nk(t.talk), t.day || "", t.start_time || ""].join("|")));
      eq(`${tag} aulas distintas`, L.length, mine.size);
      { // 4b · fatia do tema por ano e quem falou, refeitos sem o Livro
        const ys = new Map<string, [number, number]>(), who = new Set<string>();
        for (const l of L) { const y = (byId.get(l.key.split("|")[0])?.start_date || "").slice(0, 4), t = !!talkOf(fam, l.talk, l.session); if (t) l.people.forEach((p) => who.add(p)); if (!y) continue; const o = ys.get(y) || [0, 0]; o[0]++; if (t) o[1]++; ys.set(y, o); }
        const T = temaPorAno(talks as any, fam); eq(`${tag} anos com aula`, T.size, ys.size);
        for (const [y, [n, t]] of ys) { eq(`${tag} ${y} aulas`, T.get(y)!.aulas, n); eq(`${tag} ${y} aulas do tema`, T.get(y)!.tema, t); }
        eq(`${tag} quem falou`, quemFalou(talks as any, fam).size, who.size);
      }
      for (const x of ci) {
        const n = `${tag} ${x.c.name.slice(0, 40)}`, bl = x.base ? L.filter((l) => l.key.startsWith(`${x.base!.id}|`)) : [];
        eq(`${n} · palestras`, x.talks, bl.length); eq(`${n} · do tema`, x.famTalks, bl.filter((l) => talkOf(fam, l.talk, l.session)).length);
        eq(`${n} · palestrantes`, x.speakers, new Set(bl.flatMap((l) => l.people)).size);
        is(`${n} · frações`, x.famShare >= 0 && x.famShare <= 1 && x.reachShare >= 0 && x.reachShare <= 1 + 1e-9 && x.famTalks <= x.talks);
        eq(`${n} · alcance`, x.reachVol, sum(H.filter((h: any) => x.reachHosp.includes(h.cnes)).map((h: any) => h.q12)));
        is(`${n} · só mostra a própria programação`, x.base ? x.base.id === x.c.id : !x.talks && !x.famTalks && !x.speakers && !x.people.length && !x.reachHosp.length);
        if (x.ant) is(`${n} · edição anterior é outro congresso, já realizado`, !x.base && x.ant.c.id !== x.c.id && (x.ant.c.end_date || x.ant.c.start_date!) < today && x.ant.c.start_date! < x.c.start_date! && x.ant.base?.id === x.ant.c.id);
        is(`${n} · dias até`, x.daysTo === Math.round((Date.parse(x.c.start_date!) - Date.parse(today)) / 864e5));
      }
      const ins = buildInsights(ls, lo, talks as any, today, ci), cb = new Map(ci.map((x) => [x.c.id, x]));
      for (const i of ins) {
        is(`${tag} sinal sem defeito de texto`, !/NaN|undefined|null|Infinity|Invalid|\[object/.test(`${i.k}${i.kl}${i.title}${i.body}${i.chips.map((c) => c.t).join("")}`), i.title);
        const x = i.go[0] === "eventos" && i.go[1] ? cb.get(i.go[1]) : null;
        if (x && /^cg:/.test(i.id)) is(`${tag} sinal de congresso diz de quando é`, !!x.base && !i.past && /desta edição/.test(i.kl), i.title);
        if (/^grade:/.test(i.id)) is(`${tag} “programação disponível” só da edição nova`, !!x && !!x.base && x.future, i.title);
      }
      is(`${tag} sinais com prazo primeiro, pela data`, ins.every((i, k) => !k || (ins[k - 1].due ?? 1e6) <= (i.due ?? 1e6)));
      is(`${tag} sinais sem repetição`, new Set(ins.map((i) => i.id)).size === ins.length);
      out[tag] = { q12, qp, v12: Math.round(v12), h12: H.filter((h: any) => h.q12 > 0).length, esp: lo.peopleBR.n, obras: lo.works.length, estudos: lo.trials.length, abertos: op.length, natG: lo.natG, gap: [...lo.gapUF.keys()].join(",") };
      console.log(`${tag}: ${q12} · ${H.length} hospitais · ${ci.length} congressos · ${ins.length} sinais · falhas até aqui ${bad.length}`);
    }
  }
  if (process.env.SAIDA) (await import("node:fs")).writeFileSync(process.env.SAIDA, JSON.stringify(out));
  console.log(`\n${ok} conferências certas, ${bad.length} erradas`);
  for (const b of bad.slice(0, 60)) console.log("  ✗", b);
  process.exit(bad.length ? 1 : 0);
}
main().catch((e) => { console.error(e); process.exit(2); });
