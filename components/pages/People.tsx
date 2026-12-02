"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LS, Person, Appearance, Congress } from "../store";
import type { Nav } from "../App";
import { SearchInput, Select, Seg, initials, normTxt, fmtRange, place, regionColor, REGIONS, Kpi, phase, whenLabel, type Phase } from "../ui";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const ROLES = ["Todos", "Palestrante", "Moderador", "Coordenador", "Presidente", "Debatedor", "Painelista", "Secretário"];
const STOP = new Set("de da do das dos e em no na nos nas o a os as um uma para por com sem sobre entre como qual quais quando onde the of and in on for to with vs versus ao aos à às mesa sessão discussão perguntas casos caso abertura encerramento intervalo novo nova novas novos atualização papel uso dia".split(" "));

type Agenda = { c: Congress; apps: Appearance[] };

export default function People({ ls, nav }: { ls: LS; nav: Nav }) {
  const [q, setQ] = useState("");
  const [letter, setLetter] = useState("");
  const [sort, setSort] = useState("congressos");
  const [role, setRole] = useState("Todos");
  const [congress, setCongress] = useState("Todos");
  const [region, setRegion] = useState("Todas");
  const [agenda, setAgenda] = useState("Todos");
  const topRef = useRef<HTMLDivElement>(null);

  const appsBy = useMemo(() => {
    const m = new Map<string, Appearance[]>();
    for (const a of ls.apps) { const l = m.get(a.person_id) ?? []; l.push(a); m.set(a.person_id, l); }
    return m;
  }, [ls.apps]);
  const nextOf = useMemo(() => {
    const m = new Map<string, Congress | undefined>();
    for (const [pid, l] of appsBy) {
      const cs = Array.from(new Set(l.map((a) => a.congress_id))).map((id) => ls.byId.get(id)!).filter(Boolean);
      m.set(pid, cs.filter((c) => phase(c) !== "passado").sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""))[0]);
    }
    return m;
  }, [appsBy, ls.byId]);
  const congressOpts = useMemo(() => {
    const ids = new Set(ls.apps.map((a) => a.congress_id));
    return [{ v: "Todos", l: "Todos os congressos" }, ...ls.congresses.filter((c) => ids.has(c.id)).sort((a, b) => (b.start_date || "").localeCompare(a.start_date || "")).map((c) => ({ v: c.id, l: `${c.start_date?.slice(0, 4) || ""} · ${c.name.length > 46 ? c.name.slice(0, 46) + "…" : c.name}` }))];
  }, [ls.apps, ls.congresses]);
  const first = (p: Person) => normTxt(p.name).charAt(0).toUpperCase();

  const filtered = useMemo(() => {
    let l = ls.people.filter((p) => (appsBy.get(p.id)?.length ?? 0) > 0);
    if (q) { const n = normTxt(q); l = l.filter((p) => normTxt(p.name).includes(n)); }
    if (agenda === "Com congresso futuro") l = l.filter((p) => nextOf.get(p.id));
    if (agenda === "Só realizados") l = l.filter((p) => !nextOf.get(p.id));
    if (role !== "Todos" || congress !== "Todos" || region !== "Todas") {
      l = l.filter((p) => (appsBy.get(p.id) || []).some((a) => (role === "Todos" || a.role === role) && (congress === "Todos" || a.congress_id === congress) && (region === "Todas" || ls.byId.get(a.congress_id)?.region === region)));
    }
    return l;
  }, [ls.people, appsBy, q, role, congress, region, agenda, nextOf, ls.byId]);
  const available = new Set(filtered.map(first));
  const list = useMemo(() => {
    let l = letter ? filtered.filter((p) => first(p) === letter) : filtered.slice();
    if (sort === "az") l.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "za") l.sort((a, b) => b.name.localeCompare(a.name, "pt-BR"));
    if (sort === "congressos") l.sort((a, b) => b.congress_count - a.congress_count || b.appearance_count - a.appearance_count || a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "participacoes") l.sort((a, b) => b.appearance_count - a.appearance_count || a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "proximo") l.sort((a, b) => (nextOf.get(a.id)?.start_date || "9").localeCompare(nextOf.get(b.id)?.start_date || "9"));
    return l;
  }, [filtered, letter, sort, nextOf]);

  const sel = (nav.sel && ls.people.find((p) => p.id === nav.sel)) || list[0];
  useEffect(() => {
    if (!nav.sel) return;
    const d = topRef.current?.querySelector(".detail-anchor") as HTMLElement | null;
    if (window.innerWidth > 1080) d?.scrollTo({ top: 0, behavior: "smooth" });
    else d?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [nav.sel]);
  const mapped = ls.people.filter((p) => p.appearance_count > 0);

  return (
    <div className="page fade-in md" ref={topRef}>
      <div className="page-head">
        <div><h1>Palestrantes</h1><p>Médicos extraídos das programações científicas · onde falaram, onde vão falar e sobre o quê</p></div>
      </div>
      <div data-g="4" style={{ marginBottom: 16 }}>
        <Kpi label="Médicos mapeados" value={mapped.length} />
        <Kpi label="Participações" value={ls.apps.length} />
        <Kpi label="Em 2+ congressos" value={ls.people.filter((p) => p.congress_count > 1).length} hint="recorrentes no circuito" />
        <Kpi label="Com agenda futura" value={mapped.filter((p) => nextOf.get(p.id)).length} hint="já escalados em próximos congressos" />
      </div>
      {!mapped.length ? (
        <div className="card card-pad empty" style={{ padding: 48 }}>
          <div style={{ fontSize: 17, fontWeight: 600, color: "var(--ink)", marginBottom: 8 }}>Nenhum palestrante mapeado ainda</div>
          Os médicos aparecem aqui assim que o robô lê uma programação científica válida da edição certa. Ele confere todos os congressos a cada busca.
        </div>
      ) : (
        <>
          <div className="row wrap" style={{ marginBottom: 10 }}>
            <SearchInput value={q} onChange={(v) => { setQ(v); setLetter(""); }} placeholder="Buscar médico pelo nome…" width={280} />
            <Select value={sort} onChange={setSort} options={[{ v: "congressos", l: "Mais congressos" }, { v: "participacoes", l: "Mais participações" }, { v: "proximo", l: "Próximo congresso" }, { v: "az", l: "A → Z" }, { v: "za", l: "Z → A" }]} />
            <Select value={agenda} onChange={setAgenda} options={[{ v: "Todos", l: "Toda a agenda" }, { v: "Com congresso futuro", l: "Com congresso futuro" }, { v: "Só realizados", l: "Só realizados" }]} />
            <Select value={role} onChange={setRole} options={ROLES.map((r) => ({ v: r, l: r === "Todos" ? "Todos os papéis" : r }))} />
            <Select value={congress} onChange={setCongress} options={congressOpts} width={260} />
            <Select value={region} onChange={setRegion} options={[{ v: "Todas", l: "Todas as regiões" }, ...REGIONS.filter((r) => r !== "Internacional").map((r) => ({ v: r, l: r }))]} />
          </div>
          <div className="az" style={{ marginBottom: 16 }}>
            <button className={!letter ? "on" : ""} style={{ width: "auto", padding: "0 8px" }} onClick={() => setLetter("")}>Todos</button>
            {LETTERS.map((l) => <button key={l} className={letter === l ? "on" : ""} disabled={!available.has(l)} onClick={() => setLetter(l)}>{l}</button>)}
          </div>
          <div className="md-split">
            <div className="card pane" style={{ padding: 6 }}>
              <div className="faint" style={{ fontSize: 11, padding: "6px 10px" }}>{list.length} médicos</div>
              {list.map((p) => {
                const nx = nextOf.get(p.id);
                return (
                  <div key={p.id} className={`list-row ${sel?.id === p.id ? "sel" : ""}`} onClick={() => nav.go("palestrantes", p.id)}>
                    <span className="avatar" style={{ width: 32, height: 32, fontSize: 11 }}>{initials(p.name)}</span>
                    <div className="grow">
                      <div className="ellipsis" style={{ fontWeight: 600 }}>{p.title ? <span className="faint" style={{ fontWeight: 500 }}>{p.title} </span> : null}{p.name}</div>
                      <div className="muted ellipsis" style={{ fontSize: 11.5 }}>{nx ? `Próximo: ${nx.name.slice(0, 34)}${nx.name.length > 34 ? "…" : ""}` : `${p.congress_count} ${p.congress_count === 1 ? "congresso" : "congressos"} · ${p.appearance_count} participações`}</div>
                    </div>
                    {p.congress_count > 1 && <span className="pill dark">{p.congress_count}×</span>}
                  </div>
                );
              })}
              {!list.length && <div className="empty">Nenhum médico com esses filtros.</div>}
            </div>
            <div className="pane detail-anchor">{sel ? <Profile key={sel.id} p={sel} ls={ls} nav={nav} apps={appsBy.get(sel.id) || []} /> : <div className="card empty">Selecione um médico</div>}</div>
          </div>
        </>
      )}
    </div>
  );
}

