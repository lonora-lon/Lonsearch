"use client";
import { useMemo, useState } from "react";
import type { LS, Congress } from "../store";
import type { Nav } from "../App";
import { buildSeries, MONTHS_FULL, MONTHS, Icon, regionColor, regionTint, place, fmtRange, StatusPill, REGIONS, Seg, today, DateChip } from "../ui";

const WD = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const iso = (y: number, m: number, d: number) => `${y}-${String(m + 1).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export default function CalendarPage({ ls, nav }: { ls: LS; nav: Nav }) {
  const now = new Date();
  const first = ls.congresses.filter((c) => c.start_date && c.start_date >= today()).sort((a, b) => a.start_date!.localeCompare(b.start_date!))[0];
  const [ym, setYm] = useState<[number, number]>(() => [now.getFullYear(), now.getMonth()]);
  const [sel, setSel] = useState<string | null>(null);
  const [view, setView] = useState<"mes" | "ano">("mes");
  const [region, setRegion] = useState("Todas");
  const list = useMemo(() => ls.congresses.filter((c) => c.status !== "descartado" && c.start_date && (region === "Todas" || c.region === region)), [ls.congresses, region]);

  const [y, m] = ym;
  const startWd = new Date(y, m, 1).getDay();
  const dim = new Date(y, m + 1, 0).getDate();
  const cells: { date: string; out: boolean; n: number }[] = [];
  for (let i = 0; i < 42; i++) {
    const dt = new Date(y, m, 1 - startWd + i);
    cells.push({ date: iso(dt.getFullYear(), dt.getMonth(), dt.getDate()), out: dt.getMonth() !== m, n: dt.getDate() });
  }
  const preds = useMemo(() => buildSeries(ls.congresses).filter((x) => x.predicted), [ls.congresses]);
  const predOn = (date: string) => preds.filter((p) => p.predicted === date);
  const evOn = (date: string) => list.filter((c) => c.start_date! <= date && (c.end_date || c.start_date)! >= date);
  const monthKey = `${y}-${String(m + 1).padStart(2, "0")}`;
  const monthEvents = list.filter((c) => c.start_date!.startsWith(monthKey) || ((c.end_date || "") >= `${monthKey}-01` && c.start_date! < `${monthKey}-01`)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const side = sel ? evOn(sel) : monthEvents;
  const shift = (k: number) => { const d = new Date(y, m + k, 1); setYm([d.getFullYear(), d.getMonth()]); setSel(null); };
  const td = today();

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Calendário</h1><p>{list.length} congressos no calendário · cores por região</p></div>
        <div className="row wrap">
          <Seg value={view} onChange={setView} options={[{ v: "mes", l: "Mês" }, { v: "ano", l: "Ano" }]} />
          <select className="select" value={region} onChange={(e) => setRegion(e.target.value)}>{["Todas", ...REGIONS].map((r) => <option key={r}>{r}</option>)}</select>
        </div>
      </div>

      {view === "mes" ? (
        <div className="split" data-g="cal">
          <div>
            <div className="row" style={{ marginBottom: 14 }}>
              <div style={{ fontSize: 20, fontWeight: 650, letterSpacing: "-0.02em", textTransform: "capitalize" }}>{MONTHS_FULL[m]} <span className="faint" style={{ fontWeight: 500 }}>{y}</span></div>
              <div className="row" style={{ marginLeft: "auto", gap: 6 }}>
                <button className="btn btn-sm" onClick={() => shift(-1)}>{Icon.chevL}</button>
                <button className="btn btn-sm" onClick={() => { setYm([now.getFullYear(), now.getMonth()]); setSel(null); }}>Hoje</button>
                {first && <button className="btn btn-sm" onClick={() => { const d = new Date(first.start_date + "T12:00"); setYm([d.getFullYear(), d.getMonth()]); setSel(null); }}>Próximo congresso</button>}
                <button className="btn btn-sm" onClick={() => shift(1)}>{Icon.chevR}</button>
              </div>
            </div>
            <div className="cal">
              {WD.map((w) => <div key={w} className="cal-h">{w}</div>)}
              {cells.map((c) => {
                const evs = evOn(c.date);
                return (
                  <div key={c.date} className={`cal-d ${c.out ? "out" : ""} ${c.date === td ? "today" : ""} ${sel === c.date ? "sel" : ""}`} onClick={() => setSel(sel === c.date ? null : c.date)}>
                    <span className="cal-n">{c.n}</span>
                    {evs.slice(0, 3).map((e) => (
                      <div key={e.id} className="cal-ev" style={{ background: regionTint(e.region), borderLeft: `3px solid ${regionColor(e.region)}` }} title={e.name} onClick={(ev) => { ev.stopPropagation(); nav.go("congressos", e.id); }}>{e.name}</div>
                    ))}
                    {evs.length > 3 && <span className="faint" style={{ fontSize: 10.5 }}>+{evs.length - 3}</span>}
                    {predOn(c.date).map((p) => (
                      <div key={"p" + p.id} className="cal-ev" style={{ border: "1px dashed #aab3bd", background: "transparent", color: "var(--muted)" }} title={`Previsto: ${p.label} (${p.basis})`} onClick={(ev) => { ev.stopPropagation(); nav.go("congressos", p.last.id); }}>Previsto · {p.label}</div>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="row wrap" style={{ marginTop: 12, gap: 14 }}>
              {REGIONS.map((r) => <span key={r} className="row muted" style={{ gap: 6, fontSize: 11.5 }}><span className="region-dot" style={{ background: regionColor(r) }} />{r}</span>)}
            </div>
          </div>
          <div className="card card-pad sticky">
            <div className="card-head">
              <span className="card-title">{sel ? new Date(sel + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" }) : `Em ${MONTHS_FULL[m]}`}</span>
              <span className="pill">{side.length}</span>
            </div>
            {side.map((c) => <EventRow key={c.id} c={c} onClick={() => nav.go("congressos", c.id)} />)}
            {!side.length && <div className="empty">Nenhum congresso {sel ? "neste dia" : "neste mês"}.</div>}
          </div>
        </div>
      ) : (
        <YearView list={list} year={y} setYear={(yy) => setYm([yy, m])} onPick={(mm) => { setYm([y, mm]); setView("mes"); }} nav={nav} />
      )}
    </div>
  );
}

function EventRow({ c, onClick }: { c: Congress; onClick: () => void }) {
  return (
    <div className="list-row" onClick={onClick} style={{ alignItems: "flex-start" }}>
      <DateChip date={c.start_date} />
      <div className="grow">
        <div style={{ fontWeight: 600, lineHeight: 1.3 }}>{c.name}</div>
        <div className="row muted" style={{ fontSize: 12, marginTop: 4, gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{place(c)}</div>
        <div className="row" style={{ marginTop: 6, gap: 6 }}><span className="pill">{fmtRange(c.start_date, c.end_date)}</span><StatusPill c={c} /></div>
      </div>
    </div>
  );
}

function YearView({ list, year, setYear, onPick, nav }: { list: Congress[]; year: number; setYear: (y: number) => void; onPick: (m: number) => void; nav: Nav }) {
  return (
    <div>
      <div className="row" style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 20, fontWeight: 650 }}>{year}</div>
        <div className="row" style={{ marginLeft: "auto", gap: 6 }}>
          <button className="btn btn-sm" onClick={() => setYear(year - 1)}>{Icon.chevL}</button>
          <button className="btn btn-sm" onClick={() => setYear(year + 1)}>{Icon.chevR}</button>
        </div>
      </div>
      <div className="grid" data-g="4">
        {MONTHS.map((mn, i) => {
          const key = `${year}-${String(i + 1).padStart(2, "0")}`;
          const evs = list.filter((c) => c.start_date!.startsWith(key)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
          return (
            <div key={mn} className="card card-pad" style={{ minHeight: 150, cursor: "pointer" }} onClick={() => onPick(i)}>
              <div className="card-head" style={{ marginBottom: 8 }}><span className="card-title" style={{ textTransform: "capitalize" }}>{MONTHS_FULL[i]}</span><span className="pill">{evs.length}</span></div>
              {evs.slice(0, 5).map((c) => (
                <div key={c.id} className="row" style={{ gap: 8, padding: "4px 0", fontSize: 12 }} onClick={(e) => { e.stopPropagation(); nav.go("congressos", c.id); }}>
                  <span className="region-dot" style={{ background: regionColor(c.region) }} />
                  <span className="faint" style={{ width: 18, fontVariantNumeric: "tabular-nums" }}>{Number(c.start_date!.slice(8, 10))}</span>
                  <span className="ellipsis" style={{ color: "var(--ink-2)" }}>{c.name}</span>
                </div>
              ))}
              {evs.length > 5 && <span className="faint" style={{ fontSize: 11 }}>+{evs.length - 5} congressos</span>}
            </div>
          );
        })}
      </div>
    </div>
  );
}
