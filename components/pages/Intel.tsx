"use client";
import { lembra } from "@/lib/intel/lembra";
import { buscar, nomesDe } from "@/lib/intel/busca";
import { Tm } from "../Tempo";
import { naoAula } from "@/lib/intel/naoAula";
import { facts, cnt, dayLabel } from "../Live";
import { todayBR } from "@/lib/crawler/dates";
import { useEffect, useMemo, useState } from "react";
import { useMe } from "../me";
import { Capa, fatos } from "../Folha";
import { useMore, MoreBtn } from "../More";
import type { useLS, Congress } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { dateLabel, placeLabel } from "./lists";
import { useTalks, exportCsv, roleLabel } from "./Talks";
import { tituloAula } from "../Quem";
import { talkId, ANOS_BASE } from "../congressIntel";
import { temasDe, temasDaArea, temaPorId, temaPorId as themeById, carimbo, lidos } from "../livro";
import { temaDaLinha, UF_TILES, UF_NAMES, emUF, minus } from "@/lib/intel/themes";
import { useFam, n1, parte, pontos, arred } from "../lonora";
import { Guia } from "../Guia";
import { PersonHospitals, PersonWorks, LineChart } from "./Lonora";
import { PersonFocus } from "../PersonFocus";
import { buildSeries, sameSeries, safeHref } from "../ui";
import { NF } from "../../lib/intel/nf";