function Profile({ p, ls, nav, apps }: { p: Person; ls: LS; nav: Nav; apps: Appearance[] }) {
  const agendas = useMemo<Agenda[]>(() => {
    const m = new Map<string, Appearance[]>();
    for (const a of apps) m.set(a.congress_id, [...(m.get(a.congress_id) || []), a]);
    return [...m.entries()].map(([cid, l]) => ({ c: ls.byId.get(cid)!, apps: l.sort((a, b) => `${a.day}${a.start_time}`.localeCompare(`${b.day}${b.start_time}`)) })).filter((g) => g.c);
  }, [apps, ls.byId]);
  const by: Record<Phase, Agenda[]> = { futuro: [], agora: [], passado: [] };
  agendas.forEach((g) => by[phase(g.c)].push(g));
  by.futuro.sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  by.passado.sort((a, b) => (b.c.start_date || "").localeCompare(a.c.start_date || ""));
  const [tab, setTab] = useState<Phase | "todos">(by.agora.length ? "agora" : by.futuro.length ? "futuro" : "passado");
  const roles = apps.reduce<Record<string, number>>((acc, a) => ((acc[a.role] = (acc[a.role] || 0) + 1), acc), {});

  const topics = useMemo(() => {
    const f = new Map<string, number>();
    for (const a of apps) for (const w of normTxt(a.talk).replace(/[^a-z0-9 ]/g, " ").split(/\s+/)) if (w.length > 3 && !STOP.has(w)) f.set(w, (f.get(w) || 0) + 1);
    return [...f.entries()].filter(([, n]) => n > 1).sort((a, b) => b[1] - a[1]).slice(0, 8).map(([w]) => w);
  }, [apps]);
  const partners = useMemo(() => {
    const mine = new Set(apps.map((a) => `${a.congress_id}|${a.day}|${a.session || a.start_time}`));
    const cnt = new Map<string, number>();
    for (const a of ls.apps) if (a.person_id !== p.id && mine.has(`${a.congress_id}|${a.day}|${a.session || a.start_time}`)) cnt.set(a.person_id, (cnt.get(a.person_id) || 0) + 1);
    return [...cnt.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => ({ person: ls.people.find((x) => x.id === id), n })).filter((x) => x.person);
  }, [apps, ls.apps, ls.people, p.id]);

  const shown = tab === "todos" ? [...by.agora, ...by.futuro, ...by.passado] : by[tab];
  const last = by.passado[0], next = by.futuro[0];
  return (
    <div className="card card-pad fade-in">
      <div className="row" style={{ gap: 16, marginBottom: 18, alignItems: "flex-start" }}>
        <span className="avatar lg">{initials(p.name)}</span>
        <div className="grow">
          <div style={{ fontSize: 21, fontWeight: 650, letterSpacing: "-0.02em" }}>{p.title ? `${p.title} ` : ""}{p.name}</div>
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
            <span className="pill dark">{agendas.length} {agendas.length === 1 ? "congresso" : "congressos"}</span>
            <span className="pill">{apps.length} participações</span>
            {Object.entries(roles).sort((a, b) => b[1] - a[1]).map(([r, n]) => <span key={r} className="pill">{r} · {n}</span>)}
          </div>
        </div>
      </div>
      <div data-g="3" style={{ marginBottom: 18, gap: 10 }}>
        <div className="card kpi" style={{ padding: "12px 14px" }}><span className="label">Próximo</span><b style={{ fontSize: 15, letterSpacing: "-0.01em" }}>{next ? next.c.name.slice(0, 40) : "—"}</b><small>{next ? whenLabel(next.c) : "sem agenda futura mapeada"}</small></div>
        <div className="card kpi" style={{ padding: "12px 14px" }}><span className="label">Último</span><b style={{ fontSize: 15, letterSpacing: "-0.01em" }}>{last ? last.c.name.slice(0, 40) : "—"}</b><small>{last ? whenLabel(last.c) : "—"}</small></div>
        <div className="card kpi" style={{ padding: "12px 14px" }}><span className="label">Fala mais sobre</span><b style={{ fontSize: 15, letterSpacing: "-0.01em", textTransform: "capitalize" }}>{topics.slice(0, 2).join(" · ") || "—"}</b><small>{topics.slice(2, 6).join(" · ")}</small></div>
      </div>
      {!!partners.length && (
        <div style={{ marginBottom: 18 }}>
          <span className="label">Divide mesa com</span>
          <div className="row wrap" style={{ gap: 5, marginTop: 8 }}>
            {partners.map(({ person, n }) => <span key={person!.id} className="speaker" onClick={() => nav.go("palestrantes", person!.id)}><span className="avatar">{initials(person!.name)}</span>{person!.name}<span className="faint">· {n}×</span></span>)}
          </div>
        </div>
      )}
      <div className="row" style={{ marginBottom: 10 }}>
        <Seg value={tab} onChange={setTab} options={[{ v: "agora", l: `Acontecendo · ${by.agora.length}` }, { v: "futuro", l: `Próximos · ${by.futuro.length}` }, { v: "passado", l: `Realizados · ${by.passado.length}` }, { v: "todos", l: "Todos" }]} />
      </div>
      <div className="tl">
        {shown.map(({ c, apps: l }) => {
          const ph = phase(c);
          return (
            <div key={c.id} style={{ position: "relative", paddingBottom: 18 }}>
              <span className={`tl-dot ${ph === "passado" ? "past" : ph === "agora" ? "now" : ""}`} style={{ left: -18 }} />
              <div className="row wrap" style={{ gap: 8, cursor: "pointer" }} onClick={() => nav.go("congressos", c.id)}>
                <b style={{ fontSize: 13.5 }}>{c.name}</b>
                <span className={`pill ${ph === "futuro" ? "dark" : ph === "agora" ? "ok" : ""}`}>{whenLabel(c)}</span>
              </div>
              <div className="row muted" style={{ fontSize: 12, margin: "4px 0 6px", gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{fmtRange(c.start_date, c.end_date)} · {place(c)}</div>
              {l.map((a) => (
                <div key={a.id} className="prog-item">
                  <div className="prog-time">{a.start_time || "—"}<span>{a.day ? (a.day.length > 18 ? a.day.slice(0, 18) + "…" : a.day) : ""}</span></div>
                  <div>
                    <div className="prog-title">{a.talk}</div>
                    <div className="row" style={{ gap: 6, marginTop: 5 }}><span className="pill">{a.role}</span>{a.session && <span className="faint ellipsis" style={{ fontSize: 11.5 }}>{a.session}</span>}</div>
                  </div>
                </div>
              ))}
            </div>
          );
        })}
        {!shown.length && <div className="empty">Nada nesta aba.</div>}
      </div>
    </div>
  );
}
