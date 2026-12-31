/**
 * GUARDIÃO · o DESENHO. Abre as telas em várias larguras e mede: texto por cima de texto ou de ícone, texto saindo da própria caixa e página mais larga que a tela.
 * Nasceu de um erro real (23/12/2026): "Quem sobe ao palco" por cima do ícone vizinho, numa coluna estreita que ninguém tinha fotografado.
 * Uso: URL=http://127.0.0.1:3111 npx tsx scripts/guardiao/desenho.ts [area/página] [larguras]
 */
import { chromium, type Page } from "playwright-core";
import { readdirSync } from "node:fs";
import type { Res } from "./regras";
export const LARG = [360, 390, 768, 1024, 1180, 1280, 1366, 1440, 1728, 1920];
const PG = ["personal", "briefing", "alertas", "eventos", "congressos", "programacoes", "perfis", "temas", "hospitais", "palco", "oportunidades", "particular", "mapa", "leitura", "compras", "ciencia", "pesquisadores", "regulacao", "boletim", "pergunte", "metodo"];
/** roda dentro da página: devolve os defeitos encontrados */
function mede() {
  type R = { l: number; t: number; r: number; b: number }; const out: string[] = [], raiz = document.body;
  const vis = (e: Element) => { if ((e as any).checkVisibility && !(e as any).checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return false; const s = getComputedStyle(e); return s.visibility !== "hidden" && s.opacity !== "0" && (e as HTMLElement).offsetParent !== null; };
  const corta = (e: Element, r: R): R | null => { let x = { ...r }, p: Element | null = e.tagName === "svg" ? e.parentElement : e; for (; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/hidden|clip|auto|scroll/.test(s.overflowX + s.overflowY)) { const q = p.getBoundingClientRect(); x = { l: Math.max(x.l, q.left), t: Math.max(x.t, q.top), r: Math.min(x.r, q.right), b: Math.min(x.b, q.bottom) }; if (x.r - x.l < 2 || x.b - x.t < 2) return null; } if (s.position === "fixed" || s.position === "sticky") return null; } return x; };
  const nome = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 44); const I: { e: Element; r: R; n: string; tx: boolean }[] = [];
  const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT); let n: Node | null;
  while ((n = w.nextNode())) { const e = n.parentElement!; if (!(n.textContent || "").trim() || e.closest("svg, script, style, option, select, [aria-hidden=true], .mv, canvas, noscript") || !vis(e)) continue; const g = document.createRange(); g.selectNodeContents(n); for (const q of g.getClientRects()) { if (q.width < 3 || q.height < 5) continue; const fs = parseFloat(getComputedStyle(e).fontSize), m = Math.max(0, (q.height - fs) / 2); const r = corta(e, { l: q.left, t: q.top + m, r: q.right, b: q.bottom - m }); if (r) I.push({ e, r, n: nome(n.textContent!), tx: true }); } }
  for (const s of raiz.querySelectorAll("svg")) { if (!(s as any).getBoundingClientRect || !s.parentElement || !vis(s.parentElement) || s.closest(".mv")) continue; const q = s.getBoundingClientRect(); if (q.width > 40 || q.width < 6 || q.height < 6) continue; const ps = getComputedStyle(s); if (ps.position === "absolute") continue; const r = corta(s, { l: q.left + 1, t: q.top + 1, r: q.right - 1, b: q.bottom - 1 }); if (r) I.push({ e: s, r, n: "ícone", tx: false }); }
  I.sort((a, b) => a.r.t - b.r.t); const ja = new Set<string>();
  for (let i = 0; i < I.length; i++) for (let k = i + 1; k < I.length && I[k].r.t < I[i].r.b; k++) { const a = I[i], b = I[k]; if (a.e === b.e || (!a.tx && !b.tx)) continue; const x = Math.min(a.r.r, b.r.r) - Math.max(a.r.l, b.r.l), y = Math.min(a.r.b, b.r.b) - Math.max(a.r.t, b.r.t); if (x < 2.5 || y < 3) continue; const ch = `"${a.n}" por cima de "${b.n}"`; if (!ja.has(ch)) { ja.add(ch); out.push(ch); } }
  // texto que passa da borda da caixa onde mora
  for (const a of I) { if (!a.tx) continue; let p: HTMLElement | null = a.e as HTMLElement; while (p && /^inline/.test(getComputedStyle(p).display) && p.parentElement) p = p.parentElement; if (!p) continue; const q = p.getBoundingClientRect(); if (q.width > 20 && a.r.r > q.right + 3 && !/absolute/.test(getComputedStyle(a.e).position)) { const ch = `"${a.n}" sai ${Math.round(a.r.r - q.right)} px da caixa`; if (!ja.has(ch)) { ja.add(ch); out.push(ch); } } }
  // texto espremido: frase em bloco estreito, quase uma palavra por linha, ou letra cortada na altura
  for (const e of raiz.querySelectorAll("b, strong, small, p, span, h2, h3, h4, i, em")) { if (e.closest("svg, .mv, [aria-hidden=true], button.chip") || !vis(e)) continue; const t = (e.textContent || "").trim(), q = e.getBoundingClientRect(), cs = getComputedStyle(e), fs = parseFloat(cs.fontSize); if (!t || e.querySelector("*") || q.width < 4) continue;
    const g = document.createRange(); g.selectNodeContents(e); const ls = new Set([...g.getClientRects()].map((x) => Math.round(x.top))).size, pl = t.split(/\s+/).length; if (ls >= 5 && pl / ls < 1.5) { const ch = `"${nome(t)}" espremido em ${ls} linhas`; if (!ja.has(ch)) { ja.add(ch); out.push(ch); } }
    if (/hidden|clip/.test(cs.overflowY) && q.height > 1 && q.height < fs * .8 && cs.position !== "absolute") { const ch = `"${nome(t)}" cortado na altura`; if (!ja.has(ch)) { ja.add(ch); out.push(ch); } } }
  const d = document.documentElement; if (d.scrollWidth > innerWidth + 1) out.push(`a página passa ${d.scrollWidth - innerWidth} px da tela`);
  return out;
}
async function pronta(p: Page) { let a = "", ig = 0; for (let i = 0; i < 80 && ig < 3; i++) { await p.waitForTimeout(350); const t = await p.evaluate(() => `${(document.querySelector(".page, main") as HTMLElement)?.innerText.length}|${!!document.querySelector(".ab, .wt")}`); t === a && t.endsWith("false") ? ig++ : (ig = 0); a = t; } }
const chrome = () => { try { const d = "/opt/pw-browsers", v = readdirSync(d).find((x) => /^chromium-\d+$/.test(x)); return v ? `${d}/${v}/chrome-linux64/chrome` : undefined; } catch { return undefined; } };
export async function desenho(url: string, casos: [string, string, string[], string[]][], larg = LARG, foto = ""): Promise<Res & { telas: number }> {
  const b = await chromium.launch({ executablePath: chrome() }), D = new Map<string, Set<number>>(); let ok = 0, telas = 0;
  for (const [area, linhas, ufs, pgs] of casos) {
    const cx = await b.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: "reduce", locale: "pt-BR" });
    await cx.addInitScript(([a, l, u]: any) => { if (location.protocol === "about:") return; for (const x of ["previa@lonora.local", "dono"]) localStorage.setItem(`lonora.prefs.${x}`, JSON.stringify({ perfil: "marketing", ufs: u })); if (l) localStorage.setItem(`lonora.linhas.${a}`, JSON.stringify(l.split(","))); }, [area, linhas, ufs] as any);
    const p = await cx.newPage(); await p.addInitScript("window.__name = (f) => f");
    for (const pg of pgs) { await p.setViewportSize({ width: 1440, height: 1000 }); await p.goto(`${url}/#/${area}/${pg}`); await p.waitForTimeout(400); await pronta(p);
      for (const w of larg) { await p.setViewportSize({ width: w, height: 1000 }); await p.waitForTimeout(260); telas++; const l = await p.evaluate(mede); if (!l.length) ok++; for (const x of l) { const k = `${area}/${pg}: ${x}`; if (!D.has(k)) { D.set(k, new Set()); if (foto) await p.screenshot({ path: `${foto}/${area}-${pg}-${w}.jpg`, type: "jpeg", quality: 70, fullPage: true }).catch(() => {}); } D.get(k)!.add(w); } } }
    await cx.close();
  }
  await b.close(); return { ok, telas, bad: [...D].map(([k, s]) => `${k} (largura ${[...s].join(", ")})`) };
}
if (/desenho\.ts$/.test(process.argv[1] || "")) { const [, , so, lg] = process.argv, casos: [string, string, string[], string[]][] = so && so !== "-" ? [[so.split("/")[0], process.env.LINHAS || "", (process.env.UFS || "").split(",").filter(Boolean), (so.split("/")[1] || PG.join(",")).split(",")]] : [["vascular", "aorta", ["SP", "PR"], PG], ["vascular", "", [], ["personal", "briefing", "eventos", "compras", "hospitais"]], ["ortopedia", "joelho", [], ["personal", "hospitais", "eventos", "mapa", "leitura"]]];
  desenho(process.env.URL || "http://127.0.0.1:3111", casos, lg ? lg.split(",").map(Number) : LARG, process.env.FOTO || "").then((r) => { r.bad.slice(0, 120).forEach((x) => console.log("✗", x)); console.log(`Guardião · desenho: ${r.telas} telas medidas, ${r.ok} conferências certas, ${r.bad.length} erradas`); process.exit(r.bad.length ? 1 : 0); }).catch((e) => { console.error(e); process.exit(2); }); }
