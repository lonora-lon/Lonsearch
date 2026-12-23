/**
 * Robô que vigia as programações conferidas pela equipe. Abre todo dia o link de cada uma, até o congresso acabar, e avisa na Sala de controle o que mudou.
 * Separado dos outros robôs: não lê programação nova, não grava aula, não troca nada na base. Respeita robots.txt, ritmo por site, login e CAPTCHA (não contorna).
 * Guarda em ls_investigations com engine = 'vigia': uma ficha viva por congresso e uma linha por mudança encontrada (a versão antiga fica, com a data).
 * Uso: npx tsx worker/vigia.ts   ·   DRY=1 não grava   ·   IDS="uuid,uuid" escolhe congressos
 */
import { createHash } from "node:crypto";
import { readAll, supa, SUPABASE_URL } from "../lib/supa";
import { gw1 } from "../lib/gateway";
import { fetchDoc, sniff } from "../lib/crawler/hunt/net";
import { textOf } from "../lib/crawler/hunt/extract";
import { decodeHtml } from "../lib/crawler/readFiles";
import { htmlToLines } from "../lib/crawler/text";
import { compara, limpaLinhas, linksDe, type Foto, type Mudou } from "../lib/crawler/vigia";
import { todayBR } from "../lib/crawler/dates";
const DRY = process.env.DRY === "1", IDS = (process.env.IDS || "").split(",").filter(Boolean);
const deFora = (u?: string | null) => !!u && /^https?:\/\//.test(u) && !u.startsWith(SUPABASE_URL) && !/instagram|facebook|linkedin|youtu\.?be|wa\.me/.test(u);

async function abre(url: string): Promise<{ foto?: Foto; por?: string }> {
  const d = await fetchDoc(url, { timeout: 40000 });
  if (!d.ok || !d.buf) return { por: d.error === "bloqueado pelo robots.txt" ? "o site pede que robôs não leiam esta página" : [401, 403, 429].includes(d.status) ? "o site bloqueia leitura automática" : [404, 410].includes(d.status) ? "a página saiu do ar ou mudou de endereço" : "o site não respondeu" };
  const k = sniff(d.buf, d.mime, d.url), marca = createHash("sha256").update(d.buf).digest("hex").slice(0, 24), html = k === "html" ? decodeHtml(d.buf.slice().buffer as ArrayBuffer) : "";
  if (k === "html" && /captcha|cf-challenge|just a moment|verifique que voc|checking your browser/i.test(html.slice(0, 6000))) return { por: "o site pede confirmação de que é uma pessoa" };
  const linhas = limpaLinhas(k === "html" ? htmlToLines(html) : (await textOf(k || "", d.buf)).text.split("\n"));
  if (k === "html" && linhas.join(" ").length < 200 && !linksDe(html, d.url).length) return { por: "a página monta a programação só no navegador" };
  return { foto: { url, tipo: k || "arquivo", linhas: linhas.slice(0, 3000), arquivos: html ? linksDe(html, d.url) : [], marca } };
}
(async () => {
  const hoje = todayBR(), t0 = Date.now();
  let cs = await readAll<any>("ls_congresses", "id,name,area,start_date,end_date,status,program_url,official_url,raw", (q: any) => (IDS.length ? q.in("id", IDS.slice(0, 80)) : q.neq("status", "descartado").gte("start_date", new Date(Date.now() - 15 * 864e5).toISOString().slice(0, 10))));
  cs = cs.filter((c) => IDS.length || (c.raw?.manual_program && (c.end_date || c.start_date || "") >= hoje));
  const fichas = new Map((((await supa().from("ls_investigations").select("id,congress_id,visited,candidates,stats").eq("engine", "vigia").eq("result", "vigiando").limit(1000)).data as any[]) || []).map((x) => [x.congress_id, x]));
  let mud = 0, sem = 0;
  for (const c of cs) {
    const urls = [...new Set([c.program_url, ...((c.raw?.origins || []) as { u?: string }[]).map((o) => o.u), c.official_url].filter(deFora) as string[])].slice(0, 4);
    const nomes = [...new Set((await readAll<any>("ls_appearances", "id,person_id", (q: any) => q.eq("congress_id", c.id))).map((a) => a.person_id))] as string[], nm: string[] = [];
    for (let i = 0; i < nomes.length; i += 80) nm.push(...(await readAll<any>("ls_people", "id,name", (q: any) => q.in("id", nomes.slice(i, i + 80)))).map((p) => p.name));
    const F = fichas.get(c.id), velhas = new Map(((F?.candidates || []) as Foto[]).map((x) => [x.url, x])), novas: Foto[] = [], naoLi: { url: string; por: string }[] = [], achou: Mudou[] = []; let metade = false;
    for (const u of urls) {
      const r = await abre(u), v = velhas.get(u); if (!r.foto) { naoLi.push({ url: u, por: r.por! }); if (v) novas.push(v); continue; }
      if (v) { const k = compara(v, r.foto, nm); if (k.metade) { metade = true; novas.push(v); continue; } for (const m of k.mudou) if (!achou.some((x) => x.t === m.t && x.de === m.de && x.para === m.para)) achou.push(m); }
      novas.push(r.foto);
    }
    const lidas = novas.filter((x) => !naoLi.some((n) => n.url === x.url)).length, stats = { nome: c.name, links: urls, inicio: c.start_date, em: new Date().toISOString(), desde: F?.stats?.desde || hoje, lidas, sem_leitura: naoLi, metade, motivo: !urls.length ? "sem link de fora para abrir" : lidas ? null : naoLi[0]?.por || "não abriu" };
    if (!lidas) sem++; if (achou.length) mud++;
    console.log(`${c.name}: ${urls.length} links, ${lidas} lidos${metade ? ", página pela metade (guardei a anterior)" : ""}${achou.length ? `, ${achou.length} mudanças` : ""}${stats.motivo ? `, ${stats.motivo}` : ""}`);
    if (DRY) { achou.slice(0, 12).forEach((m) => console.log("   ", JSON.stringify(m).slice(0, 220))); continue; }
    // primeiro a mudança com as duas versões; só depois a foto nova passa a valer
    if (achou.length) await gw1({ action: "insert", table: "ls_investigations", payload: { congress_id: c.id, area: c.area, engine: "vigia", started_at: new Date().toISOString(), finished_at: new Date().toISOString(), result: "mudou", visited: urls, accepted: achou, candidates: [...velhas.values()], stats } });
    const p = { congress_id: c.id, area: c.area, engine: "vigia", finished_at: new Date().toISOString(), result: "vigiando", visited: urls, candidates: novas, stats };
    await gw1(F ? { action: "update", table: "ls_investigations", match: "id", payload: { id: F.id, ...p } } : { action: "insert", table: "ls_investigations", payload: { ...p, started_at: new Date().toISOString() } });
  }
  if (!DRY) await gw1({ action: "insert", table: "lo_motor_runs", payload: { motor: "Vigia de programações", started_at: new Date(t0).toISOString(), finished_at: new Date().toISOString(), status: "ok", accepted: cs.length - sem, rejected: 0, notes: { vigiadas: cs.length, mudaram: mud, sem_leitura: sem } } });
  console.log(`Vigia: ${cs.length} programações, ${mud} mudaram, ${sem} sem leitura`);
  process.exit(0);
})().catch((e) => { console.error(e?.message || e); process.exit(1); });