type LS = ReturnType<typeof useLS>;
const strip = (s: string) => (s || "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
const isLead = (r: string) => /moderador|coordenador|presidente|debatedor|secret/.test(r);
const today = () => todayBR();
const addDays = (d: string, n: number) => new Date(Date.parse(d) + n * 864e5).toISOString().slice(0, 10);
const fmtN = (n: number) => NF.format(n);
const MONTHS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

/* ───────────── Motor de inteligência (cálculo no navegador, sem IA) ─────────────
   Regras de conformidade (LGPD + CFM 2.336/2023):
   - só fatos públicos das programações (nome, palestra, papel, congresso, data, local, fonte);
   - nenhuma nota, posição, "melhor", "líder" ou inferência sobre a pessoa (perfil automatizado);
   - quem pediu oposição/exclusão (ls_people.opt_out) já sai no store. */
export const RECURRENT = 3; // critério factual: palestrou em ≥3 congressos distintos da base
export type Doc = { id: string; name: string; talks: number; lead: number; congs: Set<string>; themes: Map<string, number>; ufs: Map<string, number>; last: string };
export function useIntel(ls: LS) {
  const talks = useTalks(ls), withListed = useTalks(ls, true);
  return useMemo(() => lembra("intel", [talks, withListed, ls.area], () => {
    const area = ls.area;
    const tagged = talks.map((t) => ({ t, th: temasDe(area, t.talk, t.session) }));
    /** uma linha por AULA (a mesma aula com três nomes conta uma): é a base de todo percentual e de toda contagem de aula, igual ao resto do sistema */
    const ja = new Set<string>(), dist = tagged.filter(({ t }) => { if (!t.talk || isLead(t.role) || naoAula(t.talk) || t.c?.status === "descartado") return false; const k = talkId(t as any); if (ja.has(k)) return false; ja.add(k); return true; });
    const porP = new Map<string, Set<string>>(); // aulas já contadas de cada pessoa
    const docs = new Map<string, Doc>();
    for (const { t, th } of tagged) {
      const d = docs.get(t.person_id) || { id: t.person_id, name: t.medico, talks: 0, lead: 0, congs: new Set<string>(), themes: new Map(), ufs: new Map(), last: "" };
      const aula = !isLead(t.role) && !naoAula(t.talk), jv = porP.get(t.person_id) || new Set<string>(), kk = talkId(t as any), nova = aula && !jv.has(kk);
      if (isLead(t.role)) d.lead++; else if (nova) { d.talks++; jv.add(kk); porP.set(t.person_id, jv); }
      d.congs.add(t.congress_id);
      const sd = t.c.start_date || "";
      if (sd > d.last) d.last = sd;
      if (nova && t.talk) for (const x of th) d.themes.set(x, (d.themes.get(x) || 0) + 1); // falar do tema é dar aula dele; conduzir a mesa não conta
      if (t.c.state) d.ufs.set(t.c.state, (d.ufs.get(t.c.state) || 0) + 1);
      docs.set(t.person_id, d);
    }
    // nome só na lista oficial do congresso: conta a presença, não a palestra
    for (const t of withListed) if (t.role === "convidado") {
      const d = docs.get(t.person_id) || { id: t.person_id, name: t.medico, talks: 0, lead: 0, congs: new Set<string>(), themes: new Map(), ufs: new Map(), last: "" };
      d.congs.add(t.congress_id); if ((t.c.start_date || "") > d.last) d.last = t.c.start_date || ""; docs.set(t.person_id, d);
    }
    const list = [...docs.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const byId = new Map(list.map((d) => [d.id, d]));
    return { talks, tagged, dist, docs: list, byId, area };
  }), [talks, withListed, ls.area]);
}

/* ───────────── Pedaços visuais ───────────── */
function Head({ title, sub, right }: { ls: LS; title: string; sub?: React.ReactNode; right?: React.ReactNode }) {
  return <header className="fo-top lo-head"><h1>{title}</h1><div className="fo-tr">{right}</div>{sub ? <p>{sub}</p> : null}</header>;
}
export const LegalNote = () => (
  <p className="ix-legal">Dados de acesso público extraídos de programações científicas, com link para a fonte. Sem notas, posições ou avaliação de médicos. Pedido de correção ou exclusão: <a href="/privacidade#pedido" target="_blank" rel="noreferrer">formulário de privacidade</a> · <a href="/privacidade" target="_blank" rel="noreferrer">Aviso de privacidade</a></p>
);
const Xls = ({ n, onClick }: { n: number; onClick: () => void }) => (
  <button className="fo-bt" onClick={onClick} disabled={!n}>Exportar planilha</button>
);
const Bar = ({ v, max, color }: { v: number; max: number; color?: string }) => (
  <span className="ix-bar"><i style={{ width: `${Math.max(3, (v / (max || 1)) * 100)}%`, background: color || "linear-gradient(90deg, #1EA8E0, #8B6CF0)" }} /></span>
);
function BrazilTiles({ values, color = "#1EA8E0", onPick, sel, fmt }: { values: Map<string, number>; color?: string; onPick?: (uf: string) => void; sel?: string; fmt?: (n: number) => string }) {
  const max = Math.max(1, ...values.values());
  return (
    <div className="ix-br">
      {Object.entries(UF_TILES).map(([uf, [x, y]]) => {
        const v = values.get(uf) || 0;
        const a = v ? 0.16 + 0.84 * (v / max) : 0;
        return (
          <button key={uf} className={`ix-uf ${sel === uf ? "on" : ""} ${v ? "" : "zero"}`} style={{ gridColumn: x + 1, gridRow: y + 1, background: v ? `color-mix(in srgb, ${color} ${Math.round(a * 100)}%, white)` : undefined, color: a > 0.55 ? "#fff" : undefined }} onClick={() => onPick?.(uf)} title={`${UF_NAMES[uf]}: ${v ? (fmt ? fmt(v) : v) : "sem registro"}`}>
            <b>{uf}</b>{v ? <small>{fmt ? fmt(v) : v}</small> : null}
          </button>
        );
      })}
    </div>
  );
}
/** anos com programação suficiente para comparar (evita "0%" em ano com 7 aulas lidas) */
export function solidYears(years: string[], tot: (y: string) => number): string[] {
  const mx = Math.max(0, ...years.map(tot));
  return years.filter((y) => tot(y) >= Math.max(50, mx * 0.15));
}
/** variação da fatia de cada tema entre os dois últimos anos com programação lida (dado agregado, sem pessoas) */
function themeShift(I: ReturnType<typeof useIntel>) {
  const tot = new Map<string, number>(), m = new Map<string, Map<string, number>>();
  for (const { t, th } of I.dist) {
    const y = (t.c.start_date || "").slice(0, 4); if (!y) continue;
    tot.set(y, (tot.get(y) || 0) + 1);
    for (const x of th) { const r = m.get(x) || new Map(); r.set(y, (r.get(y) || 0) + 1); m.set(x, r); }
  }
  const years = [...tot.keys()].sort();
  const share = (id: string, y: string) => ((m.get(id)?.get(y) || 0) / (tot.get(y) || 1)) * 100;
  return { tot, m, years, share };
}

/* ───────────── 1. Novidades ───────────── */
export function IntelFeed({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const t = today(), d14 = addDays(t, -14), d60 = addDays(t, 60);
  const live = ls.congresses.filter((c) => c.status !== "descartado");
  const novos = live.filter((c) => (c.first_seen_at || "") >= d14 && (c.end_date || c.start_date || "") >= t).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  // só programação DESTA edição, lida de verdade e de congresso que ainda vai acontecer: arquivo de edição passada não é novidade
  const progs = [...new Map(ls.files.filter((f) => (f.captured_at || "") >= d14 && ls.gradeIds.has(f.congress_id)).map((f) => [f.congress_id, { f, c: ls.byId.get(f.congress_id) }])).values()].filter((x) => x.c && (x.c.end_date || x.c.start_date || "") >= t);
  const recNext = new Map<string, { d: Doc; cs: Set<string> }>();
  for (const x of I.talks) {
    if ((x.c.start_date || "") < t) continue;
    const d = I.byId.get(x.person_id); if (!d || d.congs.size < RECURRENT) continue;
    const v = recNext.get(d.id) || { d, cs: new Set() }; v.cs.add(x.congress_id); recNext.set(d.id, v);
  }
  const soon = live.filter((c) => (c.end_date || c.start_date || "") >= t && (c.start_date || "") <= d60).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const S = themeShift(I);
  const SY = solidYears(S.years, (y) => S.tot.get(y) || 0);
  const lastY = SY[SY.length - 1], prevY = SY[SY.length - 2];
  const hot = lastY && prevY ? temasDaArea(ls.area).map((th) => ({ th, d: S.share(th.id, lastY) - S.share(th.id, prevY), now: S.share(th.id, lastY) })).sort((a, b) => b.d - a.d).slice(0, 6) : [];
  const Card = ({ k, title, n, children }: { k: string; title: string; n: number | string; children: React.ReactNode }) => (
    <section className="ix-card"><div className="ix-card-h"><span className="ix-k">{k}</span><b>{title}</b>{n ? <span className="ix-n">{n}</span> : null}</div>{children}</section>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} title="O que mudou" sub="Resumo da semana: o que o robô descobriu, o que foi publicado e o que vem por aí." />
      <div className="ix-feed">
        <Card k="Próximos 60 dias" title="Congressos chegando" n={soon.length}>
          {soon.slice(0, 7).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}
          {!soon.length ? <p className="ix-empty">Os próximos congressos estão a mais de 60 dias. Veja o calendário.</p> : null}
        </Card>
        <Card k={`Palestrantes em ${RECURRENT}+ congressos`} title="Na programação nova de próximos congressos" n={recNext.size}>
          {[...recNext.values()].sort((a, b) => a.d.name.localeCompare(b.d.name, "pt-BR")).slice(0, 7).map(({ d, cs }) => (
            <a key={d.id} className="ix-li" onClick={() => nav.go("perfis", d.id)}><b>{d.name}</b><small>{[...cs].map((id) => ls.byId.get(id)?.name).filter(Boolean).slice(0, 2).join(" · ")}</small></a>
          ))}
          {!recNext.size ? <p className="ix-empty">Ainda não há programação publicada dos próximos congressos.</p> : null}
        </Card>
        <Card k="Descobertas · 14 dias" title="Congressos novos no radar" n={novos.length}>
          {novos.slice(0, 7).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}
          {!novos.length ? <p className="ix-empty">Agenda conferida todo dia; os congressos já conhecidos seguem valendo.</p> : null}
        </Card>
        <Card k="Programações · 14 dias" title="Programações novas publicadas" n={progs.length}>
          {progs.slice(0, 7).map(({ f, c }) => <a key={f.id} className="ix-li" onClick={() => nav.go("programacoes", c!.id)}><b>{c!.name}</b><small>{dateLabel(c!.start_date, c!.end_date)}</small></a>)}
          {!progs.length ? <p className="ix-empty">Os sites oficiais são relidos todo dia; a próxima programação aparece aqui.</p> : null}
        </Card>
        <Card k={prevY ? `${prevY} → ${lastY}` : "Temas"} title="Fatia de cada tema nas programações lidas" n={hot.filter((x) => x.d > 0).length}>
          {hot.map(({ th, d, now }) => <a key={th.id} className="ix-li" onClick={() => nav.go("temas")}><b>{th.label}</b><small>{n1(now - d)}% das aulas lidas de {prevY} · {n1(now)}% em {lastY}</small></a>)}
          {!hot.length ? <p className="ix-empty">Ainda sem dois anos de programação para comparar.</p> : null}
        </Card>
      </div>
      <LegalNote />
    </div>
  );
}

/* ───────────── 2. Perfis de palestrantes (factual, sem nota/posição) ───────────── */
export function IntelKols({ ls, nav }: { ls: LS; nav: Nav }) {
  const cliente = useMe().me?.role === "cliente"; // planilha com nome de médico: só o dono (no cliente o nome fica só na tela)
  const I = useIntel(ls);
  const mo = useMore(ls.area), fam = useFam().fam;
  // abre em quem falou da linha da pessoa; "Todos os temas" fica a um toque
  useEffect(() => setTh(temaDaLinha(ls.area, fam)), [ls.area, fam?.id]);
  const owner = useMe().me?.role !== "cliente"; // contagem como ordem é só para a curadoria interna; cliente vê sempre A–Z
  const outros = useMemo(() => new Map(ls.people.map((p) => [p.id, nomesDe(p)])), [ls.people]);
  const [q, setQ] = useState(""), [uf, setUf] = useState(""), [th, setTh] = useState(() => temaDaLinha(ls.area, fam)), [rec, setRec] = useState(false), [ord, setOrd] = useState<"az" | "congs" | "talks">("az");
  const list = useMemo(() => {
    const key = (d: Doc) => !owner || ord === "az" ? 0 : (th ? d.themes.get(th) || 0 : 0) * 1e6 + (ord === "congs" ? d.congs.size * 1e3 + d.talks : ord === "talks" ? d.talks * 1e3 + d.congs.size : 0);
    // quem digita um nome quer aquela pessoa: se ela está fora do tema ou do estado escolhido, aparece mesmo assim
    const achou = buscar(I.docs, q, (d) => outros.get(d.id) || d.name), noFiltro = achou.filter((d) => (!uf || d.ufs.has(uf)) && (!th || d.themes.has(th)) && (!rec || d.congs.size >= RECURRENT));
    return [...(q.trim() && !noFiltro.length ? achou : noFiltro)]
      .sort((a, b) => key(b) - key(a) || a.name.localeCompare(b.name, "pt-BR"));
  }, [I.docs, outros, q, uf, th, rec, ord]);
  const sel = nav.sel && I.byId.has(nav.sel) ? nav.sel : list[0]?.id;
  const d = sel ? I.byId.get(sel) : undefined;
  const mine = d ? I.tagged.filter((x) => x.t.person_id === d.id) : [];
  const years = d ? [...new Set(mine.map(({ t }) => (t.c.start_date || "").slice(0, 4)))].sort() : [];
  const perYear = (y: string) => mine.filter(({ t }) => (t.c.start_date || "").startsWith(y)).length;
  const themesList = temasDaArea(ls.area);
  const ufsCom = Object.keys(UF_NAMES).filter((u) => I.docs.some((x) => x.ufs.has(u))).sort((a, b) => UF_NAMES[a].localeCompare(UF_NAMES[b], "pt-BR")); // só estado com congresso lido
  const byCong = [...new Map(mine.map(({ t }) => [t.congress_id, t.c])).values()].sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""));
  return (
    <div className="page fade-in lx-page-fill">
      <Head ls={ls} title="Palestrantes" sub={<><b {...(th && !q && !uf && !rec && th === temaDaLinha(ls.area, fam) ? carimbo("falou") : {})}>{fmtN(list.length)} {list.length === 1 ? "palestrante" : "palestrantes"}</b> {th ? <>já {list.length === 1 ? "falou" : "falaram"} de {themeById(ls.area).get(th)?.label.toLowerCase()} em congresso</> : <>em {new Set(ls.apps.map((a) => a.congress_id)).size} congressos</>}: onde, quando e em qual aula. De A a Z, sem avaliação.</>}
        right={cliente ? undefined : <Xls n={list.length} onClick={() => exportCsv(`Palestrantes · ${AREA_META[ls.area].label}`, ["Médico", "Congressos", "Palestras", "Mesas/moderações", "Temas em que palestrou", "Último congresso"], list.map((x) => [x.name, x.congs.size, x.talks, x.lead, [...x.themes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([id]) => themeById(ls.area).get(id)?.label).join(", "), x.last]), { linha: AREA_META[ls.area].label, fonte: "Programações oficiais dos congressos lidas pela Lonora", nota: "Contagem de participações públicas. Não é nota nem classificação de médico." })} />} />
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar médico" /></label>
        <div className="lx-filters">
          {owner ? <div className="seg"><button className={ord === "az" ? "on" : ""} onClick={() => setOrd("az")}>A–Z</button><button className={ord === "congs" ? "on" : ""} onClick={() => setOrd("congs")}>Nº de congressos</button><button className={ord === "talks" ? "on" : ""} onClick={() => setOrd("talks")}>Nº de aulas</button></div> : null}
          <div className="seg"><button className={!rec ? "on" : ""} onClick={() => setRec(false)}>Todos</button><button className={rec ? "on" : ""} onClick={() => setRec(true)}>Em {RECURRENT} ou mais congressos</button></div>
          <label className="lx-tema" title="Escolha o tema: a lista mostra quem falou dele, ou todos os temas"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M3 5.5h14M3 10h9M3 14.5h6" /><circle cx="15.5" cy="13.5" r="2.6" /><path d="m17.4 15.4 1.6 1.6" /></svg><span className="lx-tema-k">Tema</span><select value={th} onChange={(e) => setTh(e.target.value)} aria-label="Escolher o tema"><option value="">Todos os temas</option>{themesList.map((t) => <option key={t.id} value={t.id}>Falaram de {minus(t.label)}</option>)}</select><svg className="lx-tema-v" viewBox="0 0 12 12" aria-hidden="true"><path d="m3 4.5 3 3 3-3" /></svg></label>
          <select className="lx-select" value={uf} onChange={(e) => setUf(e.target.value)}><option value="">Congressos em todo o Brasil</option>{ufsCom.map((u) => <option key={u} value={u}>Congressos {emUF(u)}</option>)}</select>
        </div>
      </div>
      <div className="lx-md ix-md">
        <div className="lx-md-list">
          <div className="lx-md-scroll">
            {list.slice(0, mo.n).map((x) => (
              <button key={x.id} className={`lx-doc ${x.id === sel ? "on" : ""}`} onClick={() => nav.go("perfis", x.id)}>
                <span className="lx-doc-n">{x.name}<small>{facts(cnt(x.congs.size, "congresso", "congressos"), cnt(x.talks, "aula", "aulas"), cnt(x.lead, "mesa", "mesas"), th && x.themes.get(th) ? `${x.themes.get(th)} sobre o tema` : null)}</small></span>
              </button>
            ))}
            <MoreBtn total={list.length} m={mo} />
            {!list.length ? <div className="lx-empty">{ls.peopleReady ? "Esse filtro não encontra palestrante. Limpe a busca ou troque o tema." : "Carregando…"}</div> : null}
          </div>
        </div>
        <div className="lx-md-detail">
          {!d ? <div className="lx-empty">{ls.peopleReady ? "Escolha um médico." : "Carregando…"}</div> : (
            <div className="lx-md-scroll">
              <Capa pg="perfis" nome k={<>Participações públicas em {AREA_META[ls.area].label.toLowerCase()}</>} t={d.name}
                p={(() => { const al = ls.people.find((p) => p.id === d.id)?.aliases; return al?.length ? <p>Também citado como {al.join(", ")}</p> : null; })()}
                list={fatos({ k: "Esteve em", v: d.congs.size, u: d.congs.size === 1 ? "congresso" : "congressos", s: years.length > 1 ? `de ${years[0]} a ${years[years.length - 1]}` : years[0] ? `em ${years[0]}` : undefined }, { k: "Deu", v: d.talks, u: d.talks === 1 ? "aula" : "aulas", s: (() => { const t = [...d.themes.entries()].sort((a, b) => b[1] - a[1])[0]; return t ? `tema mais presente: ${themeById(ls.area).get(t[0])?.label.toLowerCase()}` : undefined; })() }, { k: "Conduziu", v: d.lead, u: d.lead === 1 ? "mesa" : "mesas", s: "como moderador, debatedor ou presidente" }, byCong[0] ? { k: "Última participação", v: (byCong[0].start_date || "").slice(0, 4), s: byCong[0].name.split(/\s[–—-]\s/)[0] } : null)} />
              <PersonFocus talks={I.talks.filter((t) => t.person_id === d.id)} />
              <PersonHospitals id={d.id} />
              <PersonWorks name={d.name} />
              <div className="ix-grid2">
                <div className="ix-box">
                  <div className="ix-box-h">Temas em que palestrou</div>
                  {[...d.themes.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => {
                    const t = themeById(ls.area).get(id)!;
                    return <div key={id} className="ix-row"><span>{t.label}</span><Bar v={n} max={Math.max(...d.themes.values())} /><b>{n}</b></div>;
                  })}
                  {!d.themes.size ? <p className="ix-empty">Os títulos lidos não citam um tema específico da área.</p> : null}
                </div>
                <div className="ix-box">
                  <div className="ix-box-h">Participações por ano</div>
                  {years.map((y) => <div key={y} className="ix-row"><span>{y}</span><Bar v={perYear(y)} max={Math.max(...years.map(perYear))} /><b>{perYear(y)}</b></div>)}
                </div>
              </div>
              <div className="ix-box">
                <div className="ix-box-h">Participações e fontes</div>
                {byCong.map((c) => {
                  const rows = mine.filter(({ t }) => t.congress_id === c.id).map(({ t }) => t);
                  const src = rows.find((t) => t.source_url)?.source_url || c.program_url || c.official_url;
                  return (
                    <div key={c.id} className="ix-li ix-li-row">
                      <div className="ix-click" role="link" tabIndex={0} onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}{src ? <> · <a className="ix-src" href={safeHref(src)} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}>fonte</a></> : null}</small></div>
                      <span className="ix-part">{rows.map((t) => <span key={t.id}>{tituloAula(t.talk, t.session) || "tema não informado na programação"}<small>{facts(roleLabel(t.role), dayLabel(t.day), t.start_time?.slice(0, 5))}</small></span>)}</span>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
      <LegalNote />
    </div>
  );
}

/* ───────────── 3. Temas ───────────── */
export function IntelThemes({ ls, nav }: { ls: LS; nav: Nav }) {
  const I = useIntel(ls);
  const themes = temasDaArea(ls.area);
  const [sel, setSel] = useState<string>("");
  const [yf, setYf] = useState<string>(""); // filtro de ano ("" = todos)
  useEffect(() => { const h = (e: Event) => { setSel((e as CustomEvent).detail); window.scrollTo({ top: 0, behavior: "smooth" }); }; document.addEventListener("ix-theme", h); return () => document.removeEventListener("ix-theme", h); }, []);
  const years = [...new Set(I.tagged.map(({ t }) => (t.c.start_date || "").slice(0, 4)).filter(Boolean))].sort();
  const YEARS = ["2022", "2023", "2024", "2025", "2026", "2027", "2028"];
  const inY = (d?: string | null) => !yf || (d || "").startsWith(yf);
  const pool = useMemo(() => I.dist.filter(({ t }) => inY(t.c.start_date)), [I.dist, yf]);
  const falas = useMemo(() => I.tagged.filter(({ t }) => t.talk && !isLead(t.role) && !naoAula(t.talk) && inY(t.c.start_date)), [I.tagged, yf]);
  const byYear = useMemo(() => {
    const tot = new Map<string, number>(), m = new Map<string, Map<string, number>>();
    for (const { t, th } of I.dist) {
      const y = (t.c.start_date || "").slice(0, 4); if (!y) continue;
      tot.set(y, (tot.get(y) || 0) + 1);
      for (const x of th) { const r = m.get(x) || new Map(); r.set(y, (r.get(y) || 0) + 1); m.set(x, r); }
    }
    return { tot, m };
  }, [I.dist]);
  const nCg = (y: string) => new Set(I.dist.filter(({ t }) => (t.c.start_date || "").startsWith(y)).map(({ t }) => t.congress_id)).size;
  const share = (id: string, y: string) => ((byYear.m.get(id)?.get(y) || 0) / (byYear.tot.get(y) || 1)) * 100;
  const total = (id: string) => [...(byYear.m.get(id)?.values() || [])].reduce((a, b) => a + b, 0);
  const solid = solidYears(years, (y) => byYear.tot.get(y) || 0);
  const lastY = yf || solid[solid.length - 1] || years[years.length - 1];
  const prevY = yf ? (solid.includes(String(+yf - 1)) ? String(+yf - 1) : "") : solid[solid.length - 2] || "";
  const yTot = [...byYear.tot.values()].reduce((a, b) => a + b, 0), periodo = yf ? `de ${yf}` : years.length > 1 ? `lidas de ${years[0]} a ${years[years.length - 1]}` : `de ${years[0] || ""}`; // sem ano escolhido, a conta é de todos os anos: uma medida só na tela inteira
  const ranked = themes.map((t) => ({ t, n: yf ? byYear.m.get(t.id)?.get(yf) || 0 : total(t.id), now: yf ? share(t.id, yf) : yTot ? (total(t.id) / yTot) * 100 : 0, delta: yf && prevY ? share(t.id, lastY) - share(t.id, prevY) : 0 })).sort((a, b) => b.n - a.n || b.now - a.now);
  const yTalks = yf ? byYear.tot.get(yf) || 0 : [...byYear.tot.values()].reduce((a, b) => a + b, 0);
  const yCongs = new Set(pool.map(({ t }) => t.congress_id).filter((x) => lidos(ls).has(x))).size;
  const minha = temaDaLinha(ls.area, useFam().fam), temMinha = ranked.some((x) => x.t.id === minha && x.n > 0);
  if (temMinha) ranked.sort((a, b) => Number(b.t.id === minha) - Number(a.t.id === minha)); // a linha da pessoa vem primeiro; o resto segue por quantidade
  const cur = sel || ranked[0]?.t.id;
  const curT = themes.find((t) => t.id === cur);
  const [allOw, setAllOw] = useState(false);
  const owners = useMemo(() => {
    const m = new Map<string, { id: string; name: string; n: number }>();
    for (const { t, th } of falas) if (th.includes(cur)) { const v = m.get(t.person_id) || { id: t.person_id, name: t.medico, n: 0 }; v.n++; m.set(t.person_id, v); }
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR")); // A–Z: nunca ranking de pessoa (LGPD art. 20; CFM 2.336)
  }, [falas, cur]);
  const congs = useMemo(() => {
    const m = new Map<string, { c: Congress; n: number; all: number }>();
    for (const { t, th } of pool) { const v = m.get(t.congress_id) || { c: t.c, n: 0, all: 0 }; v.all++; if (th.includes(cur)) v.n++; m.set(t.congress_id, v); }
    return [...m.values()].filter((x) => x.n).sort((a, b) => (b.c.start_date || "").localeCompare(a.c.start_date || "")).slice(0, 8);
  }, [pool, cur]);
  return (
    <div className="page fade-in">
      <Head ls={ls} title="Temas" sub={<>Do que a especialidade fala nos congressos, ano a ano, e quem fala.</>}
        right={<Xls n={ranked.length} onClick={() => exportCsv(`Temas · ${AREA_META[ls.area].label}`, ["Tema", "Aulas", ...years.map((y) => `% ${y}`)], ranked.map(({ t, n }) => [t.label, n, ...years.map((y) => share(t.id, y).toFixed(1))]), { linha: AREA_META[ls.area].label, fonte: "Programações oficiais dos congressos lidas pela Lonora", nota: "Percentual sobre as aulas lidas de cada ano. Mais programações lidas num ano não significam mais interesse pelo tema." })} />} />
      <div className="lx-bar"><div className="lx-filters"><div className="seg lx-years">
        <button className={!yf ? "on" : ""} onClick={() => setYf("")}>Todos os anos</button>
        {YEARS.map((y) => <button key={y} className={`${yf === y ? "on" : ""} ${byYear.tot.get(y) ? "" : "ix-dim"}`} onClick={() => setYf(y)} title={byYear.tot.get(y) ? `${byYear.tot.get(y)} aulas lidas` : "Ainda sem programação lida"}>{y}</button>)}
      </div></div></div>
      <p className="ix-note ix-yinfo">{yf ? (yTalks ? <>{yf}: {fmtN(yTalks)} aulas lidas{yCongs ? <>; {yCongs} {yCongs === 1 ? "congresso tem" : "congressos têm"} a programação lida</> : null}. {prevY ? `Variação comparada a ${prevY}, que tem ${fmtN(byYear.tot.get(prevY) || 0)} aulas lidas em ${nCg(prevY)} ${nCg(prevY) === 1 ? "programação" : "programações"}. A fatia muda também porque os congressos lidos não são os mesmos nos dois anos.` : "Sem ano anterior com base suficiente para comparar."}{!solid.includes(yf) ? <b className="ix-warn"> Base pequena: poucas programações de {yf} lidas até agora, use com cuidado.</b> : null}</> : <>Ainda não há programação lida de {yf}. Os temas aparecem assim que as grades forem publicadas.</>) : <>Todos os anos somados: {fmtN(yTalks)} aulas lidas; {yCongs} {yCongs === 1 ? "congresso tem" : "congressos têm"} a programação lida. Escolha um ano para ver só ele. O retrato é dos congressos já lidos, não de todos os que aconteceram.{yTalks < 300 ? <b className="ix-warn"> Base pequena: {fmtN(yTalks)} aulas lidas nesta área até agora. Use como primeira leitura.</b> : null}</>}</p>
      {(() => { const vis = ranked.filter((x) => x.n > 0), comBase = !!yf && !!prevY && nCg(lastY) >= 3 && nCg(prevY) >= 3, up = [...vis].filter((x) => comBase && x.delta > 0.5).sort((a, b) => b.delta - a.delta)[0], top = [...vis].sort((a, b) => b.now - a.now)[0]; return top ? <Capa pg="temas"
        t={yCongs < 3 || yTalks < 60 ? <>Primeira leitura: <b>{fmtN(yTalks)} {yTalks === 1 ? "aula" : "aulas"}</b> {periodo}. O assunto com mais aulas até aqui é <b className="r">{top.t.label.toLowerCase()}</b>, com {fmtN(top.n)}.</> : temMinha && top.t.id !== minha ? (() => { const m = vis.find((x) => x.t.id === minha)!, pos = [...vis].sort((a, b) => b.now - a.now).findIndex((x) => x.t.id === minha) + 1; return m.now > 0 ? <><b className="r">{m.t.label}</b> {/ e |s$/.test(m.t.label) ? "ocupam" : "ocupa"} <b>{n1(m.now)}% das aulas</b> {periodo}, o {pos}º tema mais presente{comBase && Math.abs(m.delta) >= 0.5 ? <>; eram {n1(m.now - m.delta)}% um ano antes</> : null}. À frente de todos: {top.t.label.toLowerCase()}, com {n1(top.now)}%.</> : <><b className="r">{m.t.label}</b> não {/ e |s$/.test(m.t.label) ? "aparecem" : "aparece"} nas programações lidas de {lastY}; {m.n === 1 ? "há uma aula" : `há ${fmtN(m.n)} aulas`} em outros anos.</>; })() : <><b className="r">{top.t.label}</b> é o tema mais presente: <b>{n1(top.now)}% das aulas</b> {periodo}.{up && up.t.id !== top.t.id ? <> Quem mais ganhou espaço foi <b className="a">{up.t.label.toLowerCase()}</b>, de {n1(up.now - up.delta)}% para {n1(up.now)}% em um ano.</> : up ? <> E é também o que mais ganhou espaço no ano.</> : null}</>}
        list={fatos({ k: yf ? `Lidas em ${yf}` : "Aulas lidas", v: yTalks, u: "aulas", s: "cada uma separada por assunto" }, { k: "Em quantos congressos", n: yf ? undefined : carimbo("lidos"), v: yCongs, u: yCongs === 1 ? "programação" : "programações", s: yf ? `de ${yf}` : years.length > 1 ? `de ${years[0]} a ${years[years.length - 1]}` : undefined }, { k: "Assuntos com aula", v: vis.length, u: vis.length === 1 ? "tema" : "temas", s: `de ${themes.length} acompanhados` })} /> : null; })()}
      <div className="ix-themes">
        {ranked.filter((x) => x.n > 0).map(({ t, n, now, delta }) => (
          <button key={t.id} className={`ix-th ${cur === t.id ? "on" : ""}`} style={{ ["--c" as any]: t.color }} onClick={() => { setSel(t.id); requestAnimationFrame(() => requestAnimationFrame(() => document.getElementById("ix-det")?.scrollIntoView({ behavior: "smooth", block: "start" }))); }}>
            <span className="ix-th-dot" /><span className="ix-th-l">{t.label}{t.id === minha ? <u>sua linha</u> : null}</span>
            <span className="ix-th-v"><b {...(t.id === minha && now > 0 && yf ? carimbo("fatia", yf) : {})}>{now >= 0.05 ? `${n1(now)}%` : now > 0 ? "<1%" : fmtN(n)}</b>{yf && prevY && nCg(yf) >= 3 && nCg(prevY) >= 3 && now > 0 && Math.abs(delta) >= 0.1 ? <em className={delta > 0.5 ? "up" : delta < -0.5 ? "down" : ""}>{delta > 0.5 ? "▲" : delta < -0.5 ? "▼" : "•"} {n1(Math.abs(delta))}</em> : null}</span>
            <small>{now > 0 ? `${fmtN(n)} de ${fmtN(yTalks)} aulas lidas${yf ? ` em ${yf}` : ""}, em ${yCongs} ${yCongs === 1 ? "programação" : "programações"}` : `aula${n === 1 ? "" : "s"} em outros anos`}</small>
          </button>
        ))}
      </div>
      {ranked.some((x) => !x.n) && ranked.some((x) => x.n) ? <p className="ix-note">Ainda sem aula lida{yf ? ` em ${yf}` : ""}: {ranked.filter((x) => !x.n).map((x) => x.t.label).join(", ")}. Entram assim que a programação for lida.</p> : null}
      <Guia chave={cur} mapa={[["Resumo", "Resumo"], ["Onde o tema", "Próximos congressos"], ["Em que estado", "Onde se fala"], ["O que está crescendo", "O que cresce"], ["Onde falta", "Onde falta"], ["Quem falou do tema", "Quem fala"], ["Congressos em que", "Congressos"], ["Aulas sobre", "Palestras"]].map(([a, b]) => [a, b] as [string, string])} />
      {/* escolheu um tema: a tela desce até a resposta dele e diz o que mudou; um toque volta para os temas (Thiago, 30/12: a resposta aparecia lá embaixo e a pessoa não via) */}
      {curT ? <div id="ix-det" className="ix-det"><span className="ix-det-dot" style={{ ["--c" as any]: curT.color }} /><span>Você está vendo <b>{curT.label}</b>{yf ? <> em {yf}</> : null}</span><button type="button" onClick={() => document.querySelector(".ix-themes")?.scrollIntoView({ behavior: "smooth", block: "center" })}>Trocar de tema ↑</button></div> : null}
      {curT ? <ThemeQA ls={ls} nav={nav} I={I} cur={cur} yf={yf} years={years} /> : null}
      {curT ? (
        <div className="ix-grid2">
          <div className="ix-box">
            <div className="ix-box-h">{curT.label} · fatia por ano</div>
            {/* mesmo gráfico de linha fina do resto da Lonora; clicar num ano filtra a tela */}
            <LineChart values={years.map((y) => share(cur, y))} labels={years.map(String)} fmt={(v) => `${n1(v)}%`} height={170} markers picked={yf && years.includes(yf) ? years.indexOf(yf) : undefined} onPick={(i) => setYf(years[i] === yf ? "" : years[i])} />
            <p className="ix-note">Os anos com poucas programações lidas pesam menos; o percentual corrige o volume.</p>
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Quem falou do tema{yf ? ` em ${yf}` : ""} · {fmtN(owners.length)} médico{owners.length === 1 ? "" : "s"}, A–Z</div>
            {(allOw ? owners : owners.slice(0, 12)).map((d) => <a key={d.id} className="ix-row ix-click" onClick={() => nav.go("perfis", d.id)}><span>{d.name}</span><small className="lo-dim">{d.n} {d.n === 1 ? "aula" : "aulas"}</small></a>)}
            {owners.length > 12 ? <button className="lo-more" onClick={() => setAllOw(!allOw)}>{allOw ? "Mostrar menos" : `Ver os ${owners.length} (A–Z)`}</button> : null}
            {!owners.length ? <p className="ix-empty">O tema ainda não tem aula lida{yf ? ` em ${yf}` : ""}. Veja outros anos.</p> : null}
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Congressos em que o tema apareceu{yf ? ` · ${yf}` : ""}</div>
            {congs.map(({ c, n, all }) => <a key={c.id} className="ix-row ix-click" onClick={() => nav.go("ficha", c.id)}><span>{c.name}</span><small className="lo-dim">{fmtN(n)} {n === 1 ? "aula" : "aulas"} do tema, de {fmtN(all)}</small></a>)}
            {!congs.length ? <p className="ix-empty">As programações lidas{yf ? ` de ${yf}` : ""} ainda não trazem o tema.</p> : null}
          </div>
          <div className="ix-box">
            <div className="ix-box-h">Aulas sobre o tema{yf ? ` · ${yf}` : " · mais recentes"}</div>
            {pool.filter((x) => x.th.includes(cur)).sort((a, b) => (b.t.c.start_date || "").localeCompare(a.t.c.start_date || "")).slice(0, 8).map(({ t }) => <div key={t.id} className="ix-li"><b>{t.talk}</b><small>{t.medico} · {t.c.name} · {(t.c.start_date || "").slice(0, 4)}</small></div>)}
          </div>
        </div>
      ) : null}
      <LegalNote />
    </div>
  );
}

/* ───────────── 4. Calendário estratégico (Gantt + mapa) ───────────── */
export function IntelCalendar({ ls, nav }: { ls: LS; nav: Nav }) {
  const live = ls.congresses.filter((c) => c.status !== "descartado" && c.start_date);
  const years = [...new Set(live.map((c) => c.start_date!.slice(0, 4)))].sort();
  const [year, setYear] = useState(String(new Date().getFullYear() + (new Date().getMonth() >= 10 ? 1 : 0)));
  const [uf, setUf] = useState("");
  const list = live.filter((c) => c.start_date!.startsWith(year) && (!uf || c.state === uf)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const doy = (d: string) => (Date.parse(d) - Date.parse(`${year}-01-01`)) / 864e5;
  const days = (Date.parse(`${+year + 1}-01-01`) - Date.parse(`${year}-01-01`)) / 864e5; // 365 ou 366
  const series = buildSeries(live);
  const predicted = series.filter((s) => s.predicted?.startsWith(year) && (!uf || s.last.state === uf));
  const conflicts = list.filter((a, i) => list.some((b, j) => j !== i && a.start_date! <= (b.end_date || b.start_date!) && b.start_date! <= (a.end_date || a.start_date!)));
  const ufVals = new Map<string, number>();
  for (const c of live.filter((c) => c.start_date!.startsWith(year))) if (c.state) ufVals.set(c.state, (ufVals.get(c.state) || 0) + 1);
  const today0 = today();
  return (
    <div className="page fade-in">
      <Head ls={ls} title="Calendário" sub={<>{list.length} congressos em {year}{uf ? ` · ${UF_NAMES[uf]}` : ""}{conflicts.length ? ` · ${conflicts.length} com datas sobrepostas` : " · nenhuma data se sobrepõe"}{predicted.length ? ` · ${predicted.length} ediç${predicted.length === 1 ? "ão prevista ainda não anunciada" : "ões previstas ainda não anunciadas"}` : ""}</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Calendário ${year} · ${AREA_META[ls.area].label}`, ["Congresso", "Início", "Fim", "Cidade", "UF", "Data sobreposta"], list.map((c) => [c.name, c.start_date, c.end_date, c.city, c.state, conflicts.includes(c) ? "sim" : ""]), { linha: AREA_META[ls.area].label, periodo: String(year), fonte: "Sites oficiais e agendas das sociedades médicas" })} />} />
      <div className="lx-bar"><div className="lx-filters"><div className="seg lx-years">{years.map((y) => <button key={y} className={year === y ? "on" : ""} onClick={() => setYear(y)}>{y}</button>)}</div>{uf ? <button className="ix-tag" onClick={() => setUf("")}>{UF_NAMES[uf]} ✕</button> : null}</div></div>
      <div className="ix-cal-wrap">
        <div className="ix-box ix-gantt">
          <div className="ix-g-head"><span />{MONTHS.map((m) => <span key={m}>{m}</span>)}</div>
          <div className="ix-g-body">
            {today0.startsWith(year) ? <i className="ix-g-today" style={{ left: `calc(var(--nw) + (100% - var(--nw)) * ${doy(today0) / days})` }} /> : null}
            {list.map((c) => {
              const s = doy(c.start_date!), e = doy(c.end_date || c.start_date!) + 1;
              const past = (c.end_date || c.start_date!) < today0;
              return (
                <div key={c.id} className="ix-g-row">
                  <a className="ix-g-name" onClick={() => nav.go("ficha", c.id)} title={c.name}>{c.name}<small>{facts(dateLabel(c.start_date, c.end_date), c.state)}</small></a>
                  <div className="ix-g-track"><span className={`ix-g-bar ${past ? "past" : ""} ${conflicts.includes(c) ? "clash" : ""}`} style={{ left: `${(s / days) * 100}%`, width: `max(6px, ${((e - s) / days) * 100}%)` }} /><em className="ix-g-d" style={(s / days) > 0.86 ? { right: `calc(${100 - (s / days) * 100}% + 8px)` } : { left: `calc(${(e / days) * 100}% + 12px)` }}>{dateLabel(c.start_date, c.end_date).replace(/ (19|20)\d\d$/, "")}</em></div>
                </div>
              );
            })}
            {predicted.map((s) => (
              <div key={s.id} className="ix-g-row pred">
                <span className="ix-g-name">{s.label}<small>previsto · {s.basis}</small></span>
                <div className="ix-g-track"><span className="ix-g-bar pred" style={{ left: `${(doy(s.predicted!) / days) * 100}%` }} /><em className="ix-g-d" style={doy(s.predicted!) / days > 0.8 ? { right: `calc(${100 - (doy(s.predicted!) / days) * 100}% + 10px)` } : { left: `calc(${(doy(s.predicted!) / days) * 100}% + 34px)` }}>por volta de {["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"][Number(s.predicted!.slice(5, 7)) - 1]}</em></div>
              </div>
            ))}
            {!list.length && !predicted.length ? <div className="lx-empty">A agenda de {year} ainda está sendo publicada.</div> : null}
          </div>
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Congressos por estado em {year}</div>
          <BrazilTiles values={ufVals} sel={uf} onPick={(u) => setUf(u === uf ? "" : u)} />
          <p className="ix-note">Clique num estado para filtrar. Barra azul = data anunciada · tracejado lilás = edição prevista · contorno laranja = mesma data de outro congresso.</p>
        </div>
      </div>
    </div>
  );
}

/* ───────────── 5. Ficha do congresso (1 página para decisão) ───────────── */
export function IntelSheet({ ls, nav, id }: { ls: LS; nav: Nav; id?: string }) {
  const I = useIntel(ls), client = useMe().me?.role === "cliente";
  const c = id ? ls.byId.get(id) : undefined;
  if (!c) return <div className="page"><div className="lx-empty">Escolha um congresso no calendário, nos perfis ou nos temas.</div></div>;
  const live = ls.congresses.filter((x) => x.status !== "descartado" && x.start_date);
  const editions = live.filter((x) => x.id === c.id || sameSeries(x, c)).sort((a, b) => a.start_date!.localeCompare(b.start_date!));
  const mine = I.tagged.filter((x) => x.t.congress_id === c.id);
  const docs = new Set(mine.map((x) => x.t.person_id));
  const recur = I.docs.filter((d) => docs.has(d.id) && d.congs.size >= RECURRENT);
  const days = c.start_date && c.end_date ? Math.round((Date.parse(c.end_date) - Date.parse(c.start_date)) / 864e5) + 1 : 1;
  const thCount = new Map<string, number>();
  for (const x of mine) for (const t of x.th) thCount.set(t, (thCount.get(t) || 0) + 1);
  const thList = [...thCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  const perEd = editions.map((e) => ({ e, n: I.talks.filter((t) => t.congress_id === e.id).length }));
  const files = ls.filesBy.get(c.id) || [], aguarda = (c.end_date || c.start_date || "") >= todayBR() ? "Aguardando programação" : "Programação em pesquisa";
  return (
    <div className="page fade-in ix-sheet">
      <div className="page-head">
        <div>
          <button className="lx-back" onClick={() => (history.length > 1 ? history.back() : nav.go("calendario"))}>‹ Voltar</button>
          <div className="lx-eyebrow" style={{ color: AREA_META[ls.area].c2 }}>Ficha do congresso · {dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</div>
          <h1>{c.name}</h1>
        </div>
        <div className="lx-actions no-print">
          {client ? null : <button className="lx-xls" onClick={() => window.print()}><span className="lx-kind" style={{ background: "#0b0b14" }}>PDF</span>Imprimir ficha</button>}
          {mine.length ? <button className="lx-xls" onClick={() => nav.go("programacoes", c.id)}>Ver programação</button> : null}
        </div>
      </div>
      <div className="ix-sheet-top">
        <div className="lx-kpis ix-kpis ix-box">{mine.length ? <><span><b>{mine.length}</b>atividades</span><span><b>{docs.size}</b>médicos</span></> : null}{recur.length ? <span><b>{recur.length}</b>médicos em {RECURRENT}+ congressos</span> : null}<span><b>{days}</b>dia{days > 1 ? "s" : ""}</span><span><b>{editions.length}</b>edições na base</span></div>
      </div>
      {!mine.length ? <p className="ix-note">{aguarda}{files.length ? ": o arquivo original já está em Programações" : ""}. Os números aparecem aqui assim que ela entrar.</p> : null}
      <div className="ix-grid2">
        <div className="ix-box">
          <div className="ix-box-h">Evolução por edição</div>
          {perEd.map(({ e, n }) => <a key={e.id} className={`ix-row ix-click ${e.id === c.id ? "cur" : ""}`} onClick={() => nav.go("ficha", e.id)}><span>{facts((e.start_date || "").slice(0, 4), e.city || e.state)}</span>{n ? <Bar v={n} max={Math.max(1, ...perEd.map((x) => x.n))} /> : <i />}<b className={n ? "" : "ix-ag"}>{n ? cnt(n, "atividade", "atividades") : (e.end_date || e.start_date || "") >= todayBR() ? "Aguardando programação" : "Em pesquisa"}</b></a>)}
          <p className="ix-note">Atividades da programação de cada edição.{perEd.some((x) => !x.n && (x.e.end_date || x.e.start_date || "") < todayBR()) ? " Em pesquisa: edição já realizada cuja programação a Lonora ainda procura." : ""}</p>
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Temas da grade</div>
          {thList.map(([id, n]) => { const t = themeById(ls.area).get(id)!; return <div key={id} className="ix-row"><span>{t.label}</span><Bar v={n} max={thList[0][1]} /><b>{n}</b></div>; })}
          {!thList.length ? <p className="ix-empty">{mine.length ? "Os títulos desta programação não citam um tema do dicionário." : aguarda}</p> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Palestrantes presentes em {RECURRENT}+ congressos da base</div>
          {recur.slice(0, 14).map((d) => <a key={d.id} className="ix-row ix-click ix-row2" onClick={() => nav.go("perfis", d.id)}><span>{d.name}</span><b>{d.congs.size} congressos</b></a>)}
          {!recur.length ? <p className="ix-empty">{mine.length ? `Nesta programação, ninguém esteve em ${RECURRENT} ou mais congressos da base.` : aguarda}</p> : null}
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Dados da edição</div>
          <div className="ix-li"><b>Local</b><small>{placeLabel(c)}{c.venue ? ` · ${c.venue}` : ""}</small></div>
          <div className="ix-li"><b>Site oficial</b><small>{c.official_url ? <a href={safeHref(c.official_url)} target="_blank" rel="noreferrer">{c.official_url.replace(/^https?:\/\/(www\.)?/, "").slice(0, 60)}</a> : "a confirmar"}</small></div>
          <div className="ix-li"><b>Programação</b><small>{files.length ? `${files.length} arquivo(s) original(is)` : c.program_url ? <a href={safeHref(c.program_url)} target="_blank" rel="noreferrer">link original</a> : aguarda}</small></div>
          <div className="ix-li"><b>Status</b><small>{c.status === "confirmado" ? "Verificado" : "A verificar"}</small></div>
        </div>
      </div>
      <LegalNote />
    </div>
  );
}

/* ───────────── 6. Pergunte (busca por regras, sem IA) ───────────── */
// nomes de estado por extenso (o mais longo primeiro: "mato grosso do sul" antes de "mato grosso")
/** Estados citados na pergunta. Sigla só conta em MAIÚSCULA ("PE", "SP") para não confundir com "pé", "se", "para". */
export const EXAMPLES: Record<string, { ph: string; list: string[] }> = {
  vascular: { ph: "Ex.: quem fala de aorta em São Paulo em 2026?", list: ["Quem fala de aorta?", "Quem palestrou sobre lipedema em São Paulo?", "Congressos em 2027 no Nordeste", "Aulas sobre doença venosa em 2025", "Aulas sobre pé diabético em São Paulo", "Aulas sobre inteligência artificial em 2026"] },
  urologia: { ph: "Ex.: quem fala de câncer de próstata em São Paulo em 2026?", list: ["Quem fala de câncer de próstata?", "Quem palestrou sobre cálculo urinário em Minas Gerais?", "Congressos em 2027 no Sudeste", "Aulas sobre cirurgia robótica em 2026", "Quem modera sessões de incontinência?"] },
  ortopedia: { ph: "Ex.: quem fala de joelho em São Paulo?", list: ["Quem fala de joelho?", "Aulas sobre ombro em 2026", "Congressos em 2027 no Sul", "Quem palestrou sobre menisco?", "Aulas sobre osteoporose em 2026"] },
  oncologia: { ph: "Ex.: quem fala de câncer de mama em 2026?", list: ["Quem fala de câncer de mama?", "Congressos em 2027 no Sudeste", "Aulas sobre radioterapia em 2026", "Quem palestrou sobre cuidados paliativos?"] },
  endocrinologia: { ph: "Ex.: quem fala de obesidade em 2026?", list: ["Quem fala de obesidade?", "Aulas sobre tireoide em 2026", "Congressos em 2027 no Sul", "Quem palestrou sobre osteoporose?"] },
  hematologia: { ph: "Ex.: quem fala de linfoma?", list: ["Quem fala de linfoma?", "Aulas sobre trombose", "Congressos em 2027 no Sudeste", "Quem palestrou sobre mieloma?"] },
  cardiologia: { ph: "Ex.: quem fala de insuficiência cardíaca em São Paulo em 2026?", list: ["Quem fala de insuficiência cardíaca?", "Quem palestrou sobre fibrilação atrial no Rio de Janeiro?", "Congressos em 2027 no Sul", "Aulas sobre TAVI em 2025", "Quem modera sessões de hipertensão?", "Aulas sobre inteligência artificial em 2026"] },
};
/* ───────────── 3b. Perguntas estratégicas do tema (regras e contagem, sem IA, sem pessoas nomeadas) ───────────── */
const STOP = new Set(("a o as os um uma uns umas de da do das dos em no na nos nas por para pra com sem sob sobre entre ate até e ou que qual quais quando como onde porque por que se nao não mais menos muito muita seu sua seus suas este esta isso isto esse essa aquele ao aos à às pelo pela pelos pelas ser ter vs versus x " +
  "the of and for in on with to an a is are from by at as or vs " +
  "tratamento tratamentos doenca doença doencas doenças paciente pacientes abordagem abordagens manejo atualizacao atualização atualizacoes novidades nova novo novas novos caso casos clinico clínico clinica clínica clinicos " +
  "discussao discussão debate mesa redonda aula conferencia conferência palestra sessao sessão parte bloco modulo módulo tema temas livre livres apresentacao apresentação perguntas respostas encerramento abertura intervalo " +
  "dicas truques tips tricks experiencia experiência resultados resultado papel uso indicacao indicação indicacoes indicações quando devo fazer evidencias evidências atual atuais pratica prática visao visão importancia importância desafio desafios " +
  "cirurgia cirurgico cirúrgico vascular vasculares endovascular tecnica técnica tecnicas técnicas brasil experiencia minha nossa nosso " +
  "cardiologia cardiologico cardiológico cardiaca cardíaca cardiaco cardíaco cardiacas cardíacas cardiovascular cardiovasculares coracao coração clinicas clínicas " +
  "faco faço faz fazemos fazer usar uso usamos utilizar escolher escolha tratar indicar " +
  "simposio simpósio simposios simpósios pode podem podemos devemos deve devo vamos sabemos sabe saber fazer feito hora agora sessao sessão " +
  "estudo estudos existe existem impacto impactos sera será ainda hoje futuro presente vida mundo real sempre nunca pos pós pre pré grande grandes pequeno pequenos alto baixo " +
  "complexa complexas complexo complexos simples dificil difícil dificeis difíceis desafiador desafiadores avancado avançado avancada avançada correlato correlatos correlata revisao revisão revisoes revisões literatura sistematica sistemática melhor melhores principais principal " +
  "apos são sao caso case como after before when what how why does should new role using use based veia veias arteria arterias artéria artérias " +
  "presidente moderador moderadores debatedor debatedores coordenador coordenadores palestrante palestrantes secretario secretário chapter charpter convidado convidados comentarios comentários sessao sessão").split(/\s+/).map((w) => strip(w)));
function terms(title: string): string[] {
  const words = (title || "").replace(/[“”"'’()\[\]:;,.!?/\\|–—-]+/g, " ").split(/\s+/).filter(Boolean);
  const toks = words.map((w) => ({ raw: w, n: strip(w) })).filter((w) => w.n.length >= 3 || /^[A-Z]{2,6}$/.test(w.raw));
  const out = new Set<string>();
  const keep = toks.map((w) => !STOP.has(w.n) && !/^\d+$/.test(w.n));
  toks.forEach((w, i) => { if (keep[i]) out.add(w.n); if (i && keep[i] && keep[i - 1]) out.add(`${toks[i - 1].n} ${w.n}`); });
  return [...out];
}
const FORMAT = (role: string, talk: string) => /debat/.test(role) ? "Debate" : /moder|coorden|presid|secret/.test(role) ? "Mesa / moderação" : /\bcaso/.test(strip(talk)) ? "Caso clínico" : "Palestra";
const BIG = (s: string) => ["Nacional", "Internacional"].includes(s) ? "Nacional e internacional" : "Regional e estadual";

function Q({ q, base, wide, tall, children }: { q: string; base?: string; wide?: boolean; tall?: boolean; children: React.ReactNode }) {
  return (
    <section className={`ix-q ${wide ? "wide" : ""} ${tall ? "tall" : ""}`}>
      <div className="ix-q-h"><span>{q}</span>{base ? <em>{base}</em> : null}</div>
      {children}
    </section>
  );
}

export function ThemeQA({ ls, nav, I, cur, yf, years }: { ls: LS; nav: Nav; I: ReturnType<typeof useIntel>; cur: string; yf: string; years: string[] }) {
  const area = ls.area;
  const T = temaPorId(area);
  const th = T.get(cur)!;
  const color = `color-mix(in srgb, ${th.color} 74%, #0A1733)`;
  const minhaQA = temaDaLinha(area, useFam().fam);
  const talksOnly = I.dist;
  const nCong = (y: string) => new Set(talksOnly.filter(({ t }) => (t.c.start_date || "").startsWith(y)).map(({ t }) => t.congress_id)).size;
  const yTot = (y: string) => talksOnly.filter(({ t }) => (t.c.start_date || "").startsWith(y)).length;
  const solid = solidYears(years, yTot);
  const Y = yf || solid[solid.length - 1] || years[years.length - 1] || "";
  const P = yf ? (solid.includes(String(+yf - 1)) ? String(+yf - 1) : "") : solid[solid.length - 2] || "";
  const inScope = (d?: string | null) => !yf || (d || "").startsWith(yf);
  const scoped = talksOnly.filter(({ t }) => inScope(t.c.start_date));
  const mineAll = I.tagged.filter(({ t, th: x }) => x.includes(cur) && inScope(t.c.start_date)); // inclui mesas (para formato e vozes)
  const mine = scoped.filter(({ th: x }) => x.includes(cur));
  const shareOf = (list: typeof scoped) => (list.length ? (list.filter(({ th: x }) => x.includes(cur)).length / list.length) * 100 : 0);
  const yearList = (y: string) => talksOnly.filter(({ t }) => (t.c.start_date || "").startsWith(y));
  const sY = Y ? shareOf(yearList(Y)) : 0, sP = P ? shareOf(yearList(P)) : 0;

  // 2. presença nos congressos
  const congAll = new Map<string, Congress>(); for (const { t } of scoped) if (lidos(ls).has(t.congress_id)) congAll.set(t.congress_id, t.c);
  const congWith = new Set(mine.map(({ t }) => t.congress_id).filter((x) => congAll.has(x)));
  // 3. força por estado
  const porUf = new Map<string, Set<string>>(); for (const c of congAll.values()) if (c.state) porUf.set(c.state, (porUf.get(c.state) || new Set<string>()).add(c.id));
  const tresNo = (u: string) => (porUf.get(u)?.size || 0) >= 3;
  const ufTot = new Map<string, number>(), ufTh = new Map<string, number>();
  for (const { t, th: x } of scoped) { const u = t.c.state; if (!u) continue; ufTot.set(u, (ufTot.get(u) || 0) + 1); if (x.includes(cur)) ufTh.set(u, (ufTh.get(u) || 0) + 1); }
  // um congresso não é um estado (era "85,5% das aulas de Pernambuco" com um simpósio só): precisa de 3 programações lidas ali
  const ufShare = new Map([...ufTot].filter(([u, n]) => n >= 15 && tresNo(u)).map(([u, n]) => [u, arred(((ufTh.get(u) || 0) / n) * 100, 1)]));
  const national = shareOf(scoped);
  const ufSorted = [...ufShare].sort((a, b) => b[1] - a[1]);
  const REG: Record<string, string> = { SP: "Sudeste", RJ: "Sudeste", MG: "Sudeste", ES: "Sudeste", PR: "Sul", SC: "Sul", RS: "Sul", GO: "Centro-Oeste", DF: "Centro-Oeste", MT: "Centro-Oeste", MS: "Centro-Oeste" };
  const regOf = (u: string) => REG[u] || (["AM", "PA", "AC", "RO", "RR", "AP", "TO"].includes(u) ? "Norte" : "Nordeste");
  const regTot = new Map<string, [number, number]>();
  for (const [u, n] of ufTot) { const r = regOf(u); const v = regTot.get(r) || [0, 0]; v[0] += n; v[1] += ufTh.get(u) || 0; regTot.set(r, v); }
  const regCg = new Map<string, number>(); for (const [u, s] of porUf) regCg.set(regOf(u), (regCg.get(regOf(u)) || 0) + s.size);
  const topReg = [...regTot].filter(([r, v]) => v[0] >= 20 && (regCg.get(r) || 0) >= 3).map(([r, v]) => [r, (v[1] / v[0]) * 100] as const).sort((a, b) => b[1] - a[1])[0];
  // 4. nacional × regional
  const scopeShare = (big: string) => shareOf(scoped.filter(({ t }) => BIG(t.c.scope || "Regional") === big));
  const scopeBase = (big: string) => scoped.filter(({ t }) => BIG(t.c.scope || "Regional") === big).length;
  const sNat = scopeShare("Nacional e internacional"), sReg = scopeShare("Regional e estadual");
  // 5. assuntos surgindo (termos do ano Y × anos anteriores)
  const emerging = useMemo(() => {
    if (!Y) return { rows: [] as { term: string; now: number; before: number; nNow: number; nBefore: number; isNew: boolean; congs: number }[], baseNow: 0, baseBefore: 0 };
    const now = talksOnly.filter(({ t, th: x }) => x.includes(cur) && (t.c.start_date || "").startsWith(Y));
    const before = talksOnly.filter(({ t, th: x }) => x.includes(cur) && (t.c.start_date || "") < Y);
    // cada aula conta uma vez (vários palestrantes na mesma fala repetiriam o título)
    const uniq = (l: typeof now) => [...new Map(l.map((x) => [`${x.t.congress_id}|${strip(x.t.talk)}`, x])).values()];
    const count = (l: typeof now) => { const m = new Map<string, number>(), cg = new Map<string, Set<string>>(); for (const { t } of l) for (const w of terms(t.talk)) { m.set(w, (m.get(w) || 0) + 1); const g = cg.get(w) || new Set(); g.add(t.congress_id); cg.set(w, g); } return { m, cg }; };
    const nowU = uniq(now), beforeU = uniq(before);
    const { m: cn, cg: cgn } = count(nowU), { m: cb } = count(beforeU);
    const pretty = new Map<string, string>();
    for (const { t } of now) { const ws = (t.talk || "").replace(/[“”"'’()\[\]:;,.!?/\\|–—-]+/g, " ").split(/\s+/); ws.forEach((w, i) => { const n = strip(w); if (!pretty.has(n)) pretty.set(n, w); if (i) { const b = `${strip(ws[i - 1])} ${n}`; if (!pretty.has(b)) pretty.set(b, `${ws[i - 1]} ${w}`); } }); }
    // termo precisa aparecer em 2+ congressos diferentes (não é jargão de um evento só)
    // palavras do próprio nome do tema não contam como "assunto novo" (ex.: venosa, varizes)
    const own = strip(th.label).split(/\s+/).filter((x) => x.length >= 4).map((x) => x.slice(0, 5));
    const isOwn = (w: string) => w.split(" ").every((x) => own.some((o) => x.startsWith(o))) || (w.length <= 3 && th.re.test(w)); // "IC" é o próprio tema
    // base mínima: com poucas aulas, um termo "cresce" por acaso — sem base, não há destaque
    if (nowU.length < 30 || beforeU.length < 30) return { rows: [], baseNow: nowU.length, baseBefore: beforeU.length };
    const rows = [...cn].filter(([w, n]) => n >= 4 && (cgn.get(w)?.size || 0) >= 3 && !isOwn(w)).map(([w, n]) => {
      const nb = cb.get(w) || 0;
      return { term: pretty.get(w) || w, now: (n / nowU.length) * 100, before: beforeU.length ? (nb / beforeU.length) * 100 : 0, nNow: n, nBefore: nb, isNew: nb === 0, congs: cgn.get(w)!.size };
    }).filter((r) => { // só assunto com nome próprio (duas palavras ou sigla: "risco" sozinho não diz nada) e que cresceu além do acaso, com 99% de confiança
      if (!/\s/.test(r.term) && !/^[A-Z][A-Z0-9-]{1,6}$/.test(r.term)) return false;
      const a = r.nNow / nowU.length, b = r.nBefore / beforeU.length, m = (r.nNow + r.nBefore) / (nowU.length + beforeU.length);
      return a > b && a - b >= 2.58 * Math.sqrt(m * (1 - m) * (1 / nowU.length + 1 / beforeU.length)); })
      // bigrama vence a palavra solta quando dizem o mesmo
      .sort((a, b) => (b.now - b.before) - (a.now - a.before) || b.nNow - a.nNow);
    const out: typeof rows = [];
    for (const r of rows) { const k = strip(r.term); if (out.some((o) => strip(o.term).includes(k) || k.includes(strip(o.term)))) continue; out.push(r); if (out.length >= 8) break; }
    return { rows: out, baseNow: nowU.length, baseBefore: beforeU.length };
  }, [talksOnly, cur, Y]);
  // 6. formato
  const fmt = new Map<string, number>(); for (const { t } of mineAll) { const f = FORMAT(t.role, t.talk); fmt.set(f, (fmt.get(f) || 0) + 1); }
  const fmtList = ["Palestra", "Caso clínico", "Debate", "Mesa / moderação"].map((f) => [f, fmt.get(f) || 0] as const);
  const debateShare = mineAll.length ? (((fmt.get("Debate") || 0) + (fmt.get("Caso clínico") || 0)) / mineAll.length) * 100 : 0;
  // 7. temas que andam juntos (mesma sessão)
  const co = useMemo(() => {
    const sess = new Map<string, Set<string>>();
    for (const { t, th: x } of I.tagged) { if (!inScope(t.c.start_date)) continue; const k = `${t.congress_id}|${t.session || t.talk}`; const s = sess.get(k) || new Set(); x.forEach((y) => s.add(y)); sess.set(k, s); }
    const m = new Map<string, number>(); let withCur = 0;
    for (const s of sess.values()) if (s.has(cur)) { withCur++; for (const y of s) if (y !== cur) m.set(y, (m.get(y) || 0) + 1); }
    return { list: [...m].sort((a, b) => b[1] - a[1]).slice(0, 5), withCur };
  }, [I.tagged, cur, yf]);
  // 8. vozes (agregado, sem nomes)
  const mineP = mineAll.filter(({ t }) => t.talk && !isLead(t.role) && !naoAula(t.talk));
  const perP = new Map<string, number>(); for (const { t } of mineP) perP.set(t.person_id, (perP.get(t.person_id) || 0) + 1);
  const voices = perP.size;
  const top5 = [...perP.values()].sort((a, b) => b - a).slice(0, 5).reduce((a, b) => a + b, 0);
  const conc = mineP.length ? arred((top5 / mineP.length) * 100, 1) : 0;
  // 9. onde o tema deve estar no próximo ano
  const ahead = useMemo(() => {
    const t0 = today(), lim = new Date(Date.parse(t0) + 456 * 864e5).toISOString().slice(0, 10); // próximos 15 meses
    const talkBy = new Map<string, { all: number; th: number }>();
    for (const { t, th: x } of talksOnly) { const v = talkBy.get(t.congress_id) || { all: 0, th: 0 }; v.all++; if (x.includes(cur)) v.th++; talkBy.set(t.congress_id, v); }
    const desde = (d: string) => new Date(Date.parse(d) - (ANOS_BASE * 365 + 30) * 864e5).toISOString().slice(0, 10); // a mesma régua da página Congressos
    const out: { name: string; date: string; id?: string; when: string; how: string; share: number }[] = [];
    for (const s of buildSeries(ls.congresses)) {
      const fut = s.editions.find((e) => (e.start_date || "") > t0 && (e.start_date || "") <= lim); // só o que ainda vai começar
      const past = s.editions.filter((e) => (e.start_date || "") < t0 && (e.start_date || "") >= desde(fut?.start_date || s.predicted || t0) && (talkBy.get(e.id)?.all || 0) >= 20).sort((a, b) => (b.start_date || "").localeCompare(a.start_date || ""))[0];
      const own = fut ? talkBy.get(fut.id) : undefined;
      if (fut && own?.all) { if (own.th) out.push({ name: fut.name, id: fut.id, date: fut.start_date || "", when: dateLabel(fut.start_date, fut.end_date), how: `a grade já publicada tem ${own.th} aula${own.th === 1 ? "" : "s"} sobre o tema`, share: (own.th / own.all) * 100 + 100 }); continue; }
      if (!past) continue;
      const p = talkBy.get(past.id)!; if (!p.th) continue;
      const sh = (p.th / p.all) * 100;
      if (fut) out.push({ name: fut.name, id: fut.id, date: fut.start_date || "", when: dateLabel(fut.start_date, fut.end_date), how: `já teve o tema em ${(past.start_date || "").slice(0, 4)}; a Lonora aguarda a programação nova`, share: sh });
      else if (s.predicted && s.predicted <= lim) out.push({ name: s.label, date: s.predicted, when: `previsto · ${s.predicted.slice(0, 7).split("-").reverse().join("/")}`, how: `já teve o tema em ${(past.start_date || "").slice(0, 4)}; a Lonora aguarda a programação nova`, share: sh });
    }
    return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, 8); // por data: a Lonora não aponta congresso
  }, [ls.congresses, talksOnly, cur]);
  // 10. espaço vazio
  const gapsUf = ufSorted.filter(([, v]) => v < national / 2).map(([u]) => u);
  const gapsCong = [...congAll.values()].filter((c) => !congWith.has(c.id) && (scoped.filter(({ t }) => t.congress_id === c.id).length >= 15));

  const pts = pontos;
  const baseN = (n: number) => `base: ${fmtN(n)} aula${n === 1 ? "" : "s"}`;
  // onde o tema é mais DEBATIDO (debate + caso clínico) por estado
  const ufDeb = new Map<string, [number, number]>();
  for (const { t } of mineAll) { const u = t.c.state; if (!u) continue; const f = FORMAT(t.role, t.talk); const v = ufDeb.get(u) || [0, 0]; v[0]++; if (f === "Debate" || f === "Caso clínico") v[1]++; ufDeb.set(u, v); }
  const debUf = [...ufDeb].filter(([u, v]) => v[0] >= 10 && tresNo(u)).map(([u, v]) => [u, arred((v[1] / v[0]) * 100, 1)] as const).sort((a, b) => b[1] - a[1])[0];
  const mostTalksUf = [...ufTh].sort((a, b) => b[1] - a[1])[0];
  const fmtTop = [...fmtList].sort((a, b) => b[1] - a[1])[0];
  const pctOf = (n: number) => (mineAll.length ? arred((n / mineAll.length) * 100, 1) : 0);
  const tn = th.label, when = yf ? ` em ${yf}` : "";
  const N = ({ children }: { children: React.ReactNode }) => <b style={{ color }}>{children}</b>;
  if (!scoped.length) return null;
  return (
    <div className="ix-qa">
      <div className="ix-qa-top"><span>Perguntas estratégicas sobre</span><span className="ix-chip ix-chip-lg" style={{ ["--c" as any]: color }}>{tn}</span><span>{yf ? `em ${yf}` : "· todos os anos"}</span></div>
      <div className="ix-qgrid">
        <Q q={`Resumo: ${tn}${when}`} base={baseN(scoped.length)} wide>
          <p className="ix-sum">
            O tema <N>{tn}</N>{when || (years.length > 1 ? ` , de ${years[0]} a ${years[years.length - 1]},`.replace(" ,", ",") : "")} ocupou <b>{n1(national)}%</b> das aulas{P && Y && nCong(Y) >= 3 && nCong(P) >= 3 ? <> (de <b>{n1(sP)}%</b> das aulas lidas de {P} para <b>{n1(sY)}%</b> em {Y}; os congressos lidos mudam de um ano para o outro)</> : null}{congWith.size ? <>, esteve em <b>{congWith.size} de <span {...(yf ? {} : carimbo("lidos"))} style={{ fontStyle: "normal" }}>{congAll.size}</span></b> congressos com programação lida</> : null}
            {topReg ? <>, é mais falado no <b>{topReg[0]}</b> ({n1(topReg[1])}% das aulas da região)</> : null}, teve <b>{voices}</b> palestrante{voices === 1 ? "" : "s"} diferente{voices === 1 ? "" : "s"}
            {emerging.rows[0] ? <> e o assunto que mais cresceu dentro dele foi <b>{emerging.rows[0].term}</b></> : null}.
          </p>
        </Q>
        <Q q="Onde o tema já apareceu, e quando o congresso volta" base="edições futuras e previstas" wide>
          {ahead.length ? <p className="ix-ans">O próximo da agenda que já teve <N>{tn}</N> é <b>{ahead[0].name}</b> ({ahead[0].when}): <Tm>{ahead[0].how}</Tm>.</p> : null}
          {ahead.map((a) => <a key={a.name + a.date} className="ix-li ix-li-row" onClick={() => a.id && nav.go("ficha", a.id)}><span><b>{a.name}</b><small>{a.when}</small></span><span className="ix-mini"><Tm>{a.how}</Tm></span></a>)}
          {!ahead.length ? <p className="ix-empty">As marcas que já falaram do tema ainda não anunciaram a próxima edição.</p> : null}
        </Q>
        <Q q={`Em que estado mais se fala de ${tn}?`} base="estados com 3 ou mais programações lidas" tall>
          {ufSorted.length ? <p className="ix-ans"><N>{tn}</N> é mais falado <b>{ufSorted.filter(([, v]) => v === ufSorted[0][1]).map(([u]) => emUF(u)).join(" e ")}</b>: {n1(ufSorted[0][1])}% das aulas {ufSorted.filter(([, v]) => v === ufSorted[0][1]).length > 1 ? "de cada estado" : "do estado"} são sobre o tema{when}.</p> : <p className="ix-ans">Ainda são poucas programações lidas por estado para comparar um com o outro.</p>}
          <BrazilTiles values={ufShare} fmt={(n) => `${n1(n)}%`} />
          <p className="ix-note">Cada número = quanto das aulas do estado foi sobre {tn}. Média geral: {n1(national)}%.{mostTalksUf ? ` Em quantidade, o maior número foi ${emUF(mostTalksUf[0])}: ${mostTalksUf[1]} ${mostTalksUf[1] === 1 ? "aula" : "aulas"} do tema.` : ""}</p>
        </Q>
        {congWith.size ? <Q q={`Em quantos congressos ${tn} aparece?`} base={`base: ${congAll.size} congressos`}>
          <p className="ix-ans"><N>{tn}</N> esteve na grade de <b>{congWith.size} de {congAll.size}</b> congressos{when} (<b>{parte(congWith.size / Math.max(1, congAll.size))}</b>).</p>
          <p className="ix-note">{congWith.size / Math.max(1, congAll.size) >= 0.7 ? "Assunto central: aparece em quase todo congresso." : congWith.size / Math.max(1, congAll.size) >= 0.4 ? "Presença média: aparece em boa parte dos congressos." : "Tema de nicho: concentrado em poucos congressos."}</p>
        </Q> : null}
        <Q q={`${tn} já chegou aos congressos regionais?`} base={`${fmtN(scopeBase("Nacional e internacional"))} aulas nacionais · ${fmtN(scopeBase("Regional e estadual"))} regionais`}>
          <p className="ix-ans">{!scopeBase("Regional e estadual") || !scopeBase("Nacional e internacional") ? "Falta base de um dos lados para comparar." : !sNat && sReg ? <>Até aqui, só neles. <N>{tn}</N> é {n1(sReg)}% das aulas nos regionais e ainda não apareceu nas programações nacionais lidas.</> : sReg >= sNat * 0.8 ? <>Sim. <N>{tn}</N> é {n1(sReg)}% das aulas nos regionais e {n1(sNat)}% nos nacionais: assunto já espalhado.</> : sReg < 0.5 ? <>Ainda não. <N>{tn}</N> é {n1(sNat)}% das aulas nos nacionais e ainda não aparece nas programações regionais lidas.</> : <>Está chegando. <N>{tn}</N> é {n1(sNat)}% das aulas nos nacionais e {n1(sReg)}% nos regionais.</>}</p>
          <div className="ix-row"><span>Nacionais e internacionais</span><Bar v={sNat} max={Math.max(sNat, sReg, 1)} /><b>{n1(sNat)}%</b></div>
          <div className="ix-row"><span>Regionais e estaduais</span><Bar v={sReg} max={Math.max(sNat, sReg, 1)} /><b>{n1(sReg)}%</b></div>
        </Q>
        {emerging.rows.length ? <Q q={`O que está crescendo dentro de ${tn}${Y ? ` em ${Y}` : ""}?`} base={`${fmtN(emerging.baseNow)} aulas de ${Y} × ${fmtN(emerging.baseBefore)} anteriores`} wide>
          {emerging.rows.length ? <p className="ix-ans">Dentro de <N>{tn}</N>, o assunto que mais cresceu em {Y} foi <b>{emerging.rows[0].term}</b>{emerging.rows[1] ? <>, seguido de <b>{emerging.rows[1].term}</b></> : null}.</p> : null}
          {emerging.rows.length ? (
            <div className="ix-terms">
              {emerging.rows.map((r) => (
                <div key={r.term} className="ix-term"><b>{r.term}</b>{r.isNew ? <em className="new">novo em {Y}</em> : <em>{n1(r.before)}% → {n1(r.now)}%</em>}<small>{r.nNow} aula{r.nNow === 1 ? "" : "s"} em {r.congs} congressos</small></div>
              ))}
            </div>
          ) : null}
          <p className="ix-note">Palavras dos títulos das aulas sobre {tn} que ganharam espaço em relação aos anos anteriores.</p>
        </Q> : null}
        <Q q={`Como ${tn} é apresentado nos congressos?`} base={`base: ${fmtN(mineAll.length)} participações, contando mesa e moderação`}>
          <p className="ix-ans"><N>{tn}</N> aparece mais como <b>{fmtTop[0].toLowerCase()}</b> ({n1(pctOf(fmtTop[1]))}%).{debUf ? <> Onde mais se debate o tema: <b>{emUF(debUf[0])}</b> ({n1(debUf[1])}% em debate e caso clínico).</> : null}</p>
          {fmtList.map(([f, n]) => <div key={f} className="ix-row"><span>{f}</span><Bar v={n} max={Math.max(1, ...fmtList.map((x) => x[1]))} /><b>{n1(pctOf(n))}%</b></div>)}
          <p className="ix-note">{n1(debateShare)}% das participações do tema são debate ou caso clínico. O formato descreve a programação; não mede consenso científico.</p>
        </Q>
        <Q q={`Com quais temas ${tn} aparece junto?`} base={`${co.withCur} sessões sobre o tema`}>
          {co.list.length ? <p className="ix-ans"><N>{tn}</N> divide sessão principalmente com <b>{T.get(co.list[0][0])!.label}</b> ({parte(co.list[0][1] / Math.max(1, co.withCur))} das sessões).</p> : null}
          {co.list.map(([id, n]) => { const t = T.get(id)!; return <a key={id} className="ix-row ix-click" onClick={() => document.dispatchEvent(new CustomEvent("ix-theme", { detail: id }))}><span>{t.label}</span><Bar v={n} max={co.list[0][1]} /><b>{parte(n / Math.max(1, co.withCur))}</b></a>; })}
          {!co.list.length ? <p className="ix-empty">Sem sessões em comum com outros temas.</p> : <p className="ix-note">Percentual das sessões sobre {tn} que também falam do outro tema. Clique para abrir.</p>}
        </Q>
        <Q q={`Quantas pessoas falam de ${tn}?`} base={`base: ${fmtN(mineAll.length)} participações, contando mesa e moderação`}>
          <p className="ix-ans"><b {...(!yf && cur === minhaQA ? carimbo("falou") : {})}>{voices}</b> palestrantes diferentes falaram de <N>{tn}</N>{when}; {conc >= 40 ? <>o tema está <b>concentrado</b>: 5 pessoas fazem {n1(conc)}% das falas.</> : <>o tema está <b>pulverizado</b>: 5 pessoas fazem só {n1(conc)}% das falas.</>}</p>
          <div className="ix-trio"><span><b>{voices}</b>palestrantes diferentes</span><span><b>{n1(conc)}%</b>das falas são das 5 pessoas que mais participaram</span></div>
          <p className="ix-note">Os nomes, de A a Z, estão em “Quem falou do tema”, nesta mesma página.</p>
        </Q>
        <Q q={`Onde falta ${tn}?`} base={`média dos estados: ${n1(national)}%`}>
          <p className="ix-ans">{gapsUf.length ? <>{gapsUf.some((u) => !ufShare.get(u)) ? <>Nas programações lidas, <N>{tn}</N> ainda não aparece <b>{gapsUf.filter((u) => !ufShare.get(u)).slice(0, 3).map((u) => emUF(u)).join(", ").replace(/, ([^,]*)$/, " e $1")}</b>. </> : null}{gapsUf.some((u) => ufShare.get(u)) ? <>Está abaixo da média <b>{gapsUf.filter((u) => ufShare.get(u)).slice(0, 3).map((u) => `${emUF(u)} (${n1(ufShare.get(u)!)}%)`).join(", ")}</b>.</> : null}</> : <><N>{tn}</N> está bem distribuído entre os estados.</>}</p>
          <div className="ix-stack">
            <div><div className="ix-sub">Congressos com grade lida e sem {tn}</div>{gapsCong.slice(0, 6).map((c) => <a key={c.id} className="ix-li" onClick={() => nav.go("ficha", c.id)}><b>{c.name}</b><small>{dateLabel(c.start_date, c.end_date)} · {placeLabel(c)}</small></a>)}{!gapsCong.length ? <p className="ix-empty">Todos os congressos com grade lida abordaram o tema.</p> : null}</div>
          </div>
        </Q>
      </div>
    </div>
  );
}
