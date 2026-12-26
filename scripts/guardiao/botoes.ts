/**
 * GUARDIÃO · os BOTÕES. Aperta cada botão das telas, como cliente e como dono, no computador e no celular, e confere se nada quebra.
 * Nada é gravado: todo pedido que escreve é respondido aqui mesmo, sem chegar ao servidor.
 * Uso: npx tsx scripts/guardiao/botoes.ts [area/linha]     (3111 = cliente, 3112 = dono)
 */
import { chromium, type Page } from "playwright-core";
import { readdirSync } from "node:fs";
import type { Res } from "./regras";
const CLI = ["personal", "briefing", "alertas", "boletim", "descobertas", "eventos", "congressos", "programacoes", "perfis", "palestras", "temas", "palco", "hospitais", "oportunidades", "particular", "mapa", "leitura", "compras", "ciencia", "pesquisadores", "regulacao", "calendario", "pergunte", "metodo"], DONO = ["sistema", "visao", "clientes", "linhas", "buscas", "fontes", "radar", "nomes", "acervo"];
const chrome = () => { try { const d = "/opt/pw-browsers", v = readdirSync(d).find((x) => /^chromium-\d+$/.test(x)); return v ? `${d}/${v}/chrome-linux64/chrome` : undefined; } catch { return undefined; } };
const RUIM = /\bNaN\b|\bundefined\b|\[object |Invalid Date|\uFFFD|Application error|\bnull\b(?=[ ,.])/;
async function pronta(p: Page) { let a = "", ig = 0; for (let i = 0; i < 60 && ig < 3; i++) { await p.waitForTimeout(300); const t = await p.evaluate(() => `${(document.querySelector(".page, main") as HTMLElement)?.innerText.length}|${!!document.querySelector(".ab, .lo-wait")}`); ig = t === a && !t.endsWith("true") ? ig + 1 : 0; a = t; } }
/** botões visíveis, um de cada tipo por página (o mesmo botão repetido em 80 linhas é apertado uma vez) */
const lista = (p: Page) => p.evaluate(() => { const v = new Set<string>(), o: { i: number; t: string }[] = []; [...document.querySelectorAll<HTMLElement>("button, [role=button], [role=link], summary, select")].forEach((e, i) => { if (!e.offsetParent || (e as HTMLButtonElement).disabled || e.closest("nav.sys-menu, .side, .sys-out")) return; const t = (e.getAttribute("aria-label") || e.innerText || e.title || e.tagName).replace(/\s+/g, " ").trim().slice(0, 60), k = `${e.className}|${t.replace(/[^a-zà-ú]+/gi, " ").slice(0, 14)}`, c = `${e.parentElement?.className}|${e.className}`; const n = [...v].filter((x) => x.startsWith(c + "#")).length; if (v.has(k) || n >= 3 || /^sair$|terminar sess/i.test(t)) return; v.add(k); v.add(`${c}#${n}`); o.push({ i, t }); }); return o; });
export async function botoes(casos: { url: string; quem: string; w: number; pgs: string[] }[], area: string, linhas: string): Promise<Res & { n: number }> {
  let ok = 0, n = 0; const bad: string[] = [], b = await chromium.launch({ executablePath: chrome() });
  for (const c of casos) {
    const cx = await b.newContext({ viewport: { width: c.w, height: 900 }, reducedMotion: "reduce", locale: "pt-BR", acceptDownloads: false });
    await cx.addInitScript(([a, l]: any) => { if (location.protocol === "about:") return; (window as any).__name = (f: any) => f; window.print = () => {}; window.confirm = () => false; window.open = () => null; for (const x of ["previa@lonora.local", "dono"]) localStorage.setItem(`lonora.prefs.${x}`, JSON.stringify({ perfil: "marketing", ufs: ["SP"] })); localStorage.setItem(`lonora.linhas.${a}`, JSON.stringify([l])); }, [area, linhas]);
    await cx.route("**/*", (r) => (r.request().method() !== "GET" && r.request().method() !== "HEAD" ? r.fulfill({ status: 200, contentType: "application/json", body: '{"ok":true,"results":[],"lista":[]}' }) : r.continue()));
    const p = await cx.newPage(); let onde = ""; p.on("pageerror", (e) => bad.push(`${onde}: quebrou (${e.message.slice(0, 140)})`));
    for (const pg of c.pgs) {
      const u = `${c.url}/#/${area}/${pg}`; onde = `${c.quem} ${c.w} ${pg}`; await p.goto("about:blank"); await p.goto(u); await pronta(p);
      const L = await lista(p);
      for (const { i, t } of L) {
        onde = `${c.quem} ${c.w} ${pg} · "${t}"`; n++; const antes = bad.length, h0 = await p.evaluate(() => location.hash);
        const foi = await p.evaluate((k) => { const e = [...document.querySelectorAll<HTMLElement>("button, [role=button], [role=link], summary, select")][k]; if (!e || !e.offsetParent) return false; if (e.tagName === "SELECT") { const s = e as HTMLSelectElement; if (s.options.length > 1) { s.selectedIndex = 1; s.dispatchEvent(new Event("change", { bubbles: true })); } } else e.click(); return true; }, i);
        if (!foi) { n--; continue; } await p.waitForTimeout(170);
        const r = await p.evaluate(() => ({ t: document.body.innerText, h: location.hash, d: !!document.querySelector("[role=dialog]"), v: ((document.querySelector(".page, main, .mv, .hq") as HTMLElement)?.innerText || "").length }));
        const m = r.t.match(RUIM); if (m) bad.push(`${onde}: apareceu "${r.t.slice(Math.max(0, m.index! - 40), m.index! + 30).replace(/\s+/g, " ")}"`); else if (r.v < 40) { await p.waitForTimeout(1500); if ((await p.evaluate(() => document.body.innerText.length)) < 80) bad.push(`${onde}: a tela ficou vazia`); }
        if (bad.length === antes) ok++;
        if (r.h !== h0 || r.d || bad.length > antes) { await p.goto("about:blank"); await p.goto(u); await pronta(p); }
      }
    }
    console.log(`${c.quem} ${c.w}: ${n} botões até aqui · erros ${bad.length}`); await cx.close();
  }
  await b.close(); return { ok, bad: [...new Set(bad)], n };
}
if (/botoes\.ts$/.test(process.argv[1] || "")) {
  const [area, linha] = (process.argv[2] || "vascular/aorta").split("/"), A = process.env.URL || "http://127.0.0.1:3111", B = process.env.URL_DONO || "http://127.0.0.1:3112";
  // três frentes ao mesmo tempo (uma atrás da outra levava quase 1 hora)
  const meio = (l: string[], i: number) => l.filter((_, k) => k % 2 === i), casos = [0, 1].flatMap((i) => [{ url: A, quem: "cliente", w: 1440, pgs: meio(CLI, i) }, { url: A, quem: "cliente", w: 390, pgs: meio(CLI, i) }]).concat([{ url: B, quem: "dono", w: 1440, pgs: DONO }]), fila = [...casos], rs: Awaited<ReturnType<typeof botoes>>[] = [];
  Promise.all([0, 1, 2].map(async () => { for (let c; (c = fila.shift());) rs.push(await botoes([c], area, linha)); })).then(() => ({ ok: rs.reduce((x, y) => x + y.ok, 0), n: rs.reduce((x, y) => x + y.n, 0), bad: [...new Set(rs.flatMap((x) => x.bad))] })).then((r) => { r.bad.slice(0, 80).forEach((x) => console.log("✗", x)); console.log(`Guardião · botões: ${r.n} botões apertados, ${r.ok.toLocaleString("pt-BR")} conferências certas, ${r.bad.length} erradas`); process.exit(r.bad.length ? 1 : 0); });
}
