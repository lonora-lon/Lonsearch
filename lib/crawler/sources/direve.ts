import { get } from "../http";
import type { Adapter, Candidate } from "../types";
import { decode, cleanName } from "../text";
import { HISTORY_FROM } from "../dates";
import { detectGeo, ufFromName } from "../geo";

/** DIREVE (BVS/OPAS): diretório público de eventos em saúde, com datas estruturadas e histórico. Ordenado do mais recente ao mais antigo. */
const BASE = "https://bvs-ecuador.bvsalud.org/direve/";
export const direve: Adapter = async (src, log) => {
  const queries = (src.query || "").split(",").map((q) => q.trim()).filter(Boolean);
  const cands: Candidate[] = [];
  const seen = new Set<string>();
  for (const q of queries) {
    let n = 0;
    for (let page = 1; page <= (src.config?.maxPages ?? 8); page++) {
      const u = `${src.url || BASE}?q=${encodeURIComponent(q)}&filter=&page=${page}`;
      await new Promise((res) => setTimeout(res, 900));
      let r = await get(u, { timeout: 25000 });
      if (r.status === 403 || r.status === 429) { await new Promise((res) => setTimeout(res, 6000)); r = await get(u, { timeout: 25000 }); }
      if (!r.ok) { log("warn", "coleta", `DIREVE · "${q}" falhou (HTTP ${r.status})`); break; }
      const arts = r.text.split('<article class="conteudo-loop">').slice(1);
      if (!arts.length) break;
      let older = 0;
      for (const a of arts) {
        const title = decode((a.match(/<h2[^>]*>([\s\S]*?)<\/h2>/) || [])[1] || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
        const loc = decode((a.match(/<\/div>\s*<div class="row-fluid">\s*([^<]+?)\s*<\/div>/) || [])[1] || "");
        const d = a.match(/Fecha:<\/span>\s*(\d{2})\/(\d{2})\/(\d{4})\s*-\s*(\d{2})\/(\d{2})\/(\d{4})/);
        const link = (a.match(/href="(https?:\/\/[^"]*direve\/resource\/\?id=\d+)"/) || [])[1];
        if (!title || !d) continue;
        const start = `${d[3]}-${d[2]}-${d[1]}`, end = `${d[6]}-${d[5]}-${d[4]}`;
        if (end < HISTORY_FROM) { older++; continue; }
        if (!/pt-br\^Brasil/i.test(loc)) continue;
        const k = title.toLowerCase() + start;
        if (seen.has(k)) continue;
        seen.add(k);
        const place = loc.includes(" - en^") ? loc.split(" - en^")[0].trim() : "";
        const parts = place.split(/\s*[-,]\s*/).filter(Boolean);
        const uf = parts.length > 1 && /^[A-Z]{2}$/.test(parts[parts.length - 1]) ? parts.pop() : undefined;
        const g = detectGeo(`${title} ${place}`);
        cands.push({
          name: cleanName(title), start_date: start, end_date: end < start ? start : end,
          city: parts[0] || g.city || null, state: uf || g.state || ufFromName(parts[0]) || null, country: "Brasil",
          ticket_url: link || null, structured: true, trusted: false, sourceName: src.name, sourceId: src.id, raw: { platform: "direve" },
        });
        n++;
      }
      if (older >= arts.length - 1) break; // já passou de 2021
    }
    log("info", "coleta", `DIREVE · "${q}" → ${n} eventos no Brasil desde 2021`);
  }
  return { candidates: cands, signals: [] };
};
