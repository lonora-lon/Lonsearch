import { get } from "../http";
import type { Candidate } from "../types";
import { htmlToLines, cleanName, CONGRESS_NAME_RE, vascularScore, links, decode } from "../text";
import { findRanges, bestRange, HISTORY_FROM } from "../dates";
import { detectGeo } from "../geo";

const DATE_HEAD = /^[\s\d,.ºª°/|–—-]*(?:(?:de|a|e|até|ate|to|and)\s+|\d{1,2}[\s,.ºª°/–—-]*|(?:jan|fev|mar|abr|mai|jun|jul|ago|set|out|nov|dez|january|february|march|april|may|june|july|august|september|october|november|december)[a-zçã]*\.?[\s,]*|20\d\d[\s,.:–—-]*)+/i;

/** Lê qualquer página de agenda/eventos: linhas com data + título (na mesma linha ou na seguinte). */
export async function readAgenda(url: string, src: { name: string; id: string; trusted?: boolean }): Promise<{ ok: boolean; error?: string; items: Candidate[] }> {
  const r = await get(url, { timeout: 25000 });
  if (!r.ok) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text, items: [] };
  const lines = htmlToLines(r.text);
  const hrefs = links(r.text, r.url);
  const out: Candidate[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (l.length > 260 || !findRanges(l).length) continue;
    const join = /^[-–—]\s*\d/.test(lines[i + 1] || "") ? `${l} ${lines[i + 1]}` : l;
    const rg = bestRange(join, undefined, HISTORY_FROM);
    if (!rg) continue;
    let title = l.replace(DATE_HEAD, "").replace(/^[\s|:–—-]+/, "").trim();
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
