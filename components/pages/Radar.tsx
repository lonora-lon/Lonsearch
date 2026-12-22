"use client";
import { useMemo, useState } from "react";
import type { LS } from "../store";
import { admin } from "../store";
import type { Nav } from "../App";
import { Seg, Icon, ago, normTxt, SearchInput, safeHref } from "../ui";

const KIND: Record<string, string> = { noticia: "Notícia", dominio: "Novo domínio", web: "Busca web" };

export default function Radar({ ls, nav }: { ls: LS; nav: Nav }) {
  const [tab, setTab] = useState<"novo" | "ligado" | "arquivado">("novo");
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    let l = ls.signals.slice().sort((a, b) => (b.published_at || b.first_seen_at).localeCompare(a.published_at || a.first_seen_at));
    if (tab === "novo") l = l.filter((s) => s.status === "novo" && !s.congress_id);
    if (tab === "ligado") l = l.filter((s) => s.congress_id);
    if (tab === "arquivado") l = l.filter((s) => s.status !== "novo" && !s.congress_id);
    if (q) { const n = normTxt(q); l = l.filter((s) => normTxt(`${s.title} ${s.detected_name} ${s.publisher}`).includes(n)); }
    return l;
  }, [ls.signals, tab, q]);
  const archive = (id: string, status: string) => admin([{ action: "update", table: "ls_signals", payload: { id, status } }]);
  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Radar</h1><p>Pistas de notícias, busca web e sentinela de domínios · ainda não viraram cadastro</p></div>
        <div className="row"><SearchInput value={q} onChange={setQ} placeholder="Filtrar…" width={220} />
          <Seg value={tab} onChange={setTab} options={[{ v: "novo", l: "Pistas novas" }, { v: "ligado", l: "Ligadas a congressos" }, { v: "arquivado", l: "Arquivadas" }]} /></div>
      </div>
      <div className="card" style={{ padding: 6 }}>
        {list.map((s) => {
          const c = s.congress_id ? ls.byId.get(s.congress_id) : null;
          return (
            <div key={s.id} className="list-row radar-row" style={{ alignItems: "flex-start", cursor: "default" }}>
              <span className={`pill ${s.kind === "dominio" ? "dark" : ""}`} style={{ marginTop: 2 }}>{KIND[s.kind] || s.kind}</span>
              <div className="grow">
                <div style={{ fontWeight: 600, lineHeight: 1.35 }}>{s.detected_name || s.title}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 4, lineHeight: 1.45 }}>{s.title}</div>
                <div className="row faint" style={{ fontSize: 12.5, marginTop: 6, gap: 8 }}>
                  {s.publisher && <span>{s.publisher}</span>}
                  <span>{s.published_at ? new Date(s.published_at).toLocaleDateString("pt-BR") : `detectado ${ago(s.first_seen_at)}`}</span>
                  {s.detected_date && <span>· data citada {s.detected_date.split("|").map((x) => x.split("-").reverse().join("/")).join(" – ")}</span>}
                  {c && <a href="#" onClick={(e) => { e.preventDefault(); nav.go("congressos", c.id); }}>→ {c.name}</a>}
                </div>
              </div>
              <div className="row" style={{ gap: 6 }}>
                {s.url && <a className="btn btn-sm" href={safeHref(s.url)} target="_blank" rel="noreferrer">Abrir {Icon.ext}</a>}
                {!s.congress_id && (s.status === "novo" ? <button className="btn btn-sm btn-ghost" onClick={() => archive(s.id, "arquivado")}>Arquivar</button> : <button className="btn btn-sm btn-ghost" onClick={() => archive(s.id, "novo")}>Restaurar</button>)}
              </div>
            </div>
          );
        })}
        {!list.length && <div className="empty">Todas as pistas deste grupo já foram tratadas. As próximas entram na busca diária.</div>}
      </div>
    </div>
  );
}
