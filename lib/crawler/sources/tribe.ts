import { getJson } from "../http";
import type { Adapter, Candidate } from "../types";
import { decode } from "../text";
import { toDate } from "../dates";

export const tribe: Adapter = async (src, log) => {
  const base = (src.url || "").replace(/\/$/, "");
  let url: string | null = `${base}/wp-json/tribe/events/v1/events?per_page=50&start_date=2021-01-01`;
  const out: Candidate[] = [];
  let pages = 0;
  while (url && pages < 25) {
    const r: any = await getJson<any>(url, undefined, 30000);
    if (!r.ok) throw new Error(`agenda indisponível (${r.error})`);
    for (const e of r.data?.events ?? []) {
      const v = e.venue && !Array.isArray(e.venue) ? e.venue : {};
      const web = (e.website || "").trim();
      out.push({
        name: decode(e.title || ""), start_date: toDate(e.start_date), end_date: toDate(e.end_date),
        city: v.city || null, state: v.stateprovince || v.state || null, country: v.country || "Brasil", venue: v.venue ? decode(v.venue) : null,
        official_url: web ? (web.startsWith("http") ? web : `https://${web}`) : null, ticket_url: e.url,
        image_url: e.image?.url || null, description: decode((e.description || "").replace(/<[^>]+>/g, " ")).slice(0, 1500),
        trusted: !!src.config?.trusted, structured: true, sourceName: src.name, sourceId: src.id, raw: { platform: "tribe", id: e.id },
      });
    }
    url = r.data?.next_rest_url || null;
    pages++;
  }
  log("info", "coleta", `${src.name} · agenda oficial → ${out.length} eventos desde 2021`);
  return { candidates: out, signals: [] };
};
