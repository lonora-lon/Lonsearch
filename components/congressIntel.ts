"use client";
/**
 * Inteligência de congressos — o coração da Lonora (sem IA, só regras).
 * Cada edição é medida pelo que importa para a família de produto: porte, aderência ao tema, alcance no mercado e território.
 * A nota é do EVENTO (permitido); nunca de pessoas. Sem patrocinadores na tela.
 * Quando a edição ainda não tem programação, usa a última edição da mesma marca que tem (e diz isso).
 */
import { naoAula } from "@/lib/intel/naoAula";
import type { Congress } from "./store";
import { type LO, talkOf, parte } from "./lonora";
import { sameBrand, buildSeries } from "./ui";

type Talk = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; day?: string | null; start_time?: string | null; end_time?: string | null; c: Congress };
/** Aula distinta: a mesma aula com 3 palestrantes conta 1 (congresso + título + dia + hora). Mesa/moderação não é aula. */
export const LEAD = /moderador|coordenador|presidente|debatedor|secret/;
const nrmT = (s?: string | null) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export const talkId = (t: Talk) => `${t.congress_id}|${nrmT(t.talk)}|${t.day || ""}|${t.start_time || ""}`;
export type Lesson = { key: string; talk: string; session: string | null; day: string | null; start: string | null; end: string | null; people: string[] };
export function lessons(l: Talk[]): Lesson[] {
  const m = new Map<string, Lesson>();
  for (const t of l) {
    if (!t.talk || LEAD.test(t.role || "") || naoAula(t.talk)) continue;
    const k = talkId(t), o = m.get(k);
    // a mesma aula com sessão ou fim diferentes entre as leituras: fica sempre a mesma versão, não a que chegou primeiro
    if (o) { if (!o.people.includes(t.person_id)) o.people.push(t.person_id); if (t.session && (!o.session || t.session < o.session)) o.session = t.session; if (t.end_time && (!o.end || t.end_time > o.end)) o.end = t.end_time; continue; }
    m.set(k, { key: k, talk: t.talk, session: t.session || null, day: t.day || null, start: t.start_time || null, end: t.end_time || null, people: [t.person_id] });
  }
  return [...m.values()];
}
const mins = (h?: string | null) => { const m = (h || "").match(/^(\d{1,2})[:h](\d{2})/); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };
/** Choque de sala: aulas do tema no mesmo dia e horário que se sobrepõem. Só conta aula com dia, início e fim. */
export function roomClash(ls: Lesson[]) {
  const ok = ls.map((x) => ({ d: x.day, a: mins(x.start), b: mins(x.end) })).filter((x) => x.d && x.a != null && x.b != null && x.b! > x.a!) as { d: string; a: number; b: number }[];
  let peak = 0, attend = 0;
  const byDay = new Map<string, { a: number; b: number }[]>();
  for (const x of ok) byDay.set(x.d, [...(byDay.get(x.d) || []), x]);
  for (const l of byDay.values()) {
    // maior número de aulas ao mesmo tempo
    const ev = l.flatMap((x) => [[x.a, 1], [x.b, -1]] as [number, number][]).sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    let cur = 0; for (const [, d] of ev) { cur += d; peak = Math.max(peak, cur); }
    // máximo que UMA pessoa assiste inteiras (escolhe sempre a que termina primeiro)
    let endAt = -1; for (const x of [...l].sort((p, q) => p.b - q.b)) if (x.a >= endAt) { attend++; endAt = x.b; }
  }
  return { timed: ok.length, total: ls.length, peak, attend };
}
export type Pillar = { k: string; pts: number; max: number; fact: string };
export type CI = {
  c: Congress; base: Congress | null; prevBase: boolean; daysTo: number | null; future: boolean;
  talks: number; speakers: number; days: number; famTalks: number; famShare: number; themeIdx: number | null;
  reachVol: number; reachShare: number; reachHosp: string[]; inCnes: number;
  /** aulas do tema: citação no título × só pelo tema da sessão; palestrantes (ids) da grade usada */
  famDirect: number; famRelated: number; people: string[]; famPeople: string[];
  /** hospitais (com volume da linha) onde atuam os palestrantes DO TEMA */
  famHosp: string[];
  /** choque de sala nas aulas do tema; fatia do tema na edição anterior e na média do mesmo ano */
  clash: ReturnType<typeof roomClash>; prevShare: number | null; yearShare: number | null;
  /** outras linhas da área que dividem sessão com as aulas do tema: [rótulo, sessões, fatia] */
  cooc: [string, number, number][]; famSessions: number;
  ufShare: number; ufVol: number; editions: Congress[]; prevTalks: number | null;
  overlap: Congress[]; score: number; pillars: Pillar[]; partial: boolean;
  /** edição prevista pelo padrão da marca (anual/bienal), ainda sem data oficial */
  predicted?: { basis: string } | null;
  /** situação da edição: realizada · futura (data oficial) · prevista (data estimada) */
  status: "realizada" | "acontecendo" | "futura" | "prevista";
  /** edições mais novas da marca sem programação lida ("2024–2026"), quando a base é mais antiga */
  baseGap?: string;
  /** de onde vêm os números: "grade desta edição" · "edição de 2026 (realizada)" · "sem grade" */
  basisLabel: string;
  /** frase curta para prefixar números medidos em outra edição ("Na edição de 2026, ") — vazia quando é a própria */
  basisLead: string;
};

