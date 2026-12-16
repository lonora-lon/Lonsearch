/**
 * M20 · Classificação de aulas por linha de produto (sem IA, só dicionário) e M21 · perfil da empresa.
 * Cada empresa cadastra linhas (nome, termos da tecnologia, aplicações, exclusões). Cada aula recebe UMA classe:
 *  · direta      → o TÍTULO cita um termo da tecnologia
 *  · relacionada → o título cita uma aplicação da linha (sem o termo da tecnologia)
 *  · revisao     → título genérico; só a SESSÃO cita termo/aplicação (precisa de decisão humana)
 *  · fora        → nada acima, ou bate numa exclusão
 * Contagem = aula única (congresso + título + dia + hora): duas pessoas na mesma aula contam uma aula;
 * uma aula que serve a duas linhas conta uma vez no total consolidado.
 * Conta: direta sempre; relacionada só no recorte "ampliada"; revisão só se aprovada; recusada nunca.
 */
import type { Appearance, Congress } from "./store";

export type Line = { id: string; area: string; family: string | null; name: string; terms: string[]; apps: string[]; excl: string[]; mode: "direta" | "ampliada"; version: number; updated_at?: string };
export type Decision = { line_id: string; talk_key: string; decision: "aprovado" | "recusado"; version: number | null; decided_at: string };
export type Klass = "direta" | "relacionada" | "revisao" | "fora";
export type LineTalk = { key: string; congress: Congress; title: string; session: string | null; day: string | null; start: string | null; people: { id: string; role: string }[]; klass: Klass; ev: string; counted: boolean; decision?: Decision["decision"] };

export const KLASS_L: Record<Klass, string> = { direta: "Menção direta", relacionada: "Aplicação relacionada", revisao: "Em revisão", fora: "Fora do recorte" };
export const nrm = (s?: string | null) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** termo casa no começo de palavra (aceita plural e flexão: "endoprotese" pega "endoproteses") */
const rx = (terms: string[]) => (terms.length ? new RegExp(`(^| )(${terms.map((t) => esc(nrm(t))).filter(Boolean).join("|")})`) : null);
const GENERIC = /^(abertura|encerramento|intervalo|coffee|almoco|mesa redonda|debate|discussao|perguntas|novidades|atualizacao|o que ha de novo|novas perspectivas|perspectivas|casos? clinicos?|apresentacao de casos|temas livres|simposio|sessao|conferencia|aula|palestra|tema livre|hot topics?|controversias?)\b/;
export const talkKey = (a: Pick<Appearance, "congress_id" | "talk" | "day" | "start_time">) => `${a.congress_id}|${nrm(a.talk)}|${a.day || ""}|${a.start_time || ""}`;
export const isLeadRole = (r: string) => /moder|coorden|presid|secret|debat/.test(r);

export function classify(line: Pick<Line, "terms" | "apps" | "excl">, title: string, session?: string | null): { klass: Klass; ev: string } {
  const t = nrm(title), s = nrm(session);
  const T = rx(line.terms), A = rx(line.apps), X = rx(line.excl);
  if (!t) return { klass: "fora", ev: "" };
  if (X && (X.test(t) || X.test(s))) return { klass: "fora", ev: `exclusão: ${(t.match(X) || s.match(X))?.[2]}` };
  const mt = T && t.match(T); if (mt) return { klass: "direta", ev: mt[2] };
  const ma = A && t.match(A); if (ma) return { klass: "relacionada", ev: ma[2] };
  const generic = GENERIC.test(t) || t.split(" ").length <= 3;
  const ms = (T && s.match(T)) || (A && s.match(A));
  if (generic && ms) return { klass: "revisao", ev: `sessão cita “${ms[2]}”` };
  return { klass: "fora", ev: "" };
}

/** Aulas únicas da área classificadas para UMA linha, com a decisão da empresa aplicada. */
export function lineTalks(line: Line, apps: Appearance[], byId: Map<string, Congress>, decisions: Decision[]): LineTalk[] {
  const dec = new Map(decisions.filter((d) => d.line_id === line.id).map((d) => [d.talk_key, d]));
  const uniq = new Map<string, LineTalk>();
  for (const a of apps) {
    const c = byId.get(a.congress_id); if (!c || !a.talk) continue;
    const key = talkKey(a);
    let x = uniq.get(key);
    if (!x) {
      const { klass, ev } = classify(line, a.talk, a.session);
      if (klass === "fora") continue;
      const d = dec.get(key)?.decision;
      const counted = d === "recusado" ? false : d === "aprovado" ? true : klass === "direta" || (klass === "relacionada" && line.mode === "ampliada");
      x = { key, congress: c, title: a.talk, session: a.session, day: a.day, start: a.start_time, people: [], klass, ev, counted, decision: d };
      uniq.set(key, x);
    }
    if (!x.people.some((p) => p.id === a.person_id)) x.people.push({ id: a.person_id, role: a.role });
  }
  return [...uniq.values()].sort((a, b) => (b.congress.start_date || "").localeCompare(a.congress.start_date || "") || (a.day || "").localeCompare(b.day || "") || (a.start || "").localeCompare(b.start || ""));
}

/** Aulas elegíveis (denominador) por congresso: aulas únicas com título, de qualquer tema. */
export function gridSize(apps: Appearance[]) {
  const m = new Map<string, Set<string>>();
  for (const a of apps) if (a.talk) { const s = m.get(a.congress_id) || new Set(); s.add(talkKey(a)); m.set(a.congress_id, s); }
  return new Map([...m].map(([k, v]) => [k, v.size]));
}
