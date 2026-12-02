import { get } from "../http";
import type { Adapter, Candidate } from "../types";
import { jsonLd } from "../text";
import { toDate } from "../dates";

export const eventbrite: Adapter = async (src, log) => {
  const queries = (src.query || "cirurgia-vascular,angiologia,endovascular").split(",").map((s) => s.trim()).filter(Boolean);
  const out: Candidate[] = [];
  for (const q of queries) {
    const r = await get(`https://www.eventbrite.com.br/d/brazil/${encodeURIComponent(q.replace(/\s+/g, "-"))}/`);
    if (!r.ok) { log("warn", "coleta", `Eventbrite · "${q}" falhou (HTTP ${r.status || r.text})`); continue; }
    const evs = jsonLd(r.text).filter((x) => x && x["@type"] === "Event");
    for (const e of evs) {
      const addr = e.location?.address || {};
      out.push({
        name: e.name, start_date: toDate(e.startDate), end_date: toDate(e.endDate),
        city: addr.addressLocality || null, state: addr.addressRegion || null, country: addr.addressCountry === "BR" ? "Brasil" : addr.addressCountry || "Brasil",
        venue: e.location?.name || null, ticket_url: e.url, image_url: e.image || null, description: e.description || "",
        structured: true, sourceName: src.name, sourceId: src.id, raw: { platform: "eventbrite" },
      });
    }
    log("info", "coleta", `Eventbrite · "${q}" → ${evs.length} eventos`);
  }
  return { candidates: out, signals: [] };
};
