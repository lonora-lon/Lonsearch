"use client";
import { useEffect, useMemo, useState } from "react";
import type { LS, Congress } from "../store";
import { admin, loadProgramItems } from "../store";
import type { Nav } from "../App";
import { DateChip, StatusPill, ProgramPill, Score, place, fmtRange, isActive, isNew, regionColor, REGIONS, SearchInput, Select, Icon, ago, normTxt, initials, daysUntil, dt } from "../ui";

export default function Congresses({ ls, nav }: { ls: LS; nav: Nav }) {
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("Todas");
  const [status, setStatus] = useState("Ativos");
  const [prog, setProg] = useState("Todas");
  const [sort, setSort] = useState("data");

  const list = useMemo(() => {
    let l = ls.congresses.slice();
    if (status === "Ativos") l = l.filter(isActive);
    else if (status === "Novos") l = l.filter((c) => isNew(c) && isActive(c));
    else if (status === "Confirmados") l = l.filter((c) => c.status === "confirmado" && isActive(c));
    else if (status === "A confirmar") l = l.filter((c) => c.status === "a_confirmar" && isActive(c));
    else if (status === "Descartados") l = l.filter((c) => c.status === "descartado");
    else if (status === "Realizados") l = l.filter((c) => !isActive(c) && c.status !== "descartado");
    if (region !== "Todas") l = l.filter((c) => c.region === region);
    if (prog === "Com programação") l = l.filter((c) => c.program_status === "encontrada");
    if (prog === "Sem programação") l = l.filter((c) => c.program_status !== "encontrada");
    if (q) { const n = normTxt(q); l = l.filter((c) => normTxt(`${c.name} ${c.city} ${c.state} ${c.country} ${c.sources.join(" ")}`).includes(n)); }
    if (sort === "data") l.sort((a, b) => (a.start_date || "9").localeCompare(b.start_date || "9"));
    if (sort === "recentes") l.sort((a, b) => b.first_seen_at.localeCompare(a.first_seen_at));
    if (sort === "confianca") l.sort((a, b) => b.score - a.score);
    if (sort === "az") l.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    return l;
  }, [ls.congresses, q, region, status, prog, sort]);

  const selected = (nav.sel && ls.byId.get(nav.sel)) || list[0];

  return (
    <div className="page fade-in" style={{ display: "flex", flexDirection: "column" }}>
      <div className="page-head">
        <div><h1>Congressos</h1><p>{list.length} de {ls.congresses.length} · programação científica ao lado de cada congresso</p></div>
      </div>
      <div className="row wrap" style={{ marginBottom: 16 }}>
        <SearchInput value={q} onChange={setQ} placeholder="Buscar congresso, cidade, fonte…" width={300} />
        <Select value={status} onChange={setStatus} options={["Ativos", "Novos", "Confirmados", "A confirmar", "Realizados", "Descartados", "Todos"]} />
        <Select value={region} onChange={setRegion} options={["Todas", ...REGIONS]} />
        <Select value={prog} onChange={setProg} options={["Todas", "Com programação", "Sem programação"]} />
        <Select value={sort} onChange={setSort} options={[{ v: "data", l: "Ordenar: data" }, { v: "recentes", l: "Ordenar: detectados" }, { v: "confianca", l: "Ordenar: confiança" }, { v: "az", l: "Ordenar: A–Z" }]} />
      </div>
      <div className="split" style={{ flex: 1, minHeight: 0 }}>
        <div className="card" style={{ padding: 6, maxHeight: "calc(100vh - 250px)", overflow: "auto" }}>
          {list.map((c) => (
            <div key={c.id} className={`list-row ${selected?.id === c.id ? "sel" : ""}`} onClick={() => nav.go("congressos", c.id)} style={{ alignItems: "flex-start" }}>
              <DateChip date={c.start_date} />
              <div className="grow">
                <div style={{ fontWeight: 600, lineHeight: 1.3, fontSize: 12.5 }}>{c.name}</div>
                <div className="row muted" style={{ fontSize: 11.5, marginTop: 4, gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} /><span className="ellipsis">{place(c)}</span></div>
                <div className="row" style={{ marginTop: 6, gap: 5 }}>
                  <StatusPill c={c} />
                  {c.program_status === "encontrada" && <span className="pill ok">Programação</span>}
                </div>
              </div>
            </div>
          ))}
          {!list.length && <div className="empty">Nenhum congresso com esses filtros.</div>}
        </div>
        {selected ? <Detail key={selected.id} c={selected} ls={ls} nav={nav} /> : <div className="card empty">Selecione um congresso</div>}
      </div>
    </div>
  );
}

function Detail({ c, ls, nav }: { c: Congress; ls: LS; nav: Nav }) {
  const meta = ls.progById.get(c.id);
  const [busy, setBusy] = useState(false);
  const left = daysUntil(c.start_date);
  const setStatus = async (status: string) => { setBusy(true); try { await admin([{ action: "update", table: "ls_congresses", payload: { id: c.id, status } }]); } finally { setBusy(false); } };
  const speakers = useMemo(() => {
    const ids = new Set(ls.apps.filter((a) => a.congress_id === c.id).map((a) => a.person_id));
    return ls.people.filter((p) => ids.has(p.id));
  }, [ls.apps, ls.people, c.id]);
  return (
    <div className="detail-grid fade-in">
      <div className="card card-pad" style={{ display: "flex", flexDirection: "column", gap: 16 }}>
        <div className="row wrap" style={{ gap: 6 }}>
          <StatusPill c={c} />
          {c.kind && <span className="pill">{c.kind}</span>}
          {c.scope && <span className="pill">{c.scope}</span>}
          {c.size && <span className="pill">Porte {c.size.toLowerCase()}</span>}
        </div>
        <div>
          <div style={{ fontSize: 19, fontWeight: 650, letterSpacing: "-0.02em", lineHeight: 1.25 }}>{c.name}</div>
          <div className="muted" style={{ marginTop: 6 }}>{fmtRange(c.start_date, c.end_date)}{left !== null && left >= 0 ? ` · em ${left} dias` : ""}</div>
        </div>
        <dl className="kv">
          <dt>Local</dt><dd>{[c.venue, place(c)].filter(Boolean).join(" · ")}</dd>
          <dt>Região</dt><dd className="row" style={{ gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{c.region || "—"}</dd>
          <dt>Site</dt><dd>{c.official_url ? <a href={c.official_url} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}>{c.official_url.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "")} {Icon.ext}</a> : <span className="faint">não identificado</span>}</dd>
          <dt>Inscrição</dt><dd>{c.ticket_url ? <a href={c.ticket_url} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}>{c.ticket_url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 38)}… {Icon.ext}</a> : <span className="faint">—</span>}</dd>
          <dt>Fontes</dt><dd>{c.sources.join(" · ")}</dd>
          <dt>Confiança</dt><dd><Score v={c.score} /></dd>
          <dt>Detectado</dt><dd>{dt(c.first_seen_at)} <span className="faint">· visto {ago(c.last_seen_at)}</span></dd>
        </dl>
        {!!speakers.length && (
          <div>
            <span className="label">Palestrantes ({speakers.length})</span>
            <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
              {speakers.sort((a, b) => b.congress_count - a.congress_count).slice(0, 18).map((p) => (
                <span key={p.id} className="speaker" onClick={() => nav.go("palestrantes", p.id)}><span className="avatar">{initials(p.name)}</span>{p.name}</span>
              ))}
              {speakers.length > 18 && <span className="faint" style={{ fontSize: 11.5 }}>+{speakers.length - 18}</span>}
            </div>
          </div>
        )}
        <div className="row" style={{ gap: 6, marginTop: "auto" }}>
          {c.status !== "confirmado" && <button className="btn btn-sm" disabled={busy} onClick={() => setStatus("confirmado")}>Confirmar</button>}
          {c.status !== "descartado" ? <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setStatus("descartado")}>Descartar</button>
            : <button className="btn btn-sm" disabled={busy} onClick={() => setStatus("a_confirmar")}>Restaurar</button>}
        </div>
      </div>
      <ProgramPanel c={c} meta={meta} nav={nav} ls={ls} />
    </div>
  );
}

