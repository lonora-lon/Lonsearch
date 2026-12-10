"use client";
/**
 * Inteligência de congressos — o coração da Lonora (sem IA, só regras).
 * Cada edição é medida pelo que importa para a família de produto: porte, aderência ao tema, alcance no mercado e território.
 * A nota é do EVENTO (permitido); nunca de pessoas. Sem patrocinadores na tela.
 * Quando a edição ainda não tem programação, usa a última edição da mesma marca que tem (e diz isso).
 */
import type { Congress } from "./store";
import { type LO, talkOf } from "./lonora";
import { sameSeries, buildSeries } from "./ui";

type Talk = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; day?: string | null; c: Congress };
export type Pillar = { k: string; pts: number; max: number; fact: string };
export type CI = {
  c: Congress; base: Congress | null; prevBase: boolean; daysTo: number | null; future: boolean;
  talks: number; speakers: number; days: number; famTalks: number; famShare: number; themeIdx: number | null;
  reachVol: number; reachShare: number; reachHosp: string[]; inCnes: number;
  ufShare: number; ufVol: number; editions: Congress[]; prevTalks: number | null;
  overlap: Congress[]; score: number; pillars: Pillar[]; partial: boolean;
  /** edição prevista pelo padrão da marca (anual/bienal), ainda sem data oficial */
  predicted?: { basis: string } | null;
  /** situação da edição: realizada · futura (data oficial) · prevista (data estimada) */
  status: "realizada" | "futura" | "prevista";
  /** de onde vêm os números: "grade desta edição" · "edição de 2026 (realizada)" · "sem grade" */
  basisLabel: string;
  /** frase curta para prefixar números medidos em outra edição ("Na edição de 2026, ") — vazia quando é a própria */
  basisLead: string;
};

const DAY = 864e5;
const pctTxt = (x: number) => `${Math.round(x * 100)}%`;

