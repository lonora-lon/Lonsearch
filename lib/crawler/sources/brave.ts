import { getJson } from "../http";
import type { Adapter, Candidate, Signal } from "../types";
import { CONGRESS_NAME_RE, vascularScore, hash, norm, hostOf, cleanName } from "../text";
import { readOfficialSite } from "./site";

const NEWSY = /g1\.globo|uol\.com|folha|estadao|terra\.com|r7\.com|metropoles|cnn|bbc|wikipedia|facebook|instagram|linkedin|youtube|tiktok|x\.com|twitter/;

export const brave: Adapter = async (src, log) => {
  const key = process.env.BRAVE_API_KEY;
  if (!key) { log("warn", "coleta", "Busca web desligada: chave BRAVE_API_KEY não configurada"); return { candidates: [], signals: [], note: "sem chave" }; }
  const queries = (src.query || "congresso cirurgia vascular 2027,simpósio endovascular 2027,encontro angiologia 2027").split(",").map((s) => s.trim());
  const signals: Signal[] = [], cands: Candidate[] = [];
  for (const q of queries) {
    const r = await getJson<any>(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(q)}&country=BR&search_lang=pt-br&count=20`, { "X-Subscription-Token": key });
    if (!r.ok) { log("warn", "coleta", `Busca web · "${q}" falhou (${r.error})`); continue; }
    const res = r.data?.web?.results ?? [];
    for (const x of res) {
      const nm = `${x.title} ${x.description || ""}`.match(CONGRESS_NAME_RE)?.[1];
      if (!nm || vascularScore(`${x.title} ${x.description}`) < 3) continue;
      signals.push({ key: "w-" + hash(x.url), kind: "web", title: x.title, url: x.url, publisher: hostOf(x.url), detected_name: cleanName(nm) });
      if (!NEWSY.test(hostOf(x.url)) && cands.length < 15) {
        const s = await readOfficialSite(x.url);
        if (s.ok && s.start_date) cands.push({ ...(s as any), official_url: x.url, sourceName: src.name, sourceId: src.id, trusted: false, raw: { platform: "web" } });
      }
    }
    log("info", "coleta", `Busca web · "${q}" → ${res.length} resultados`);
  }
  return { candidates: cands, signals };
};
