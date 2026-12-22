"use client";
import { tidyLog } from "@/lib/crawler/tidy";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LS, LogRow, Congress } from "../store";
import type { Nav } from "../App";
import { triggerRun } from "../App";
import { AREA_META } from "./Home";
import { Orb } from "../Orb";
import { Kpi, DateChip, place, fmtRange, hm, ago, regionColor, phase, whenLabel, daysUntil, TrustPill, monthKey, monthTitle } from "../ui";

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
          <span className="msg">{tidyLog(l.message)}</span>
        </div>
      ))}
    </div>
  );
}

export function RunButton({ ls }: { ls: LS }) {
  const [busy, setBusy] = useState(false);
  const running = !!ls.running;
  return (
    <button className="btn btn-black" disabled={busy || running} onClick={async () => { setBusy(true); await triggerRun(ls.area); setTimeout(() => setBusy(false), 3000); }}>
      {running ? "Buscando…" : busy ? "Iniciando…" : "Buscar agora"}
    </button>
  );
}

type Feed = { at: string; tag: string; title: string; sub: string; go: () => void };

export default function Overview({ ls, nav }: { ls: LS; nav: Nav }) {
  const live = ls.congresses.filter((c) => c.status !== "descartado" && c.start_date);
  const upcoming = live.filter((c) => phase(c) !== "passado").sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const past = live.filter((c) => phase(c) === "passado");
  const next = upcoming[0];
  const horizon = new Date(); horizon.setMonth(horizon.getMonth() + 6);
  const agenda = upcoming.filter((c) => c.start_date! <= horizon.toISOString().slice(0, 10));
  const groups = useMemo(() => {
    const m = new Map<string, Congress[]>();
    for (const c of agenda) m.set(monthKey(c.start_date), [...(m.get(monthKey(c.start_date)) || []), c]);
    return [...m.entries()];
  }, [agenda]);
  const withProg = upcoming.filter((c) => c.program_status === "encontrada").length;
  const speakers = ls.people.filter((p) => p.appearance_count > 0).length;

  // Novidades = só o que é novo de verdade: congressos FUTUROS descobertos, programações lidas, pistas do radar
  const feed = useMemo<Feed[]>(() => {
    const week = Date.now() - 7 * 86400000;
    const f: Feed[] = [];
    for (const c of live) if (phase(c) !== "passado" && Date.parse(c.first_seen_at) > week) f.push({ at: c.first_seen_at, tag: "Novo congresso", title: c.name, sub: `${fmtRange(c.start_date, c.end_date)} · ${place(c)}`, go: () => nav.go("congressos", c.id) });
    for (const p of ls.programs) { const c = ls.byId.get(p.congress_id); if (c && Date.parse(p.fetched_at) > week) f.push({ at: p.fetched_at, tag: "Programação", title: c.name, sub: `${p.item_count} atividades lidas`, go: () => nav.go("congressos", c.id) }); }
    for (const s of ls.signals) if (!s.congress_id && s.status === "novo" && Date.parse(s.first_seen_at) > week) f.push({ at: s.first_seen_at, tag: "Pista no radar", title: s.detected_name || s.title, sub: s.publisher || "notícia", go: () => nav.go("radar") });
    return f.sort((a, b) => b.at.localeCompare(a.at)).slice(0, 8);
  }, [live, ls.programs, ls.signals, ls.byId, nav]);

  const h = new Date().getHours();
  const hello = h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
  const ds = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const last = ls.runs.find((r) => r.status !== "running");
  const lastLog = ls.logs[ls.logs.length - 1];
  const nd = next ? daysUntil(next.start_date) : null;

  return (
    <div className="page fade-in">
      <div className="page-head">
        <div><h1>{hello}, Thiago</h1><p>{ds.charAt(0).toUpperCase() + ds.slice(1)}</p></div>
      </div>

      <div data-g="hero">
        <div className="card hero-card" style={{ display: "flex", alignItems: "center", gap: 26, padding: "24px 28px" }}>
          <div style={{ flex: "none", textAlign: "center", minWidth: 120 }}>
            <span className="label">Próximo congresso</span>
            <div className="countdown" style={{ marginTop: 10 }}>{next ? (phase(next) === "agora" ? "Hoje" : nd) : "—"}</div>
            <div className="muted" style={{ marginTop: 4 }}>{next && phase(next) !== "agora" ? (nd === 1 ? "dia" : "dias") : ""}</div>
          </div>
          <div className="grow" style={{ borderLeft: "1px solid rgba(15,23,42,.08)", paddingLeft: 26 }}>
            {next ? (
              <>
                <div style={{ fontSize: 19, fontWeight: 650, letterSpacing: "-0.02em", lineHeight: 1.25, cursor: "pointer" }} onClick={() => nav.go("congressos", next.id)}>{next.name}</div>
                <div className="meta-row"><span>{fmtRange(next.start_date, next.end_date)}</span><span><span className="region-dot" style={{ background: regionColor(next.region) }} />{place(next)}</span></div>
                <div className="row wrap" style={{ gap: 6, marginTop: 12 }}>
                  <TrustPill status={next.status} />
                  <span className={`pill ${next.program_status === "encontrada" ? "ok" : ""}`}>{next.program_status === "encontrada" ? "Programação disponível" : "Programação ainda não publicada"}</span>
                </div>
                {upcoming[1] && <div className="faint" style={{ fontSize: 12, marginTop: 14 }}>Depois: <a href="#" onClick={(e) => { e.preventDefault(); nav.go("congressos", upcoming[1].id); }}>{upcoming[1].name}</a> · {whenLabel(upcoming[1]).toLowerCase()}</div>}
              </>
            ) : <div className="muted">Nenhum congresso futuro no radar.</div>}
          </div>
        </div>
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 20, padding: "20px 24px" }}>
          <Orb running={!!ls.running} size={130} />
          <div className="grow" style={{ display: "flex", flexDirection: "column", gap: 8, minWidth: 0 }}>
            <span className="label row" style={{ gap: 6 }}><span className={`dot ${ls.running ? "run" : "on"}`} />Robô de busca</span>
            <div style={{ fontWeight: 600 }}>{ls.running ? "Varrendo as fontes agora…" : last ? `Última busca ${ago(last.finished_at || last.started_at)}` : "Nenhuma busca ainda"}</div>
            <div className="muted ellipsis" style={{ fontSize: 12 }}>{lastLog ? tidyLog(lastLog.message) : "Busca automática todo dia às 6h"}</div>
            <div className="row" style={{ gap: 8, marginTop: 4 }}>
              <RunButton ls={ls} />
              <button className="btn" style={{ height: 46, borderRadius: 12 }} onClick={() => nav.go("buscas")}>Logs</button>
            </div>
          </div>
        </div>
      </div>

      <div data-g="4" style={{ marginTop: 16 }}>
        <Kpi label="Próximos" value={upcoming.length} hint={`congressos de ${AREA_META[ls.area].label.toLowerCase()} no Brasil`} />
        <Kpi label="Realizados" value={past.length} hint="desde 2021" />
        <Kpi label="Com programação" value={`${withProg}/${upcoming.length}`} hint="entre os próximos" />
        <Kpi label="Palestrantes" value={speakers} hint={`${ls.apps.length} participações mapeadas`} />
      </div>

      <div data-g="hero2" style={{ marginTop: 16 }}>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Agenda dos próximos 6 meses</span><button className="btn btn-sm" onClick={() => nav.go("calendario")}>Calendário</button></div>
          {groups.map(([k, cs]) => (
            <div key={k}>
              <div className="group-h" style={{ paddingLeft: 4 }}><span>{monthTitle(k)}</span><span style={{ opacity: .6 }}>{cs.length}</span></div>
              {cs.map((c) => (
                <div key={c.id} className="list-row" onClick={() => nav.go("congressos", c.id)}>
                  <DateChip date={c.start_date} />
                  <div className="grow">
                    <div className="ellipsis" style={{ fontWeight: 600 }}>{c.name}</div>
                    <div className="row muted" style={{ fontSize: 12, marginTop: 3, gap: 6 }}><span className="region-dot" style={{ background: regionColor(c.region) }} />{place(c)} · {fmtRange(c.start_date, c.end_date)}</div>
                  </div>
                  <span className="pill dark">{whenLabel(c)}</span>
                </div>
              ))}
            </div>
          ))}
          {!groups.length && <div className="empty">Nada nos próximos 6 meses. <a href="#" onClick={(e) => { e.preventDefault(); nav.go("congressos"); }}>Ver todos os próximos</a></div>}
        </div>
        <div className="card card-pad">
          <div className="card-head"><span className="card-title">Novidades do robô</span><span className="faint" style={{ fontSize: 12.5 }}>últimos 7 dias</span></div>
          {feed.map((f, i) => (
            <div key={i} className="feed-item" onClick={f.go}>
              <span className="feed-tag">{f.tag}</span>
              <div style={{ minWidth: 0 }}>
                <div className="ellipsis" style={{ fontWeight: 600 }}>{f.title}</div>
                <div className="muted ellipsis" style={{ fontSize: 12, marginTop: 2 }}>{f.sub} · {ago(f.at)}</div>
              </div>
            </div>
          ))}
          {!feed.length && <div className="empty">Nada novo nesta semana. O histórico importado (congressos já realizados) fica em Congressos → Realizados.</div>}
        </div>
      </div>
    </div>
  );
}
