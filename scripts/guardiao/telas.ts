/**
 * GUARDIÃO · 3ª porta: as TELAS. Abre o sistema como uma pessoa, lê os números que estão ESCRITOS e confere três coisas:
 *   1) o mesmo número (mesmo assunto, mesmo lugar) está escrito igual em todas as telas;
 *   2) ele é igual à conta refeita aqui, direto do banco, por um caminho que não usa o código das telas;
 *   3) nenhum número importante ficou sem etiqueta (tela que perde a etiqueta aparece na lista).
 * Uso: URL=http://127.0.0.1:3111 npx tsx --env-file=.env.local scripts/guardiao/telas.ts
 */
import { ligada } from "../../lib/intel/ativas";
import { chromium, type Page } from "playwright-core";
import { readdirSync } from "node:fs";
import { readAll } from "../../lib/supa";
import { FAMILIES, combineFams, loadLonoraRaw, deriveLonora, talkOf, isBid } from "../../components/lonora";
import { lessons } from "../../components/congressIntel";
import { OSCILA } from "../../lib/intel/firme";
import { falas } from "../../lib/intel/falas";
import { CARIMBOS } from "../../components/livro";
import type { Res } from "./regras";
import { ASSUNTOS, assuntosDe } from "../../lib/intel/assuntos";
import { NEGA, FERRAMENTA } from "../../lib/intel/estadoProg";

type Caso = { area: string; linhas: string[]; ufs: string[]; w: number };
export const CASOS: Caso[] = [
  { area: "vascular", linhas: ["aorta"], ufs: ["SP", "PR"], w: 1440 }, { area: "vascular", linhas: ["varizes", "trombose"], ufs: [], w: 390 },
  { area: "vascular", linhas: ["dap"], ufs: ["SP"], w: 1440 },
  { area: "vascular", linhas: ["varizes"], ufs: [], w: 1440 }, { area: "vascular", linhas: ["carotidas"], ufs: ["MG"], w: 390 },
  { area: "cardiologia", linhas: ["valvas"], ufs: [], w: 1440 }, { area: "cardiologia", linhas: ["coronaria"], ufs: ["MG"], w: 390 },
  { area: "urologia", linhas: ["prostata"], ufs: ["RJ"], w: 1440 }, { area: "ortopedia", linhas: ["joelho"], ufs: [], w: 1440 },
].filter((c) => ligada(c.area)); // área desligada volta a ser conferida quando for ligada
const PG = ["personal", "briefing", "eventos", "perfis", "temas", "hospitais", "palco", "mapa", "leitura", "compras", "ciencia", "pergunte"];
/** onde cada número TEM de aparecer: se a etiqueta sumir da tela, a conferência deixaria de valer sem ninguém notar */
const ONDE: Record<string, string[]> = { vol: ["personal", "briefing", "mapa", "leitura"], varia: ["leitura"], share: ["leitura"], hosp_vol: ["hospitais", "leitura", "personal"], falou: ["perfis"] };
const f = (n: number) => Math.round(n).toLocaleString("pt-BR");
/** o que está escrito vira um número só: "que subiu 13%" e "+13%" são a mesma coisa */
function ler(id: string, t: string): string {
  t = t.replace(/\s+/g, " ").trim();
  if (id === "varia" || id === "hosp_varia") { if (/estável/i.test(t)) return "0"; if (/sem base/i.test(t)) return "sem base"; const m = t.match(/(\d[\d.,]*)\s*(%|×)/); return m ? `${/caiu|[−-]\s*\d/.test(t) ? "-" : "+"}${m[1]}${m[2]}` : t; }
  if (["share", "fatia", "cg_peso"].includes(id)) { if (/menos de 0,1|<\s*0,1/.test(t)) return "<0,1"; const m = t.match(/\d[\d.]*(,\d+)?/); return m ? m[0].replace(/,0$/, "") : t; }
  if (/^um(a)? /i.test(t)) return "1"; const m = t.match(/\d[\d.]*/); return m ? m[0].replace(/\./g, "") : t;
}
const pc = (v: number) => { const s = Math.sign(v) * Math.round(Math.abs(v) * 100 + 1e-9); return !v || !s ? "0" : `${s > 0 ? "+" : "-"}${Math.abs(s)}%`; };
const pt = (v: number) => (v > 0 && v < 0.0005 ? "<0,1" : String(Math.round(v * 1000 + 1e-9) / 10).replace(".", ","));

