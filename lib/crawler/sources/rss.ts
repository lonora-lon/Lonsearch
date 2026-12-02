import { get } from "../http";
import type { Adapter, Signal } from "../types";
import { decode, CONGRESS_NAME_RE, vascularScore, hash, norm, cleanName } from "../text";
import { bestRange } from "../dates";

const DEFAULT_Q = ["congresso cirurgia vascular", "congresso angiologia", "simpósio endovascular", "encontro cirurgia vascular", "congresso vascular 2027", "jornada angiologia"];

export const rss: Adapter = async (src, log) => {
  const queries = (src.query ? src.query.split(",") : DEFAULT_Q).map((q) => q.trim()).filter(Boolean);
  const signals: Signal[] = [];
  const cutoff = Date.now() - 1000 * 86400 * (src.config?.days ?? 150);
  for (const [qi, q] of queries.entries()) {
    if (qi) await new Promise((res) => setTimeout(res, 1500));
    const url = src.url && src.url.includes("{q}") ? src.url.replace("{q}", encodeURIComponent(q)) : `https://news.google.com/rss/search?q=${encodeURIComponent(q)}&hl=pt-BR&gl=BR&ceid=BR:pt-419`;
    const r = await get(url);
    if (!r.ok) { log("warn", "coleta", `Notícias · "${q}" falhou (HTTP ${r.status})`); continue; }
    const items = r.text.match(/<item>[\s\S]*?<\/item>/g) || [];
    let kept = 0;
    for (const it of items) {
      const rawTitle = decode(decode(it.match(/<title>([\s\S]*?)<\/title>/)?.[1] || "")).replace(/<!\[CDATA\[|\]\]>/g, "");
      const pub = it.match(/<pubDate>([\s\S]*?)<\/pubDate>/)?.[1];
      const pubTs = pub ? Date.parse(pub) : NaN;
      if (pub && pubTs < cutoff) continue;
      const publisher = decode(it.match(/<source[^>]*>([\s\S]*?)<\/source>/)?.[1] || "");
      const link = decode(it.match(/<link>([\s\S]*?)<\/link>/)?.[1] || "").trim();
      const title = publisher ? rawTitle.replace(new RegExp(`\\s+-\\s+${publisher.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`), "") : rawTitle;
      const nm = title.match(CONGRESS_NAME_RE)?.[1]?.trim();
      const score = vascularScore(`${nm || ""} ${title}`);
      if (!nm || score < 3) continue;
      const rg = bestRange(title);
      signals.push({
        key: "n-" + hash(norm(nm) + (rg?.start || "")), kind: "noticia", title, url: link, publisher,
        published_at: pub ? new Date(pubTs).toISOString() : null, detected_name: cleanName(nm), detected_date: rg ? `${rg.start}${rg.end !== rg.start ? "|" + rg.end : ""}` : null,
      });
      kept++;
    }
    log("info", "coleta", `Notícias · "${q}" → ${items.length} matérias, ${kept} citam congresso vascular`);
  }
  const uniq = new Map(signals.map((s) => [s.key, s]));
  return { candidates: [], signals: [...uniq.values()] };
};
