"use client";
import type { useLS, ProgramFile } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useListFilter, FilterBar, dateLabel, placeLabel, KIND, sizeLabel, downloadUrl, hostOf } from "./lists";

type LS = ReturnType<typeof useLS>;

export default function ProgramFolder({ ls }: { ls: LS; nav: Nav }) {
  const all = ls.congresses.filter((c) => c.status !== "descartado");
  const rows = all.filter((c) => (ls.filesBy.get(c.id) || []).length);
  const missing = all.length - rows.length;
  const f = useListFilter(rows);
  const fileCount = rows.reduce((n, c) => n + (ls.filesBy.get(c.id) || []).length, 0);

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>{AREA_META[ls.area].label}</div>
          <h1>Programações</h1>
          <p>{fileCount} arquivos de {rows.length} congressos, no formato original · {missing} congressos ainda sem programação</p>
        </div>
      </div>

      <FilterBar f={f} placeholder="Buscar congresso, cidade ou estado" />

      <div className="lx-folder">
        {f.list.length === 0 ? (
          <div className="lx-empty">{rows.length ? "Nenhuma programação com esses filtros." : "O robô ainda não encontrou programações nesta área. Elas aparecem aqui assim que forem achadas."}</div>
        ) : null}
        {f.list.map((c) => {
          const files = ls.filesBy.get(c.id) || [];
          return (
            <div key={c.id} className="lx-frow">
              <div className="lx-fcong">
                <svg className="lx-folder-ico" viewBox="0 0 24 20"><path d="M2 4.5A2.5 2.5 0 0 1 4.5 2h4.6l2.2 2.4h8.2A2.5 2.5 0 0 1 22 6.9v8.6A2.5 2.5 0 0 1 19.5 18h-15A2.5 2.5 0 0 1 2 15.5Z" /></svg>
                <div>
                  <b>{c.name}</b>
                  <small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small>
                </div>
              </div>
              <div className="lx-files">
                {files.map((x: ProgramFile) => (
                  <a key={x.id} className="lx-file" href={downloadUrl(c, x)} title="Baixar">
                    <span className="lx-kind" style={{ background: KIND[x.kind]?.c }}>{KIND[x.kind]?.l || "ARQ"}</span>
                    <span className="lx-file-t">
                      {x.title && x.title.length > 3 && !/^https?:/.test(x.title) ? x.title : "Programação científica"}
                      <small>{sizeLabel(x.bytes)} · baixado em {new Date(x.captured_at).toLocaleDateString("pt-BR")} · de {hostOf(x.source_url).includes("archive.org") ? "Internet Archive" : hostOf(x.source_url)}</small>
                    </span>
                    <span className="lx-file-dl"><svg width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2.5v8M4.5 7.5 8 11l3.5-3.5M3 13.5h10" /></svg></span>
                  </a>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
