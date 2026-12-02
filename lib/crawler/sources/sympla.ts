import { getJson } from "../http";
import type { Adapter, Candidate } from "../types";
import { toDate } from "../dates";

const DEFAULT_Q = ["vascular", "angiologia", "endovascular", "cirurgia vascular", "flebologia", "ecografia vascular", "doppler vascular", "aorta", "pé diabético", "linfedema", "varizes", "acesso vascular", "angiorradiologia", "trombose"];

export const sympla: Adapter = async (src, log) => {
  const queries = (src.query ? src.query.split(",") : DEFAULT_Q).map((q) => q.trim()).filter(Boolean);
  const seen = new Map<string, Candidate>();
  for (const q of queries) {
    let page = 1, total = 0;
    while (page <= 3) {
      const url = `https://www.sympla.com.br/api/discovery-bff/search?q=${encodeURIComponent(q)}&page=${page}&limit=50`;
      const r = await getJson<any>(url);
      if (!r.ok) { log("warn", "coleta", `Sympla · "${q}" falhou (${r.error})`); break; }
      const ev = r.data?.events?.data ?? [];
      total += ev.length;
      for (const e of ev) {
        if (!e?.name || seen.has(String(e.id))) continue;
        const loc = e.location || {};
        seen.set(String(e.id), {
          name: e.name, start_date: toDate(e.start_date), end_date: toDate(e.end_date),
          city: loc.city || null, state: loc.state || null, country: loc.country && !/brasil/i.test(loc.country) ? loc.country : "Brasil",
          venue: loc.name && !/a definir/i.test(loc.name) ? loc.name : null,
          ticket_url: e.event_url || e.url || null, image_url: e.images?.lg || e.images?.original || null,
          kindHint: e.format || "", structured: true, sourceName: src.name, sourceId: src.id, raw: { platform: "sympla", id: e.id, format: e.format },
        });
      }
      if (!r.data?.events?.pagination?.has_next) break;
      page++;
    }
    log("info", "coleta", `Sympla · "${q}" → ${total} eventos`);
  }
  return { candidates: [...seen.values()], signals: [] };
};
