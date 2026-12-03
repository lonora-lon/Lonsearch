"use client";
import type React from "react";
import { useEffect, useState, useCallback } from "react";
import { useLS, type Area } from "./store";
import Home, { AREA_META } from "./pages/Home";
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

export async function triggerRun(area: Area = "vascular") {
  const r = await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ area }) });
  return r.json();
}

const AREA_IDS: Area[] = ["vascular", "urologia", "cardiologia"];
function parseHash(): { area?: Area; page: Page; sel?: string } {
  const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return { page: "visao" };
  if (AREA_IDS.includes(parts[0] as Area)) return { area: parts[0] as Area, page: (parts[1] as Page) || "visao", sel: parts[2] ? decodeURIComponent(parts[2]) : undefined };
  return { area: "vascular", page: parts[0] as Page, sel: parts[1] ? decodeURIComponent(parts[1]) : undefined };
}

export default function App() {
  const [route, setRoute] = useState<{ area?: Area; page: Page; sel?: string }>({ page: "visao" });
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    const read = () => setRoute(parseHash());
    read(); setBooted(true);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (!booted) return null;
  if (!route.area) return <Home />;
  return <AreaApp key={route.area} area={route.area} page={route.page} sel={route.sel} />;
}

function AreaApp({ area, page, sel }: { area: Area; page: Page; sel?: string }) {
  const ls = useLS(area);
  const go = useCallback((p: Page, s?: string) => {
    window.location.hash = `/${area}/${p}${s ? "/" + encodeURIComponent(s) : ""}`;
  }, [area]);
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
          <a href="#/" className="brand" style={{ textDecoration: "none" }} title="Voltar à tela inicial"><div className="brand-mark">LS</div><div className="brand-name">LONSEARCH</div></a>
          <div className="area-switch">
            {AREA_IDS.map((a) => (
              <button key={a} className={a === area ? "on" : ""} onClick={() => { window.location.hash = `/${a}/${page}`; }} title={AREA_META[a].label}>
                <span className="region-dot" style={{ background: AREA_META[a].color }} />{AREA_META[a].label}
              </button>
            ))}
          </div>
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
            <small>{last ? `Última busca ${new Date(last.started_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "Nenhuma busca ainda"}<br />Busca automática diária · {({ vascular: "06:00", urologia: "06:20", cardiologia: "06:40" } as const)[area]}</small>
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
