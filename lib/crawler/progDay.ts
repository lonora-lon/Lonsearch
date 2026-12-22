/**
 * Dia da programação → data ISO (sem IA). As grades trazem o dia de dezenas de jeitos ("Sábado", "Dia 03",
 * "Friday, 20", "10 de abril (sexta-feira)", "SEXTA 09/06"). Só vira data o que tem UMA leitura possível dentro
 * da janela do congresso; o que ficar ambíguo fica sem dia (nunca se adivinha). O texto original continua em ls_programs.
 */
import { norm } from "./text";

const MES: Record<string, number> = { jan: 1, fev: 2, mar: 3, abr: 4, mai: 5, jun: 6, jul: 7, ago: 8, set: 9, out: 10, nov: 11, dez: 12, feb: 2, apr: 4, may: 5, aug: 8, sep: 9, oct: 10, dec: 12 };
const MON = Object.keys(MES).join("|");
const WD: [RegExp, number][] = [[/\bdomingo|\bsunday/, 0], [/\bsegunda|\bmonday/, 1], [/\bterca|\btuesday/, 2], [/\bquarta|\bwednesday/, 3], [/\bquinta|\bthursday/, 4], [/\bsexta|\bfriday/, 5], [/\bsabado|\bsaturday/, 6]];
const DAY = 864e5;
const iso = (t: number) => new Date(t).toISOString().slice(0, 10);

export type DayRead = { iso: string | null; /** o texto traz uma data clara, mas fora da janela do congresso (outra edição) */ outside: boolean };

export function readDay(raw: string | null | undefined, start?: string | null, end?: string | null): DayRead {
  const none: DayRead = { iso: null, outside: false };
  const txt = String(raw || "").trim();
  if (!txt || !start) return /^\d{4}-\d{2}-\d{2}$/.test(txt) ? { iso: txt, outside: false } : none;
  const s = Date.parse(start), e = Math.max(s, Date.parse(end || start));
  const win: number[] = []; for (let t = s - 3 * DAY; t <= e + 3 * DAY; t += DAY) win.push(t);
  const inWin = (t: number) => t >= win[0] && t <= win[win.length - 1];
  if (/^\d{4}-\d{2}-\d{2}$/.test(txt)) { const t = Date.parse(txt); return { iso: txt, outside: !inWin(t) }; }
  const t = norm(txt), year = Number(start.slice(0, 4));

  // 1) data com mês: 08/06, 13/06/2025, 05.04.2025, 10 de abril (de 2026), May 15 2025
  const found: number[] = []; let dated = false;
  const push = (d: number, m: number, y?: string) => {
    if (m < 1 || m > 12 || d < 1 || d > 31) return;
    dated = true;
    const ys = y ? [y.length === 2 ? 2000 + Number(y) : Number(y)] : [year, year + 1, year - 1];
    for (const yy of ys) { const x = Date.UTC(yy, m - 1, d); if (new Date(x).getUTCMonth() === m - 1 && inWin(x)) { found.push(x); break; } }
  };
  for (const m of t.matchAll(/(?<!\d)(\d{1,2})[/.](\d{1,2})(?:[/.](20\d\d|\d\d))?(?!\d)/g)) push(+m[1], +m[2], m[3]);
  const yr = t.match(/\b(20\d\d)\b/)?.[1];
  for (const m of t.matchAll(new RegExp(`(?<!\\d)(\\d{1,2})\\s*(?:de\\s+)?(${MON})[a-z]*`, "g"))) push(+m[1], MES[m[2]], yr);
  for (const m of t.matchAll(new RegExp(`\\b(${MON})[a-z]*\\.?\\s+(\\d{1,2})(?!\\d)`, "g"))) push(+m[2], MES[m[1]], yr);
  const uniq = [...new Set(found)];
  if (uniq.length === 1) return { iso: iso(uniq[0]), outside: false };
  if (uniq.length > 1) return none;            // "QUINTA 08/06SEXTA 09/06": dois dias no mesmo título
  if (dated) return { iso: null, outside: true };

  const wds = WD.filter(([re]) => re.test(t)).map(([, n]) => n);
  if (wds.length > 1) return none;
  const wd = wds[0];
  // 2) dia da semana + número: "Friday, 20"
  const num = t.replace(/\b\d{1,2}\s*[:h]\s*\d{0,2}/g, " ").match(/(?<!\d)(\d{1,2})(?!\d)/)?.[1];
  if (wd != null && num) {
    const hit = win.filter((x) => new Date(x).getUTCDay() === wd && new Date(x).getUTCDate() === Number(num));
    return hit.length ? { iso: iso(hit[0]), outside: false } : { iso: null, outside: true };
  }
  // 3) "Dia 03" / "Day 2": dia do mês ou ordem do congresso
  const dn = t.match(/\b(?:dia|day)\s*0?(\d{1,2})(?!\d)/), padded = /\b(?:dia|day)\s*0\d/.test(t);
  if (dn && wd == null) {
    const n = Number(dn[1]);
    const byDate = win.find((x) => new Date(x).getUTCDate() === n && x >= s - 2 * DAY && x <= e + DAY);
    const nth = n >= 1 && s + (n - 1) * DAY <= e ? s + (n - 1) * DAY : undefined;
    if (byDate != null && nth != null && byDate !== nth) return { iso: iso(padded ? byDate : nth), outside: false };
    const x = byDate ?? nth; return x != null ? { iso: iso(x), outside: false } : none;
  }
  // 4) só o dia da semana: precisa haver um único na edição
  if (wd != null) {
    const inside = win.filter((x) => x >= s && x <= e && new Date(x).getUTCDay() === wd);
    if (inside.length === 1) return { iso: iso(inside[0]), outside: false };
    const near = win.filter((x) => x >= s - DAY && x <= e + DAY && new Date(x).getUTCDay() === wd);
    return !inside.length && near.length === 1 ? { iso: iso(near[0]), outside: false } : none;
  }
  return none;
}
