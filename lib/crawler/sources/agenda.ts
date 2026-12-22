import { get } from "../http";
import type { Candidate } from "../types";
import { htmlToLines, cleanName, CONGRESS_NAME_RE, vascularScore, links, decode } from "../text";
import { findRanges, bestRange, HISTORY_FROM, todayBR } from "../dates";
import { detectGeo } from "../geo";

const DATE_HEAD = /^[\s\d,.ºª°/|–—-]*(?:(?:de|a|e|até|ate|to|and)\s+|\d{1,2}[\s,.ºª°/–—-]*|(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|january|february|march|april|may|june|july|august|september|october|november|december)[a-zçã]*\.?[\s,]*|20\d\d[\s,.:–—-]*)+/i;

const MONTH_ALONE = /^(jan(eiro)?|fev(ereiro)?|mar(ço|co)?|abr(il)?|mai(o)?|jun(ho)?|jul(ho)?|ago(sto)?|set(embro)?|out(ubro)?|nov(embro)?|dez(embro)?)\.?$/i;
const DAY_MONTH = /^\d{1,2}\s+(de\s+)?[a-zç]{3,9}\.?(\s+(de\s+)?20\d\d)?$/i;
/** Data quebrada em várias linhas do cartão ("18" ⏎ "março" ⏎ "2027"; "5 outubro" ⏎ "-" ⏎ "9 outubro") volta a ser uma data só. */
export function joinSplitDates(lines: string[]): string[] {
  const out: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i].trim(), a = (lines[i + 1] || "").trim(), b = (lines[i + 2] || "").trim();
    if (/^\d{1,2}$/.test(l) && Number(l) >= 1 && Number(l) <= 31 && MONTH_ALONE.test(a)) { const y = /^20\d\d$/.test(b); out.push(`${l} de ${a}${y ? ` de ${b}` : ""}`); i += y ? 2 : 1; continue; }
    if (DAY_MONTH.test(l) && /^[-–—]$/.test(a) && DAY_MONTH.test(b)) { out.push(`${l} a ${b}`); i += 2; continue; }
    // cartão com o nome em cima e só "18 março" embaixo: o ano é o do nome ou o da próxima vez que essa data chega
    if (DAY_MONTH.test(l) && !/20\d\d/.test(l) && CONGRESS_NAME_RE.test(out[out.length - 1] || "")) {
      const ty = ((out[out.length - 1] || "").match(/\b(20[2-3]\d)\b/) || [])[1], m = MONTHS.indexOf(l.replace(/^\d{1,2}\s+(de\s+)?/, "").slice(0, 3).toLowerCase()), d = Number(l.match(/^\d+/)![0]), t0 = todayBR();
      if (m >= 0) { const y = Number(t0.slice(0, 4)), md = `${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`; out.push(`${l} de ${ty || (`${y}-${md}` >= t0 ? y : y + 1)}`); continue; }
    }
    out.push(lines[i]);
  }
  return out;
}
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/** Lê qualquer página de agenda/eventos: linhas com data + título (na mesma linha ou na seguinte). */
export async function readAgenda(url: string, src: { name: string; id: string; trusted?: boolean }): Promise<{ ok: boolean; error?: string; items: Candidate[] }> {
  const r = await get(url, { timeout: 25000 });
  if (!r.ok) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text, items: [] };
  const lines = joinSplitDates(htmlToLines(r.text));
  const hrefs = links(r.text, r.url);
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.length > 260 || !findRanges(l).length) continue;
    const join = /^[-–—]\s*\d/.test(lines[i + 1] || "") ? `${l} ${lines[i + 1]}` : l;
    let rg = bestRange(join, undefined, HISTORY_FROM);
    if (!rg) continue;
    let title = l.replace(DATE_HEAD, "").replace(/^[\s|:–—-]+/, "").trim();
    if (/^\(?(encerrado|esgotado|realizado|finalizado)\)?$/i.test(title) || DAY_MONTH.test(title)) title = "";
    // agenda com o nome na linha de cima da data (ex.: Levita: "Jornada Paulista de Urologia 2027 ⏎ 21 a 24/04/2027 ⏎ local")
    const prev = lines[i - 1] || "";
    if ((title.length < 8 || !/[a-zà-ú]{3}/i.test(title)) && prev.length >= 8 && prev.length < 220 && CONGRESS_NAME_RE.test(prev) && !findRanges(prev).length) title = prev;
    if (title.length < 8 || !/[a-zà-ú]{3}/i.test(title)) {
      title = "";
      for (let k = i + 1; k <= i + 3 && k < lines.length; k++) {
        const n = lines[k];
        if (findRanges(n).length && n.length < 40) continue;
        if (n.length >= 8 && n.length < 220) { title = n; break; }
      }
    }
    if (!title) continue;
    title = title.replace(/\s*(mais informa[cç][oõ]es|saiba mais|inscreva-se|leia mais).*$/i, "").replace(/,?\s+(de|em|no|na|dia|dias)\s+\d{1,2}\b.*$/i, "").replace(/,\s+(no|na|em)\s+.*$/i, "").replace(/[.,;\s]+$/, "").trim();
    // data sem ano ("24 a 26 de setembro") + ano no título ("Congresso SOCERGS 2026") → vale o ano do título
    const ty = Number((title.match(/\b(20[2-3]\d)\b/) || [])[1]);
    if (ty && !/\b20\d\d\b/.test(join.replace(title, "")) && rg.start.slice(0, 4) !== String(ty)) { const r2 = bestRange(join.replace(title, ""), ty, HISTORY_FROM); if (r2 && r2.start.startsWith(String(ty))) rg = r2; }
    const key = title.toLowerCase() + rg.start;
    if (seen.has(key)) continue;
    seen.add(key);
    const geo = detectGeo(`${title} ${lines[i + 1] || ""}`);
    const link = hrefs.find((h) => h.text && title.toLowerCase().includes(h.text.toLowerCase().slice(0, 25)) && h.text.length > 6);
    out.push({
      name: cleanName(title.match(CONGRESS_NAME_RE) && vascularScore(title) < 3 ? title : title), start_date: rg.start, end_date: rg.end,
      city: geo.city || null, state: geo.state || null, country: geo.country || null,
      ticket_url: link && !/\.(jpg|png|pdf)$/i.test(link.href) ? link.href : url,
      structured: false, trusted: !!src.trusted, sourceName: src.name, sourceId: src.id, raw: { platform: "agenda" },
    });
  }
  return { ok: true, items: out };
}

