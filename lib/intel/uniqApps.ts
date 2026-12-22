/**
 * A mesma participação lida de duas fontes (mesmo congresso, pessoa, aula, dia, hora e papel; muda só o horário de fim ou a sessão)
 * conta UMA vez, e fica a versão mais completa. Vale para todas as telas e para o motor de sinais. Nada é apagado do banco.
 */
const n = (s?: string | null) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
type A = { congress_id: string; person_id: string; talk?: string | null; session?: string | null; day?: string | null; start_time?: string | null; end_time?: string | null; role?: string | null };
export function uniqApps<T extends A>(l: T[]): T[] {
  const w = (x: A) => (x.end_time ? 2 : 0) + (x.session ? 1 : 0);
  const m = new Map<string, T>();
  for (const x of l) { const k = `${x.congress_id}|${x.person_id}|${n(x.talk)}|${x.day || ""}|${(x.start_time || "").slice(0, 5)}|${x.role || ""}`; const o = m.get(k); if (!o || w(x) > w(o)) m.set(k, x); }
  return m.size === l.length ? l : [...m.values()];
}
