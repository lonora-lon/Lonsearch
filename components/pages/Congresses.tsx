"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LS, Congress } from "../store";
import { admin, loadProgramItems } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { TIER_ORDER } from "./Sponsors";
import { DateChip, WhenPill, TrustPill, Score, place, fmtRange, isNew, regionColor, REGIONS, SearchInput, Select, Seg, Icon, ago, normTxt, initials, dt, phase, whenLabel, sameSeries, monthKey, monthTitle, buildSeries, MONTHS, safeHref } from "../ui";

export default function Congresses({ ls, nav }: { ls: LS; nav: Nav }) {
  const [tab, setTab] = useState<"proximos" | "realizados" | "todos" | "previstos">("proximos");
  const predicted = useMemo(() => buildSeries(ls.congresses).filter((x) => x.predicted).sort((a, b) => a.predicted!.localeCompare(b.predicted!)), [ls.congresses]);
  const [q, setQ] = useState("");
  const [region, setRegion] = useState("Todas");
  const [status, setStatus] = useState("Todos");
  const [prog, setProg] = useState("Todas");
  const [year, setYear] = useState("Todos");
  const years = useMemo(() => Array.from(new Set(ls.congresses.map((c) => c.start_date?.slice(0, 4)).filter(Boolean) as string[])).sort().reverse(), [ls.congresses]);
  const topRef = useRef<HTMLDivElement>(null);

  const counts = useMemo(() => {
    const live = ls.congresses.filter((c) => c.status !== "descartado");
    return { proximos: live.filter((c) => phase(c) !== "passado").length, realizados: live.filter((c) => phase(c) === "passado").length, todos: live.length };
  }, [ls.congresses]);

  const list = useMemo(() => {
    let l = ls.congresses.slice();
    if (status === "Descartados") l = l.filter((c) => c.status === "descartado");
    else {
      l = l.filter((c) => c.status !== "descartado");
      if (status === "Confirmados") l = l.filter((c) => c.status === "confirmado");
      if (status === "A confirmar") l = l.filter((c) => c.status === "a_confirmar");
      if (status === "Novos") l = l.filter(isNew);
    }
    if (tab === "proximos") l = l.filter((c) => phase(c) !== "passado");
    if (tab === "realizados") l = l.filter((c) => phase(c) === "passado");
    if (region !== "Todas") l = l.filter((c) => c.region === region);
    if (year !== "Todos") l = l.filter((c) => c.start_date?.startsWith(year));
    if (prog === "Com programação") l = l.filter((c) => c.program_status === "encontrada");
    if (prog === "Sem programação") l = l.filter((c) => c.program_status !== "encontrada");
    if (q) { const n = normTxt(q); l = l.filter((c) => normTxt(`${c.name} ${c.city} ${c.state} ${c.venue} ${c.sources.join(" ")}`).includes(n)); }
    l.sort((a, b) => (tab === "realizados" ? -1 : 1) * (a.start_date || "9").localeCompare(b.start_date || "9"));
    return l;
  }, [ls.congresses, q, region, status, prog, tab, year]);

  const groups = useMemo(() => {
    const m = new Map<string, Congress[]>();
    for (const c of list) { const k = monthKey(c.start_date); m.set(k, [...(m.get(k) || []), c]); }
    return [...m.entries()];
  }, [list]);

  const selected = (nav.sel && ls.byId.get(nav.sel)) || list[0];
  useEffect(() => {
    if (!nav.sel) return;
    const d = topRef.current?.querySelector(".detail-anchor") as HTMLElement | null;
    if (window.innerWidth > 1080) d?.scrollTo({ top: 0, behavior: "smooth" });
    else d?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [nav.sel]);

  return (
    <div className="page fade-in md" ref={topRef}>
      <div className="page-head">
        <div><h1>Congressos</h1><p>{AREA_META[ls.area].label} · Brasil · desde 2021 · programação ao lado de cada um</p></div>
        <Seg value={tab} onChange={setTab} options={[{ v: "proximos", l: `Próximos · ${counts.proximos}` }, { v: "realizados", l: `Realizados · ${counts.realizados}` }, { v: "todos", l: `Todos · ${counts.todos}` }, { v: "previstos", l: `Previstos · ${predicted.length}` }]} />
      </div>
      <div className="row wrap" style={{ marginBottom: 18 }}>
        <SearchInput value={q} onChange={setQ} placeholder="Buscar congresso, cidade, local, fonte…" width={320} />
        <Select value={year} onChange={(v) => { setYear(v); if (v !== "Todos") setTab("todos"); }} options={[{ v: "Todos", l: "Todos os anos" }, ...years.map((y) => ({ v: y, l: y }))]} />
        <Select value={status} onChange={setStatus} options={[{ v: "Todos", l: "Todos os status" }, { v: "Confirmados", l: "Confirmados" }, { v: "A confirmar", l: "A confirmar" }, { v: "Novos", l: "Novos (7 dias)" }, { v: "Descartados", l: "Descartados" }]} />
        <Select value={region} onChange={setRegion} options={[{ v: "Todas", l: "Todas as regiões" }, ...REGIONS.filter((r) => r !== "Internacional").map((r) => ({ v: r, l: r }))]} />
        <Select value={prog} onChange={setProg} options={[{ v: "Todas", l: "Com e sem programação" }, { v: "Com programação", l: "Com programação" }, { v: "Sem programação", l: "Sem programação" }]} />
        <span className="faint" style={{ marginLeft: "auto", fontSize: 12 }}>{list.length} congressos</span>
      </div>
      <div className="md-split">
        <div className="card pane" style={{ padding: 6 }}>
          {tab === "previstos" && (
            <>
              <div className="faint" style={{ fontSize: 12.5, padding: "8px 12px 4px", lineHeight: 1.5 }}>Edições que ainda não foram anunciadas, previstas pelo intervalo entre as edições anteriores.</div>
              {predicted.map((p) => (
                <div key={p.id} className={`list-row ${selected?.id === p.last.id ? "sel" : ""}`} onClick={() => nav.go("congressos", p.last.id)} style={{ alignItems: "flex-start" }}>
                  <div className="date-chip" style={{ borderStyle: "dashed", background: "transparent" }}><b style={{ fontSize: 13 }}>{MONTHS[Number(p.predicted!.slice(5, 7)) - 1]}</b><span>{p.predicted!.slice(0, 4)}</span></div>
                  <div className="grow">
                    <div style={{ fontWeight: 600, lineHeight: 1.3, fontSize: 12.5 }}>{p.label}</div>
                    <div className="muted" style={{ fontSize: 12.5, marginTop: 4 }}>{p.basis}</div>
                    <div className="row wrap" style={{ marginTop: 6, gap: 5 }}><span className="pill" style={{ borderStyle: "dashed" }}>Previsto · não anunciado</span>{p.last.state && <span className="pill">{p.last.state}</span>}</div>
                  </div>
                </div>
              ))}
              {!predicted.length && <div className="empty">Sem previsões ainda.</div>}
            </>
          )}
          {tab !== "previstos" && groups.map(([k, cs]) => (
            <div key={k}>
              <div className="group-h"><span>{monthTitle(k)}</span><span style={{ opacity: .6 }}>{cs.length}</span></div>
              {cs.map((c) => (
                <div key={c.id} className={`list-row ${selected?.id === c.id ? "sel" : ""}`} onClick={() => nav.go("congressos", c.id)} style={{ alignItems: "flex-start", opacity: phase(c) === "passado" ? 0.82 : 1 }}>
                  <DateChip date={c.start_date} />
                  <div className="grow">
                    <div style={{ fontWeight: 600, lineHeight: 1.3, fontSize: 12.5 }}>{c.name}</div>
                    <div className="row muted" style={{ fontSize: 12.5, marginTop: 4, gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} /><span className="ellipsis">{place(c)}</span></div>
                    <div className="row wrap" style={{ marginTop: 6, gap: 5 }}>
                      <WhenPill c={c} />
                      {c.status !== "confirmado" && <TrustPill status={c.status} />}
                      {c.program_status === "encontrada" && <span className="pill ok">Programação</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ))}
          {tab !== "previstos" && !list.length && <div className="empty">Nenhum congresso com esses filtros.</div>}
        </div>
        <div className="pane detail-anchor">{selected ? <Detail key={selected.id} c={selected} ls={ls} nav={nav} /> : <div className="card empty">Selecione um congresso</div>}</div>
      </div>
    </div>
  );
}

function Detail({ c, ls, nav }: { c: Congress; ls: LS; nav: Nav }) {
  const meta = ls.progById.get(c.id);
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<"resumo" | "programacao" | "palestrantes" | "patrocinadores" | "verificacao">(c.program_status === "encontrada" ? "programacao" : "resumo");
  const setStatus = async (status: string) => { setBusy(true); try { await admin([{ action: "update", table: "ls_congresses", payload: { id: c.id, status } }]); } finally { setBusy(false); } };
  const speakers = useMemo(() => {
    const ids = new Set(ls.apps.filter((a) => a.congress_id === c.id).map((a) => a.person_id));
    return ls.people.filter((p) => ids.has(p.id)).sort((a, b) => b.congress_count - a.congress_count || a.name.localeCompare(b.name, "pt-BR"));
  }, [ls.apps, ls.people, c.id]);
  const editions = useMemo(() => ls.congresses.filter((x) => x.status !== "descartado" && sameSeries(x, c)).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || "")), [ls.congresses, c]);
  const v = c.raw?.verify;
  return (
    <div className="card fade-in">
      <div className="head-card">
        <div className="row wrap" style={{ gap: 6, marginBottom: 12 }}>
          <WhenPill c={c} />
          <TrustPill status={c.status} />
          {c.kind && <span className="pill">{c.kind}</span>}
          {c.scope && <span className="pill">{c.scope}</span>}
          {c.size && <span className="pill">Porte {c.size.toLowerCase()}</span>}
        </div>
        <div className="head-title">{c.name}</div>
        <div className="meta-row">
          <span>{fmtRange(c.start_date, c.end_date)}</span>
          <span><span className="region-dot" style={{ background: regionColor(c.region) }} />{[c.venue, place(c)].filter(Boolean).join(" · ")}</span>
          {c.official_url && <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}>Site oficial {Icon.ext}</a>}
        </div>
        {editions.length > 1 && (
          <div className="row wrap" style={{ gap: 6, marginTop: 14 }}>
            <span className="label" style={{ marginRight: 4 }}>Edições</span>
            {editions.map((e) => (
              <span key={e.id} className={`chip-link ${e.id === c.id ? "on" : ""}`} onClick={() => nav.go("congressos", e.id)} title={e.name}>{e.start_date?.slice(0, 4) || "s/d"}</span>
            ))}
          </div>
        )}
        <div className="tabs" style={{ marginTop: 16, marginBottom: 0 }}>
          <button className={tab === "resumo" ? "on" : ""} onClick={() => setTab("resumo")}>Resumo</button>
          <button className={tab === "programacao" ? "on" : ""} onClick={() => setTab("programacao")}>Programação<span>{c.program_status === "encontrada" ? meta?.item_count ?? "" : "—"}</span></button>
          <button className={tab === "palestrantes" ? "on" : ""} onClick={() => setTab("palestrantes")}>Palestrantes<span>{speakers.length || "—"}</span></button>
          <button className={tab === "patrocinadores" ? "on" : ""} onClick={() => setTab("patrocinadores")}>Patrocinadores<span>{ls.ships.filter((x) => x.congress_id === c.id).length || "—"}</span></button>
          <button className={tab === "verificacao" ? "on" : ""} onClick={() => setTab("verificacao")}>Verificação<span>{v ? `${v.score}` : "—"}</span></button>
        </div>
      </div>
      <div style={{ padding: "18px 24px 24px" }}>
        {tab === "resumo" && (
          <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
            <dl className="kv" style={{ gridTemplateColumns: "110px 1fr" }}>
              <dt>Quando</dt><dd>{fmtRange(c.start_date, c.end_date)} · {whenLabel(c).toLowerCase()}</dd>
              <dt>Local</dt><dd>{[c.venue, place(c)].filter(Boolean).join(" · ")}</dd>
              <dt>Região</dt><dd>{c.region || "—"}</dd>
              <dt>Site oficial</dt><dd>{c.official_url ? <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}>{c.official_url.replace(/^https?:\/\/(www\.)?/, "").replace(/[/?#].*$/, "")} {Icon.ext}</a> : <span className="faint">não identificado</span>}</dd>
              <dt>Página do evento</dt><dd>{c.ticket_url ? <a href={safeHref(c.ticket_url)} target="_blank" rel="noreferrer" className="row" style={{ gap: 4 }}>{c.ticket_url.replace(/^https?:\/\/(www\.)?/, "").replace(/[/?#].*$/, "")} {Icon.ext}</a> : <span className="faint">—</span>}</dd>
              <dt>Encontrado em</dt><dd>{c.sources.join(" · ")}</dd>
              <dt>Confiança</dt><dd><Score v={c.score} /></dd>
              <dt>No radar desde</dt><dd>{dt(c.first_seen_at)} <span className="faint">· visto {ago(c.last_seen_at)}</span></dd>
            </dl>
            <div className="row wrap" style={{ gap: 6 }}>
              {c.status !== "confirmado" && c.status !== "descartado" && <button className="btn btn-sm" disabled={busy} onClick={() => setStatus("confirmado")}>Marcar como verificado</button>}
              {c.status !== "descartado" ? <button className="btn btn-sm btn-ghost" disabled={busy} onClick={() => setStatus("descartado")}>Não é congresso da área · descartar</button>
                : <button className="btn btn-sm" disabled={busy} onClick={() => setStatus("a_confirmar")}>Restaurar</button>}
            </div>
          </div>
        )}
        {tab === "programacao" && <ProgramPanel c={c} meta={meta} nav={nav} ls={ls} />}
        {tab === "palestrantes" && (speakers.length ? (
          <div>
            {speakers.map((p) => {
              const mine = ls.apps.filter((a) => a.person_id === p.id && a.congress_id === c.id);
              return (
                <div key={p.id} className="list-row" onClick={() => nav.go("palestrantes", p.id)}>
                  <span className="avatar" style={{ width: 30, height: 30, fontSize: 12.5 }}>{initials(p.name)}</span>
                  <div className="grow">
                    <div style={{ fontWeight: 600 }}>{p.title ? `${p.title} ` : ""}{p.name}</div>
                    <div className="muted ellipsis" style={{ fontSize: 12 }}>{mine.map((a) => a.role).filter((x, i, arr) => arr.indexOf(x) === i).join(" · ")} · {mine.length} participações</div>
                  </div>
                  {p.congress_count > 1 && <span className="pill dark">{p.congress_count} congressos</span>}
                </div>
              );
            })}
          </div>
        ) : <div className="empty">Os palestrantes aparecem quando a programação desta edição for lida.</div>)}
        {tab === "patrocinadores" && (() => {
          const rows = ls.ships.filter((x) => x.congress_id === c.id).map((x) => ({ x, s: ls.sponsors.find((y) => y.id === x.sponsor_id) })).filter((r) => r.s);
          if (!rows.length) return <div className="empty">{c.raw?.sponsors_at ? "Nenhum patrocinador encontrado no site oficial desta edição." : "O robô ainda não procurou patrocinadores deste congresso. Acontece na próxima busca."}</div>;
          const groups = TIER_ORDER.concat(["Patrocinador"]).map((t) => ({ t, items: rows.filter((r) => (r.x.tier || "Patrocinador") === t) })).filter((g) => g.items.length);
          return (
            <div>
              {groups.map((g) => (
                <div key={g.t} style={{ marginBottom: 16 }}>
                  <div className="label" style={{ marginBottom: 8 }}>{g.t} · {g.items.length}</div>
                  <div className="row wrap" style={{ gap: 6 }}>
                    {g.items.map((r) => <span key={r.x.id} className="chip-link" onClick={() => nav.go("patrocinadores", r.s!.id)}>{r.s!.name}<span className="faint" style={{ fontWeight: 500 }}>· {r.s!.congress_count}</span></span>)}
                  </div>
                </div>
              ))}
              {rows[0].x.archived && <div className="faint" style={{ fontSize: 12.5 }}>Lista recuperada da cópia do site guardada no Internet Archive.</div>}
            </div>
          );
        })()}
        {tab === "verificacao" && (v ? (
          <div>
            <div className="row" style={{ gap: 14, marginBottom: 14 }}>
              <Score v={v.score} />
              <span className="muted">O robô abriu {v.pages} página(s) do evento e conferiu as evidências abaixo · {ago(v.at)}</span>
            </div>
            {v.checks.map((x: any, i: number) => (
              <div key={i} className="row" style={{ gap: 10, padding: "7px 0", borderTop: i ? "1px solid rgba(15,23,42,.05)" : 0, fontSize: 13, color: x.ok ? "var(--ink-2)" : x.w < 0 ? "var(--err)" : "var(--faint)" }}>
                <span style={{ width: 16, textAlign: "center", fontWeight: 700 }}>{x.ok ? "✓" : x.w < 0 ? "!" : "–"}</span>{x.label}
              </div>
            ))}
          </div>
        ) : <div className="empty">Ainda não verificado. Acontece na próxima busca.</div>)}
      </div>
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
    const ph = phase(c);
    return (
      <div style={{ minHeight: 260, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div style={{ maxWidth: 380 }}>
          <span className="label">Programação científica</span>
          <div style={{ fontSize: 17, fontWeight: 600, margin: "12px 0 8px" }}>
            {c.program_status === "link" ? (ph === "passado" ? "O site já mostra outra edição" : "Localizada, mas ainda é a da edição anterior") : ph === "passado" ? "Programação não localizada" : c.program_status === "nao_publicada" ? "Ainda não publicada" : "Aguardando verificação"}
          </div>
          <p className="muted" style={{ lineHeight: 1.55, margin: 0 }}>
            {ph === "passado" ? "O robô tenta recuperar a programação de edições passadas pelo site oficial e pela página do evento." : c.official_url ? "O robô confere o site oficial a cada busca e organiza a programação aqui assim que a desta edição for publicada." : "Sem site oficial identificado ainda. Quando o robô encontrar, a programação passa a ser monitorada."}
            {c.program_checked_at && <><br />Última verificação {ago(c.program_checked_at)}.</>}
          </p>
          {c.program_url && <a className="btn btn-sm" style={{ marginTop: 14 }} href={safeHref(c.program_url)} target="_blank" rel="noreferrer">Abrir página da programação {Icon.ext}</a>}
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
    <div style={{ display: "flex", flexDirection: "column" }}>
      <div className="card-head" style={{ flexWrap: "wrap" }}>
        <div>
          <span className="label">Programação científica</span>
          <div className="row" style={{ marginTop: 6, gap: 6 }}>
            <span className="pill ok">{meta?.item_count ?? items.length} atividades</span>
            <span className="pill">Leitura {meta?.quality ?? data?.quality ?? 0}%</span>
          </div>
        </div>
        <div className="row" style={{ gap: 6 }}>
          <SearchInput value={q} onChange={setQ} placeholder="Tema ou palestrante" width={210} />
          {meta?.url && <a className="btn btn-sm" href={safeHref(meta.url)} target="_blank" rel="noreferrer">Fonte {Icon.ext}</a>}
        </div>
      </div>
      {days.length > 1 && (
        <div className="seg" style={{ alignSelf: "flex-start", marginBottom: 6, flexWrap: "wrap" }}>
          {["Todos", ...days].map((d) => <button key={d} className={day === d ? "on" : ""} onClick={() => setDay(d)}>{d.length > 26 ? d.slice(0, 26) + "…" : d}</button>)}
        </div>
      )}
      {!data && <div className="empty">Carregando programação…</div>}
      <div className="prog-scroll">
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
