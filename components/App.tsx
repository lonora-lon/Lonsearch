"use client";
import { logout } from "./logout";
import { todayBR } from "@/lib/crawler/dates";
import type React from "react";
import { useEffect, useState, useCallback } from "react";
import { useLS, type Area } from "./store";
import Home, { AREA_META } from "./pages/Home";
import { Icon } from "./ui";
import CongressList from "./pages/CongressList";
import ProgramFolder from "./pages/ProgramFolder";
import { ProgramGrid, TalksBase, Doctors } from "./pages/Talks";
import { IntelFeed, IntelKols, IntelThemes, IntelCalendar, IntelSheet, IntelAsk } from "./pages/Intel";
import { THEMES } from "@/lib/intel/themes";
import { NamesReview } from "./pages/Names";
import Radar from "./pages/Radar";
import { LoOverview, LoHospitals, LoPurchases, LoScience, LoOpportunities, LoSaved, LoDiscoveries, LoMap, LoEvents, LoBulletin, LoBriefing, LoMethod, LoVisit, LoAlerts, useInsights } from "./pages/Lonora";
import { LoPersonal } from "./pages/Personal";
import { trackOpen } from "./usage";
import Clients from "./pages/Clients";
import SystemRoom from "./pages/System";
import { LoRegulation, LoPortfolio, LoAcervo } from "./pages/Lonora2";
import { LoLines } from "./pages/Lines";
import { Gem } from "./Gem";
import { QuickSearch } from "./QuickSearch";
import { useLonora, LOAD_BASES, FAMILIES, FamCtx, LoCtx, isOpen, combineFams } from "./lonora";
import { LiveLoading } from "./Live";
import { MeProvider, useMe } from "./me";
import { Prism } from "./Brand";
import Runs from "./pages/Runs";
import Sources from "./pages/Sources";

export type Page = "congressos" | "programacoes" | "palestras" | "medicos" | "radar" | "buscas" | "fontes" | "novidades" | "perfis" | "temas" | "calendario" | "pergunte" | "ficha" | "nomes"
  | "visao" | "hospitais" | "compras" | "ciencia" | "oportunidades" | "motores" | "salvos" | "clientes" | "descobertas" | "mapa" | "eventos" | "boletim" | "briefing" | "metodo" | "sistema" | "visita" | "alertas" | "regulacao" | "portfolio" | "acervo" | "linhas" | "personal";
const PAGES: Page[] = ["congressos", "programacoes", "palestras", "medicos", "radar", "buscas", "fontes", "novidades", "perfis", "temas", "calendario", "pergunte", "ficha", "nomes", "visao", "hospitais", "compras", "ciencia", "oportunidades", "motores", "salvos", "clientes", "descobertas", "mapa", "eventos", "boletim", "briefing", "metodo", "sistema", "visita", "alertas", "regulacao", "portfolio", "acervo", "linhas", "personal"];
const LONORA_PAGES: Page[] = ["visao", "hospitais", "compras", "ciencia", "oportunidades", "motores", "descobertas", "mapa", "eventos", "boletim", "briefing", "metodo", "visita", "alertas", "regulacao", "portfolio", "personal"];
const OWNER_PAGES: Page[] = ["radar", "buscas", "fontes", "nomes", "clientes", "sistema", "acervo"];
// ao entrar numa área, a primeira tela é a Personal (área sem família cai na agenda de congressos)
const asPage = (p?: string): Page => (PAGES.includes(p as Page) ? (p as Page) : "personal");
export type Nav = { go: (p: Page | (string & {}), sel?: string) => void; sel?: string };

export async function triggerRun(area: Area = "vascular") {
  const r = await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ area }) });
  return r.json();
}

const AREA_IDS: Area[] = ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"];
const dec = (x?: string) => { if (!x) return undefined; try { return decodeURIComponent(x); } catch { return x; } }; // link quebrado não derruba a tela
function parseHash(): { area?: Area; page: Page; sel?: string } {
  const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return { page: "congressos" };
  if (AREA_IDS.includes(parts[0] as Area)) return { area: parts[0] as Area, page: asPage(parts[1]), sel: dec(parts[2]) };
  return { area: "vascular", page: asPage(parts[0]), sel: dec(parts[1]) };
}