function ProgramPanel({ c, meta, nav, ls }: { c: Congress; meta: any; nav: Nav; ls: LS }) {
  const [data, setData] = useState<any>(null);
  const [day, setDay] = useState<string>("Todos");
  const [q, setQ] = useState("");
  useEffect(() => {
    let ok = true;
    setData(null); setDay("Todos");
    if (c.program_status === "encontrada") loadProgramItems(c.id).then((d) => ok && setData(d));
    return () => { ok = false; };
  }, [c.id, c.program_status, meta?.fetched_at]);
  const peopleByName = useMemo(() => new Map(ls.people.map((p) => [normTxt(p.name), p.id])), [ls.people]);

  if (c.program_status !== "encontrada") {
    return (
      <div className="card card-pad" style={{ minHeight: 320, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div style={{ maxWidth: 360 }}>
          <span className="label">Programação científica</span>
          <div style={{ fontSize: 17, fontWeight: 600, margin: "12px 0 8px" }}>
            {c.program_status === "link" ? "Programação localizada, ainda sem leitura completa" : c.program_status === "nao_publicada" ? "Ainda não publicada" : "Aguardando verificação"}
          </div>
          <p className="muted" style={{ lineHeight: 1.55, margin: 0 }}>
            {c.official_url ? "O robô confere o site oficial a cada busca e organiza a programação aqui assim que ela for publicada." : "Sem site oficial identificado. Assim que o robô encontrar o site, a programação passa a ser monitorada."}
            {c.program_checked_at && <><br />Última verificação {ago(c.program_checked_at)}.</>}
          </p>
          {c.program_url && <a className="btn btn-sm" style={{ marginTop: 14 }} href={c.program_url} target="_blank" rel="noreferrer">Abrir página da programação {Icon.ext}</a>}
        </div>
      </div>
    );
  }
  const items: any[] = data?.items || [];
  const days: string[] = Array.from(new Set(items.map((i) => i.day).filter(Boolean)));
  const n = normTxt(q);
  const shown = items.filter((i) => (day === "Todos" || i.day === day) && (!n || normTxt(`${i.title} ${i.session || ""} ${(i.speakers || []).map((s: any) => s.name).join(" ")}`).includes(n)));
  let lastSess: string | undefined, lastDay: string | undefined;
  return (
    <div className="card card-pad" style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
      <div className="card-head" style={{ flexWrap: "wrap" }}>
        <div>
          <span className="label">Programação científica</span>
          <div className="row" style={{ marginTop: 6, gap: 6 }}>
            <span className="pill ok">{meta?.item_count ?? items.length} atividades</span>
            <span className="pill">Leitura {meta?.quality ?? data?.quality ?? 0}%</span>
            <span className="pill">{(meta?.format || data?.format || "").toUpperCase()}</span>
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Tema ou palestrante" width={200} />
          {meta?.url && <a className="btn btn-sm" href={meta.url} target="_blank" rel="noreferrer">Fonte {Icon.ext}</a>}
        </div>
      </div>
      {days.length > 1 && (
        <div className="seg" style={{ alignSelf: "flex-start", marginBottom: 6, flexWrap: "wrap" }}>
          {["Todos", ...days].map((d) => <button key={d} className={day === d ? "on" : ""} onClick={() => setDay(d)}>{d.length > 26 ? d.slice(0, 26) + "…" : d}</button>)}
        </div>
      )}
      {!data && <div className="empty">Carregando programação…</div>}
      <div style={{ overflow: "auto", maxHeight: "calc(100vh - 330px)", paddingRight: 4 }}>
        {shown.map((i, k) => {
          const showDay = day === "Todos" && i.day && i.day !== lastDay;
          const showSess = i.session && i.session !== lastSess;
          lastDay = i.day; lastSess = i.session;
          return (
            <div key={k}>
              {showDay && <div style={{ fontWeight: 650, fontSize: 14, margin: "18px 0 4px", letterSpacing: "-0.01em" }}>{i.day}</div>}
              {showSess && <div className="prog-sess">{i.session}</div>}
              <div className="prog-item" style={i.pause ? { opacity: .55 } : undefined}>
                <div className="prog-time">{i.start || "—"}{i.end && <span>até {i.end}</span>}</div>
                <div>
                  <div className="prog-title">{i.title}</div>
                  {!!i.speakers?.length && (
                    <div className="row wrap" style={{ gap: 5, marginTop: 7 }}>
                      {i.speakers.map((s: any, j: number) => {
                        const pid = peopleByName.get(normTxt(s.name));
                        return (
                          <span key={j} className="speaker" onClick={() => pid && nav.go("palestrantes", pid)} title={s.role}>
                            <span className="avatar">{initials(s.name)}</span>{s.title ? `${s.title} ` : ""}{s.name}{s.role !== "Palestrante" && <span className="faint">· {s.role}</span>}
                          </span>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
        {data && !shown.length && <div className="empty">Nada encontrado.</div>}
      </div>
    </div>
  );
}
