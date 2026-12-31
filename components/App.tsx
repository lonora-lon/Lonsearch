"use client";
import { ligada } from "@/lib/intel/ativas";
import { LivePill } from "./Conferido";
import { logout } from "./logout";
import { TermsGate, PasswordBox } from "./Conta";
import { todayBR } from "@/lib/crawler/dates";

import { useEffect, useRef, useState, useCallback, createElement } from "react";
import { useLS, type Area } from "./store";
import Home, { AREA_META } from "./pages/Home";
import { THEMES } from "@/lib/intel/themes";
import { trackOpen } from "./usage";
import { QuickSearch } from "./QuickSearch";
import { useLonora, LOAD_BASES, FAMILIES, FamCtx, LoCtx, isBid, combineFams } from "./lonora";
import { MeProvider, useMe } from "./me";
import { usePrefs } from "./prefs";
import { Marca, Prism } from "./Brand";
import { lugares, APOIO } from "./menu";
import { VivoMini } from "./Vivo";
import { respira } from "@/lib/cofre";
import { GUARDA_CLIENTE } from "@/lib/guarda";

import dynamic from "next/dynamic";
import { Abrindo } from "./Abrindo";
/** cada tela chega quando é aberta: a primeira carga fica leve e as telas do dono não vão junto para o cliente */
/** sinal que falha no meio do caminho: pede de novo sozinho, até vir */
const insiste = <P,>(f: () => Promise<P>) => async (): Promise<P> => { for (let i = 0; ; i++) { try { return await f(); } catch (e) { if (i > 8) throw e; await respira(Math.min(8000, 1200 * (i + 1))); } } };
/** tela carregada uma vez abre direto nas próximas, sem passar pela espera (31/12/2026: trocar de página mostrava a caixa "Abrindo" por um instante) */
const PRONTAS: (() => Promise<unknown>)[] = [];
const T = <P,>(f: () => Promise<React.ComponentType<P>>) => {
  let C: React.ComponentType<P> | null = null;
  const pega = insiste(async () => { const c = await f(); C = c; return c; });
  PRONTAS.push(pega);
  const D = dynamic<P>(pega as any, { ssr: false, loading: () => <Abrindo /> }) as React.ComponentType<P>;
  const Tela = (p: P) => (C ? createElement(C as any, p as any) : createElement(D as any, p as any));
  return Tela as unknown as React.ComponentType<P>;
};
const lonora = () => import("./pages/Lonora"), lonora2 = () => import("./pages/Lonora2"), intel = () => import("./pages/Intel"), talks = () => import("./pages/Talks"), empresa = () => import("./pages/Empresa");
const LoOverview = T(() => import("./pages/LoResumo").then((m) => m.LoOverview));
const LoHospitals = T(() => import("./pages/LoHospitais").then((m) => m.LoHospitals));
const LoPurchases = T(() => import("./pages/LoCompras").then((m) => m.LoPurchases));
const LoScience = T(() => import("./pages/LoCiencia").then((m) => m.LoScience));
const LoOpportunities = T(() => import("./pages/LoHospitais").then((m) => m.LoOpportunities));
const LoSaved = T(() => import("./pages/LoNovidades").then((m) => m.LoSaved));
const LoDiscoveries = T(() => import("./pages/LoNovidades").then((m) => m.LoDiscoveries));
const LoMap = T(() => import("./pages/LoTerritorio").then((m) => m.LoMap));
const LoEvents = T(() => import("./pages/Congressos").then((m) => m.LoEvents));
const LoBulletin = T(() => import("./pages/LoResumo").then((m) => m.LoBulletin));
const LoBriefing = T(() => import("./pages/LoResumo").then((m) => m.LoBriefing));
const LoMethod = T(() => import("./pages/LoResumo").then((m) => m.LoMethod));
const LoVisit = T(() => import("./pages/LoHospitais").then((m) => m.LoVisit));
const LoAlerts = T(() => import("./pages/LoNovidades").then((m) => m.LoAlerts));
const LoRegulation = T(() => lonora2().then((m) => m.LoRegulation));
const LoPortfolio = T(() => lonora2().then((m) => m.LoPortfolio));
const LoAcervo = T(() => lonora2().then((m) => m.LoAcervo));
const IntelFeed = T(() => intel().then((m) => m.IntelFeed));
const IntelKols = T(() => intel().then((m) => m.IntelKols));
const IntelThemes = T(() => intel().then((m) => m.IntelThemes));
const IntelCalendar = T(() => intel().then((m) => m.IntelCalendar));
const IntelSheet = T(() => intel().then((m) => m.IntelSheet));
const Pergunte = T(() => import("./pages/Pergunte").then((m) => m.Pergunte));
const ProgramGrid = T(() => talks().then((m) => m.ProgramGrid));
const TalksBase = T(() => talks().then((m) => m.TalksBase));
const Doctors = T(() => talks().then((m) => m.Doctors));
const LoDecisions = T(() => empresa().then((m) => m.LoDecisions));
const LoReports = T(() => empresa().then((m) => m.LoReports));
const LoPersonal = T(() => import("./pages/Personal").then((m) => m.LoPersonal));
const LoLines = T(() => import("./pages/Lines").then((m) => m.LoLines));
const LoReading = T(() => import("./pages/Leitura").then((m) => m.LoReading));
const LoStage = T(() => import("./pages/Palco").then((m) => m.LoStage));
const LoPrivate = T(() => import("./pages/Privados").then((m) => m.LoPrivate));
const LoResearchers = T(() => import("./pages/Pesquisa").then((m) => m.LoResearchers));
const NamesReview = T(() => import("./pages/Names").then((m) => m.NamesReview));
const CongressList = T(() => import("./pages/CongressList").then((m) => m.default));
const ProgramFolder = T(() => import("./pages/ProgramFolder").then((m) => m.default));
const Radar = T(() => import("./pages/Radar").then((m) => m.default));
const PersonalArea = T(() => import("./pages/PersonalArea").then((m) => m.PersonalArea));
const Clients = T(() => import("./pages/Clients").then((m) => m.default));
const SystemRoom = T(() => import("./pages/System").then((m) => m.default));
const Runs = T(() => import("./pages/Runs").then((m) => m.default));
const Sources = T(() => import("./pages/Sources").then((m) => m.default));

