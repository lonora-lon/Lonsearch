"use client";
import { useEffect, useRef, useState } from "react";
import type { LS, LogRow } from "../store";
import type { Nav } from "../App";
import { triggerRun } from "../App";
import { Orb } from "../Orb";
import { Kpi, DateChip, StatusPill, place, fmtRange, isActive, isNew, hm, ago, regionColor, today } from "../ui";

const LV: Record<string, string> = { success: "var(--ok)", error: "var(--err)", warn: "var(--warn)", info: "#a3acb7" };

export function Console({ logs, height = 360, follow = true }: { logs: LogRow[]; height?: number | string; follow?: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { if (follow && ref.current) ref.current.scrollTop = ref.current.scrollHeight; }, [logs.length, follow]);
  return (
    <div ref={ref} className="console" style={{ height }}>
      {!logs.length && <div className="empty">Sem registros. Clique em “Buscar agora” para acompanhar ao vivo.</div>}
      {logs.map((l) => (
        <div key={l.id} className={`log ${l.level} ${l.fresh ? "fresh" : ""}`}>
          <time>{hm(l.at)}</time>
          <span className="lv" style={{ background: LV[l.level] || LV.info }} />
          <span className="st">{l.stage}</span>
          <span className="msg">{l.message}</span>
        </div>
      ))}
    </div>
  );
}

export function RunButton({ ls }: { ls: LS }) {
  const [busy, setBusy] = useState(false);
  const running = !!ls.running;
  return (
    <button className="btn btn-black" disabled={busy || running} onClick={async () => { setBusy(true); await triggerRun(); setTimeout(() => setBusy(false), 3000); }}>
      {running ? "Buscando…" : busy ? "Iniciando…" : "Buscar agora"}
    </button>
  );
}

export default function Overview({ ls, nav }: { ls: LS; nav: Nav }) {
  const active = ls.congresses.filter(isActive);
  const upcoming = [...active].sort((a, b) => (a.start_date || "9").localeCompare(b.start_date || "9")).slice(0, 7);
  const fresh = [...ls.congresses].filter(isNew).sort((a, b) => b.first_seen_at.localeCompare(a.first_seen_at)).slice(0, 5);
  const withProg = active.filter((c) => c.program_status === "encontrada").length;
  const speakers = ls.people.filter((p) => p.appearance_count > 0).length;
  const last = ls.runs[0];
  const h = new Date().getHours();
  const hello = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const ds = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const dateStr = ds.charAt(0).toUpperCase() + ds.slice(1);
  const next = new Date(); next.setUTCHours(9, 0, 0, 0); if (next.getTime() < Date.now()) next.setUTCDate(next.getUTCDate() + 1);
  const thisYear = active.filter((c) => (c.start_date || "").startsWith(String(new Date().getFullYear() + 1))).length;

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>{hello}, Thiago</h1><p>{dateStr}</p></div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "minmax(0, 1.25fr) minmax(0, 1fr)" }}>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 28, padding: "26px 30px", overflow: "hidden" }}>
          <Orb running={!!ls.running} size={200} />
          <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
            <span className="label">Robô de busca</span>
            <div style={{ fontSize: 22, fontWeight: 650, letterSpacing: "-0.025em", lineHeight: 1.2 }}>
              {ls.running ? "Varrendo as fontes agora" : `${active.length} congressos vasculares ativos no radar`}
            </div>
            <div className="muted" style={{ lineHeight: 1.55 }}>
              {ls.running ? `Iniciada ${ago(ls.running.started_at)} · acompanhe ao lado em tempo real.` : last ? `Última busca ${ago(last.finished_at || last.started_at)} · ${last.new_count} novos · ${last.programs_found} programações lidas.` : "Nenhuma busca ainda."}
              <br />Próxima automática: {next.toLocaleString("pt-BR", { weekday: "long", hour: "2-digit", minute: "2-digit", timeZone: "America/Sao_Paulo" })}
            </div>
            <div className="row"><RunButton ls={ls} /></div>
          </div>
        </div>
        <div className="card card-pad" style={{ display: "flex", flexDirection: "column", minHeight: 0 }}>
          <div className="card-head">
            <span className="card-title row"><span className={`dot ${ls.running ? "run" : "on"}`} /> Ao vivo</span>
            <button className="btn btn-sm" onClick={() => nav.go("buscas")}>Ver logs</button>
          </div>
          <Console logs={ls.logs.slice(-200)} height={196} />
        </div>
      </div>

      <div className="grid" style={{ gridTemplateColumns: "repeat(4, minmax(0,1fr))", marginTop: 16 }}>
        <Kpi label="Congressos ativos" value={active.length} hint={`${thisYear} em ${new Date().getFullYear() + 1}`} />
        <Kpi label="Novos · 7 dias" value={ls.congresses.filter(isNew).length} hint="detectados pelo robô" />
        <Kpi label="Com programação" value={withProg} hint={`${active.length ? Math.round((withProg / active.length) * 100) : 0}% dos ativos`} />
        <Kpi label="Palestrantes" value={speakers} hint={`${ls.apps.length} participações mapeadas`} />
      </div>

      <div className="two" style={{ marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Próximos congressos</span><button className="btn btn-sm" onClick={() => nav.go("calendario")}>Calendário</button></div>
          {upcoming.map((c) => (
            <div key={c.id} className="list-row" onClick={() => nav.go("congressos", c.id)}>
              <DateChip date={c.start_date} />
              <div className="grow">
                <div className="ellipsis" style={{ fontWeight: 600 }}>{c.name}</div>
                <div className="row muted" style={{ fontSize: 12, marginTop: 3, gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{place(c)} · {fmtRange(c.start_date, c.end_date)}</div>
              </div>
              <StatusPill c={c} />
            </div>
          ))}
          {!upcoming.length && <div className="empty">Nenhum congresso ainda.</div>}
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Detectados recentemente</span><button className="btn btn-sm" onClick={() => nav.go("congressos")}>Todos</button></div>
          {fresh.map((c) => (
            <div key={c.id} className="list-row" onClick={() => nav.go("congressos", c.id)}>
              <div className="grow">
                <div className="ellipsis" style={{ fontWeight: 600 }}>{c.name}</div>
                <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>{ago(c.first_seen_at)} · via {c.sources.join(", ")}</div>
              </div>
              <span className="pill">{fmtRange(c.start_date, c.end_date)}</span>
            </div>
          ))}
          {!fresh.length && <div className="empty">Nada novo nos últimos 7 dias.</div>}
          <hr className="hr" />
          <div className="row muted" style={{ fontSize: 12 }}>
            <span>{ls.signals.filter((s) => !s.congress_id && s.status === "novo").length} pistas no Radar aguardando confirmação</span>
            <button className="btn btn-sm" style={{ marginLeft: "auto" }} onClick={() => nav.go("radar")}>Abrir radar</button>
          </div>
        </div>
      </div>
      <p className="faint" style={{ fontSize: 11, marginTop: 18 }}>Atualizado em tempo real · {today()}</p>
    </div>
  );
}
