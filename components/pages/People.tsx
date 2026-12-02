"use client";
import { useMemo, useState } from "react";
import type { LS, Person } from "../store";
import type { Nav } from "../App";
import { SearchInput, Select, initials, normTxt, fmtRange, place, regionColor, REGIONS, Kpi } from "../ui";

const LETTERS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ".split("");
const ROLES = ["Todos", "Palestrante", "Moderador", "Coordenador", "Presidente", "Debatedor", "Painelista", "Secretário"];

export default function People({ ls, nav }: { ls: LS; nav: Nav }) {
  const [q, setQ] = useState("");
  const [letter, setLetter] = useState("");
  const [sort, setSort] = useState("congressos");
  const [role, setRole] = useState("Todos");
  const [congress, setCongress] = useState("Todos");
  const [region, setRegion] = useState("Todas");
  const [title, setTitle] = useState("Todos");

  const appsBy = useMemo(() => {
    const m = new Map<string, typeof ls.apps>();
    for (const a of ls.apps) { const l = m.get(a.person_id) ?? []; l.push(a); m.set(a.person_id, l); }
    return m;
  }, [ls.apps]);
  const congressOpts = useMemo(() => {
    const ids = new Set(ls.apps.map((a) => a.congress_id));
    return [{ v: "Todos", l: "Todos os congressos" }, ...ls.congresses.filter((c) => ids.has(c.id)).map((c) => ({ v: c.id, l: c.name.length > 48 ? c.name.slice(0, 48) + "…" : c.name }))];
  }, [ls.apps, ls.congresses]);
  const first = (p: Person) => normTxt(p.name).charAt(0).toUpperCase();

  const filtered = useMemo(() => {
    let l = ls.people.filter((p) => (appsBy.get(p.id)?.length ?? 0) > 0);
    if (q) { const n = normTxt(q); l = l.filter((p) => normTxt(p.name).includes(n)); }
    if (title !== "Todos") l = l.filter((p) => (p.title || "") === title);
    if (role !== "Todos" || congress !== "Todos" || region !== "Todas") {
      l = l.filter((p) => (appsBy.get(p.id) || []).some((a) => (role === "Todos" || a.role === role) && (congress === "Todos" || a.congress_id === congress) && (region === "Todas" || ls.byId.get(a.congress_id)?.region === region)));
    }
    return l;
  }, [ls.people, appsBy, q, role, congress, region, title, ls.byId]);
  const available = new Set(filtered.map(first));
  const list = useMemo(() => {
    let l = letter ? filtered.filter((p) => first(p) === letter) : filtered.slice();
    if (sort === "az") l.sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "za") l.sort((a, b) => b.name.localeCompare(a.name, "pt-BR"));
    if (sort === "congressos") l.sort((a, b) => b.congress_count - a.congress_count || b.appearance_count - a.appearance_count || a.name.localeCompare(b.name, "pt-BR"));
    if (sort === "participacoes") l.sort((a, b) => b.appearance_count - a.appearance_count || a.name.localeCompare(b.name, "pt-BR"));
    return l;
  }, [filtered, letter, sort]);

  const sel = (nav.sel && ls.people.find((p) => p.id === nav.sel)) || list[0];
  const multi = ls.people.filter((p) => p.congress_count > 1).length;

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Palestrantes</h1><p>Médicos extraídos das programações científicas · quem fala, onde e sobre o quê</p></div>
      </div>
      <div className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))", marginBottom: 16 }}>
        <Kpi label="Médicos mapeados" value={ls.people.filter((p) => p.appearance_count > 0).length} />
        <Kpi label="Participações" value={ls.apps.length} />
        <Kpi label="Em 2+ congressos" value={multi} hint="recorrentes no circuito" />
        <Kpi label="Congressos lidos" value={new Set(ls.apps.map((a) => a.congress_id)).size} />
      </div>
      <div className="row wrap" style={{ marginBottom: 10 }}>
        <SearchInput value={q} onChange={(v) => { setQ(v); setLetter(""); }} placeholder="Buscar médico pelo nome…" width={280} />
        <Select value={sort} onChange={setSort} options={[{ v: "congressos", l: "Mais congressos" }, { v: "participacoes", l: "Mais participações" }, { v: "az", l: "A → Z" }, { v: "za", l: "Z → A" }]} />
        <Select value={role} onChange={setRole} options={ROLES.map((r) => ({ v: r, l: r === "Todos" ? "Todos os papéis" : r }))} />
        <Select value={congress} onChange={setCongress} options={congressOpts} width={240} />
        <Select value={region} onChange={setRegion} options={[{ v: "Todas", l: "Todas as regiões" }, ...REGIONS.map((r) => ({ v: r, l: r }))]} />
        <Select value={title} onChange={setTitle} options={[{ v: "Todos", l: "Todos os títulos" }, { v: "Dr.", l: "Dr." }, { v: "Dra.", l: "Dra." }, { v: "Prof.", l: "Prof." }]} />
      </div>
      <div className="az" style={{ marginBottom: 14 }}>
        <button className={!letter ? "on" : ""} style={{ width: "auto", padding: "0 8px" }} onClick={() => setLetter("")}>Todos</button>
        {LETTERS.map((l) => <button key={l} className={letter === l ? "on" : ""} disabled={!available.has(l)} onClick={() => setLetter(l)}>{l}</button>)}
      </div>
      <div className="split">
        <div className="card" style={{ padding: 6, maxHeight: "calc(100vh - 360px)", minHeight: 300, overflow: "auto" }}>
          <div className="faint" style={{ fontSize: 11, padding: "6px 10px" }}>{list.length} médicos</div>
          {list.slice(0, 400).map((p) => (
            <div key={p.id} className={`list-row ${sel?.id === p.id ? "sel" : ""}`} onClick={() => nav.go("palestrantes", p.id)}>
              <span className="avatar" style={{ width: 30, height: 30, fontSize: 11 }}>{initials(p.name)}</span>
              <div className="grow">
                <div className="ellipsis" style={{ fontWeight: 600 }}>{p.title ? <span className="faint" style={{ fontWeight: 500 }}>{p.title} </span> : null}{p.name}</div>
                <div className="muted" style={{ fontSize: 11.5 }}>{p.congress_count} {p.congress_count === 1 ? "congresso" : "congressos"} · {p.appearance_count} participações</div>
              </div>
              {p.congress_count > 1 && <span className="pill dark">{p.congress_count}×</span>}
            </div>
          ))}
          {!list.length && <div className="empty">{ls.people.length ? "Nenhum médico com esses filtros." : "Os médicos aparecem aqui assim que o robô ler as programações."}</div>}
        </div>
        {sel ? <Profile p={sel} ls={ls} nav={nav} apps={appsBy.get(sel.id) || []} /> : <div className="card empty">Selecione um médico</div>}
      </div>
    </div>
  );
}

