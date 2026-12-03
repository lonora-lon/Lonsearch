// Busca web federada (Brave Search API) com consultas geradas pela identidade da edição e fusão RRF.
// Fica desligada enquanto não houver chave guardada no Supabase (ls_private.k = 'brave_key').
import { getJson } from "../http";
import { robotConf } from "../../gateway";
import type { Identity } from "./classify";

export type Hit = { url: string; title: string; snippet: string; query: string; rank: number };

export async function braveKey(): Promise<string | null> {
  return process.env.BRAVE_API_KEY || (await robotConf()).brave_key || null;
}

/** Consultas progressivas: começam amplas e ficam específicas com o que a investigação descobriu. */
export function buildQueries(id: Identity, name: string, hints: { hosts?: string[]; aliases?: string[]; org?: string; city?: string } = {}): string[] {
  const y = id.year;
  const q: string[] = [];
  const nm = `"${id.short}"`;
  q.push(`${nm} ${y} programação científica`);
  q.push(`${nm} ${y} programação filetype:pdf`);
  if (id.acronym) q.push(`"${id.acronym.toUpperCase()} ${y}" programação`);
  for (const h of (hints.hosts || []).slice(0, 2)) q.push(`site:${h} programação ${y}`);
  for (const a of (hints.aliases || []).slice(0, 2)) q.push(`"${a}" ${y} programação`);
  if (hints.org) q.push(`"${hints.org}" ${nm} ${y} programa`);
  if (id.edition) q.push(`"${id.edition}º" ${id.short.split(" ").slice(0, 4).join(" ")} ${y} programação`);
  q.push(`${nm} ${y} "scientific program"`);
  return [...new Set(q)];
}

export async function braveSearch(query: string, key: string): Promise<Hit[]> {
  const r = await getJson<any>(`https://api.search.brave.com/res/v1/web/search?q=${encodeURIComponent(query)}&country=BR&search_lang=pt-br&count=20&safesearch=off`, { "X-Subscription-Token": key, accept: "application/json" }, 20000);
  if (!r.ok) return [];
  return (r.data?.web?.results || []).map((x: any, i: number) => ({ url: x.url, title: x.title || "", snippet: x.description || "", query, rank: i + 1 }));
}

/** Reciprocal Rank Fusion: Σ 1/(k + posição), k = 60. Junta listas de consultas diferentes num ranking só. */
export function rrf(lists: Hit[][], k = 60): { url: string; score: number; hits: Hit[] }[] {
  const m = new Map<string, { url: string; score: number; hits: Hit[] }>();
  for (const l of lists) for (const h of l) {
    const key = h.url.replace(/#.*$/, "").replace(/\/$/, "");
    const e = m.get(key) || { url: h.url, score: 0, hits: [] };
    e.score += 1 / (k + h.rank); e.hits.push(h); m.set(key, e);
  }
  return [...m.values()].sort((a, b) => b.score - a.score);
}
