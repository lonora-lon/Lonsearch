"use client";
import { useMemo, useState } from "react";
import type { LS, Congress } from "../store";
import type { Nav } from "../App";
import { Bars, Columns, Donut, Ring } from "../charts";
import { Select, Kpi, phase, REGIONS, regionColor, MONTHS, isActive, isNew, today, DateChip, place, fmtRange } from "../ui";
import { UF } from "@/lib/crawler/geo";

const count = (l: Congress[], f: (c: Congress) => string | null | undefined) => {
  const m = new Map<string, number>();
  for (const c of l) { const k = f(c) || "Não informado"; m.set(k, (m.get(k) || 0) + 1); }
  return [...m.entries()].map(([k, v]) => ({ k, v })).sort((a, b) => b.v - a.v);
};

const shortName = (c: Congress) => {
  const acr = (c.name.match(/\b[A-Z][A-Z0-9]{2,8}\b/g) || []).find((x) => !/^[IVXLC]+$/.test(x) && !/^(SBACV|SBACVSP|AMB|SP|RJ|MG|BA|PE|RS|PR|SC|GO|DF|AM|MT)$/.test(x));
  let base = acr || c.name.replace(/^[IVXLC\d]+[ºª°]?\s+/, "").replace(/\s*[–|\/-]\s.*$/, "");
  if (base.length > 38) base = base.slice(0, 38).replace(/\s+\S*$/, "") + "…";
  return `${base}${c.start_date ? " " + c.start_date.slice(0, 4) : ""}`;
};

function DrillList({ title, items, nav }: { title: string; items: Congress[]; nav: Nav }) {
  if (!items.length) return null;
  return (
    <div className="drill">
      <div className="label" style={{ marginBottom: 6 }}>{title} · {items.length}</div>
      {[...items].sort((a, b) => (a.start_date || "").localeCompare(b.start_date || "")).map((c) => (
        <div key={c.id} className="drill-row" onClick={() => nav.go("congressos", c.id)}>
          <time>{c.start_date ? c.start_date.split("-").reverse().join("/") : "s/d"}</time>
          <span className="region-dot" style={{ background: regionColor(c.region) }} />
          <span className="ellipsis" style={{ fontWeight: 550 }}>{c.name}</span>
          <span className="faint" style={{ marginLeft: "auto", whiteSpace: "nowrap" }}>{c.state || ""}</span>
        </div>
      ))}
    </div>
  );
}