/** a referência: laços simples sobre o banco, sem passar pelo Livro */
async function conta(c: Caso) {
  const fams = (FAMILIES as any)[c.area] as any[], fam = c.linhas.length === 1 ? fams.find((x) => x.id === c.linhas[0]) : combineFams(c.area as any, fams.filter((x) => c.linhas.includes(x.id)));
  const lo: any = deriveLonora(await loadLonoraRaw(c.area as any, fam), c.area as any, fam, fams), R = new Map<string, string>(), H = lo.hospitals as any[];
  const osc = Math.max(1, ...c.linhas.map((i) => (OSCILA as any)[i] || 1)), va = (q: number, p: number) => (p < 30 ? null : Math.abs(q - p) < 1.96 * Math.sqrt(osc * (q + p)) ? 0 : (q - p) / p);
  const tot = H.reduce((a, h) => a + h.q12, 0), lug = (k: string, l: any[]) => { let q = 0, q2 = 0, p2 = 0, n = 0; for (const h of l) { q += h.q12; if (h.q12 > 0) n++; if (!lo.gapUF.has(h.uf || "")) { q2 += h.q12; p2 += h.qprev; } } R.set(`vol|${k}`, String(q)); R.set(`hosp|${k}`, String(n)); R.set(`share|${k}`, pt(tot ? q / tot : 0)); const g = lo.full ? va(q2, p2) : null; if (g != null && Math.abs(g) <= 3) R.set(`varia|${k}`, pc(g)); };
  lug("BR", H); for (const u of new Set(H.map((h) => h.uf).filter(Boolean))) lug(u, H.filter((h) => h.uf === u)); if (c.ufs.length) lug([...c.ufs].sort().join(","), H.filter((h) => c.ufs.includes(h.uf)));
  for (const h of H) { R.set(`hosp_vol|${h.cnes}`, String(h.q12)); const g = lo.full && !lo.gapUF.has(h.uf || "") ? va(h.q12, h.qprev) : null; if (g != null && Math.abs(g) <= 3) R.set(`hosp_varia|${h.cnes}`, pc(g)); }
  const ab = lo.buys.filter(isBid); R.set("abertos|BR", String(ab.length)); if (c.ufs.length) R.set(`abertos|${[...c.ufs].sort().join(",")}`, String(ab.filter((b: any) => c.ufs.includes(b.uf)).length));
  const [cg, ap, pe] = [await readAll<any>("ls_congresses", "id,name,start_date,end_date,city,state,status,area"), await readAll<any>("ls_appearances", "id,person_id,congress_id,role,talk,session,day,start_time,end_time"), await readAll<any>("ls_people", "id,name", (q: any) => q.is("merged_into", null).eq("opt_out", false))];
  const by = new Map(cg.filter((x) => x.status !== "descartado" && (x.area || "vascular") === c.area).map((x) => [x.id, x])), ids = new Set(pe.map((p) => p.id));
  const L = lessons(falas(ap.filter((a) => by.has(a.congress_id) && ids.has(a.person_id))).map((a: any) => ({ ...a, c: by.get(a.congress_id) })) as any), an = new Map<string, [number, number]>(), quem = new Set<string>();
  for (const l of L) { const y = (by.get(l.key.split("|")[0]).start_date || "").slice(0, 4), t = !!talkOf(fam, l.talk, l.session), o = an.get(y) || [0, 0]; o[0]++; if (t) { o[1]++; l.people.forEach((p) => quem.add(p)); } an.set(y, o); }
  for (const [y, [n, t]] of an) if (n >= 100) R.set(`fatia|${y}`, pt(t / n)); R.set("falou|BR", String(quem.size));
  if (c.linhas.length <= 3) for (const id of c.linhas) for (const s of ASSUNTOS[id] || []) { const f0 = fams.find((x) => x.id === id); R.set(`assunto|${id}.${s.id}`, String(L.filter((l) => talkOf(f0, l.talk, l.session) && assuntosDe(id, l.talk, l.session).includes(s.id)).length)); }
  return R;
}
async function pronta(p: Page) { let a = "", ig = 0; for (let i = 0; i < 90 && ig < 4; i++) { await p.waitForTimeout(400); const t = await p.evaluate(() => `${(document.querySelector(".page") as HTMLElement)?.innerText.length}|${!!document.querySelector(".ab, .wt")}`); t === a && t.endsWith("false") ? ig++ : (ig = 0); a = t; } }
const chrome = () => { try { const d = "/opt/pw-browsers", v = readdirSync(d).find((x) => /^chromium-\d+$/.test(x)); return v ? `${d}/${v}/chrome-linux64/chrome` : undefined; } catch { return undefined; } };