export type Page = "congressos" | "programacoes" | "palestras" | "medicos" | "radar" | "buscas" | "fontes" | "novidades" | "perfis" | "temas" | "calendario" | "pergunte" | "ficha" | "nomes"
  | "visao" | "hospitais" | "compras" | "ciencia" | "oportunidades" | "motores" | "salvos" | "clientes" | "descobertas" | "mapa" | "eventos" | "boletim" | "briefing" | "metodo" | "sistema" | "visita" | "alertas" | "regulacao" | "portfolio" | "acervo" | "linhas" | "personal" | "decisoes" | "relatorios" | "particular" | "pesquisadores" | "palco" | "leitura";
const PAGES: Page[] = ["congressos", "programacoes", "palestras", "medicos", "radar", "buscas", "fontes", "novidades", "perfis", "temas", "calendario", "pergunte", "ficha", "nomes", "visao", "hospitais", "compras", "ciencia", "oportunidades", "motores", "salvos", "clientes", "descobertas", "mapa", "eventos", "boletim", "briefing", "metodo", "sistema", "visita", "alertas", "regulacao", "portfolio", "acervo", "linhas", "personal", "decisoes", "relatorios", "particular", "pesquisadores", "palco", "leitura"];
const LONORA_PAGES: Page[] = ["visao", "hospitais", "compras", "ciencia", "oportunidades", "motores", "descobertas", "mapa", "eventos", "boletim", "briefing", "metodo", "visita", "alertas", "regulacao", "portfolio", "personal", "particular", "pesquisadores", "palco", "leitura"];
const OWNER_PAGES: Page[] = ["radar", "buscas", "fontes", "nomes", "clientes", "sistema", "acervo"];
// ao entrar numa área, a primeira tela é a Personal (área sem família cai na agenda de congressos)
const asPage = (p?: string): Page => (PAGES.includes(p as Page) ? (p as Page) : "personal");
/** abas do lugar: a que está aberta sempre aparece inteira, mesmo no celular */
function Abas({ l, tabs, page, go }: { l: string; tabs: [Page, string][]; page: Page; go: (p: Page) => void }) {
  const el = useRef<HTMLElement>(null);
  useEffect(() => { const n = el.current, b = n?.querySelector<HTMLElement>(".on"); if (n && b) n.scrollTo({ left: Math.max(0, b.offsetLeft - n.offsetLeft - (n.clientWidth - b.offsetWidth) / 2) }); }, [page]);
  return <nav ref={el} className="cg-tabs" aria-label={l}>{tabs.map(([p, t]) => <button key={p} className={page === p ? "on" : ""} aria-current={page === p ? "page" : undefined} onClick={() => go(p)}>{t}</button>)}</nav>;
}
export type Nav = { go: (p: Page | (string & {}), sel?: string) => void; sel?: string };