export function congressIntel(congresses: Congress[], talks: Talk[], lo: LO, today: string): CI[] {
  const fam = lo.fam;
  const live = congresses.filter((c) => c.status !== "descartado" && c.start_date);
  const byCong = new Map<string, Talk[]>();
  for (const t of talks) byCong.set(t.congress_id, [...(byCong.get(t.congress_id) || []), t]);
  const famRe = fam?.talk;
  const isFam = (t: Talk) => talkOf(fam || undefined, t.talk, t.session);
  const allTalks = talks.length || 1;
  const natShare = famRe ? talks.filter(isFam).length / allTalks : 0;
  const hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  const total = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1;
  const ufVol = new Map<string, number>();
  for (const h of lo.hospitals) if (h.uf) ufVol.set(h.uf, (ufVol.get(h.uf) || 0) + h.q12);
  // porte relativo à área (percentil 90 para não deixar um gigante achatar todos)
  const sizes = [...byCong.values()].map((l) => l.length).sort((a, b) => a - b);
  const p90 = sizes[Math.floor(sizes.length * 0.9)] || 1;
  const spkSizes = [...byCong.values()].map((l) => new Set(l.map((t) => t.person_id)).size).sort((a, b) => a - b);
  const sp90 = spkSizes[Math.floor(spkSizes.length * 0.9)] || 1;

  // edições previstas: marca com 2+ edições e padrão anual/bienal, sem a próxima cadastrada → entra com a data prevista
  // (rotulada "prevista"; a medida usa a última grade da marca). Só até 15 meses à frente.
  const lim = addD(today, 460);
  const pred: (Congress & { _pred: string })[] = [];
  for (const sr of buildSeries(live)) {
    if (!sr.predicted || sr.predicted > lim) continue;
    if (pred.some((p) => p.name === sr.last.name || (sr.label && (p as any)._label === sr.label))) continue;
    const dur = sr.last.end_date && sr.last.start_date ? Date.parse(sr.last.end_date) - Date.parse(sr.last.start_date) : 0;
    pred.push({ ...sr.last, id: `prev:${sr.last.id}`, start_date: sr.predicted, end_date: new Date(Date.parse(sr.predicted) + dur).toISOString().slice(0, 10), official_url: null, _pred: sr.basis, _label: sr.label } as any);
  }
  const out: CI[] = [];
  for (const c of [...live, ...pred]) {
    const editions = live.filter((e) => e.id === c.id || sameSeries(e, c)).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
    let base: Congress | null = byCong.has(c.id) ? c : null;
    if (!base) base = [...editions].reverse().find((e) => e.start_date! < c.start_date! && byCong.has(e.id)) || null;
    const bt = base ? byCong.get(base.id) || [] : [];
    const people = new Set(bt.map((t) => t.person_id));
    const famT = bt.filter(isFam);
    const days = base ? Math.max(1, Math.round((Date.parse(base.end_date || base.start_date!) - Date.parse(base.start_date!)) / DAY) + 1) : 0;
    const hs = new Set<string>(); let inCnes = 0;
    for (const p of people) { const cs = lo.linksBy.byPerson.get(p); if (cs?.size) { inCnes++; for (const x of cs) if (hBy.get(x)?.q12) hs.add(x); } }
    const reachVol = [...hs].reduce((a, x) => a + (hBy.get(x)?.q12 || 0), 0);
    const uv = c.state ? ufVol.get(c.state) || 0 : 0;
    const famShare = bt.length ? famT.length / bt.length : 0;
    const prevEd = [...editions].reverse().find((e) => e.start_date! < (base?.start_date || c.start_date!) && byCong.has(e.id));
    const prevTalks = prevEd ? (byCong.get(prevEd.id) || []).length : null;
    const st = c.start_date!, en = c.end_date || st;
    const overlap = live.filter((o) => o.id !== c.id && !editions.includes(o) && o.start_date! <= addD(en, 3) && (o.end_date || o.start_date!) >= addD(st, -3));
    const daysTo = Math.round((Date.parse(st) - Date.parse(today)) / DAY);
    // pilares (nota do evento, com o fato de cada ponto)
    const by = (base?.start_date || "").slice(0, 4);
    const own = !!base && base.id === c.id;
    const lead = base && !own ? `Na edição de ${by}: ` : "";
    const pillars: Pillar[] = [];
    const porte = bt.length ? Math.min(1, (bt.length / p90) * 0.6 + (people.size / sp90) * 0.3 + Math.min(1, days / 4) * 0.1) : 0;
    pillars.push({ k: "Porte", max: 25, pts: Math.round(porte * 25), fact: bt.length ? `${lead}${bt.length} palestras · ${people.size} palestrantes · ${days} dia${days === 1 ? "" : "s"}` : "Programação ainda não publicada" });
    const ader = bt.length && natShare ? Math.min(1, famShare / (natShare * 2)) : 0;
    pillars.push({ k: "Aderência ao tema", max: 30, pts: Math.round(ader * 30), fact: bt.length ? (famT.length ? `${lead}${famT.length} palestras sobre ${fam?.short.toLowerCase()} (${pctTxt(famShare)} da grade; média nacional ${pctTxt(natShare)})` : `${lead}nenhuma palestra sobre ${fam?.short.toLowerCase()} na grade`) : "Sem grade para medir" });
    const reachShare = reachVol / total;
    pillars.push({ k: "Alcance no mercado", max: 30, pts: Math.round(Math.min(1, reachShare / 0.25) * 30), fact: reachVol ? `${lead}palestrantes atuam em ${hs.size} hospitais que somam ${pctTxt(reachShare)} do volume SUS de ${fam?.short.toLowerCase()}` : inCnes ? `${lead}${inCnes} palestrantes no CNES, sem volume da família` : "Palestrantes ainda não ligados ao CNES" });
    const ufShare = uv / total;
    pillars.push({ k: "Território", max: 15, pts: Math.round(Math.min(1, ufShare / 0.2) * 15), fact: c.state ? `${c.state} concentra ${pctTxt(ufShare)} do volume SUS de ${fam?.short.toLowerCase()}` : "Estado não informado" });
    out.push({ c, base, prevBase: !!base && base.id !== c.id, daysTo, future: st >= today, talks: bt.length, speakers: people.size, days, famTalks: famT.length, famShare,
      themeIdx: natShare && bt.length ? famShare / natShare : null, reachVol, reachShare, reachHosp: [...hs].sort((a, b) => (hBy.get(b)?.q12 || 0) - (hBy.get(a)?.q12 || 0)), inCnes,
      ufShare, ufVol: uv, editions, prevTalks, overlap, score: pillars.reduce((a, p) => a + p.pts, 0), pillars, partial: !base, predicted: (c as any)._pred ? { basis: (c as any)._pred } : null,
      status: (c as any)._pred ? "prevista" : st >= today ? "futura" : "realizada",
      basisLabel: !base ? "sem grade publicada" : own ? "grade desta edição" : `grade da edição de ${by} (realizada)`, basisLead: lead });
  }
  return out;
}
const addD = (d: string, n: number) => new Date(Date.parse(d) + n * DAY).toISOString().slice(0, 10);
