import { get } from "../http";
import type { Adapter, Candidate } from "../types";
import { jsonLd, metaContent, titleOf, htmlToLines, cleanName, CONGRESS_NAME_RE, vascularScore } from "../text";
import { bestRange, toDate, yearIn, HISTORY_FROM } from "../dates";
import { detectGeo } from "../geo";
import { expandName } from "../text";
import { readAgenda, readWpEvents, readCards, readHeadingCards, readSpecialtyCalendar } from "./agenda";

/** Lê um site oficial de congresso e extrai nome, datas e local. */
export async function readOfficialSite(url: string, fallbackName?: string): Promise<Partial<Candidate> & { ok: boolean; error?: string; html?: string; finalUrl?: string }> {
  const r = await get(url);
  if (!r.ok || !r.text) return { ok: false, error: r.status ? `HTTP ${r.status}` : r.text };
  const html = r.text;
  const ev = jsonLd(html).find((x) => x && /Event/.test(String(x["@type"])) && x.startDate);
  const og = metaContent(html, "og:title") || metaContent(html, "og:site_name");
  const title = titleOf(html);
  const desc = metaContent(html, "description") || metaContent(html, "og:description") || "";
  const lines = htmlToLines(html);
  const head = lines.slice(0, 220).join("\n");
  let name = fallbackName || ev?.name || "";
  if (!name) {
    const parts = [og, title].filter(Boolean).flatMap((x) => String(x).split(/\s+[|–—]\s+|\s+-\s+/)).map((x) => x.trim()).filter((x) => x.length > 2);
    const fromText = head.match(CONGRESS_NAME_RE)?.[1];
    if (fromText) parts.push(fromText.trim());
    const rank = (x: string) => vascularScore(x) * 2 + (CONGRESS_NAME_RE.test(x) ? 6 : 0) + (/20\d\d/.test(x) ? 2 : 0) - (x.length > 110 ? 4 : 0) - (/home|in[ií]cio|bem.vindo|welcome/i.test(x) ? 6 : 0);
    parts.sort((a, b) => rank(b) - rank(a));
    name = parts[0] || "";
    const acr = [og, title].join(" ").match(/\b[A-Z][A-Za-z]*[A-Z]{2,}\b/)?.[0];
    if (acr && !name.includes(acr) && name.length < 110) name = `${acr} · ${name}`;
  }
  name = cleanName(name);
  const refY = yearIn(name) || yearIn(og || "") || yearIn(title || "");
  let start: string | null = null, end: string | null = null, structured = false;
  if (ev?.startDate) { start = toDate(ev.startDate); end = toDate(ev.endDate || ev.startDate); structured = true; }
  else {
    const txt = `${title || ""}\n${og || ""}\n${desc}\n${head}`;
    const rg = bestRange(txt, refY) || bestRange(txt, refY, HISTORY_FROM);
    if (rg) { start = rg.start; end = rg.end; }
  }
  const loc = ev?.location?.address || {};
  const geo = detectGeo(`${ev?.location?.name || ""} ${loc.addressLocality || ""} ${loc.addressRegion || ""} ${title || ""} ${og || ""} ${desc}`);
  return {
    ok: true, html, finalUrl: r.url, name, start_date: start, end_date: end, structured,
    city: loc.addressLocality || geo.city || null, state: geo.state || null, country: geo.country || (geo.city ? "Brasil" : null),
    venue: ev?.location?.name || null, image_url: metaContent(html, "og:image") || null, description: `${desc}\n${head.slice(0, 1500)}`,
  };
}

export const site: Adapter = async (src, log) => {
  if (src.config?.wpEvents) {
    const items = await readWpEvents(src.url!, src.config.wpEvents, { name: src.name, id: src.id });
    log("info", "coleta", `${src.name} · ${items.length} eventos desde 2021 (todas as especialidades, filtro da área a seguir)`);
    return { candidates: items, signals: [] };
  }
  if (src.config?.calendar) {
    // URL com {y}: lê do ano passado até o próximo (páginas que ainda não existem são ignoradas)
    const y0 = new Date().getFullYear();
    const items: any[] = [];
    let ok = 0;
    for (let y = Math.max(2021, y0 - 1); y <= y0 + 1; y++) {
      const r = await readSpecialtyCalendar(String(src.config.calendar).replace("{y}", String(y)), { name: src.name, id: src.id });
      if (r.ok) { ok++; items.push(...r.items); }
    }
    if (!ok) throw new Error("calendário fora do ar");
    log("info", "coleta", `${src.name} · ${items.length} congressos de todas as especialidades (filtro da área a seguir)`);
    return { candidates: items, signals: [] };
  }
  if (src.config?.cards) {
    const reader = src.config.cards === "heading" ? readHeadingCards : readCards;
    const meta = { name: src.name, id: src.id, trusted: src.config?.trusted };
    const a = await reader(src.url!, meta);
    if (!a.ok) throw new Error(`agenda fora do ar (${a.error})`);
    if (src.config.pageParam) {
      for (let n = 2; n <= 15; n++) {
        const u = new URL(src.url!); u.searchParams.set(src.config.pageParam, String(n));
        const more = await reader(u.toString(), meta);
        if (!more.ok || !more.items.length) break;
        a.items.push(...more.items);
      }
    }
    log("info", "coleta", `${src.name} · agenda → ${a.items.length} eventos desde 2021`);
    return { candidates: a.items.map(expandName), signals: [] };
  }
  if (src.config?.agenda) {
    const a = await readAgenda(src.url!, { name: src.name, id: src.id, trusted: src.config?.trusted });
    if (!a.ok) throw new Error(`agenda fora do ar (${a.error})`);
    log("info", "coleta", `${src.name} · agenda → ${a.items.length} eventos desde 2021`);
    return { candidates: a.items, signals: [] };
  }
  const s = await readOfficialSite(src.url!, src.config?.name);
  if (!s.ok) throw new Error(`site fora do ar (${s.error})`);
  if (!s.start_date) log("warn", "extração", `${src.name} · datas não encontradas na página`);
  const c: Candidate = {
    name: s.name || src.name, start_date: s.start_date, end_date: s.end_date,
    city: src.config?.city || s.city, state: src.config?.state || s.state, country: src.config?.country || (src.config?.state ? "Brasil" : s.country), kindHint: src.config?.kind,
    venue: s.venue, official_url: src.url, image_url: s.image_url, description: s.description,
    trusted: src.config?.trusted !== false, structured: !!s.structured, sourceName: src.name, sourceId: src.id, raw: { platform: "site", named: !!src.config?.name },
  };
  log("info", "coleta", `${src.name} · ${c.name}${c.start_date ? ` · ${c.start_date}` : ""}`);
  return { candidates: [c], signals: [] };
};
