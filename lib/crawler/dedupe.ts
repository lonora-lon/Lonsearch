import { norm, hostOf } from "./text";

const STOP = new Set(["de", "da", "do", "das", "dos", "e", "em", "a", "o", "as", "os", "no", "na", "of", "the", "and", "in", "on", "for", "para", "com", "edicao", "edition", "anual", "annual", "evento", "oficial"]);
const ROMAN = /^(?=[mdclxvi]+$)m{0,4}(cm|cd|d?c{0,3})(xc|xl|l?x{0,3})(ix|iv|v?i{0,3})$/;

export function nameTokens(name: string): string[] {
  return norm(name)
    .replace(/[^a-z0-9 ]+/g, " ")
    .split(" ")
    .filter((w) => w && !STOP.has(w) && !/^\d+$/.test(w) && !/^\d+(o|a|º|ª)$/.test(w) && !ROMAN.test(w) && !/^20\d\d$/.test(w))
    .map((w) => w.replace(/20\d\d$/, ""))
    .filter((w) => w.length > 1);
}

export function jaccard(a: string, b: string): number {
  const A = new Set(nameTokens(a)), B = new Set(nameTokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((x) => B.has(x) && inter++);
  return inter / (A.size + B.size - inter);
}

export function acronyms(name: string): string[] {
  return (name.match(/\b[A-Z][A-Z0-9]{2,9}\b/g) || []).map((s) => s.toLowerCase().replace(/\d+$/, "")).filter((s) => s.length >= 3 && !/^(xx|xl|xv|xi|xii|xiv|xiii|xxv|rj|sp|mg|ba|pe|df|usa|eua|svs)$/.test(s) && !/^[ivxlc]+$/.test(s));
}

export function similarity(a: string, b: string): number {
  const A = new Set(nameTokens(a)), B = new Set(nameTokens(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  A.forEach((x) => B.has(x) && inter++);
  const jac = inter / (A.size + B.size - inter);
  const cover = inter / Math.min(A.size, B.size); // nome curto contido no longo
  return Math.max(jac, cover * 0.85);
}

export function congressKey(name: string, start?: string | null): string {
  const toks = nameTokens(name).sort().join("-").slice(0, 90);
  const y = start ? start.slice(0, 4) : (name.match(/20\d\d/)?.[0] ?? "s-d");
  return `${toks}-${y}`;
}

const GENERIC_HOSTS = /sympla|eventbrite|even3|doity|sbacv\.org|instagram|facebook|google|youtube|linktr|wa\.me|whatsapp|bit\.ly/;

export type Comparable = { id?: string; name: string; start_date?: string | null; end_date?: string | null; official_url?: string | null };

export function isSame(a: Comparable, b: Comparable): boolean {
  const ha = hostOf(a.official_url), hb = hostOf(b.official_url);
  const sameYear = a.start_date && b.start_date ? a.start_date.slice(0, 4) === b.start_date.slice(0, 4) : true;
  if (ha && ha === hb && !GENERIC_HOSTS.test(ha) && sameYear) return true;
  const sim = similarity(a.name, b.name);
  const acA = acronyms(a.name), acB = acronyms(b.name);
  const sharedAcr = acA.some((x) => acB.includes(x));
  if (a.start_date && b.start_date) {
    const gap = Math.abs(Date.parse(a.start_date) - Date.parse(b.start_date)) / 86400000;
    if (sharedAcr && gap <= 10) return true;
    if (gap === 0 && sim >= 0.34) return true;
    if (gap <= 45 && sim >= 0.6) return true;
    return false;
  }
  return sim >= 0.8 && sameYear;
}

export function findMatch<T extends Comparable>(c: Comparable, pool: T[]): T | undefined {
  let best: T | undefined, bestSim = 0;
  for (const p of pool) {
    if (isSame(c, p)) {
      const s = similarity(c.name, p.name);
      if (s >= bestSim) { best = p; bestSim = s; }
    }
  }
  return best;
}