/* ───── edição passada × programação nova: um vocabulário só para o sistema inteiro ─────
 * Enquanto o congresso não publica a programação nova, os números vêm da última edição realizada.
 * Isso é HISTÓRICO, nunca notícia: sempre com o ano, no passado, e dizendo que a nova ainda não saiu. */
type Ed = { c: { start_date?: string | null }; base: { start_date?: string | null } | null; prevBase: boolean };
/** ano da programação de onde vêm os números */
export const edYear = (x: Ed) => (x.base?.start_date || "").slice(0, 4);
/** "a programação de 2027 ainda não saiu" */
export const edWait = (x: Ed) => { const n = (x.c.start_date || "").slice(0, 4); return n && n !== edYear(x) ? `a programação de ${n} ainda não saiu` : "a programação nova ainda não saiu"; };
/** "na edição passada, de 2025" · "na programação desta edição" */
export const edWhere = (x: Ed) => (x.prevBase ? `na edição passada, de ${edYear(x)}` : "na programação desta edição");

const DAY = 864e5;
const pctTxt = parte;

export function congressIntel(congresses: Congress[], talks: Talk[], lo: LO, today: string): CI[] {
  const fam = lo.fam;
  const live0 = congresses.filter((c) => c.status !== "descartado" && c.start_date);
  // edição futura com o MESMO número de uma edição já realizada da mesma marca = cadastro com ano errado (fica fora)
  const ord = (n: string) => { const m = n.match(/^\s*(\d{1,3})\s*[ºª°o]?\s/) || n.match(/\b(\d{1,3})\s*[ºª°]\s/) || n.match(/^\s*([IVXLC]{1,7})\s/); return m ? m[1].toUpperCase() : null; };
  const live = live0.filter((c) => { if (c.start_date! < today) return true; const o = ord(c.name); return !o || !live0.some((e) => e.id !== c.id && e.start_date! < c.start_date! && ord(e.name) === o && sameBrand(e, c)); });
  const byCong = new Map<string, Talk[]>();
  for (const t of talks) byCong.set(t.congress_id, [...(byCong.get(t.congress_id) || []), t]);
  const famRe = fam?.talk;
  const isFam = (t: { talk: string; session?: string | null }) => talkOf(fam || undefined, t.talk, t.session);
  const lesBy = new Map<string, Lesson[]>();
  for (const [id, l] of byCong) lesBy.set(id, lessons(l));
  const allL = [...lesBy.values()].flat();
  const natShare = famRe && allL.length ? allL.filter(isFam).length / allL.length : 0;
  // média do tema nas programações de cada ano (para o múltiplo contra a média do mesmo ano)
  const yearAgg = new Map<string, { n: number; f: number }>();
  for (const [id, l] of lesBy) { const y = (byCong.get(id)?.[0]?.c.start_date || "").slice(0, 4); if (!y || l.length < 20) continue; const o = yearAgg.get(y) || { n: 0, f: 0 }; o.n += l.length; o.f += l.filter(isFam).length; yearAgg.set(y, o); }
  const sibs = (lo.fams || []).filter((f) => !(fam?.members || [fam?.id]).includes(f.id));
  const hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  const total = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1;
  const ufVol = new Map<string, number>();
  for (const h of lo.hospitals) if (h.uf) ufVol.set(h.uf, (ufVol.get(h.uf) || 0) + h.q12);
  // porte relativo à área (percentil 90 para não deixar um gigante achatar todos)
  const sizes = [...lesBy.values()].map((l) => l.length).sort((a, b) => a - b);
  const p90 = sizes[Math.floor(sizes.length * 0.9)] || 1;
  const spkSizes = [...lesBy.values()].map((l) => new Set(l.flatMap((t) => t.people)).size).sort((a, b) => a - b);
  const sp90 = spkSizes[Math.floor(spkSizes.length * 0.9)] || 1;

  // edições previstas: marca com 2+ edições e padrão anual/bienal, sem a próxima cadastrada → entra com a data prevista
  // (rotulada "prevista"; a medida usa a última grade da marca). Só até 15 meses à frente.
  const lim = addD(today, 460);
  const pred: (Congress & { _pred: string })[] = [];
  for (const sr of buildSeries(live)) {
    if (!sr.predicted || sr.predicted > lim) continue;
    if (pred.some((p) => (sr.label && (p as any)._label === sr.label) || sameBrand(p, sr.last))) continue;
    // a mesma marca já tem edição futura cadastrada (com outro nome) → não inventar uma segunda
    if (live.some((f) => f.start_date! >= today && sameBrand(f, sr.last))) continue;
    const dur = sr.last.end_date && sr.last.start_date ? Date.parse(sr.last.end_date) - Date.parse(sr.last.start_date) : 0;
    // nome da edição prevista: marca + ano previsto (nunca o ano ou o número da edição passada)
    const pname = `${sr.label || sr.last.name.replace(/\b(19|20)\d{2}\b/g, "").trim()} ${sr.predicted.slice(0, 4)}`;
    pred.push({ ...sr.last, name: pname, id: `prev:${sr.last.id}`, start_date: sr.predicted, end_date: new Date(Date.parse(sr.predicted) + dur).toISOString().slice(0, 10), official_url: null, _pred: sr.cadence || sr.basis, _label: sr.label, _eds: sr.editions } as any);
  }
  const out: CI[] = [];
  for (const c of [...live, ...pred]) {
    const editions = ((c as any)._eds as Congress[] | undefined || live.filter((e) => e.id === c.id || sameBrand(e, c))).slice().sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
    const st0 = c.start_date!, en0 = c.end_date || st0;
    // programação que vale como base: 20+ palestras (grade mínima lida não mede nada)
    const okG = (id: string) => (lesBy.get(id)?.length || 0) >= 20;
    let base: Congress | null = okG(c.id) ? c : null;
    // edição já realizada só é medida pela própria programação; futura/prevista pode usar a última da mesma marca, de até 3 anos antes
    if (!base && en0 >= today) base = [...editions].reverse().find((e) => e.start_date! < st0 && e.start_date! >= addD(st0, -3 * 365 - 30) && okG(e.id)) || null;
    const newer = base && base.id !== c.id ? editions.filter((e) => e.start_date! > base!.start_date! && e.start_date! < st0 && e.id !== c.id) : [];
    const ys = [...new Set(newer.map((e) => e.start_date!.slice(0, 4)))];
    const baseGap = ys.length ? (ys.length > 1 ? `${ys[0]}–${ys[ys.length - 1]}` : ys[0]) : undefined;
    const bt = base ? lesBy.get(base.id) || [] : [];
    const people = new Set(bt.flatMap((t) => t.people)); // palestrante = quem dá aula; mesa e moderação não contam
    const famT = bt.filter(isFam);
    const famDirect = famRe ? famT.filter((t) => famRe.test(t.talk)).length : 0;
    const famPeople = [...new Set(famT.flatMap((t) => t.people))];
    // co-ocorrência: em quantas sessões com aula do tema há aula de outra linha da área
    const sess = new Map<string, Lesson[]>();
    for (const t of bt) if (t.session) { const k = `${t.day || ""}|${nrmT(t.session)}`; sess.set(k, [...(sess.get(k) || []), t]); }
    const famSess = [...sess.values()].filter((l) => l.some(isFam));
    const cooc = sibs.map((f) => { const n = famSess.filter((l) => l.some((t) => !isFam(t) && f.talk.test(t.talk))).length; return [f.short, n, famSess.length ? n / famSess.length : 0] as [string, number, number]; }).filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, 4);
    const days = base ? Math.max(1, Math.round((Date.parse(base.end_date || base.start_date!) - Date.parse(base.start_date!)) / DAY) + 1, new Set(bt.map((x: any) => x.day || x.program_day).filter(Boolean)).size) : 0;
    const hs = new Set<string>(); let inCnes = 0;
    for (const p of people) { const cs = lo.linksBy.byPerson.get(p); if (cs?.size) { inCnes++; for (const x of cs) if (hBy.get(x)?.q12) hs.add(x); } }
    const reachVol = [...hs].reduce((a, x) => a + (hBy.get(x)?.q12 || 0), 0);
    const uv = c.state ? ufVol.get(c.state) || 0 : 0;
    const famShare = bt.length ? famT.length / bt.length : 0;
    const prevEd = [...editions].reverse().find((e) => e.start_date! < (base?.start_date || c.start_date!) && okG(e.id));
    const prevL = prevEd ? lesBy.get(prevEd.id) || [] : [];
    const prevTalks = prevEd ? prevL.length : null;
    const prevShare = prevL.length >= 20 ? prevL.filter(isFam).length / prevL.length : null;
    const ya = base ? yearAgg.get((base.start_date || "").slice(0, 4)) : undefined;
    const yearShare = ya && ya.n ? ya.f / ya.n : null;
    const st = c.start_date!, en = c.end_date || st;
    const overlap = live.filter((o) => o.id !== c.id && !editions.includes(o) && o.start_date! <= addD(en, 3) && (o.end_date || o.start_date!) >= addD(st, -3));
    const daysTo = Math.round((Date.parse(st) - Date.parse(today)) / DAY);
    // pilares (nota do evento, com o fato de cada ponto)
    const by = (base?.start_date || "").slice(0, 4);
    const own = !!base && base.id === c.id;
    const lead = base && !own ? `Na edição passada, de ${by}: ` : "";
    const pillars: Pillar[] = [];
    const porte = bt.length ? Math.min(1, (bt.length / p90) * 0.6 + (people.size / sp90) * 0.3 + Math.min(1, days / 4) * 0.1) : 0;
    pillars.push({ k: "Porte", max: 25, pts: Math.round(porte * 25), fact: bt.length ? `${lead}${bt.length} palestra${bt.length === 1 ? "" : "s"} · ${people.size} palestrante${people.size === 1 ? "" : "s"} · ${days} dia${days === 1 ? "" : "s"}` : "Aguardando programação" });
    const ader = bt.length && natShare ? Math.min(1, famShare / (natShare * 2)) : 0;
    pillars.push({ k: "Aderência ao tema", max: 30, pts: Math.round(ader * 30), fact: bt.length ? (famT.length ? `${lead}${famT.length} palestras sobre ${fam?.short.toLowerCase()} (${pctTxt(famShare)} da programação; média nacional ${pctTxt(natShare)})` : `${lead}nenhuma palestra sobre ${fam?.short.toLowerCase()} na programação`) : "Sem programação para medir" });
    const reachShare = reachVol / total;
    pillars.push({ k: "Alcance no mercado", max: 30, pts: Math.round(Math.min(1, reachShare / 0.25) * 30), fact: reachVol ? `${lead}palestrantes atuam em ${hs.size} hospitais que somam ${pctTxt(reachShare)} do volume SUS de ${fam?.short.toLowerCase()}` : inCnes ? `${lead}${inCnes} palestrantes no CNES, sem volume da linha` : "Palestrantes ainda não ligados ao CNES" });
    const ufShare = uv / total;
    pillars.push({ k: "Território", max: 15, pts: Math.round(Math.min(1, ufShare / 0.2) * 15), fact: c.state ? `${c.state} concentra ${pctTxt(ufShare)} do volume SUS de ${fam?.short.toLowerCase()}` : "Estado não informado" });
    out.push({ c, base, prevBase: !!base && base.id !== c.id, daysTo, future: en >= today, talks: bt.length, speakers: people.size, days, famTalks: famT.length, famShare,
      themeIdx: yearShare && bt.length ? famShare / yearShare : natShare && bt.length ? famShare / natShare : null, reachVol,
      famDirect, famRelated: famT.length - famDirect, people: [...people], famPeople, famHosp: [...new Set(famPeople.flatMap((p) => [...(lo.linksBy.byPerson.get(p) || [])]))].filter((x) => hBy.get(x)?.q12), clash: roomClash(famT), prevShare, yearShare, cooc, famSessions: famSess.length, reachShare, reachHosp: [...hs].sort((a, b) => (hBy.get(b)?.q12 || 0) - (hBy.get(a)?.q12 || 0)), inCnes,
      ufShare, ufVol: uv, editions, prevTalks, overlap, score: pillars.reduce((a, p) => a + p.pts, 0), pillars, partial: !base, predicted: (c as any)._pred ? { basis: (c as any)._pred } : null,
      status: (c as any)._pred ? "prevista" : st <= today && en >= today ? "acontecendo" : st > today ? "futura" : "realizada", baseGap,
      basisLabel: !base ? (en >= today ? "aguardando programação" : "programação desta edição não lida") : own ? "programação desta edição" : `edição passada, de ${by}`, basisLead: lead });
  }
  return out;
}
const addD = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
