"use client";
import { lidos, carimbo } from "../livro";
import { safeHref, daysUntil } from "../ui";
import { todayBR } from "@/lib/crawler/dates";
import { Facts, Num } from "../Live";
import { useMemo, useState } from "react";
import type { useLS } from "../store";
import type { Nav } from "../App";
import { triggerRun } from "../App";
import { useMe } from "../me";
import { AREA_META } from "./Home";
import { useListFilter, FilterBar, dateLabel, placeLabel, phaseOf, DownloadButton, Origins } from "./lists";

type LS = ReturnType<typeof useLS>;
const PHASE_TAG: Record<string, string> = { acontecendo: "Acontecendo", futuros: "", passados: "" };

export default function CongressList({ ls, nav }: { ls: LS; nav: Nav }) {
  const rows = ls.congresses.filter((c) => c.status !== "descartado");
  const { isOwner, me } = useMe();
  const client = me?.role === "cliente";
  const f = useListFilter(rows, client ? "futuros" : "todos");
  const [busy, setBusy] = useState(false);
  const nAulas = useMemo(() => { const m = new Map<string, number>(); for (const a of ls.apps) m.set(a.congress_id, (m.get(a.congress_id) || 0) + 1); return m; }, [ls.apps]);
  const withProg = lidos(ls).size;
  const t0 = todayBR(), y1 = new Date(Date.parse(t0) + 365 * 864e5).toISOString().slice(0, 10);
  const soon = rows.filter((c) => (c.start_date || "") >= t0 && c.start_date! <= y1).sort((a, b) => a.start_date!.localeCompare(b.start_date!)), next = soon[0];
  const past = rows.filter((c) => c.start_date && c.start_date < t0);
  const perMonth = Array.from({ length: 12 }, (_, i) => { const d = new Date(Date.UTC(Number(t0.slice(0, 4)), Number(t0.slice(5, 7)) - 1 + i, 1)).toISOString().slice(0, 7); return soon.filter((c) => c.start_date!.startsWith(d)).length; });
  const run = async () => { setBusy(true); try { await triggerRun(ls.area); } finally { setTimeout(() => setBusy(false), 4000); } };

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{AREA_META[ls.area].label}</div>
          <h1>Todas as edições</h1>
          <p>{rows.length} edições no Brasil desde 2021 · <span {...carimbo("lidos")}>{withProg}</span> com programação lida</p>
        </div>
        {isOwner ? <button className="btn btn-black lx-run" onClick={run} disabled={busy || !!ls.running}>{ls.running ? "Buscando…" : busy ? "Iniciando…" : "Buscar agora"}</button> : null}
      </div>

      <Facts list={[
        { v: soon.length, l: soon.length === 1 ? "congresso nos próximos 12 meses" : "congressos nos próximos 12 meses", tone: "piscina", wave: perMonth },
        next ? { txt: <><Num v={daysUntil(next.start_date) || 1} /> <small style={{ fontSize: 13 }}>{(daysUntil(next.start_date) || 1) === 1 ? "dia" : "dias"}</small></> , l: `para ${next.name.length > 46 ? next.name.slice(0, 44) + "…" : next.name}`, tone: "roxo", gauge: Math.max(6, 100 - ((daysUntil(next.start_date) || 0) / 365) * 100), go: () => nav.go("eventos", next.id) } : null,
        { v: withProg, l: "programações lidas aula por aula", tone: "agua", gauge: (withProg / Math.max(1, past.length)) * 100 },
        { v: new Set(rows.map((c) => c.state).filter(Boolean)).size, l: "estados com congresso na base", tone: "laranja", gauge: (new Set(rows.map((c) => c.state).filter(Boolean)).size / 27) * 100 },
      ]} />

      <FilterBar f={f} placeholder="Buscar congresso, cidade ou estado" />

      <div className="lx-table">
        <div className="lx-row lx-headrow">
          <span>Data</span><span>Congresso</span><span>Local</span>{client ? <span>Site</span> : <span>Fonte</span>}<span className="lx-right">Programação</span>
        </div>
        {f.list.length === 0 ? <div className="lx-empty">Esse filtro não encontra congresso. Limpe a busca ou troque o ano.</div> : null}
        {f.list.map((c) => {
          const ph = phaseOf(c);
          return (
            <div key={c.id} data-id={c.id} className={`lx-row ${ph === "passados" ? "is-past" : ""}`}>
              <span className="lx-date">{dateLabel(c.start_date, c.end_date)}{PHASE_TAG[ph] ? <em className="lx-now">{PHASE_TAG[ph]}</em> : null}</span>
              <span className="lx-name">
                <a className="lx-go" onClick={() => nav.go("eventos", c.id)} title="Ver a inteligência deste congresso">{c.name}</a>
              </span>
              <span className="lx-place">{placeLabel(c)}</span>
              {client ? <span className="lx-origins">{safeHref(c.official_url) ? <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer">Site oficial ↗</a> : <span className="lo-dim">site a confirmar</span>}</span> : <Origins c={c} read={!ls.peopleReady || (nAulas.get(c.id) || 0) > 0} />}
              <span className="lx-right">{!ls.peopleReady ? null : <DownloadButton c={c} files={ls.filesBy.get(c.id) || []} read={ls.gradeIds.has(c.id)} aulas={nAulas.get(c.id) || 0} abrir={() => nav.go("programacoes", c.id)} />}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
