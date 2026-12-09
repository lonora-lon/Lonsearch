"use client";
import { safeHref } from "../ui";
import { useState } from "react";
import type { useLS } from "../store";
import type { Nav } from "../App";
import { triggerRun } from "../App";
import { useMe } from "../me";
import { AREA_META } from "./Home";
import { useListFilter, FilterBar, dateLabel, placeLabel, phaseOf, DownloadButton, Origins } from "./lists";

type LS = ReturnType<typeof useLS>;
const PHASE_TAG: Record<string, string> = { acontecendo: "Acontecendo", futuros: "", passados: "" };

export default function CongressList({ ls }: { ls: LS; nav: Nav }) {
  const rows = ls.congresses.filter((c) => c.status !== "descartado");
  const f = useListFilter(rows);
  const [busy, setBusy] = useState(false);
  const withProg = rows.filter((c) => (ls.filesBy.get(c.id) || []).length).length;
  const { isOwner } = useMe();
  const run = async () => { setBusy(true); try { await triggerRun(ls.area); } finally { setTimeout(() => setBusy(false), 4000); } };

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{AREA_META[ls.area].label}</div>
          <h1>Congressos</h1>
          <p>{rows.length} edições no Brasil desde 2021 · {withProg} com programação para baixar</p>
        </div>
        {isOwner ? <button className="btn btn-black lx-run" onClick={run} disabled={busy || !!ls.running}>{ls.running ? "Buscando…" : busy ? "Iniciando…" : "Buscar agora"}</button> : null}
      </div>

      <FilterBar f={f} placeholder="Buscar congresso, cidade ou estado" />

      <div className="lx-table">
        <div className="lx-row lx-headrow">
          <span>Data</span><span>Congresso</span><span>Local</span><span>Fonte</span><span className="lx-right">Programação</span>
        </div>
        {f.list.length === 0 ? <div className="lx-empty">Nenhum congresso com esses filtros.</div> : null}
        {f.list.map((c) => {
          const ph = phaseOf(c);
          return (
            <div key={c.id} className={`lx-row ${ph === "passados" ? "is-past" : ""}`}>
              <span className="lx-date">{dateLabel(c.start_date, c.end_date)}{PHASE_TAG[ph] ? <em className="lx-now">{PHASE_TAG[ph]}</em> : null}</span>
              <span className="lx-name">
                {c.official_url ? <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer" title="Abrir site oficial">{c.name}</a> : c.name}
              </span>
              <span className="lx-place">{placeLabel(c)}</span>
              <Origins c={c} />
              <span className="lx-right"><DownloadButton c={c} files={ls.filesBy.get(c.id) || []} /></span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