export async function telas(url: string, casos = CASOS): Promise<Res & { lidos: number }> {
  let ok = 0, lidos = 0; const bad: string[] = [], b = await chromium.launch({ executablePath: chrome() });
  for (const c of casos) {
    const nome = `${c.area}/${c.linhas.join("+")}/${c.ufs.join("+") || "Brasil"}`, R = await conta(c), visto = new Map<string, Map<string, string[]>>(), frases = new Map<string, Map<string, Set<string>>>();
    const cx = await b.newContext({ viewport: { width: c.w, height: 900 }, isMobile: c.w < 700, reducedMotion: "reduce", locale: "pt-BR" });
    await cx.addInitScript(([a, l, u]: any) => { if (location.protocol === "about:") return; for (const x of ["previa@lonora.local", "dono"]) localStorage.setItem(`lonora.prefs.${x}`, JSON.stringify({ perfil: "marketing", ufs: u })); localStorage.setItem(`lonora.linhas.${a}`, JSON.stringify(l)); }, [c.area, c.linhas, c.ufs] as any);
    const p = await cx.newPage(); let pg = ""; p.on("pageerror", (e) => bad.push(`${nome} ${pg}: a tela deu erro (${e.message.slice(0, 120)})`));
    for (pg of PG) {
      await p.goto(`${url}/#/${c.area}/${pg}`); await p.waitForTimeout(500); await pronta(p);
      // prova de que o fiscal enxerga: SABOTA=leitura estraga um número nessa tela e a conferência TEM de falhar
      if (process.env.SABOTA === pg) await p.evaluate(() => { const e = document.querySelector<HTMLElement>('[data-n^="vol|"]'); if (e) e.textContent = "123.456"; });
      const l = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>("[data-n]")].map((e) => [e.dataset.n!, e.textContent || ""] as const)), tem = new Set(l.map((x) => x[0].split("|")[0]));
      for (const [k, t] of l) { const id = k.split("|")[0], v = ler(id, t); lidos++; if (!CARIMBOS[id as keyof typeof CARIMBOS]) bad.push(`${nome} ${pg}: etiqueta desconhecida ${k}`); let m = visto.get(k); if (!m) visto.set(k, (m = new Map())); m.set(v, [...new Set([...(m.get(v) || []), pg])]); }
      // frases com número, tenham ou não carimbo: a mesma frase, em outra tela, tem de trazer o mesmo número
      const fr = await p.evaluate(() => { const o: string[] = [], R = document.querySelector(".page") as HTMLElement, ja = new Set<Element>(), w = document.createTreeWalker(R, NodeFilter.SHOW_TEXT); let n: Node | null; while ((n = w.nextNode())) { let e = n.parentElement!; if (!/\d/.test(n.textContent || "") || e.closest("svg, script, style, option, [data-vivo], time") || !e.offsetParent) continue; while (e !== R && /inline|contents/.test(getComputedStyle(e).display)) e = e.parentElement!; if (ja.has(e)) continue; ja.add(e); o.push(e.innerText.replace(/\s+/g, " ").trim().slice(0, 260)); } return o; });
      for (const t of fr) { if (/\d\.\d{1,2}%|\bNaN\b|undefined|Infinity|Invalid Date|\[object|\uFFFD|\bdos (artroplast|angioplast|cirurgia|emboliza|coloca|corre[çc])|^\d+ aulas? de \d+ médicos|hospital compra .* fora do portal/.test(t)) bad.push(`${nome} ${pg}: texto quebrado "${t.slice(0, 90)}"`); if (/\d{1,2}:\d\d|\b20[2-3]\d$|daqui a \d+ dias|^Em \d+ dias/.test(t)) continue; /* contagem de dias é de cada congresso */ const k = t.replace(/(?<![\d.,])(?!20[2-3]\d(?![\d.,]))[+−-]?\d[\d.,]*(?![\d.,]*[ºª°])/g, "#"); /* número de edição (41º, 40º) é parte do nome, não valor */ if ((k.match(/[a-zà-ú]{3,}/gi) || []).length < 4) continue; let m = frases.get(k); if (!m) frases.set(k, (m = new Map())); let q = m.get(pg); if (!q) m.set(pg, (q = new Set())); q.add((t.match(/(?<![\d.,])(?!20[2-3]\d(?![\d.,]))[+−-]?\d[\d.,]*(?![\d.,]*[ºª°])/g) || []).join(" · ")); }
      for (const [id, on] of Object.entries(ONDE)) if (on.includes(pg) && !tem.has(id) && !(pg === "personal" && c.w < 700 && id === "hosp_vol") && !(id === "falou" && c.linhas.length > 1)) bad.push(`${nome} ${pg}: a tela não mostra "${(CARIMBOS as any)[id]}"`);
    }
    for (const [k, m] of visto) {
      const [id, de] = k.split("|"), rot = `${nome}: ${(CARIMBOS as any)[id]} (${de})`;
      if (m.size > 1) bad.push(`${rot} aparece com valores diferentes: ${[...m].map(([v, ps]) => `${v} em ${ps.join(", ")}`).join(" × ")}`); else ok++;
      const r = R.get(k); if (r != null) { const v = [...m.keys()]; if (v.every((x) => x === r)) ok++; else bad.push(`${rot}: a tela diz ${v.join(" e ")}, a conta dá ${r}`); }
    }
    for (const [k, m] of frases) { const u = [...m].filter(([, q]) => q.size === 1).map(([a, q]) => [a, [...q][0]] as const); if (u.length < 2) continue; if (new Set(u.map((x) => x[1])).size > 1) bad.push(`${nome}: a mesma frase com números diferentes: "${k.slice(0, 110)}" ${u.map(([a, v]) => `${v} em ${a}`).join(" × ")}`); else ok++; }
    console.log(`${nome}: ${visto.size} números, ${[...visto].filter(([, m]) => [...m.values()].flat().length > 1).length} deles em mais de uma tela · erros até aqui ${bad.length}`);
    // lista "Todas as edições" (26/12/2026): congresso com aula no banco tem de abrir a programação; sem aula, só "Aguardando" ou "Em pesquisa"
    pg = "congressos"; await p.goto(`${url}/#/${c.area}/${pg}`); await p.waitForTimeout(500); await pronta(p); await p.waitForTimeout(800);
    const todos = p.locator(".lx-filters .seg button", { hasText: "Todos" }).first(); if (await todos.count()) { await todos.click(); await p.waitForTimeout(400); }
    const comAula = new Map<string, number>(), cgs = await readAll<any>("ls_congresses", "id,name,status,start_date,end_date", (q: any) => q.eq("area", c.area)), sai = new Set((await readAll<any>("ls_people", "id,opt_out,merged_into")).filter((x) => x.opt_out || x.merged_into).map((x) => x.id));
    for (const a of await readAll<any>("ls_appearances", "id,congress_id,role,person_id")) if (a.role !== "convidado" && !sai.has(a.person_id)) comAula.set(a.congress_id, (comAula.get(a.congress_id) || 0) + 1);
    const linhas = await p.evaluate(() => [...document.querySelectorAll<HTMLElement>(".lx-table .lx-row:not(.lx-headrow)")].map((e) => [e.dataset.id || "", (e.querySelector(".lx-right") as HTMLElement)?.innerText || "", e.innerText] as const));
    if (linhas.length < cgs.filter((x) => x.status !== "descartado").length) bad.push(`${nome} ${pg}: a lista mostra ${linhas.length} edições e o banco tem mais`);
    for (const [id, bt, tx] of linhas) { const n = comAula.get(id) || 0, abre = /Ver programação|Ver aulas lidas/i.test(bt), x = cgs.find((y) => y.id === id)?.name; lidos++; if (n > 0 !== abre) bad.push(`${nome} ${pg}: ${x} tem ${n} aulas no banco e a tela diz "${bt}"`); else if (NEGA.test(tx) || FERRAMENTA.test(tx)) bad.push(`${nome} ${pg}: frase proibida em ${x}`); else ok++; }
    await cx.close();
  }
  await b.close(); return { ok, bad, lidos };
}
if (/guardiao\/telas\.ts$/.test(process.argv[1] || "")) { const so = process.argv[2]; telas(process.env.URL || "http://127.0.0.1:3111", so ? CASOS.filter((c) => `${c.area}/${c.linhas.join("+")}`.includes(so)) : CASOS).then((r) => { r.bad.slice(0, 60).forEach((x) => console.log("✗", x)); console.log(`Guardião · telas: ${f(r.lidos)} números lidos, ${f(r.ok)} conferências certas, ${r.bad.length} erradas`); process.exit(r.bad.length ? 1 : 0); }).catch((e) => { console.error(e); process.exit(2); }); }
