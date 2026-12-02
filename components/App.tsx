"use client";
import type React from "react";
import { useEffect, useState, useCallback } from "react";
import { useLS } from "./store";
import { Icon, isActive } from "./ui";
import Overview from "./pages/Overview";
import CalendarPage from "./pages/Calendar";
import Congresses from "./pages/Congresses";
import People from "./pages/People";
import Insights from "./pages/Insights";
import Radar from "./pages/Radar";
import Runs from "./pages/Runs";
import Sources from "./pages/Sources";
import Sponsors from "./pages/Sponsors";

export type Page = "visao" | "calendario" | "congressos" | "palestrantes" | "patrocinadores" | "indicadores" | "radar" | "buscas" | "fontes";
export type Nav = { go: (p: Page, sel?: string) => void; sel?: string };

export async function triggerRun() {
  const r = await fetch("/api/run", { method: "POST" });
  return r.json();
}

export default function App() {
  const ls = useLS();
  const [page, setPage] = useState<Page>("visao");
  const [sel, setSel] = useState<string | undefined>();

  useEffect(() => {
    const read = () => {
      const [p, s] = (window.location.hash.replace("#/", "") || "visao").split("/");
      setPage((p as Page) || "visao"); setSel(s ? decodeURIComponent(s) : undefined);
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);

  const go = useCallback((p: Page, s?: string) => {
    window.location.hash = `/${p}${s ? "/" + encodeURIComponent(s) : ""}`;
  }, []);
  const nav: Nav = { go, sel };

  const active = ls.congresses.filter(isActive).length;
  const newSignals = ls.signals.filter((s) => s.status === "novo" && !s.congress_id).length;
  const items: { p: Page; l: string; i: React.ReactNode; n?: number; group: string }[] = [
    { p: "visao", l: "Visão geral", i: Icon.home, group: "Painel" },
    { p: "calendario", l: "Calendário", i: Icon.cal, group: "Painel" },
    { p: "congressos", l: "Congressos", i: Icon.list, n: active, group: "Painel" },
    { p: "palestrantes", l: "Palestrantes", i: Icon.people, n: ls.people.filter((x) => x.appearance_count > 0).length, group: "Painel" },
    { p: "patrocinadores", l: "Patrocinadores", i: Icon.src, n: ls.sponsors.filter((x) => x.congress_count > 0).length || undefined, group: "Painel" },
    { p: "indicadores", l: "Indicadores", i: Icon.chart, group: "Painel" },
    { p: "radar", l: "Radar", i: Icon.radar, n: newSignals || undefined, group: "Robô" },
    { p: "buscas", l: "Buscas e logs", i: Icon.runs, group: "Robô" },
    { p: "fontes", l: "Fontes", i: Icon.src, n: ls.sources.filter((s) => s.enabled).length, group: "Robô" },
  ];
  const last = ls.runs.find((r) => r.status !== "running");

  return (
    <div className="stage">
      <div className="frame">
        <aside className="side">
          <div className="brand"><div className="brand-mark">LS</div><div className="brand-name">LONSEARCH</div></div>
          {["Painel", "Robô"].map((g) => (
            <div key={g} className="nav-group">
              <div className="nav-label">{g}</div>
              {items.filter((x) => x.group === g).map((x) => (
                <button key={x.p} className={`nav-item ${page === x.p ? "active" : ""}`} onClick={() => go(x.p)}>
                  {x.i}<span>{x.l}</span>{x.n ? <span className="count">{x.n}</span> : null}
                </button>
              ))}
            </div>
          ))}
          <div className="side-foot">
            <span className="live">
              <span className={`dot ${ls.running ? "run" : ls.connected ? "on" : ""}`} />
              {ls.running ? "Buscando agora…" : ls.connected ? "Ao vivo" : "Conectando…"}
            </span>
            <small>{last ? `Última busca ${new Date(last.started_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "Nenhuma busca ainda"}<br />Busca automática diária · 06:00</small>
            <small><a href="#" onClick={async (e) => { e.preventDefault(); await fetch("/api/logout", { method: "POST" }); location.href = "/login"; }} style={{ textDecoration: "none" }}>Sair</a> · Lonora</small>
          </div>
        </aside>
        <main className="main">
          {!ls.ready ? (
            <div className="page" style={{ display: "grid", placeItems: "center" }}><span className="live"><span className="dot on" />Carregando…</span></div>
          ) : page === "visao" ? <Overview ls={ls} nav={nav} />
            : page === "calendario" ? <CalendarPage ls={ls} nav={nav} />
            : page === "congressos" ? <Congresses ls={ls} nav={nav} />
            : page === "palestrantes" ? <People ls={ls} nav={nav} />
            : page === "patrocinadores" ? <Sponsors ls={ls} nav={nav} />
            : page === "indicadores" ? <Insights ls={ls} nav={nav} />
            : page === "radar" ? <Radar ls={ls} nav={nav} />
            : page === "buscas" ? <Runs ls={ls} nav={nav} />
            : <Sources ls={ls} nav={nav} />}
        </main>
      </div>
    </div>
  );
}