/** Eventos publicados como "posts" de WordPress (ex.: AMB), título no padrão "14 a 17/04/27 Nome do congresso". */
export async function readWpEvents(base: string, type: string, src: { name: string; id: string }): Promise<Candidate[]> {
  const out: Candidate[] = [];
  for (let page = 1; page <= 12; page++) {
    const r = await get(`${base.replace(/\/$/, "")}/wp-json/wp/v2/${type}?per_page=50&page=${page}&_fields=title,link,content,date`, { timeout: 30000 });
    if (!r.ok) break;
    let arr: any[] = [];
    try { arr = JSON.parse(r.text); } catch { break; }
    if (!arr.length) break;
    for (const e of arr) {
      const t = decode(String(e?.title?.rendered || "")).replace(/\s+/g, " ").trim();
      const yr = Number(String(e?.date || "").slice(0, 4)) || undefined;
      const rg = bestRange(t, yr && /\/\d{2,4}\b/.test(t) ? undefined : yr, HISTORY_FROM);
      if (!rg) continue;
      const name = t.replace(DATE_HEAD, "").replace(/^[\s|:–—-]+/, "").trim();
      const body = decode(String(e?.content?.rendered || "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").slice(0, 1500);
      const geo = detectGeo(`${name} ${body.slice(0, 600)}`);
      out.push({ name: cleanName(name), start_date: rg.start, end_date: rg.end, city: geo.city || null, state: geo.state || null, country: geo.country || null, ticket_url: e.link, description: body, structured: false, trusted: false, sourceName: src.name, sourceId: src.id, raw: { platform: "agenda" } });
    }
    if (arr.length < 50) break;
  }
  return out;
}

/** Agenda em cartões: <span>dd/mm/aaaa</span> <h2>Nome</h2> <p>datas | local</p> … link (ex.: portal da SBU). */
export async function readCards(url: string, src: { name: string; id: string; trusted?: boolean }): Promise<{ ok: boolean; error?: string; items: Candidate[] }> {
  const r = await get(url, { timeout: 25000 });
  if (!r.ok) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text, items: [] };
  const out: Candidate[] = [];
  const re = /<span>\s*(\d{2})\/(\d{2})\/(20\d\d)\s*<\/span>[\s\S]{0,400}?<h[2-4][^>]*>([\s\S]*?)<\/h[2-4]>[\s\S]{0,200}?<p[^>]*>([\s\S]*?)<\/p>[\s\S]{0,400}?(?:href="([^"]+)")?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(r.text))) {
    const [, d, mo, y, h, p, href] = m;
    const name = decode(h.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    const info = decode(p.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!name) continue;
    const start = `${y}-${mo}-${d}`;
    if (start < HISTORY_FROM) continue;
    const rg = bestRange(`${info} ${y}`, undefined, HISTORY_FROM);
    const place = info.split(/[|,]/).slice(1).join(" ").trim();
    const geo = detectGeo(`${name} ${place}`);
    out.push({
      name: cleanName(name), start_date: start, end_date: rg && rg.start === start ? rg.end : start,
      city: geo.city || null, state: geo.state || null, country: geo.country || (place && !geo.state ? place : null),
      ticket_url: href || url, description: info,
      structured: true, trusted: !!src.trusted, sourceName: src.name, sourceId: src.id, raw: { platform: "cards" },
    });
  }
  return { ok: true, items: out };
}