export async function triggerRun(area: Area = "vascular") {
  const r = await fetch("/api/run", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ area }) });
  return r.json();
}

const AREA_IDS: Area[] = ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"].filter(ligada) as Area[];
const dec = (x?: string) => { if (!x) return undefined; try { return decodeURIComponent(x); } catch { return x; } }; // link quebrado não derruba a tela
function parseHash(): { area?: Area; page: Page; sel?: string } {
  const parts = window.location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);
  if (!parts.length) return { page: "congressos" };
  if (AREA_IDS.includes(parts[0] as Area)) return { area: parts[0] as Area, page: asPage(parts[1]), sel: dec(parts[2]) };
  if (["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"].includes(parts[0])) return { area: AREA_IDS[0], page: "personal" }; // endereço antigo de área desligada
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
  // com a primeira tela de pé, as mais usadas chegam em segundo plano: abrir uma delas é instantâneo
  useEffect(() => { const t = setTimeout(async () => { for (const pega of PRONTAS) { try { await pega(); } catch {} await new Promise((r) => setTimeout(r, 30)); } import("./pages/BrazilMap").catch(() => {}); }, 2500); return () => clearTimeout(t); }, []); // todas as telas chegam em segundo plano, uma por vez: o clique abre na hora
  if (!booted) return null;
  return <MeProvider><Gate route={route} /></MeProvider>;
}

/** leva a pessoa para a especialidade dela, sem passar pela tela de escolha */
function Direto({ area }: { area: Area }) {
  useEffect(() => { location.replace(`#/${area}/personal`); }, [area]);
  return <div className="stage"><Abrindo /></div>;
}
function Gate({ route }: { route: { area?: Area; page: Page; sel?: string } }) {
  const { me, areas } = useMe();
  if (!me) return <div className="stage"><Abrindo /></div>;
  const gate = me.role === "cliente" ? <TermsGate /> : null;
  // uma especialidade só (no contrato ou no sistema): entra direto nela, sem tela de escolha (ordem do Thiago)
  const minhas = (areas || AREA_IDS).filter((a) => AREA_IDS.includes(a)), so = minhas.length === 1 ? minhas[0] : null;
  if (so && route.area !== so) return <>{gate}<Direto area={so} /></>;
  // empresa cliente só entra nas áreas contratadas
  if (!route.area || (areas && !areas.includes(route.area))) return <>{gate}<Home allowed={areas} /></>;
  return <>{gate}<AreaApp key={route.area} area={route.area} page={route.page} sel={route.sel} /></>;
}


