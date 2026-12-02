"use client";
import { useMemo, useState } from "react";
import type { LS, Congress } from "../store";
import type { Nav } from "../App";
import { Bars, Columns, Donut, Ring } from "../charts";
import { Select, Kpi, REGIONS, regionColor, MONTHS, isActive, isNew, today, DateChip, place, fmtRange } from "../ui";
import { UF } from "@/lib/crawler/geo";

const count = (l: Congress[], f: (c: Congress) => string | null | undefined) => {
  const m = new Map<string, number>();
  for (const c of l) { const k = f(c) || "Não informado"; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v);
};

export default function Insights({ ls, nav }: { ls: LS; nav: Nav }) {
  const years = Array.from(new Set(ls.congresses.map((c) => c.start_date?.slice(0, 4)).filter(Boolean) as string[])).sort();
  const [year, setYear] = useState("Próximos 12 meses");
  const [region, setRegion] = useState("Todas");
  const [uf, setUf] = useState("Todas");
  const [size, setSize] = useState("Todos");
  const [kind, setKind] = useState("Todos");
  const [scope, setScope] = useState("Todos");
  const [status, setStatus] = useState("Ativos");
  const [prog, setProg] = useState("Todas");

  const base = useMemo(() => {
    let l = ls.congresses.filter((c) => c.start_date);
    if (status === "Ativos") l = l.filter(isActive);
    else if (status === "Confirmados") l = l.filter((c) => c.status === "confirmado");
    else if (status === "A confirmar") l = l.filter((c) => c.status === "a_confirmar");
    else l = l.filter((c) => c.status !== "descartado");
    if (year === "Próximos 12 meses") { const end = new Date(); end.setFullYear(end.getFullYear() + 1); const e = end.toISOString().slice(0, 10); l = l.filter((c) => (c.end_date || c.start_date)! >= today() && c.start_date! <= e); }
    else if (year !== "Todos") l = l.filter((c) => c.start_date!.startsWith(year));
    if (region !== "Todas") l = l.filter((c) => c.region === region);
    if (uf !== "Todas") l = l.filter((c) => c.state === uf);
    if (size !== "Todos") l = l.filter((c) => c.size === size);
    if (kind !== "Todos") l = l.filter((c) => c.kind === kind);
    if (scope !== "Todos") l = l.filter((c) => c.scope === scope);
    if (prog === "Com programação") l = l.filter((c) => c.program_status === "encontrada");
    if (prog === "Sem programação") l = l.filter((c) => c.program_status !== "encontrada");
    return l;
  }, [ls.congresses, year, region, uf, size, kind, scope, status, prog]);

  const months = useMemo(() => {
    const out: { k: string; v: number; sub?: string }[] = [];
    if (year === "Próximos 12 meses" || year === "Todos") {
      const d = new Date(); d.setDate(1);
      for (let i = 0; i < 12; i++) {
        const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
        out.push({ k: MONTHS[d.getMonth()], sub: String(d.getFullYear()).slice(2), v: base.filter((c) => c.start_date!.startsWith(key)).length });
        d.setMonth(d.getMonth() + 1);
      }
    } else {
      for (let i = 0; i < 12; i++) out.push({ k: MONTHS[i], v: base.filter((c) => c.start_date!.startsWith(`${year}-${String(i + 1).padStart(2, "0")}`)).length });
    }
    return out;
  }, [base, year]);
  const peak = months.reduce((a, b) => (b.v > a.v ? b : a), months[0] || { k: "", v: 0 });
  const progPct = base.length ? (base.filter((c) => c.program_status === "encontrada").length / base.length) * 100 : 0;
  const lead = base.map((c) => Math.ceil((Date.parse(c.start_date!) - Date.parse(c.first_seen_at)) / 86400000)).filter((x) => x > 0);
  const avgLead = lead.length ? Math.round(lead.reduce((a, b) => a + b, 0) / lead.length) : 0;
  const ufData = count(base.filter((c) => c.state), (c) => c.state).slice(0, 10);
  const srcData = (() => { const m = new Map<string, number>(); base.forEach((c) => c.sources.forEach((s) => m.set(s, (m.get(s) || 0) + 1))); return [...m.entries()].map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v).slice(0, 8); })();
  const speakersIn = new Set(ls.apps.filter((a) => base.some((c) => c.id === a.congress_id)).map((a) => a.person_id)).size;
  const reset = () => { setRegion("Todas"); setUf("Todas"); setSize("Todos"); setKind("Todos"); setScope("Todos"); setProg("Todas"); setStatus("Ativos"); setYear("Próximos 12 meses"); };
  const kinds = Array.from(new Set(ls.congresses.map((c) => c.kind).filter(Boolean) as string[]));
  const ufs = Array.from(new Set(ls.congresses.map((c) => c.state).filter(Boolean) as string[])).sort();

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Indicadores</h1><p>Clique nos gráficos para filtrar · tudo atualiza em tempo real</p></div>
        <button className="btn btn-sm" onClick={reset}>Limpar filtros</button>
      </div>
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(8, minmax(0,1fr))", gap: 12 }}>
          <Select label="Período" value={year} onChange={setYear} options={["Próximos 12 meses", "Todos", ...years]} />
          <Select label="Região" value={region} onChange={(v) => { setRegion(v); setUf("Todas"); }} options={["Todas", ...REGIONS]} />
          <Select label="UF" value={uf} onChange={setUf} options={[{ v: "Todas", l: "Todas" }, ...ufs.filter((u) => region === "Todas" || UF[u]?.region === region).map((u) => ({ v: u, l: `${u} · ${UF[u]?.name ?? ""}` }))]} />
          <Select label="Porte" value={size} onChange={setSize} options={["Todos", "Grande", "Médio", "Pequeno"]} />
          <Select label="Tipo" value={kind} onChange={setKind} options={["Todos", ...kinds]} />
          <Select label="Abrangência" value={scope} onChange={setScope} options={["Todos", "Internacional", "Nacional", "Regional", "Estadual"]} />
          <Select label="Status" value={status} onChange={setStatus} options={["Ativos", "Confirmados", "A confirmar", "Todos"]} />
          <Select label="Programação" value={prog} onChange={setProg} options={["Todas", "Com programação", "Sem programação"]} />
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(5, minmax(0,1fr))" }}>
        <Kpi label="Congressos" value={base.length} hint={`${base.filter(isNew).length} novos nesta semana`} />
        <Kpi label="Mês de pico" value={peak?.v ? <span style={{ textTransform: "capitalize" }}>{peak.k}</span> : "—"} hint={peak?.v ? `${peak.v} congressos` : ""} />
        <Kpi label="Porte grande" value={base.filter((c) => c.size === "Grande").length} hint="nacionais e internacionais" />
        <Kpi label="Antecedência média" value={avgLead ? `${avgLead}d` : "—"} hint="da detecção até o evento" />
        <Kpi label="Palestrantes" value={speakersIn} hint="nos congressos filtrados" />
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0,1.6fr) minmax(0,1fr)", marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Congressos por mês</span><span className="faint" style={{ fontSize: 11.5 }}>{year}</span></div>
          <Columns data={months} highlight={peak?.k} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Por região</span>{region !== "Todas" && <button className="btn btn-sm" onClick={() => setRegion("Todas")}>Todas</button>}</div>
          <Bars data={REGIONS.map((r) => ({ k: r, v: base.filter((c) => c.region === r).length }))} active={region !== "Todas" ? region : undefined} onPick={(k) => setRegion(region === k ? "Todas" : k)} colorOf={(k) => regionColor(k)} />
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Porte</span></div>
          <Donut data={["Grande", "Médio", "Pequeno"].map((k) => ({ k, v: base.filter((c) => c.size === k).length }))} onPick={(k) => setSize(size === k ? "Todos" : k)} center={<div><b style={{ fontSize: 20 }}>{base.length}</b><div className="faint" style={{ fontSize: 10 }}>total</div></div>} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Abrangência</span></div>
          <Donut data={["Internacional", "Nacional", "Regional", "Estadual"].map((k) => ({ k, v: base.filter((c) => c.scope === k).length })).filter((x) => x.v)} onPick={(k) => setScope(scope === k ? "Todos" : k)} />
        </div>
        <div className="card card-pad" style={{ display: "flex", flexDirection: "column" }}>
          <div className="card-head"><span className="card-title">Cobertura de programação</span></div>
          <div className="row" style={{ gap: 20, flex: 1 }}>
            <Ring value={progPct} label="com programação" />
            <div className="legend grow">
              <div><span className="region-dot" style={{ background: "#0b0b14" }} />Lida<b>{base.filter((c) => c.program_status === "encontrada").length}</b></div>
              <div><span className="region-dot" style={{ background: "#8e98a6" }} />Link localizado<b>{base.filter((c) => c.program_status === "link").length}</b></div>
              <div><span className="region-dot" style={{ background: "#d8dde2" }} />Não publicada<b>{base.filter((c) => !["encontrada", "link"].includes(c.program_status)).length}</b></div>
            </div>
          </div>
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(3, minmax(0,1fr))", marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Estados com mais congressos</span></div>
          <Bars data={ufData} active={uf !== "Todas" ? uf : undefined} onPick={(k) => setUf(uf === k ? "Todas" : k)} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Tipo de evento</span></div>
          <Bars data={count(base, (c) => c.kind)} active={kind !== "Todos" ? kind : undefined} onPick={(k) => setKind(kind === k ? "Todos" : k)} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Fontes que mais encontram</span></div>
          <Bars data={srcData} />
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-head"><span className="card-title">Congressos no filtro</span><span className="pill">{base.length}</span></div>
        <div className="grid" style={{ gridTemplateColumns: "repeat(2, minmax(0,1fr))", gap: 4 }}>
          {[...base].sort((a, b) => a.start_date!.localeCompare(b.start_date!)).map((c) => (
            <div key={c.id} className="list-row" onClick={() => nav.go("congressos", c.id)}>
              <DateChip date={c.start_date} />
              <div className="grow">
                <div className="ellipsis" style={{ fontWeight: 600 }}>{c.name}</div>
                <div className="row muted" style={{ fontSize: 11.5, gap: 6, marginTop: 3 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{place(c)} · {fmtRange(c.start_date, c.end_date)} · {c.size}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