export default function Insights({ ls, nav }: { ls: LS; nav: Nav }) {
  const [mon, setMon] = useState<string | null>(null);
  const [yr, setYr] = useState<string | null>(null);
  const [sizeSel, setSizeSel] = useState<string | null>(null);
  const [scopeSel, setScopeSel] = useState<string | null>(null);
  const years = Array.from(new Set(ls.congresses.map((c) => c.start_date?.slice(0, 4)).filter(Boolean) as string[])).sort();
  const [year, setYear] = useState("Todos");
  const [region, setRegion] = useState("Todas");
  const [uf, setUf] = useState("Todas");
  const [size, setSize] = useState("Todos");
  const [kind, setKind] = useState("Todos");
  const [scope, setScope] = useState("Todos");
  const [status, setStatus] = useState("Todos");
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
        out.push({ k: MONTHS[d.getMonth()], sub: String(d.getFullYear()).slice(2), v: base.filter((c) => c.start_date!.startsWith(key)).length, key } as any);
        d.setMonth(d.getMonth() + 1);
      }
    } else {
      for (let i = 0; i < 12; i++) out.push({ k: MONTHS[i], v: base.filter((c) => c.start_date!.startsWith(`${year}-${String(i + 1).padStart(2, "0")}`)).length, key: `${year}-${String(i + 1).padStart(2, "0")}` } as any);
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
  const reset = () => { setRegion("Todas"); setUf("Todas"); setSize("Todos"); setKind("Todos"); setScope("Todos"); setProg("Todas"); setStatus("Todos"); setYear("Todos"); };
  const kinds = Array.from(new Set(ls.congresses.map((c) => c.kind).filter(Boolean) as string[]));
  const ufs = Array.from(new Set(ls.congresses.map((c) => c.state).filter(Boolean) as string[])).sort();

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Indicadores</h1><p>Cada número mostra os congressos que o formam · clique para ver a lista</p></div>
        <button className="btn btn-sm" onClick={reset}>Limpar filtros</button>
      </div>
      <div className="card card-pad" style={{ marginBottom: 16 }}>
        <div className="grid" data-g="8" style={{ gap: 12 }}>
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

      <div className="grid" data-g="5">
        <Kpi label="Congressos" value={base.length} hint={`${base.filter((c) => phase(c) !== "passado").length} próximos · ${base.filter((c) => phase(c) === "passado").length} realizados`} />
        <Kpi label="Mês de pico" value={peak?.v ? <span style={{ textTransform: "capitalize" }}>{peak.k}</span> : "—"} hint={peak?.v ? `${peak.v} congressos` : ""} />
        <Kpi label="Porte grande" value={base.filter((c) => c.size === "Grande").length} hint="nacionais e internacionais" />
        <Kpi label="Antecedência média" value={avgLead ? `${avgLead}d` : "—"} hint="da detecção até o evento" />
        <Kpi label="Palestrantes" value={speakersIn} hint="nos congressos filtrados" />
      </div>

      <div className="grid" data-g="hero2" style={{ marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Congressos por mês</span><span className="faint" style={{ fontSize: 11.5 }}>{year === "Todos" || year === "Próximos 12 meses" ? "próximos 12 meses · " : ""}clique num mês para ver os congressos</span></div>
          <Columns data={months} highlight={(months.find((m: any) => m.key === mon) || peak)?.k} onPick={(k) => { const m: any = months.find((x) => x.k === k); setMon(mon === m?.key ? null : m?.key); }} />
          <DrillList nav={nav} title={`Congressos em ${(() => { const m: any = months.find((x: any) => x.key === (mon || (peak as any)?.key)); return m ? `${m.k}${m.sub ? "/" + m.sub : ""}` : ""; })()}`} items={base.filter((c) => c.start_date!.startsWith(mon || (peak as any)?.key || "x"))} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Por região</span>{region !== "Todas" && <button className="btn btn-sm" onClick={() => setRegion("Todas")}>Todas</button>}</div>
          <Bars data={REGIONS.filter((r) => r !== "Internacional").map((r) => ({ k: r, v: base.filter((c) => c.region === r).length }))} active={region !== "Todas" ? region : undefined} onPick={(k) => setRegion(region === k ? "Todas" : k)} colorOf={(k) => regionColor(k)} names={(k) => base.filter((c) => c.region === k).map(shortName)} />
        </div>
      </div>

      <div className="grid" data-g="3" style={{ marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Porte</span></div>
          <Donut data={["Grande", "Médio", "Pequeno"].map((k) => ({ k, v: base.filter((c) => c.size === k).length }))} onPick={(k) => setSizeSel(sizeSel === k ? null : k)} center={<div><b style={{ fontSize: 20 }}>{base.length}</b><div className="faint" style={{ fontSize: 10 }}>total</div></div>} />
          <DrillList nav={nav} title={`Porte ${(sizeSel || "Grande").toLowerCase()}`} items={base.filter((c) => c.size === (sizeSel || "Grande"))} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Abrangência</span></div>
          <Donut data={["Internacional", "Nacional", "Regional", "Estadual"].map((k) => ({ k, v: base.filter((c) => c.scope === k).length })).filter((x) => x.v)} onPick={(k) => setScopeSel(scopeSel === k ? null : k)} />
          <DrillList nav={nav} title={scopeSel || "Nacional"} items={base.filter((c) => c.scope === (scopeSel || "Nacional"))} />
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

      <div className="grid" data-g="3" style={{ marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Estados com mais congressos</span></div>
          <Bars data={ufData} active={uf !== "Todas" ? uf : undefined} onPick={(k) => setUf(uf === k ? "Todas" : k)} names={(k) => base.filter((c) => c.state === k).map(shortName)} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Tipo de evento</span></div>
          <Bars data={count(base, (c) => c.kind)} active={kind !== "Todos" ? kind : undefined} onPick={(k) => setKind(kind === k ? "Todos" : k)} names={(k) => base.filter((c) => (c.kind || "Não informado") === k).map(shortName)} />
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Fontes que mais encontram</span></div>
          <Bars data={srcData} names={(k) => base.filter((c) => c.sources.includes(k)).map(shortName)} />
        </div>
      </div>

      <div className="card card-pad" style={{ marginTop: 16 }}>
        <div className="card-head"><span className="card-title">Congressos no filtro</span><span className="pill">{base.length}</span></div>
        <div className="grid" data-g="2" style={{ gap: 4 }}>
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