function AreaApp({ area, page: asked, sel }: { area: Area; page: Page; sel?: string }) {
  const { isOwner, me, areas, lines } = useMe();
  // M21: a empresa com linhas cadastradas vê só as famílias das linhas dela (a tela é montada pelo que ela vende)
  const lineFams = lines.filter((l) => l.area === area && l.family).map((l) => l.family as string);
  const contrato = me?.org?.families; // linhas do contrato (o servidor recusa as outras)
  const fams = (FAMILIES[area] || []).filter((f) => me?.role !== "cliente" || ((!contrato?.length || contrato.includes(f.id)) && (!lineFams.length || lineFams.includes(f.id))));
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
  // palestrantes moram em uma página só; o endereço antigo abre a mesma pessoa
  if (page === "medicos" && THEMES[area]) page = "perfis";
  if (LONORA_PAGES.includes(page) && !fam) page = THEMES[area] ? "personal" : "congressos";
  if (OWNER_PAGES.includes(page) && !isOwner) page = fam ? "visao" : "congressos";
  // nada do cliente fica guardado (lib/guarda.ts): endereço antigo dessas telas abre a primeira página
  if (!GUARDA_CLIENTE && (["salvos", "decisoes", "portfolio", "relatorios"].includes(page) || (page === "linhas" && !isOwner))) page = "personal";
  if ((page === "salvos" || page === "decisoes") && me?.role !== "cliente") page = fam ? "visao" : "congressos";
  // cliente entra pelo briefing executivo (o Radar completo fica para a equipe Lonora)
  if (page === "visao" && me?.role === "cliente") page = "briefing";
  // Motores de inteligência foi incorporado à Sala de controle (dono); cliente não vê motores
  if (page === "motores") page = isOwner ? "sistema" : "briefing";
  // a ficha antiga tem outra nota para o mesmo congresso: o cliente vai sempre para a inteligência do congresso
  if (page === "ficha" && me?.role === "cliente" && fam) page = "eventos";
  // o código da página aberta vem junto com os dados, não depois deles
  useEffect(() => { (page === "personal" ? (fam ? import("./pages/Personal") : import("./pages/PersonalArea")) : page === "eventos" ? import("./pages/Congressos") : ["perfis", "temas", "calendario", "novidades", "pergunte", "ficha"].includes(page) ? intel() : LONORA_PAGES.includes(page) ? lonora() : talks()).catch(() => {}); }, [page]); // eslint-disable-line react-hooks/exhaustive-deps
  const ls = useLS(area);
  const lo = useLonora(area, selIds, !["sistema", "clientes", "buscas", "fontes", "nomes", "radar"].includes(asked));
  const areaIds = areas ? AREA_IDS.filter((a) => areas.includes(a)) : AREA_IDS;
  const go = useCallback((p: string, s?: string) => {
    window.location.hash = `/${area}/${p}${s ? "/" + encodeURIComponent(s) : ""}`;
  }, [area]);
  const nav: Nav = { go, sel };
  const [menu, setMenu] = useState(false), [pw, setPw] = useState(false);
  useEffect(() => { setMenu(false); }, [page, sel]);
  useEffect(() => { document.body.style.overflow = menu ? "hidden" : ""; return () => { document.body.style.overflow = ""; }; }, [menu]);

  useEffect(() => { window.scrollTo(0, 0); }, [area, page]); // trocar de página abre sempre no topo (sem tela de espera, a página nova herdava a rolagem da anterior)
  useEffect(() => { if (sel && (page === "hospitais" || page === "eventos") && !sel.startsWith("prev:")) trackOpen(area, page === "hospitais" ? "h" : "c", sel, todayBR()); }, [area, page, sel]);
  const live = ls.congresses.filter((c) => c.status !== "descartado");
  const { prefs: prefsMenu } = usePrefs();
  const meusUf = prefsMenu?.ufs || [], openBuys = lo.buys.filter((b) => isBid(b) && (!meusUf.length || (!!b.uf && meusUf.includes(b.uf)))).length; // o mesmo recorte de estados da tela
  const { saved } = useMe();
  // 10 lugares (components/menu.tsx): o que repetia assunto virou aba do mesmo lugar; nada saiu
  const L = lugares({ dono: isOwner, fam: !!fam, temas: !!THEMES[area] });
  const nextN = live.filter((c) => (c.start_date || "") >= todayBR()).length;
  const conta: Partial<Record<Page, number>> = { eventos: nextN, congressos: nextN, compras: openBuys, salvos: saved.length };
  const here = L.find((x) => x.tabs.some(([p]) => p === page)) || L.find((x) => x.tabs.some(([p]) => p === APOIO[page]));
  const GROUPS = [...new Set(L.map((x) => x.g))];

  // enquanto as bases chegam, a tela mostra a carga ao vivo: antes, "0 editais" e "0 hospitais" apareciam como se fossem fato
  const waitLo = !!fam && !lo.error && (LONORA_PAGES.includes(page) || page === "salvos") && page !== "metodo" && (!(page === "eventos" ? lo.nucleo : lo.done) || !ls.peopleReady);
  const nomePag = here ? (here.tabs[0]?.[0] === page || !here.tabs.some(([p]) => p === page) ? here.l : here.tabs.find(([p]) => p === page)![1]) : undefined;
  // telas de quem falou e do que falou: sem as programações, abririam vazias
  const waitGente = ["perfis", "medicos", "palestras", "temas", "programacoes", "ficha", "novidades", "pergunte", "calendario"].includes(page) && !ls.peopleReady;

  return (
    <LoCtx.Provider value={lo}>{pw ? <PasswordBox close={() => setPw(false)} /> : null}<FamCtx.Provider value={{ fams, fam, pick: pickFam, sel: selIds, setSel }}>
    <div className="stage">
      <div className="frame" data-sel={sel ? "1" : "0"}>
        {/* celular: barra fixa com área atual + menu em folha de vidro */}
        <header className="m-bar">
          <a href="#/" className="lo-mark" style={{ textDecoration: "none" }} aria-label="Lonora"><Prism size={28} /></a>
          <button className="m-area" onClick={() => setMenu(true)}><span className="region-dot" style={{ background: AREA_META[area].color }} />{AREA_META[area].label}<small>{({ ficha: "Ficha do congresso", visita: "Ficha de visita", metodo: "Método", pergunte: "Pergunte à base" } as Record<string, string>)[page] || here?.l || ""}</small></button>
          <button className="m-burger" aria-label="Abrir menu" onClick={() => setMenu(true)}><i /><i /></button>
        </header>
        {menu ? (
          <div className="m-sheet" onClick={() => setMenu(false)}>
            <div className="m-sheet-in" onClick={(e) => e.stopPropagation()}>
              <div className="m-sheet-h"><span className="nav-label">Área</span><button className="m-close" aria-label="Fechar" onClick={() => setMenu(false)}>✕</button></div>
              <div className="area-cur"><span className="region-dot" style={{ background: AREA_META[area].color }} /><b>{AREA_META[area].label}</b>{areaIds.length > 1 ? <a href="#/">Trocar área</a> : null}</div>
                  {GROUPS.map((g) => (
                <div key={g} className="m-group">
                  <span className="nav-label">{g}</span>
                  {L.filter((x) => x.g === g).map((x) => (
                    <button key={x.id} className={`m-item ${here === x ? "on" : ""}`} onClick={() => go(x.id)}>{x.i}<span>{x.l}</span>{conta[x.id] ? <em>{conta[x.id]}</em> : null}</button>
                  ))}
                </div>
              ))}
              <div className="m-foot">
                {areaIds.length > 1 ? <a href="#/">Tela inicial</a> : null}
                {isOwner ? <a href="#" onClick={(e) => { e.preventDefault(); go("sistema"); }}>Sala de controle</a> : null}
                {me?.role === "cliente" ? <a href="#" onClick={(e) => { e.preventDefault(); setMenu(false); setPw(true); }}>Trocar a senha</a> : null}
                <a href="/privacidade" target="_blank" rel="noreferrer">Privacidade</a>
                <a href="/termos" target="_blank" rel="noreferrer">Termos de uso</a>
                <a href="#" onClick={(e) => { e.preventDefault(); logout(); }}>Sair da conta</a>
              </div>
            </div>
          </div>
        ) : null}
        <aside className="side">
          <a href="#/" className="brand lo-brand" style={{ textDecoration: "none" }} title="Voltar à tela inicial"><Marca h={36} /></a>
          {me?.role === "cliente" && me.org ? <div className="lo-org">{me.org.name}<small>{me.user.email}</small></div> : null}
          <div className="area-cur"><span className="region-dot" style={{ background: AREA_META[area].color }} /><b>{AREA_META[area].label}</b>{areaIds.length > 1 ? <a href="#/" title="Voltar à tela inicial para escolher outra área">Trocar</a> : null}</div>
          {GROUPS.map((g) => (
            <div key={g} className={`nav-group g-${GROUPS.indexOf(g)}`}>
              <div className="nav-label">{g}</div>
              {L.filter((x) => x.g === g).map((x) => (
                <button key={x.id} className={`nav-item ${here === x ? "active" : ""}`} aria-current={here === x ? "page" : undefined} onClick={() => go(x.id)}>
                  {x.i}<span>{x.l}</span>{conta[x.id] ? <span className="count">{conta[x.id]}</span> : null}
                </button>
              ))}
            </div>
          ))}
          <div className="side-foot">
            <VivoMini ls={ls} />
            <small><a href="#" onClick={(e) => { e.preventDefault(); logout(); }} style={{ textDecoration: "none" }}>Sair</a>{me?.role === "cliente" ? <> · <a href="#" onClick={(e) => { e.preventDefault(); setPw(true); }} style={{ textDecoration: "none" }}>Trocar a senha</a></> : null} · <a href="/privacidade" target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>Privacidade</a> · <a href="/termos" target="_blank" rel="noreferrer" style={{ textDecoration: "none" }}>Termos</a></small>
          </div>
        </aside>
        <main className="main">
          <nav className="sys-top"><QuickSearch ls={ls} lo={lo} go={go} fam={!!fam} ask={!!THEMES[area]} /><LivePill ls={ls} lo={lo} />{isOwner ? <><button className={page === "sistema" ? "on" : ""} onClick={() => go(page === "sistema" ? (fam ? "briefing" : "congressos") : "sistema")}>{page === "sistema" ? "Sair da sala de controle" : "Sala de controle"}</button><button className={page === "clientes" ? "on" : ""} onClick={() => go("clientes")}>Clientes</button></> : null}<button className="sys-out" onClick={logout} title="Sair da conta e voltar à página inicial"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H15M10 16l-4-4 4-4M6 12h10" /></svg>Sair</button></nav>
          {here && here.tabs.length > 1 && here.tabs.some(([p]) => p === page) ? <Abas l={here.l} tabs={here.tabs} page={page} go={go} /> : null}
          {sel && (page === "perfis" || page === "medicos" || page === "hospitais" || page === "eventos") ? <button className="m-back" onClick={() => go(page)}>‹ Voltar à lista</button> : null}
          {(!ls.ready && !["sistema", "clientes"].includes(page)) || waitLo || waitGente || (page === "personal" && !fam && !ls.peopleReady) ? <Abrindo titulo={nomePag} area={AREA_META[area].label} ls={ls} steps={lo.steps} bases={fam && LONORA_PAGES.includes(page) ? (page === "eventos" ? LOAD_BASES.filter((b) => ["Hospitais", "Produção SUS", "Vínculos"].includes(b)) : LOAD_BASES) : []} />
            : page === "visao" ? <LoOverview ls={ls} lo={lo} nav={nav} />
            : page === "hospitais" ? <LoHospitals ls={ls} lo={lo} nav={nav} />
            : page === "compras" ? <LoPurchases ls={ls} lo={lo} nav={nav} />
            : page === "ciencia" ? <LoScience ls={ls} lo={lo} nav={nav} />
            : page === "oportunidades" ? <LoOpportunities ls={ls} lo={lo} nav={nav} />

            : page === "descobertas" ? <LoDiscoveries ls={ls} lo={lo} nav={nav} />
            : page === "mapa" ? <LoMap ls={ls} lo={lo} nav={nav} />
            : page === "eventos" ? <LoEvents ls={ls} lo={lo} nav={nav} />
            : page === "boletim" ? <LoBulletin ls={ls} lo={lo} nav={nav} />
            : page === "personal" && !fam ? <PersonalArea ls={ls} nav={nav} />
            : page === "personal" ? <LoPersonal ls={ls} lo={lo} nav={nav} />
            : page === "briefing" ? <LoBriefing ls={ls} lo={lo} nav={nav} />
            : page === "metodo" ? <LoMethod ls={ls} lo={lo} nav={nav} />
            : page === "visita" ? <LoVisit ls={ls} lo={lo} nav={nav} />
            : page === "alertas" ? <LoAlerts ls={ls} lo={lo} nav={nav} />
            : page === "regulacao" ? <LoRegulation ls={ls} lo={lo} nav={nav} />
            : page === "portfolio" ? <LoPortfolio ls={ls} lo={lo} nav={nav} />
            : page === "acervo" ? <LoAcervo ls={ls} lo={lo} nav={nav} />
            : page === "linhas" ? <LoLines ls={ls} lo={lo} nav={nav} />
            : page === "decisoes" ? <LoDecisions ls={ls} lo={lo} nav={nav} />
            : page === "relatorios" ? <LoReports ls={ls} lo={lo} nav={nav} />
            : page === "leitura" ? <LoReading ls={ls} lo={lo} nav={nav} />
            : page === "palco" ? <LoStage ls={ls} lo={lo} nav={nav} />
            : page === "particular" ? <LoPrivate ls={ls} lo={lo} nav={nav} />
            : page === "pesquisadores" ? <LoResearchers ls={ls} lo={lo} nav={nav} />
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
            : page === "pergunte" ? <Pergunte ls={ls} lo={lo} nav={nav} />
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