export default function App() {
  const [route, setRoute] = useState<{ area?: Area; page: Page; sel?: string }>({ page: "congressos" });
  const [booted, setBooted] = useState(false);
  useEffect(() => {
    const read = () => setRoute(parseHash());
    read(); setBooted(true);
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  if (!booted) return null;
  return <MeProvider><Gate route={route} /></MeProvider>;
}

function Gate({ route }: { route: { area?: Area; page: Page; sel?: string } }) {
  const { me, areas } = useMe();
  if (!me) return <div className="stage" style={{ display: "grid", placeItems: "center" }}><span className="live"><span className="dot on" />Carregando…</span></div>;
  if (!route.area) return <Home allowed={areas} />;
  // empresa cliente só entra nas áreas contratadas
  if (areas && !areas.includes(route.area)) return <Home allowed={areas} />;
  return <AreaApp key={route.area} area={route.area} page={route.page} sel={route.sel} />;
}

/** Sinal de vida no topo: verde pulsando, "Atualizando agora" quando um motor ou robô está rodando. */
function LivePill({ ls, lo }: { ls: ReturnType<typeof useLS>; lo: ReturnType<typeof useLonora> }) {
  const [, tick] = useState(0);
  useEffect(() => { const t = setInterval(() => tick((x) => x + 1), 30000); return () => clearInterval(t); }, []);
  const recent = (t?: string | null) => !!t && Date.now() - Date.parse(t) < 3 * 3600e3;
  const running = ls.running || lo.runs.some((r) => r.status === "running" && recent(r.started_at));
  const last = [...lo.runs.filter((r) => r.finished_at).map((r) => r.finished_at!), ...ls.runs.filter((r) => r.finished_at).map((r) => r.finished_at!)].sort().pop();
  const m = last ? Math.max(0, Math.round((Date.now() - Date.parse(last)) / 60000)) : null;
  const ago = m == null ? "" : m < 1 ? "agora" : m < 60 ? `há ${m} min` : m < 48 * 60 ? `há ${Math.round(m / 60)} h` : `há ${Math.round(m / 1440)} dias`;
  return (
    <span className={`live-pill ${running ? "run" : ""}`} title="A Lonora confere as fontes todo dia; os robôs de congressos rodam ao longo do dia.">
      <i />{running ? <>Atualizando agora<em className="live-dots"><b>.</b><b>.</b><b>.</b></em></> : <>Ao vivo{ago ? <small> · atualizado {ago}</small> : null}</>}
    </span>
  );
}

function AreaApp({ area, page: asked, sel }: { area: Area; page: Page; sel?: string }) {
  const { isOwner, me, areas, lines } = useMe();
  // M21: a empresa com linhas cadastradas vê só as famílias das linhas dela (a tela é montada pelo que ela vende)
  const lineFams = lines.filter((l) => l.area === area && l.family).map((l) => l.family as string);
  const fams = (FAMILIES[area] || []).filter((f) => me?.role !== "cliente" || !lineFams.length || lineFams.includes(f.id));
  // seleção de linhas (arquivo mãe, pp. 48–50): várias de uma vez, "Todas da área", contagem distinta
  const famKey = `lonora.linhas.${area}`;
  const readSel = () => { try { const j = JSON.parse(localStorage.getItem(famKey) || "null"); if (Array.isArray(j)) return j as string[]; const old = localStorage.getItem(`lonora.familia.${area}`); return old ? [old] : []; } catch { return [] as string[]; } };
  const [selRaw, setSelRaw] = useState<string[]>(readSel);
  const selOk = selRaw.filter((id) => fams.some((f) => f.id === id));
  const selIds = selOk.length ? selOk : fams.map((f) => f.id);
  const setSel = (ids: string[]) => { const v = ids.filter((id) => fams.some((f) => f.id === id)); setSelRaw(v); try { localStorage.setItem(famKey, JSON.stringify(v)); } catch {} };
  const pickFam = (id: string) => setSel([id]);
  const fam = combineFams(area, fams.filter((f) => selIds.includes(f.id)));
  // telas de Inteligência só existem nas áreas com dicionário de temas; telas Lonora só com família configurada;
  // telas do robô e de clientes só para o dono
  let page: Page = ["novidades", "perfis", "temas", "calendario", "pergunte"].includes(asked) && !THEMES[area] ? "congressos" : asked;
  if (LONORA_PAGES.includes(page) && !fam) page = "congressos";
  if (OWNER_PAGES.includes(page) && !isOwner) page = fam ? "visao" : "congressos";
  if (page === "salvos" && me?.role !== "cliente") page = fam ? "visao" : "congressos";
  // cliente entra pelo briefing executivo (o Radar completo fica para a equipe Lonora)
  if (page === "visao" && me?.role === "cliente") page = "briefing";
  // Motores de inteligência foi incorporado à Sala de controle (dono); cliente não vê motores
  if (page === "motores") page = isOwner ? "sistema" : "briefing";
  // a ficha antiga tem outra nota para o mesmo congresso: o cliente vai sempre para a inteligência do congresso
  if (page === "ficha" && me?.role === "cliente" && fam) page = "eventos";
  const ls = useLS(area);
  const lo = useLonora(area, selIds, !["sistema", "clientes", "buscas", "fontes", "nomes", "radar"].includes(asked));
  const areaIds = areas ? AREA_IDS.filter((a) => areas.includes(a)) : AREA_IDS;
  const go = useCallback((p: string, s?: string) => {
    window.location.hash = `/${area}/${p}${s ? "/" + encodeURIComponent(s) : ""}`;
  }, [area]);
  const nav: Nav = { go, sel };
  const [menu, setMenu] = useState(false);
  useEffect(() => { setMenu(false); }, [page, sel]);
  useEffect(() => { document.body.style.overflow = menu ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [menu]);

  useEffect(() => { if (sel && (page === "hospitais" || page === "eventos") && !sel.startsWith("prev:")) trackOpen(area, page === "hospitais" ? "h" : "c", sel, todayBR()); }, [area, page, sel]);
  const newSignals = ls.signals.filter((s) => s.status === "novo" && !s.congress_id).length;
  const live = ls.congresses.filter((c) => c.status !== "descartado");
  const withFiles = live.filter((c) => ls.gradeIds.has(c.id)).length;
  const openBuys = lo.buys.filter(isOpen).length;
  const { saved } = useMe();
  const insN = useInsights(ls, lo).length;
  // Dois pilares lado a lado: inteligência de mercado e inteligência de congressos (nenhum abaixo do outro).
  // O coração da Lonora são os congressos e as relações (palestrantes, temas, hospitais, edições): vêm logo depois do início.
  const H = "Início", M = "Inteligência de mercado", C = "Congressos e relações";
  const nextN = live.filter((c) => (c.start_date || "") >= todayBR()).length;
  const items: { p: Page; l: string; i: React.ReactNode; n?: number; group: string }[] = [
    ...(fam ? [
      { p: "personal" as Page, l: "Personal", i: <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><circle cx="10" cy="8.5" r="3.6" /><path d="M3.5 20c.5-3.6 3-5.6 6.5-5.6 1.3 0 2.5.3 3.5.8" /><path d="M18 12.5l1 2.5 2.5 1-2.5 1-1 2.5-1-2.5-2.5-1 2.5-1Z" /></svg>, group: H },
      { p: "briefing" as Page, l: "Briefing executivo", i: Icon.folder, group: H },
      { p: "alertas" as Page, l: "O que mudou", i: Icon.list, group: H },
      { p: "visao" as Page, l: fam.members ? "Radar" : `Radar ${fam.short}`, i: Icon.radar, group: M },
      { p: "descobertas" as Page, l: "Sinais de mercado", i: Icon.search, n: insN || undefined, group: M },
      { p: "mapa" as Page, l: "Território", i: Icon.cal, group: M },
      { p: "oportunidades" as Page, l: "Oportunidades", i: Icon.chart, group: M },
      { p: "hospitais" as Page, l: "Contas-chave", i: Icon.home, group: M },
      { p: "compras" as Page, l: "Compras públicas", i: Icon.list, n: openBuys || undefined, group: M },
      { p: "ciencia" as Page, l: "Ciência", i: Icon.folder, n: lo.works.length || undefined, group: M },
      { p: "regulacao" as Page, l: "Regulação e comércio", i: Icon.src, group: M },
      ...(me?.role === "cliente" ? [{ p: "portfolio" as Page, l: "Portfólio e carteira", i: Icon.home, group: M }] : []),
      ...(me?.role === "cliente" ? [{ p: "salvos" as Page, l: "Minha lista", i: Icon.list, n: saved.length || undefined, group: M }] : []),
    ] : []),
    // com família: um só lugar para congressos (fatos, agenda e programações em abas no topo da tela)
    ...(fam ? [{ p: "eventos" as Page, l: "Congressos", i: Icon.chart, n: nextN || undefined, group: C }] : [
      { p: "congressos" as Page, l: "Agenda de congressos", i: Icon.list, n: nextN || live.length, group: C },
      { p: "programacoes" as Page, l: "Programações", i: Icon.folder, n: withFiles || undefined, group: C },
    ]),
    ...(THEMES[area] ? [
      { p: "calendario" as Page, l: "Calendário estratégico", i: Icon.cal, group: C },
      { p: "temas" as Page, l: "Temas em alta", i: Icon.chart, group: C },
      { p: "perfis" as Page, l: "Perfis de palestrantes", i: Icon.people, group: C },
      { p: "pergunte" as Page, l: "Pergunte à base", i: Icon.search, group: C },
    ] : []),
    ...(me?.role === "cliente" ? [{ p: "linhas" as Page, l: "Minhas linhas", i: Icon.folder, n: lines.filter((l) => l.area === area).length || undefined, group: C }] : []),

    { p: "palestras", l: "Palestras", i: Icon.chart, n: ls.apps.length || undefined, group: "Base de congressos" },
    { p: "medicos", l: "Médicos", i: Icon.people, n: ls.people.length || undefined, group: "Base de congressos" },
    ...(isOwner ? [
      { p: "radar" as Page, l: "Radar de notícias", i: Icon.radar, n: newSignals || undefined, group: "Robô" },
      { p: "buscas" as Page, l: "Buscas e logs", i: Icon.runs, group: "Robô" },
      { p: "nomes" as Page, l: "Nomes a revisar", i: Icon.people, group: "Robô" },
      { p: "acervo" as Page, l: "Central de acervo", i: Icon.folder, group: "Robô" },
      { p: "fontes" as Page, l: "Fontes", i: Icon.src, n: ls.sources.filter((s) => s.enabled).length, group: "Robô" },
      { p: "clientes" as Page, l: "Clientes e acessos", i: Icon.people, group: "Administração" },
      { p: "linhas" as Page, l: "Linhas dos clientes", i: Icon.folder, group: "Administração" },
    ] : []),
  ];
  const GROUPS = [H, C, "Base de congressos", M, "Robô", "Administração"];
  const CG_TABS: [Page, string][] = [["eventos", "Fatos por congresso"], ["congressos", "Agenda"], ["programacoes", "Programações"]];
  const navP: Page = fam && (page === "congressos" || page === "programacoes") ? "eventos" : page;
  // cliente vê o essencial (menos é mais): telas de apoio continuam acessíveis por link, fora do menu
  // menu do cliente: 8 lugares (briefing, contas, território, compras, minha lista | congressos estratégicos, agenda, programações)
  const CLIENT_HIDE: string[] = ["visao", "descobertas", "boletim", "oportunidades", "ciencia", "calendario", "temas", "perfis", "novidades", "pergunte", "palestras", "medicos", "motores"];
  if (me?.role === "cliente") for (let i = items.length - 1; i >= 0; i--) if (CLIENT_HIDE.includes(items[i].p)) items.splice(i, 1);

  const last = ls.runs.find((r) => r.status !== "running");
  // enquanto as bases chegam, a tela mostra a carga ao vivo: antes, "0 editais" e "0 hospitais" apareciam como se fossem fato
  const waitLo = !!fam && !lo.error && (LONORA_PAGES.includes(page) || page === "salvos") && page !== "metodo" && (!lo.done || !ls.peopleReady);

  return (
    <LoCtx.Provider value={lo}><FamCtx.Provider value={{ fams, fam, pick: pickFam, sel: selIds, setSel }}>
    <div className="stage">
      <div className="frame" data-sel={sel ? "1" : "0"}>
        {/* celular: barra fixa com área atual + menu em folha de vidro */}
        <header className="m-bar">
          <a href="#/" className="lo-mark" style={{ textDecoration: "none" }} aria-label="Lonora"><Prism size={28} /></a>
          <button className="m-area" onClick={() => setMenu(true)}><span className="region-dot" style={{ background: AREA_META[area].color }} />{AREA_META[area].label}<small>{items.find((x) => x.p === navP)?.l || ({ ficha: "Ficha do congresso", visita: "Ficha de visita", sistema: "Sala de controle", metodo: "Método" } as Record<string, string>)[page] || ""}</small></button>
          <button className="m-burger" aria-label="Abrir menu" onClick={() => setMenu(true)}><i /><i /></button>
        </header>
        {menu ? (
          <div className="m-sheet" onClick={() => setMenu(false)}>
            <div className="m-sheet-in" onClick={(e) => e.stopPropagation()}>
              <div className="m-sheet-h"><span className="nav-label">Área</span><button className="m-close" aria-label="Fechar" onClick={() => setMenu(false)}>✕</button></div>
              <div className="area-cur"><span className="region-dot" style={{ background: AREA_META[area].color }} /><b>{AREA_META[area].label}</b>{areaIds.length > 1 ? <a href="#/">Trocar área</a> : null}</div>
                  {GROUPS.filter((g) => items.some((x) => x.group === g)).map((g) => (
                <div key={g} className="m-group">
                  <span className="nav-label">{g}</span>
                  {items.filter((x) => x.group === g).map((x) => (
                    <button key={x.p} className={`m-item ${navP === x.p ? "on" : ""}`} onClick={() => go(x.p)}>{x.i}<span>{x.l}</span>{x.n ? <em>{x.n}</em> : null}</button>
                  ))}
                </div>
              ))}
              <div className="m-foot">
                <a href="#/">Tela inicial</a>
                {isOwner ? <a href="#" onClick={(e) => { e.preventDefault(); go("sistema"); }}>Sala de controle</a> : null}
                <a href="#" onClick={(e) => { e.preventDefault(); logout(); }}>Sair da conta</a>
              </div>
            </div>
          </div>
        ) : null}
        <aside className="side">
          <a href="#/" className="brand lo-brand" style={{ textDecoration: "none" }} title="Voltar à tela inicial"><Prism size={30} /><div className="lo-word">Lonora<sup>™</sup></div></a>
          {me?.role === "cliente" && me.org ? <div className="lo-org">{me.org.name}<small>{me.user.email}</small></div> : null}
          <div className="area-cur"><span className="region-dot" style={{ background: AREA_META[area].color }} /><b>{AREA_META[area].label}</b>{areaIds.length > 1 ? <a href="#/" title="Voltar à tela inicial para escolher outra área">Trocar</a> : null}</div>
          {GROUPS.filter((g) => items.some((x) => x.group === g)).map((g) => (
            <div key={g} className={`nav-group g-${GROUPS.indexOf(g)}`}>
              <div className="nav-label">{g}</div>
              {items.filter((x) => x.group === g).map((x) => (
                <button key={x.p} className={`nav-item ${navP === x.p ? "active" : ""}`} onClick={() => go(x.p)}>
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
            {isOwner ? <small>{last ? `Última busca ${new Date(last.started_at).toLocaleString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}` : "Nenhuma busca ainda"}<br />Busca automática diária · {({ vascular: "06:00", urologia: "06:20", cardiologia: "06:40", oncologia: "07:00", endocrinologia: "07:20", ortopedia: "07:40", hematologia: "08:00" } as const)[area]}</small> : null}
            <small><a href="#" onClick={(e) => { e.preventDefault(); logout(); }} style={{ textDecoration: "none" }}>Sair</a> · Lonora · <a href="/privacidade" target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>Privacidade</a></small>
          </div>
        </aside>
        <main className="main">
          <nav className="sys-top"><QuickSearch ls={ls} lo={lo} go={go} fam={!!fam} /><LivePill ls={ls} lo={lo} />{isOwner ? <><button className={page === "sistema" ? "on" : ""} onClick={() => go(page === "sistema" ? (fam ? "briefing" : "congressos") : "sistema")}><Gem size={12} />{page === "sistema" ? "Sair da sala de controle" : "Sala de controle"}</button><button className={page === "clientes" ? "on" : ""} onClick={() => go("clientes")}>Clientes</button></> : null}<button className="sys-out" onClick={logout} title="Sair da conta e voltar à página inicial"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16l-4-4 4-4M6 12h10" /></svg>Sair</button></nav>
          {fam && CG_TABS.some(([p]) => p === page) ? <nav className="cg-tabs" aria-label="Congressos">{CG_TABS.map(([p, l]) => <button key={p} className={page === p ? "on" : ""} onClick={() => go(p)}>{l}</button>)}</nav> : null}
          {sel && (page === "perfis" || page === "medicos" || page === "hospitais" || page === "eventos") ? <button className="m-back" onClick={() => go(page)}>‹ Voltar à lista</button> : null}
          {!ls.ready ? (
            <div className="page" style={{ display: "grid", placeItems: "center" }}><span className="live"><span className="dot on" />Carregando…</span></div>
          ) : waitLo ? <LiveLoading steps={lo.steps || {}} bases={LOAD_BASES} title={`Abrindo ${AREA_META[area].label.toLowerCase()}`} />
            : page === "visao" ? <LoOverview ls={ls} lo={lo} nav={nav} />
            : page === "hospitais" ? <LoHospitals ls={ls} lo={lo} nav={nav} />
            : page === "compras" ? <LoPurchases ls={ls} lo={lo} nav={nav} />
            : page === "ciencia" ? <LoScience ls={ls} lo={lo} nav={nav} />
            : page === "oportunidades" ? <LoOpportunities ls={ls} lo={lo} nav={nav} />

            : page === "descobertas" ? <LoDiscoveries ls={ls} lo={lo} nav={nav} />
            : page === "mapa" ? <LoMap ls={ls} lo={lo} nav={nav} />
            : page === "eventos" ? <LoEvents ls={ls} lo={lo} nav={nav} />
            : page === "boletim" ? <LoBulletin ls={ls} lo={lo} nav={nav} />
            : page === "personal" ? <LoPersonal ls={ls} lo={lo} nav={nav} />
            : page === "briefing" ? <LoBriefing ls={ls} lo={lo} nav={nav} />
            : page === "metodo" ? <LoMethod ls={ls} lo={lo} nav={nav} />
            : page === "visita" ? <LoVisit ls={ls} lo={lo} nav={nav} />
            : page === "alertas" ? <LoAlerts ls={ls} lo={lo} nav={nav} />
            : page === "regulacao" ? <LoRegulation ls={ls} lo={lo} nav={nav} />
            : page === "portfolio" ? <LoPortfolio ls={ls} lo={lo} nav={nav} />
            : page === "acervo" ? <LoAcervo ls={ls} lo={lo} nav={nav} />
            : page === "linhas" ? <LoLines ls={ls} lo={lo} nav={nav} />
            : page === "salvos" ? <LoSaved ls={ls} lo={lo} nav={nav} />
            : page === "clientes" ? <Clients />
            : page === "sistema" ? <SystemRoom />
            : page === "congressos" ? <CongressList ls={ls} nav={nav} />
            : page === "programacoes" ? (sel ? <ProgramGrid ls={ls} nav={nav} id={sel} /> : <ProgramFolder ls={ls} nav={nav} />)
            : page === "palestras" ? <TalksBase ls={ls} nav={nav} />
            : page === "medicos" ? <Doctors ls={ls} nav={nav} />
            : page === "novidades" ? <IntelFeed ls={ls} nav={nav} />
            : page === "perfis" ? <IntelKols ls={ls} nav={nav} />
            : page === "temas" ? <IntelThemes ls={ls} nav={nav} />
            : page === "calendario" ? <IntelCalendar ls={ls} nav={nav} />
            : page === "pergunte" ? <IntelAsk ls={ls} nav={nav} />
            : page === "ficha" ? <IntelSheet ls={ls} nav={nav} id={sel} />
            : page === "nomes" ? <NamesReview ls={ls} />
            : page === "radar" ? <Radar ls={ls} nav={nav} />
            : page === "buscas" ? <Runs ls={ls} nav={nav} />
            : <Sources ls={ls} nav={nav} />}
        </main>
      </div>
    </div>
    </FamCtx.Provider></LoCtx.Provider>
  );
}
