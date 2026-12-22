"use client";
import { todayBR } from "@/lib/crawler/dates";
import React from "react";
import type { Congress } from "./store";
import { nameTokens, acronyms } from "@/lib/crawler/dedupe";

/** só deixa virar link endereço http(s): bloqueia javascript:, data: etc. vindos de páginas raspadas */
export const safeHref = (u?: string | null): string | undefined => (u && /^https?:\/\//i.test(u.trim()) ? u.trim() : undefined);

export const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
export const MONTHS_FULL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
export const REGIONS = ["Sudeste", "Sul", "Nordeste", "Norte", "Centro-Oeste", "Internacional"];
export const REGION_COLOR: Record<string, string> = {
  Sudeste: "var(--r-sudeste)", Sul: "var(--r-sul)", Nordeste: "var(--r-nordeste)", Norte: "var(--r-norte)", "Centro-Oeste": "var(--r-co)", Internacional: "var(--r-int)",
};
export const regionColor = (r?: string | null) => (r && REGION_COLOR[r]) || "#b9c1ca";
export const regionTint = (r?: string | null) => `color-mix(in srgb, ${regionColor(r)} 32%, white)`;

export const today = () => todayBR();
export function d(s?: string | null) { return s ? new Date(s + (s.length === 10 ? "T12:00:00" : "")) : null; }
export function fmtRange(a?: string | null, b?: string | null) {
  const A = d(a), B = d(b);
  if (!A) return "Data a definir";
  if (!B || a === b) return `${A.getDate()} ${MONTHS[A.getMonth()]} ${A.getFullYear()}`;
  if (A.getMonth() === B.getMonth() && A.getFullYear() === B.getFullYear()) return `${A.getDate()}–${B.getDate()} ${MONTHS[A.getMonth()]} ${A.getFullYear()}`;
  if (A.getFullYear() !== B.getFullYear()) return `${A.getDate()} ${MONTHS[A.getMonth()]} ${A.getFullYear()} – ${B.getDate()} ${MONTHS[B.getMonth()]} ${B.getFullYear()}`;
  return `${A.getDate()} ${MONTHS[A.getMonth()]} – ${B.getDate()} ${MONTHS[B.getMonth()]} ${B.getFullYear()}`;
}
export function ago(iso?: string | null) {
  if (!iso) return "sem registro";
  const s = (Date.now() - Date.parse(iso)) / 1000;
  if (s < 45) return "agora";
  if (s < 3600) return `há ${Math.round(s / 60)} min`;
  if (s < 86400) return `há ${Math.round(s / 3600)} h`;
  const dd = Math.round(s / 86400);
  return dd === 1 ? "ontem" : `há ${dd} dias`;
}
export function hm(iso: string) { const x = new Date(iso); return x.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" }); }
export function dt(iso?: string | null) { if (!iso) return "aguardando o próximo ciclo"; const x = new Date(iso); return `${x.getDate()} ${MONTHS[x.getMonth()]} · ${x.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`; }
export const place = (c: Congress) => [c.city, c.state || (c.country !== "Brasil" ? c.country : null)].filter(Boolean).join(" · ") || "Local a definir";
// diferença em dias de calendário (data de Brasília), sem depender da hora do dia
export const daysUntil = (s?: string | null) => (s ? Math.round((Date.parse(s.slice(0, 10)) - Date.parse(today())) / 86400000) : null);
export const isNew = (c: Congress) => Date.now() - Date.parse(c.first_seen_at) < 7 * 86400000;
export const isActive = (c: Congress) => (c.end_date || c.start_date || "9999") >= today() && c.status !== "descartado";
export const initials = (n: string) => n.split(" ").filter((w) => w.length > 2).slice(0, 2).map((w) => w[0]).join("").toUpperCase();

export function DateChip({ date }: { date?: string | null }) {
  const x = d(date);
  return (
    <div className="date-chip">
      <b>{x ? x.getDate() : "…"}</b>
      <span>{x ? MONTHS[x.getMonth()] : "s/d"}</span>
    </div>
  );
}

export function StatusPill({ c }: { c: Congress }) {
  if (c.status === "descartado") return <span className="pill err">Descartado</span>;
  if (isNew(c)) return <span className="pill new">Novo</span>;
  if (c.status === "confirmado") return <span className="pill ok">Confirmado</span>;
  return <span className="pill warn">A confirmar</span>;
}

export function ProgramPill({ status, count }: { status: string; count?: number }) {
  if (status === "encontrada") return <span className="pill ok">Programação · {count ?? ""}</span>;
  if (status === "link") return <span className="pill">Programação: link</span>;
  if (status === "nao_publicada") return <span className="pill">Programação em breve</span>;
  return <span className="pill">Programação pendente</span>;
}

export function Score({ v }: { v: number }) {
  const r = 9, c = 2 * Math.PI * r;
  return (
    <span className="row" style={{ gap: 6 }} title="Confiança">
      <svg width="22" height="22" viewBox="0 0 22 22">
        <circle cx="11" cy="11" r={r} fill="none" stroke="rgba(15,23,42,.08)" strokeWidth="3" />
        <circle cx="11" cy="11" r={r} fill="none" stroke="#0b0b14" strokeWidth="3" strokeLinecap="round" strokeDasharray={`${(v / 100) * c} ${c}`} transform="rotate(-90 11 11)" />
      </svg>
      <b style={{ fontSize: 12, fontVariantNumeric: "tabular-nums" }}>{v}</b>
    </span>
  );
}

export function Seg({ value, options, onChange }: { value: string; options: { v: string; l: string }[]; onChange: (v: any) => void }) {
  return (
    <div className="seg">
      {options.map((o) => (
        <button key={o.v} className={o.v === value ? "on" : ""} onClick={() => onChange(o.v)}>{o.l}</button>
      ))}
    </div>
  );
}

export function Select({ value, onChange, options, label, width }: { value: string; onChange: (v: string) => void; options: (string | { v: string; l: string })[]; label?: string; width?: number }) {
  const sel = (
    <select className="select" value={value} onChange={(e) => onChange(e.target.value)} style={{ width }}>
      {options.map((o) => (typeof o === "string" ? <option key={o} value={o}>{o}</option> : <option key={o.v} value={o.v}>{o.l}</option>))}
    </select>
  );
  if (!label) return sel;
  return <label className="field"><span className="label">{label}</span>{sel}</label>;
}

export function Kpi({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="card kpi">
      <span className="label">{label}</span>
      <b>{value}</b>
      {hint && <small>{hint}</small>}
    </div>
  );
}

export const Icon = {
  home: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2.5 7 8 2.5 13.5 7v6a.5.5 0 0 1-.5.5H10V10H6v3.5H3a.5.5 0 0 1-.5-.5Z" /></svg>,
  cal: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><rect x="2" y="3" width="12" height="11" rx="2" /><path d="M2 6.5h12M5.5 1.5v3M10.5 1.5v3" /></svg>,
  list: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M5.5 4h8M5.5 8h8M5.5 12h8" /><circle cx="2.5" cy="4" r=".8" fill="currentColor" /><circle cx="2.5" cy="8" r=".8" fill="currentColor" /><circle cx="2.5" cy="12" r=".8" fill="currentColor" /></svg>,
  people: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="6" cy="5.5" r="2.5" /><path d="M1.5 13.5c.6-2.4 2.3-3.5 4.5-3.5s3.9 1.1 4.5 3.5" /><path d="M10.5 3.2a2.3 2.3 0 0 1 0 4.6M12 10.2c1.3.4 2.1 1.5 2.5 3.3" /></svg>,
  chart: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M2 13.5h12" /><rect x="3" y="8" width="2.2" height="4" rx=".6" /><rect x="6.9" y="4.5" width="2.2" height="7.5" rx=".6" /><rect x="10.8" y="6.5" width="2.2" height="5.5" rx=".6" /></svg>,
  folder: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M1.8 4.2c0-.8.6-1.4 1.4-1.4h3l1.4 1.6h5.2c.8 0 1.4.6 1.4 1.4v6.4c0 .8-.6 1.4-1.4 1.4H3.2c-.8 0-1.4-.6-1.4-1.4Z" /></svg>,
  radar: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><circle cx="8" cy="8" r="6" /><circle cx="8" cy="8" r="3" /><path d="M8 8 12.5 4" /></svg>,
  runs: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M13.5 8A5.5 5.5 0 1 1 8 2.5" /><path d="M8 5v3.2l2 1.3" /><path d="M11 1.8 13.6 2l-.3 2.6" /></svg>,
  src: <svg className="nav-ico" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.4"><ellipse cx="8" cy="3.8" rx="5.5" ry="2" /><path d="M2.5 3.8v8.4c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2V3.8M2.5 8c0 1.1 2.5 2 5.5 2s5.5-.9 5.5-2" /></svg>,
  ext: <svg width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.4"><path d="M4.5 2.5h-2v7h7v-2M7 2h3v3M10 2 5.5 6.5" /></svg>,
  search: <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6"><circle cx="7" cy="7" r="4.5" /><path d="m10.5 10.5 3 3" /></svg>,
  chevL: <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M7.5 2.5 4 6l3.5 3.5" /></svg>,
  chevR: <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6"><path d="M4.5 2.5 8 6 4.5 9.5" /></svg>,
};

export function SearchInput({ value, onChange, placeholder, width }: { value: string; onChange: (v: string) => void; placeholder?: string; width?: number | string }) {
  return (
    <div style={{ position: "relative", width }}>
      <span style={{ position: "absolute", left: 10, top: 10, color: "var(--faint)" }}>{Icon.search}</span>
      <input className="input" value={value} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} style={{ paddingLeft: 30, width: "100%" }} />
    </div>
  );
}

export const normTxt = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

// ---------- Tempo / edições ----------

export type Phase = "futuro" | "agora" | "passado";
export function phase(c: { start_date: string | null; end_date: string | null }): Phase {
  const t = today();
  if (!c.start_date) return "futuro";
  if (c.start_date > t) return "futuro";
  if ((c.end_date || c.start_date) >= t) return "agora";
  return "passado";
}
export function whenLabel(c: { start_date: string | null; end_date: string | null }): string {
  const p = phase(c);
  if (p === "agora") return "Acontecendo agora";
  if (!c.start_date) return "Data a definir";
  const n = daysUntil(p === "futuro" ? c.start_date : c.end_date || c.start_date) ?? 0;
  if (p === "futuro") return n <= 1 ? "Começa amanhã" : n < 60 ? `Em ${n} dias` : `Em ${Math.round(n / 30)} meses`;
  const a = Math.abs(n);
  return a <= 1 ? "Realizado ontem" : a < 60 ? `Realizado há ${a} dias` : a < 365 ? `Realizado há ${Math.round(a / 30)} meses` : `Realizado há ${(a / 365).toFixed(1).replace(".0", "").replace(".", ",")} ano${a >= 547 ? "s" : ""}`;
}
const GENERIC = new Set(["encontro", "congresso", "simposio", "jornada", "forum", "cirurgia", "vascular", "angiologia", "endovascular", "brasileiro", "internacional", "nacional", "evento", "hibrido", "edicao", "angiologia", "interativo"]);
const kindOf = (n: string) => { const t = normTxt(n); return /simposio/.test(t) ? "s" : /jornada/.test(t) ? "j" : /encontro/.test(t) ? "e" : /congress/.test(t) ? "c" : "o"; };
export function sameSeries(a: { name: string }, b: { name: string }): boolean {
  const A = acronyms(a.name), B = acronyms(b.name);
  if (A.some((x) => B.includes(x))) return true;
  const ta = new Set(nameTokens(a.name)), tb = new Set(nameTokens(b.name));
  if (!ta.size || !tb.size) return false;
  let i = 0; ta.forEach((x) => tb.has(x) && i++);
  if (i / (ta.size + tb.size - i) >= 0.6) return true;
  // núcleo distintivo (sem palavras genéricas) de um contido no outro, mesmo tipo de evento
  const da = [...ta].filter((x) => !GENERIC.has(x)), db = [...tb].filter((x) => !GENERIC.has(x));
  const [small, bigSet] = da.length <= db.length ? [da, tb] : [db, ta];
  const sameKind = kindOf(a.name) === kindOf(b.name) || kindOf(a.name) === "c" || kindOf(b.name) === "c";
  return sameKind && small.length >= 2 && small.every((x) => bigSet.has(x)) && !(kindOf(a.name) === "s" || kindOf(b.name) === "s") ;
}
/**
 * Mesma MARCA de congresso (estrito, para base do índice, edições e previsão). Mais rígido que sameSeries:
 * nome da marca igual (sem número de edição, ano e "+ evento junto"), ou sigla do evento em comum com o mesmo
 * núcleo de palavras distintivas. Sigla de SOCIEDADE sozinha não basta (SOCERJ organiza vários congressos).
 */
const SOCIETY = new Set(["sbacv", "sbc", "sbu", "socerj", "socergs", "sbhci", "sboc", "sbco", "sbot", "sbem", "abhh", "sobrac", "sbccv", "sobrice", "amb", "sbd", "solaci", "esc", "sbacvsp", "socesp"]);
const brandCore = (name: string) => normTxt(seriesLabel(name).split(/\s(?:\+|together with|e o|e a|junto com)\s/i)[0]).replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
const distinct = (name: string) => nameTokens(seriesLabel(name).split(/\s(?:\+|together with)\s/i)[0]).filter((x) => !GENERIC.has(x) && !SOCIETY.has(x) && !["congresso", "simposio", "jornada", "encontro", "forum", "meeting", "summit", "brasileiro", "brasileira", "internacional", "nacional", "estadual", "regional", "anual"].includes(x));
const leadAcronym = (n: string) => { const m = n.trim().replace(/^(\d+\s*[ºª°]?|[IVXLC]+)\s+/, "").match(/^([A-Z]{4,})(?![\p{L}\d])/u); const s = m ? m[1].toLowerCase() : ""; return s && !SOCIETY.has(s) ? s : ""; };
export function sameBrand(a: { name: string }, b: { name: string }): boolean {
  const ca = brandCore(a.name), cb = brandCore(b.name);
  if (ca && ca === cb) return true;
  // a mesma sigla ABRE os dois nomes ("CISP – Congresso Internacional São Paulo…" × "CISP – XXV Encontro São Paulo"): o evento pode
  // se chamar congresso num ano e encontro no outro; o núcleo distintivo continua tendo de casar abaixo (UROONCO Rio ≠ UROONCO Nordeste)
  const la = leadAcronym(a.name), sameLead = !!la && la === leadAcronym(b.name);
  if (!sameLead && kindOf(a.name) !== kindOf(b.name)) return false;
  const da = distinct(a.name), db = distinct(b.name);
  const eq = da.length === db.length && da.every((x) => db.includes(x));
  const A = acronyms(a.name).filter((x) => !SOCIETY.has(x)), B = acronyms(b.name).filter((x) => !SOCIETY.has(x));
  if (A.some((x) => B.includes(x))) {
    // sigla do evento em comum: o núcleo distintivo de um contido no outro (ex.: "CICE" × "CICE – Congresso … Endovascular")
    const [sm, bg] = da.length <= db.length ? [da, db] : [db, da];
    return sm.every((x) => bg.includes(x) || A.includes(x));
  }
  return eq && da.length >= 1;
}
export const monthKey = (s?: string | null) => (s ? s.slice(0, 7) : "s-d");
export const monthTitle = (k: string) => (k === "s-d" ? "Data a definir" : `${MONTHS_FULL[Number(k.slice(5, 7)) - 1]} ${k.slice(0, 4)}`);

// ---------- Selos padronizados: QUANDO (situação) e CONFIANÇA (verificação) ----------
export function WhenPill({ c }: { c: { start_date: string | null; end_date: string | null } }) {
  const p = phase(c);
  return <span className={`pill ${p === "agora" ? "ok" : p === "futuro" ? "dark" : ""}`}>{p === "passado" ? "Realizado" : whenLabel(c)}</span>;
}
export function TrustPill({ status }: { status: string }) {
  if (status === "descartado") return <span className="pill err">Descartado</span>;
  if (status === "confirmado") return <span className="pill ok">✓ Verificado</span>;
  return <span className="pill warn">A verificar</span>;
}

// ---------- Marca (série) × edição, com previsão da próxima ----------
export type Series = { id: string; label: string; editions: Congress[]; last: Congress; predicted?: string; basis: string; cadence?: string };
export function seriesLabel(name: string): string {
  return name
    .replace(/\b(19|20)\d{2}\b/g, "")
    .replace(/^\s*(\d{1,3}\s*[ºª°o]?|[IVXLC]{1,7})\s+/i, "")
    .replace(/\s+(\d{1,3}\s*[ºª°]|[IVXLC]{1,7})\s+(?=[A-ZÀ-Ú])/g, " ")
    .replace(/\s+\/\s.*$/, "").replace(/\s*[–—|/-]\s*$/, "").replace(/\s{2,}/g, " ").trim();
}
export function buildSeries(list: Congress[]): Series[] {
  const live = list.filter((c) => c.status !== "descartado" && c.start_date).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const out: Series[] = [];
  for (const c of live) {
    const s = out.find((x) => x.editions.some((e) => sameBrand(e, c)));
    if (s) {
      // mesmo ano de uma edição já na série = cadastro duplicado (não abre série nova nem conta como edição)
      if (s.editions.some((e) => e.start_date!.slice(0, 4) === c.start_date!.slice(0, 4))) continue;
      s.editions.push(c); s.last = c;
    } else out.push({ id: c.id, label: "", editions: [c], last: c, basis: "" });
  }
  const t = today();
  const future = live.filter((c) => phase(c) !== "passado");
  for (const s of out) {
    s.label = seriesLabel(s.last.name);
    if (s.editions.length < 2 || phase(s.last) !== "passado") continue;
    if (future.some((f) => s.editions.some((e) => sameBrand(e, f)) || brandCore(f.name).startsWith(brandCore(s.last.name)) || brandCore(s.last.name).startsWith(brandCore(f.name) + " "))) continue; // próxima edição já cadastrada
    const ds = s.editions.map((e) => Date.parse(e.start_date!));
    const gaps = ds.slice(1).map((d, i) => d - ds[i]);
    const avgDays = gaps.reduce((a, b) => a + b, 0) / gaps.length / 86400000;
    const gapDays = avgDays > 540 ? 730 : 365; // anual ou bienal
    const gap = gapDays * 86400000;
    // próxima = última + intervalo. Se essa data já passou sem edição na base, não prevemos:
    // ou aconteceu e não foi cadastrada, ou a marca pulou o ano — nos dois casos, inventar uma data seria afirmar o que não sabemos.
    const next = ds[ds.length - 1] + gap;
    if (next < Date.parse(t)) continue;
    s.predicted = new Date(next).toISOString().slice(0, 10);
    s.id = s.last.id;
    s.basis = `${s.editions.length} edições: ${s.editions.map((e) => e.start_date!.slice(0, 4)).join(", ")}`;
    s.cadence = gapDays === 730 ? "a marca acontece a cada dois anos" : "a marca acontece todo ano";
  }
  return out;
}
