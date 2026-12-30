/** Data de hoje no horário de Brasília (YYYY-MM-DD). toISOString() usa UTC e vira o dia às 21h. */
const HOJE_F = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo", year: "numeric", month: "2-digit", day: "2-digit" });
let HOJE: [number, string] = [0, ""];
// o dia de hoje é conferido a cada 20 s, não a cada chamada (30/12/2026: a abertura chamava isto milhares de vezes)
export const todayBR = () => { const n = Date.now(); if (n - HOJE[0] > 20000) HOJE = [n, HOJE_F.format(new Date(n))]; return HOJE[1]; };

import { norm } from "./text";

const M: Record<string, number> = {
  janeiro: 1, jan: 1, fevereiro: 2, fev: 2, marco: 3, mar: 3, abril: 4, abr: 4, maio: 5, mai: 5,
  junho: 6, jun: 6, julho: 7, jul: 7, agosto: 8, ago: 8, setembro: 9, set: 9, outubro: 10, out: 10,
  novembro: 11, nov: 11, dezembro: 12, dez: 12,
  january: 1, february: 2, feb: 2, march: 3, april: 4, apr: 4, may: 5, june: 6, july: 7,
  august: 8, aug: 8, september: 9, sep: 9, sept: 9, october: 10, oct: 10, december: 12, dec: 12,
};
const MON = Object.keys(M).sort((a, b) => b.length - a.length).join("|");

export type Range = { start: string; end: string; index: number };

const pad = (n: number) => String(n).padStart(2, "0");
function iso(y: number, m: number, d: number): string | null {
  if (!y || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}
const y4 = (y?: string) => (!y ? 0 : y.length === 2 ? 2000 + Number(y) : Number(y));

function inferYear(m: number, d: number, ref?: number): number {
  if (ref) return ref;
  const now = new Date();
  const y = now.getUTCFullYear();
  const cand = Date.UTC(y, m - 1, d);
  return cand < Date.now() - 86400000 * 3 ? y + 1 : y;
}

/** Encontra intervalos de datas em PT/EN. Retorna em ordem de aparição. */
export function findRanges(textRaw: string, refYear?: number): Range[] {
  const t = norm(textRaw).replace(/(\d)\s*(?:º|°|o)\b/g, "$1");
  const out: Range[] = [];
  const add = (s: string | null, e: string | null, idx: number) => {
    if (!s) return;
    if (!e || e < s) e = s;
    const span = (Date.parse(e) - Date.parse(s)) / 86400000;
    if (span > 21) return;
    out.push({ start: s, end: e, index: idx });
  };
  let m: RegExpExecArray | null;
  const sep = "(?:a|-|–|—|ate|to|e|&|,)";

  // 18 de março a 2 de abril de 2027
  let re = new RegExp(`\\b(\\d{1,2})\\s*(?:de\\s+)?(${MON})\\b\\.?\\s*${sep}\\s*(\\d{1,2})\\s*(?:de\\s+)?(${MON})\\b\\.?,?\\s*(?:de\\s+)?(\\d{4})?`, "g");
  while ((m = re.exec(t))) {
    const y = y4(m[5]) || inferYear(M[m[2]], +m[1], refYear);
    add(iso(y, M[m[2]], +m[1]), iso(y, M[m[4]], +m[3]), m.index);
  }
  // 18, 19 e 20 de março de 2027 | 18 a 20 de março | 18-20 March 2027
  re = new RegExp(`\\b(\\d{1,2})(?:\\s*(?:,|e|a|-|–|—|ate|to|&)\\s*\\d{1,2})*\\s*(?:,|e|a|-|–|—|ate|to|&)\\s*(\\d{1,2})\\s*(?:de\\s+)?(${MON})\\b\\.?,?\\s*(?:de\\s+)?(\\d{4})?`, "g");
  while ((m = re.exec(t))) {
    const mo = M[m[3]];
    const y = y4(m[4]) || inferYear(mo, +m[1], refYear);
    add(iso(y, mo, +m[1]), iso(y, mo, +m[2]), m.index);
  }
  // March 18-20, 2027 | November 17 – 21, 2026
  re = new RegExp(`\\b(${MON})\\b\\.?\\s+(\\d{1,2})\\s*(?:-|–|—|to|a)\\s*(?:(${MON})\\b\\.?\\s+)?(\\d{1,2}),?\\s*(\\d{4})`, "g");
  while ((m = re.exec(t))) {
    const y = y4(m[5]);
    add(iso(y, M[m[1]], +m[2]), iso(y, M[m[3] || m[1]], +m[4]), m.index);
  }
  // March 18, 2027
  re = new RegExp(`\\b(${MON})\\b\\.?\\s+(\\d{1,2}),\\s*(\\d{4})`, "g");
  while ((m = re.exec(t))) {
    const y = y4(m[3]);
    const d = iso(y, M[m[1]], +m[2]);
    add(d, d, m.index);
  }
  // 18 de março de 2027 (dia único)
  re = new RegExp(`\\b(\\d{1,2})\\s*(?:de\\s+)?(${MON})\\b\\.?,?\\s*(?:de\\s+)?(\\d{4})\\b`, "g");
  while ((m = re.exec(t))) {
    const d = iso(y4(m[3]), M[m[2]], +m[1]);
    add(d, d, m.index);
  }
  // 18/03 a 20/03/2027
  re = /\b(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\s*(?:a|-|–|—|ate|e)\s*(\d{1,2})[\/.](\d{1,2})[\/.](\d{2,4})\b/g;
  while ((m = re.exec(t))) {
    const y = y4(m[6]);
    add(iso(y4(m[3]) || y, +m[2], +m[1]), iso(y, +m[5], +m[4]), m.index);
  }
  // 23 a 25/04/2027 | 23 a 25/04
  re = /\b(\d{1,2})\s*(?:a|-|–|—|e|ate)\s*(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\b/g;
  while ((m = re.exec(t))) {
    const y = y4(m[4]) || inferYear(+m[3], +m[1], refYear);
    add(iso(y, +m[3], +m[1]), iso(y, +m[3], +m[2]), m.index);
  }
  // 18/03/2027
  re = /\b(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})\b/g;
  while ((m = re.exec(t))) {
    const d = iso(+m[3], +m[2], +m[1]);
    add(d, d, m.index);
  }
  // ISO
  re = /\b(20\d{2})-(\d{2})-(\d{2})\b/g;
  while ((m = re.exec(t))) {
    const d = iso(+m[1], +m[2], +m[3]);
    add(d, d, m.index);
  }
  return out.sort((a, b) => a.index - b.index);
}

/** Primeiro intervalo plausível e futuro (ou em andamento). */
export const HISTORY_FROM = "2021-01-01";

export function bestRange(text: string, refYear?: number, minDate?: string): { start: string; end: string } | null {
  const today = minDate || todayBR();
  const maxY = new Date().getUTCFullYear() + 3;
  const rs = findRanges(text, refYear).filter((r) => r.end >= today && Number(r.start.slice(0, 4)) <= maxY);
  if (!rs.length) return null;
  // Prefere intervalos de vários dias (congressos) aos de um dia só
  const multi = rs.find((r) => r.end !== r.start);
  const r = multi && multi.index - rs[0].index < 600 ? multi : rs[0];
  return { start: r.start, end: r.end };
}

export const toDate = (s?: string | null) => (s ? String(s).slice(0, 10) : null);

export function yearIn(s: string): number | undefined {
  const m = s.match(/\b(20[2-3]\d)\b/);
  return m ? Number(m[1]) : undefined;
}
