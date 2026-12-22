"use client";
import { facts, cnt } from "../Live";
import { useEffect, useMemo, useState } from "react";
import type { LS, LogRow } from "../store";
import { loadRunLogs } from "../store";
import type { Nav } from "../App";
import { Console, RunButton } from "./Overview";
import { Seg, dt, Kpi } from "../ui";
import { Spark } from "../charts";

export default function Runs({ ls }: { ls: LS; nav: Nav }) {
  const [runId, setRunId] = useState<string | undefined>(ls.runs[0]?.id);
  const [logs, setLogs] = useState<LogRow[]>([]);
  const [level, setLevel] = useState<"all" | "success" | "warn" | "error">("all");
  const latest = ls.runs[0]?.id;
  useEffect(() => { if (!runId && latest) setRunId(latest); }, [latest, runId]);
  useEffect(() => { if (ls.running && latest) setRunId(latest); }, [ls.running?.id, latest]);
  useEffect(() => { if (runId && runId !== latest) loadRunLogs(runId).then(setLogs); }, [runId, latest]);
  const src = runId === latest ? ls.logs : logs;
  const shown = useMemo(() => src.filter((l) => level === "all" || l.level === level || (level === "warn" && l.level === "error")), [src, level]);
  const run = ls.runs.find((r) => r.id === runId);
  const hist = ls.runs.slice(0, 20).reverse(), done = ls.runs.find((r) => r.status !== "running" && r.sources_total > 0);
  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>Buscas e logs</h1><p>Cada consulta do robô, em tempo real</p></div>
        <RunButton ls={ls} />
      </div>
      <div className="grid" data-g="4" style={{ marginBottom: 16 }}>
        <Kpi label="Buscas realizadas" value={ls.runs.length} hint={<Spark values={hist.map((r) => r.new_count)} />} />
        <Kpi label="Duração média" value={`${Math.round((ls.runs.filter((r) => r.duration_ms).reduce((a, r) => a + (r.duration_ms || 0), 0) / Math.max(1, ls.runs.filter((r) => r.duration_ms).length)) / 1000)}s`} />
        <Kpi label="Páginas abertas na semana" value={ls.runs.filter((r) => Date.now() - Date.parse(r.started_at) < 7 * 864e5).reduce((a, r) => a + (r.requests || 0), 0).toLocaleString("pt-BR")} hint={<Spark values={hist.map((r) => r.requests || 0)} />} />
        {done?.sources_error ? <Kpi label="Fontes que não responderam" value={done.sources_error} hint="na última busca; nova tentativa na próxima" /> : <Kpi label="Fontes respondendo" value={done?.sources_ok || ls.sources.filter((x) => x.enabled && x.last_status !== "erro").length} hint="todas responderam na última busca" />}
      </div>
      <div className="split" data-g="runs">
        <div className="card list-pane" style={{ padding: 6 }}>
          {ls.runs.map((r) => (
            <div key={r.id} className={`list-row ${r.id === runId ? "sel" : ""}`} onClick={() => setRunId(r.id)}>
              <span className={`dot ${r.status === "running" ? "run" : ""}`} style={{ background: r.status === "success" ? "var(--ok)" : r.status === "partial" ? "var(--warn)" : r.status === "error" ? "var(--err)" : undefined }} />
              <div className="grow">
                <div style={{ fontWeight: 600 }}>{dt(r.started_at)}</div>
                <div className="muted" style={{ fontSize: 12.5 }}>{r.status === "running" ? "em andamento…" : facts(cnt(r.new_count, "congresso novo", "congressos novos"), cnt(r.programs_found, "programação", "programações"), !r.new_count && !r.programs_found ? "conferiu, sem novidade" : null, r.duration_ms ? `${Math.max(1, Math.round(r.duration_ms / 1000))}s` : null)}</div>
              </div>
              <span className="pill">{/^cron/.test(r.trigger) ? "Automática" : r.trigger === "local" ? "Inicial" : "Manual"}</span>
            </div>
          ))}
          {!ls.runs.length && <div className="empty">A primeira busca automática sai no próximo horário da agenda.</div>}
        </div>
        <div className="card card-pad">
          <div className="card-head">
            <div className="row" style={{ gap: 8 }}>
              <span className="card-title">{run ? `Busca de ${dt(run.started_at)}` : "Logs"}</span>
              {run && <span className="pill">{facts(run.sources_total ? `${run.sources_ok}/${run.sources_total} fontes` : "busca de programações", cnt(run.requests, "página aberta", "páginas abertas"), run.candidates ? `${run.candidates} eventos lidos → ${run.accepted} da área` : null)}</span>}
            </div>
            <Seg value={level} onChange={setLevel} options={[{ v: "all", l: "Tudo" }, { v: "success", l: "Achados" }, { v: "warn", l: "Alertas" }, { v: "error", l: "Erros" }]} />
          </div>
          <Console logs={shown} height="calc(100vh - 400px)" follow={runId === latest} />
        </div>
      </div>
    </div>
  );
}