function Profile({ p, ls, nav, apps }: { p: Person; ls: LS; nav: Nav; apps: LS["apps"] }) {
  const groups = useMemo(() => {
    const m = new Map<string, typeof apps>();
    for (const a of apps) { const l = m.get(a.congress_id) ?? []; l.push(a); m.set(a.congress_id, l); }
    return [...m.entries()].map(([cid, l]) => ({ c: ls.byId.get(cid), l: l.sort((a, b) => `${a.day}${a.start_time}`.localeCompare(`${b.day}${b.start_time}`)) })).filter((g) => g.c).sort((a, b) => (a.c!.start_date || "").localeCompare(b.c!.start_date || ""));
  }, [apps, ls.byId]);
  const roles = apps.reduce<Record<string, number>>((acc, a) => ((acc[a.role] = (acc[a.role] || 0) + 1), acc), {});
  return (
    <div className="card card-pad fade-in" key={p.id}>
      <div className="row" style={{ gap: 16, marginBottom: 18 }}>
        <span className="avatar lg">{initials(p.name)}</span>
        <div className="grow">
          <div style={{ fontSize: 20, fontWeight: 650, letterSpacing: "-0.02em" }}>{p.title ? `${p.title} ` : ""}{p.name}</div>
          <div className="row wrap" style={{ gap: 6, marginTop: 8 }}>
            <span className="pill dark">{groups.length} {groups.length === 1 ? "congresso" : "congressos"}</span>
            <span className="pill">{apps.length} participações</span>
            {Object.entries(roles).sort((a, b) => b[1] - a[1]).map(([r, n]) => <span key={r} className="pill">{r} · {n}</span>)}
          </div>
        </div>
      </div>
      {groups.map(({ c, l }) => (
        <div key={c!.id} style={{ marginBottom: 18 }}>
          <div className="row" style={{ gap: 8, cursor: "pointer" }} onClick={() => nav.go("congressos", c!.id)}>
            <span className="region-dot" style={{ background: regionColor(c!.region) }} />
            <b style={{ fontSize: 13.5 }}>{c!.name}</b>
          </div>
          <div className="muted" style={{ fontSize: 12, margin: "3px 0 6px 16px" }}>{fmtRange(c!.start_date, c!.end_date)} · {place(c!)}</div>
          {l.map((a) => (
            <div key={a.id} className="prog-item" style={{ marginLeft: 16 }}>
              <div className="prog-time">{a.start_time || "—"}<span>{a.day ? (a.day.length > 18 ? a.day.slice(0, 18) + "…" : a.day) : ""}</span></div>
              <div>
                <div className="prog-title">{a.talk}</div>
                <div className="row" style={{ gap: 6, marginTop: 5 }}><span className="pill">{a.role}</span>{a.session && <span className="faint ellipsis" style={{ fontSize: 11.5 }}>{a.session}</span>}</div>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