const UF_NAME: [string, string][] = [["Acre","AC"],["Alagoas","AL"],["Amap[áa]","AP"],["Amazonas","AM"],["Bahia","BA"],["Cear[áa]","CE"],["Distrito Federal","DF"],["Esp[íi]rito Santo","ES"],["Goi[áa]s","GO"],["Maranh[ãa]o","MA"],["Mato Grosso do Sul","MS"],["Mato Grosso","MT"],["Minas Gerais","MG"],["Par[áa]","PA"],["Para[íi]ba","PB"],["Paran[áa]","PR"],["Pernambuco","PE"],["Piau[íi]","PI"],["Rio de Janeiro","RJ"],["Rio Grande do Norte","RN"],["Rio Grande do Sul","RS"],["Rond[ôo]nia","RO"],["Roraima","RR"],["Santa Catarina","SC"],["S[ãa]o Paulo","SP"],["Sergipe","SE"],["Tocantins","TO"]];
const MES: Record<string, string> = { jan: "01", fev: "02", mar: "03", abr: "04", mai: "05", jun: "06", jul: "07", ago: "08", set: "09", out: "10", nov: "11", dez: "12" };
/** Cartões com título em <h2–h4> e, logo abaixo, local + datas curtas ("8 A 10 abr 27", "30 set A 2 out 27") — ex.: agenda da SBC. */
export async function readHeadingCards(url: string, src: { name: string; id: string; trusted?: boolean }): Promise<{ ok: boolean; error?: string; items: Candidate[] }> {
  const r = await get(url, { timeout: 25000 });
  if (!r.ok) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text, items: [] };
  const parts = r.text.split(/<h[2-4][^>]*>/i).slice(1);
  const out: Candidate[] = [];
  const DR = /(\d{1,2})\s*(?:([a-z]{3})[a-zç]*\.?\s*)?(?:a|até|-|–)\s*(\d{1,2})\s*([a-z]{3})[a-zç]*\.?\s*(?:de\s*)?(\d{2}|20\d\d)\b|(\d{1,2})\s*([a-z]{3})[a-zç]*\.?\s*(?:de\s*)?(\d{2}|20\d\d)\b/i;
  for (const p of parts) {
    const end = p.search(/<\/h[2-4]>/i);
    if (end < 0) continue;
    const name = decode(p.slice(0, end).replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
    if (!name || name.length < 6 || name.length > 200) continue;
    const body = p.slice(end, end + 2500);
    const text = decode(body.replace(/<[^>]+>/g, "\n")).split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
    const stop = text.findIndex((t) => /saiba mais|leia mais|inscreva/i.test(t));
    const head = text.slice(0, stop > 0 ? stop : 6);
    const place = head.find((t) => !/\d/.test(t) && t.length > 3 && t.length < 80) || "";
    const dl = head.join(" ");
    if (!DR.test(dl)) continue;
    const m = dl.match(DR)!;
    const yy = (y: string) => (y.length === 2 ? "20" + y : y);
    let start: string, endD: string;
    if (m[1]) { const y = yy(m[5]); const me = MES[m[4].toLowerCase()]; const ms = m[2] ? MES[m[2].toLowerCase()] || me : me; if (!me) continue; start = `${y}-${ms}-${m[1].padStart(2, "0")}`; endD = `${y}-${me}-${m[3].padStart(2, "0")}`; }
    else { const y = yy(m[8]); const me = MES[m[7].toLowerCase()]; if (!me) continue; start = endD = `${y}-${me}-${m[6].padStart(2, "0")}`; }
    if (start < HISTORY_FROM) continue;
    const href = (body.match(/href="(https?:\/\/[^"#]+)"/i) || [])[1];
    const uf = UF_NAME.find(([n]) => new RegExp(`,\\s*${n}$`, "i").test(place));
    const geo0 = detectGeo(`${name} ${place}`);
    const geo = geo0.state || !uf ? geo0 : { ...geo0, state: uf[1], city: place.split(",")[0].trim(), country: "Brasil" };
    const foreign = !geo.state && /,\s*(EUA|USA|Portugal|Espanha|Fran[cç]a|Alemanha|It[aá]lia|Holanda|Inglaterra|Reino Unido|Argentina|Chile|Uruguai|Paraguai|Col[oô]mbia|M[eé]xico|Peru|Canad[aá]|Jap[aã]o|China|[A-Z][a-z]+, [A-Z]{2,}$)/.test(place);
    out.push({
      name: cleanName(name), start_date: start, end_date: endD,
      city: geo.city || null, state: geo.state || null, country: geo.country || (foreign ? place.split(",").pop()!.trim() : null),
      official_url: href && !/cardiol\.br|instagram|facebook|whatsapp/.test(href) ? href : null, ticket_url: href || url, description: place,
      structured: true, trusted: !!src.trusted, sourceName: src.name, sourceId: src.id, raw: { platform: "cards" },
    });
  }
  return { ok: true, items: out };
}

const MES_UP: Record<string, string> = { JAN: "01", FEV: "02", MAR: "03", ABR: "04", MAI: "05", JUN: "06", JUL: "07", AGO: "08", SET: "09", OUT: "10", NOV: "11", DEZ: "12" };
/** Calendário editorial por especialidade (ex.: usebip "Calendário de Congressos Médicos AAAA"): blocos "UF Especialidade / 4–7 SET / Nome / … / Local (UF)". */
export async function readSpecialtyCalendar(url: string, src: { name: string; id: string }): Promise<{ ok: boolean; error?: string; items: Candidate[] }> {
  const r = await get(url, { timeout: 30000 });
  if (!r.ok) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text, items: [] };
  const year = (url.match(/(20\d\d)(?!.*20\d\d)/) || [])[1];
  if (!year) return { ok: false, error: "sem ano na URL", items: [] };
  const text = decode(r.text.replace(/<\/?[a-z][^>\n]*>/gi, "\n")).replace(/\r/g, "");
  const L = text.split("\n").map((x) => x.replace(/\s+/g, " ").trim()).filter(Boolean);
  const out: Candidate[] = [];
  const DR = /^(\d{1,2})(?:\s*([A-Z]{3}))?\s*(?:[–-]\s*(\d{1,2}))?\s+([A-Z]{3})$/;
  const MES_LO: Record<string, string> = Object.fromEntries(Object.entries(MES_UP).map(([k, v]) => [k.toLowerCase(), v]));
  const seen = new Set<string>();
  const push = (c: Candidate) => { const k = c.name.toLowerCase() + c.start_date; if (!seen.has(k)) { seen.add(k); out.push(c); } };
  // Formato "Especialidade 21–23 out · Cidade (UF)" + nome na linha seguinte
  const D2 = /^(.{3,60}?) (\d{1,2})(?:\s*([a-z]{3}))?\s*(?:[–-]\s*(\d{1,2}))?\s+([a-z]{3})\s*·\s*(.+)$/i;
  for (let i = 0; i < L.length - 1; i++) {
    const m = L[i].match(D2);
    if (!m || !MES_LO[m[5].toLowerCase()]) continue;
    const name = L[i + 1].replace(/\s+(Novo|Acompanhar)$/i, "");
    if (!/[a-zà-ú]{3}/i.test(name) || name.length > 220) continue;
    const me = MES_LO[m[5].toLowerCase()], ms = m[3] ? MES_LO[m[3].toLowerCase()] || me : me;
    const start = `${year}-${ms}-${m[2].padStart(2, "0")}`, end = `${year}-${me}-${(m[4] || m[2]).padStart(2, "0")}`;
    if (start < HISTORY_FROM) continue;
    const pm = m[6].match(/^(.*?)\s*\(([A-Z]{2})\)\s*$/);
    push({
      name: cleanName(name), start_date: start, end_date: end < start ? start : end,
      city: pm && !/confirmar/i.test(pm[1]) ? pm[1].split(/[–-]/).pop()!.trim() : null, state: pm ? pm[2] : null, country: "Brasil",
      ticket_url: url, description: `Especialidade: ${m[1]}`,
      structured: true, trusted: false, sourceName: src.name, sourceId: src.id, raw: { platform: "calendario", specialty: m[1] },
    });
  }
  for (let i = 1; i < L.length - 3; i++) {
    const m = L[i].match(DR);
    if (!m || !MES_UP[m[4]]) continue;
    const head = L[i - 1].match(/^([A-Z]{2}) (.{3,60})$/);
    if (!head) continue;
    const name = L[i + 1];
    if (!/[a-zà-ú]{3}/i.test(name) || name.length > 220) continue;
    const spec = head[2];
    const placeLine = L.slice(i + 2, i + 5).find((x) => /\([A-Z]{2}\)\s*$/.test(x)) || "";
    const me = MES_UP[m[4]], ms = m[2] ? MES_UP[m[2]] || me : me;
    const start = `${year}-${ms}-${m[1].padStart(2, "0")}`;
    const end = `${year}-${me}-${(m[3] || m[1]).padStart(2, "0")}`;
    if (start < HISTORY_FROM) continue;
    const cityM = placeLine.match(/(?:,\s*)?([^,]+?)\s*\(([A-Z]{2})\)\s*$/);
    const venue = placeLine.includes(",") ? placeLine.split(",").slice(0, -1).join(",").trim() : null;
    push({
      name: cleanName(name), start_date: start, end_date: end < start ? start : end,
      city: cityM ? cityM[1].trim() : null, state: head[1], country: "Brasil", venue,
      ticket_url: url, description: `Especialidade: ${spec}`,
      structured: true, trusted: false, sourceName: src.name, sourceId: src.id, raw: { platform: "calendario", specialty: spec },
    });
  }
  return { ok: true, items: out };
}

/** Agendas que põem a data no endereço do evento (ex.: ABM Educação Permanente: /eventos/2024/11/28/nome.html). */
export async function readDatedLinks(url: string, src: { name: string; id: string; trusted?: boolean }): Promise<{ ok: boolean; error?: string; items: Candidate[] }> {
  const r = await get(url, { timeout: 25000 });
  if (!r.ok) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text, items: [] };
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (const h of links(r.text, r.url)) {
    const m = h.href.match(/\/(20\d\d)\/(0[1-9]|1[0-2])\/(0[1-9]|[12]\d|3[01])\/[^/?#]+/);
    if (!m || !h.text || h.text.length < 8 || /^(saiba mais|leia mais|inscreva)/i.test(h.text)) continue;
    const start = `${m[1]}-${m[2]}-${m[3]}`;
    if (start < HISTORY_FROM || seen.has(h.href)) continue;
    seen.add(h.href);
    const title = h.text.replace(/\s+/g, " ").trim();
    const name = title === title.toUpperCase() ? title.toLowerCase().replace(/(^|\s)(\p{L})/gu, (_, s, c) => s + c.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E|Em)\b/g, (w) => w.toLowerCase()) : title;
    const geo = detectGeo(name);
    out.push({ name: cleanName(name), start_date: start, end_date: start, city: geo.city || null, state: geo.state || null, country: geo.country || null, ticket_url: h.href, structured: false, trusted: !!src.trusted, sourceName: src.name, sourceId: src.id, raw: { platform: "agenda" } });
  }
  return { ok: true, items: out };
}
