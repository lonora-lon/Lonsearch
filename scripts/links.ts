/** LINKS: abre o endereço da fonte de cada congresso e diz quais saíram do ar. Só lê. 401/403/429 = o site recusa robô, não é link quebrado. */
import { readAll } from "../lib/supa";
const pub = (u: any): u is string => typeof u === "string" && /^https?:/.test(u) && !/supabase\.co/.test(u);
(async () => {
  const C = (await readAll<any>("ls_congresses", "id,area,name,start_date,status,program_url,official_url,ticket_url,raw")).filter((c) => c.status !== "descartado");
  const fila = C.map((c) => ({ c, us: [...new Set([c.program_url, ...(c.raw?.origins || []).map((o: any) => o.u), c.official_url, c.ticket_url].filter(pub))].slice(0, 4) }));
  const memo = new Map<string, Promise<string>>(), porSite = new Map<string, Promise<any>>();
  const abre = (u: string) => { if (!memo.has(u)) { const h = new URL(u).hostname, antes = porSite.get(h) || Promise.resolve(); const p = antes.then(async () => {
    for (let k = 0; k < 2; k++) try { const r = await fetch(u, { redirect: "follow", signal: AbortSignal.timeout(25000), headers: { "user-agent": "Mozilla/5.0 (compatible; LonoraBot/1.0)" } }); r.body?.cancel().catch(() => {}); if (r.status < 500 || k) return r.ok ? "ok" : [401, 403, 429].includes(r.status) ? "recusa robô" : `erro ${r.status}`; } catch (e: any) { if (k) return `sem resposta (${e?.cause?.code || e?.name || "erro"})`; }
    return "sem resposta"; }); memo.set(u, p); porSite.set(h, p.then(() => new Promise((ok) => setTimeout(ok, 400)))); } return memo.get(u)!; };
  // no máximo 12 congressos por vez: abrir tudo junto fazia site bom parecer fora do ar
  const res: { c: any; us: string[]; r: string[] }[] = []; let i = 0;
  await Promise.all(Array.from({ length: 12 }, async () => { while (i < fila.length) { const { c, us } = fila[i++]; const r: string[] = []; for (const u of us) { r.push(await abre(u)); if (r[r.length - 1] === "ok") break; } res.push({ c, us, r }); } }));
  const cai = (r: string) => r !== "ok" && r !== "recusa robô"; let ok = 0, ruim = 0, parte = 0;
  for (const x of res) { if (x.r.some((r) => !cai(r))) { ok++; if (cai(x.r[0])) { parte++; console.log(`~ ${x.c.area} · ${x.c.name.slice(0, 60)} (${x.c.start_date}): 1º link ${x.r[0]}, outro abre · ${x.us[0]}`); } } else { ruim++; console.log(`✗ ${x.c.area} · ${x.c.name.slice(0, 60)} (${x.c.start_date}): ${x.r[0]} · ${x.us[0]}`); } }
  console.log(`${ok} conferências certas, ${ruim} erradas (${parte} com o primeiro link fora do ar e outro abrindo)`);
})();
