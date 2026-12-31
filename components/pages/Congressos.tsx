"use client";
/**
 * Congressos (22/12/2026): o congresso é o protagonista. Uma folha só, sem caixas com rolagem própria.
 * O ano inteiro à vista → a capa do congresso escolhido, com o caminho do palco ao mercado → quem falou, o quê e onde atende.
 * Só fatos, por data. Nunca nota, ranking ou indicação. "Edição passada" é dito uma vez, na capa, e o ano vai no título de cada parte.
 */
import { baixaIcs } from "@/lib/ics";
import { arred } from "@/lib/intel/conta";
import { Descoberta, BASE_N, Diamante } from "../Selo";
import { Tm } from "../Tempo";
import { Guia } from "../Guia";
import { useEffect, useMemo, useRef, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { parte, type LO, talkOf, equipOf, p1, pct, moveu, dosP } from "../lonora";
import { lessons, edWait, edWhere, type CI } from "../congressIntel";
import { variaUF, carimbo } from "../livro";
import { SRC_COLOR, SRC_HINT, SRC_LABEL, type Src as SrcK } from "../insights";
import { THEMES, emUF, oUF, OUF } from "@/lib/intel/themes";
import { useMe } from "../me";
import { usePrefs } from "../prefs";
import { Acompanhar } from "../acompanho";
import { GUARDA_CLIENTE } from "@/lib/guarda";
import { safeHref, today, fmtRange } from "../ui";
import { facts, dayLabel, Instead } from "../Live";
import { Nomes, tituloAula } from "../Quem";
import { Encontro } from "../Gem";
import { Nature } from "../Nature";
import { FamPicker } from "../FamPicker";
import { Assuntos, SoAqui, assuntosDoCongresso } from "../Assuntos";
import { useIntel } from "./Intel";
import { exportCsv } from "./Talks";
import { Capa, fatos, type Fato } from "../Folha";
import { Sec, Go, s1, short } from "./Personal";
import { Base, hospFacts, useCI, useUfScope, UfSelect, Wait, Src, Pulse, EdBadge, estName, estCity, fmtD, ufName } from "./Lonora";
import "./personal.css";
/** programação que a fonte publicou só em parte: a tela diz, nunca passa por completa */
const parcialDe = (c: any): string => (c?.raw?.program_partial as string) || "";
import "./congressos.css";
import { NF } from "../../lib/intel/nf";

const f = (n: number) => NF.format(Math.round(n));
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"], MESL = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];
const yr = (x: CI) => (x.base?.start_date || "").slice(0, 4);
const place = (c?: string | null, u?: string | null) => [c, u].filter(Boolean).join("/") || "local a confirmar";
/** nome de agenda: a marca, sem o que vem depois do travessão e sem o ano (o ano já está no calendário) */
export const marca = (n: string) => { const a = short(n).split(/\s+[·|]\s+/), b = a.length > 1 && a[1].length <= 14 ? a[1] : a[0], c = b.split(/:\s/); const d = (c.length > 1 && c[0].length <= 14 ? c[0] : b).replace(/\s+(19|20)\d\d$/, "").trim(); const sg = d.match(/^([A-ZÀ-Ý][\wÀ-ÿ-]{2,11})\s+(\d+[ºª]|[IVXL]+)\s/); return sg && !/^(Congresso|Encontro|Simp|Jornada|F[óo]rum|Meeting)/.test(sg[1]) ? sg[1] : d.replace(/ de Angiologia e (de )?Cirurgia (Vascular e )?(Endov|V)ascular/i, " Vascular").replace(/, .*$/, ""); };
type CgSort = "data" | "tema" | "rede" | "porte";
const CG_SORT: Record<CgSort, string> = { data: "Por data", tema: "Por aulas do tema", rede: "Por volume SUS da rede", porte: "Por tamanho da programação" };
type TalkX = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; c: any; medico: string };
const falta = (x: CI) => x.status === "acontecendo" ? "Acontecendo agora" : x.future ? (x.daysTo === 0 ? "Começa hoje" : x.daysTo === 1 ? "Amanhã" : x.predicted ? `Previsto para daqui a ${x.daysTo} dias` : `Em ${x.daysTo} dias`) : "Já aconteceu";
const quando = (x: CI) => { const d = x.c.start_date!, m = MESL[Number(d.slice(5, 7)) - 1], y = d.slice(0, 4); if (x.predicted) return `Por volta de ${m} de ${y}, pelo histórico da marca`; const e = x.c.end_date || d, a = Number(d.slice(8)), b = Number(e.slice(8)), m2 = MESL[Number(e.slice(5, 7)) - 1]; return d === e ? `${a} de ${m} de ${y}` : m === m2 ? `${a} a ${b} de ${m} de ${y}` : `${a} de ${m} a ${b} de ${m2} de ${e.slice(0, 4)}`; };

const sem = (x: CI) => (x.future ? "aguardando programação" : "programação em pesquisa");
/** Lado a lado, só fatos. */
/** `refere`: põe um congresso como evento de referência (primeira coluna, ponto de partida das contas "novos"). Nada é guardado. */
function Compara({ ls, lo, comp, close, nav, refere }: { ls: LS; lo: LO; comp: CI[]; close: () => void; nav: Nav; refere: (id: string) => void }) {
  const hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  return (
        <div className="ix-box lo-cmp">
          <div className="ix-box-h">Lado a lado · só fatos<button className="lo-cmp-x" onClick={close}>Fechar</button></div>
          <div className="lo-cmp-grid" style={{ ["--n" as any]: comp.length }}>
            <span />{comp.map((x, i) => <b key={x.c.id} className="lo-cmp-h">{x.c.name}<small>{x.predicted ? "data prevista" : fmtD(x.c.start_date)} · {place(x.c.city, x.c.state)}</small><EdBadge x={x} />{i ? <button type="button" className="lo-cmp-ref" onClick={() => refere(x.c.id)}>Usar como referência</button> : <span className="lo-cmp-ref on">Evento de referência</span>}</b>)}
            <span className="lo-cmp-k">Programação</span>{comp.map((x) => <span key={x.c.id + "p"} className="lo-cmp-v">{x.base ? <><b>{x.talks}<small> aulas</small></b>{x.speakers} palestrantes · {x.days} dia{x.days === 1 ? "" : "s"}<Base x={x} /></> : <b className="na">{sem(x)}</b>}</span>)}
            <span className="lo-cmp-k">Tema</span>{comp.map((x) => <span key={x.c.id + "t"} className="lo-cmp-v">{x.base ? (x.famTalks ? <><b>{x.famTalks}<small> aulas</small></b>{p1(x.famShare)}% da programação</> : <b className="na">fora da grade lida</b>) : <b className="na">{sem(x)}</b>}</span>)}
            <SoAqui ls={ls} lo={lo} comp={comp} nav={nav} />
            <span className="lo-cmp-k">Rede de hospitais</span>{comp.map((x) => <span key={x.c.id + "r"} className="lo-cmp-v">{x.base ? (x.reachHosp.length ? <><b>{x.reachHosp.length}<small> hospitais</small></b>{p1(x.reachShare)}% do volume SUS</> : <b className="na">sem vínculo confirmado</b>) : <b className="na">{sem(x)}</b>}</span>)}
            <span className="lo-cmp-k">Hospitais novos, de quem fala do tema</span>{(() => {
              // quanto de rede NOVA cada congresso soma aos que estão à esquerda (hospital já contado não conta de novo)
              const tot = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1, seen = new Set<string>();
              return comp.map((x, i) => {
                const extra = x.famHosp.filter((c) => !seen.has(c)); const vol = extra.reduce((a, c) => a + (hBy.get(c)?.q12 || 0), 0);
                x.famHosp.forEach((c) => seen.add(c));
                return <span key={x.c.id + "ad"} className="lo-cmp-v">{!x.base ? <b className="na">{sem(x)}</b> : i ? <><b>+{extra.length}<small> hospitais</small></b>+{p1((vol / tot))}% do volume, somados aos congressos à esquerda</> : <><b>{x.famHosp.length}<small> hospitais</small></b>ponto de partida da comparação</>}</span>;
              });
            })()}
            <span className="lo-cmp-k">Palestrantes novos</span>{(() => {
              // palestrantes do tema que cada congresso acrescenta aos anteriores (mesma pessoa não conta de novo)
              const seen = new Set<string>();
              return comp.map((x, i) => {
                const extra = x.famPeople.filter((p) => !seen.has(p)); x.famPeople.forEach((p) => seen.add(p));
                return <span key={x.c.id + "sp"} className="lo-cmp-v">{x.base ? (i ? <><b>+{extra.length}<small> palestrantes</small></b>do tema, que não estavam nos anteriores</> : <><b>{x.famPeople.length}<small> palestrantes</small></b>do tema · ponto de partida</>) : <b className="na">{sem(x)}</b>}</span>;
              });
            })()}
            <span className="lo-cmp-k">Choque de sala</span>{comp.map((x) => <span key={x.c.id + "cl"} className="lo-cmp-v">{x.base && x.clash.timed >= 2 ? <><b>{x.clash.attend}<small> de {x.clash.timed}</small></b>aulas do tema que uma pessoa assiste inteiras</> : <b className="na">{x.base ? "a programação não traz horário de fim" : sem(x)}</b>}</span>)}
            <span className="lo-cmp-k">Território</span>{comp.map((x) => <span key={x.c.id + "u"} className="lo-cmp-v"><b>{p1(x.ufShare)}%<small> do volume</small></b>{x.c.state ? ufName(x.c.state) : "local a confirmar"}</span>)}
          </div>
          <p className="ix-note">A ordem das colunas é a ordem em que você marcou; "hospitais novos" e "palestrantes novos" somam só o que cada congresso acrescenta aos anteriores. Palestra com vários palestrantes conta uma vez.</p>
        </div>
  );
}

/** Tudo o que se sabe de UM congresso: capa, pessoas, hospitais, edições. */
function Ficha({ ls, lo, x, nav, inCmp, toggle }: { ls: LS; lo: LO; x: CI; nav: Nav; inCmp: boolean; toggle: () => void }) {
  const { prefs } = usePrefs();
  const I = useIntel(ls), { me } = useMe(), t = today(), fam = lo.fam, multi = !!fam?.members;
  const tema = multi ? "das suas linhas" : `sobre ${fam?.short.toLowerCase()}`, proc = fam?.proc || "procedimentos", ano = yr(x);
  const [ord, setOrd] = useState<"pessoa" | "hora">("pessoa"), [all, setAll] = useState(false), [all2, setAll2] = useState(false);
  const [acc, setAcc] = useState<{ cnes: string; status: string }[] | null>(null);
  useEffect(() => { setAll(false); setAll2(false); }, [x.c.id]);
  useEffect(() => {
    if (!GUARDA_CLIENTE || me?.role !== "cliente") return; let alive = true;
    fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "accounts_list" }) }).then((r) => r.json()).then((j) => alive && setAcc(j.results || [])).catch(() => alive && setAcc([]));
    return () => { alive = false; };
  }, [me?.role]);
  const D = useMemo(() => {
    const talks = I.talks as unknown as TalkX[], base = x.base, hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
    const nm = new Map(ls.people.map((p) => [p.id, p.name])); for (const a of talks) if (!nm.has(a.person_id)) nm.set(a.person_id, a.medico);
    const gl = base ? lessons(talks.filter((a) => a.congress_id === base.id) as any) : [], isF = (l: any) => talkOf(fam, l.talk, l.session);
    const doTema = new Set(x.famPeople);
    const rows = x.people.filter((p) => nm.get(p)).map((pid) => {
      const cn = [...(lo.linksBy.byPerson.get(pid) || [])].sort((a, b) => (hBy.get(b)?.q12 || 0) - (hBy.get(a)?.q12 || 0));
      const other = talks.filter((a) => a.person_id === pid && a.congress_id !== base?.id), nx = other.filter((a) => (a.c.start_date || "") >= t).sort((a, b) => a.c.start_date.localeCompare(b.c.start_date))[0];
      const mine = gl.filter((l) => l.people.includes(pid)), aulas = (doTema.has(pid) ? mine.filter(isF) : mine).sort((a, b) => ((a.day || "") + (a.start || "")).localeCompare((b.day || "") + (b.start || "")));
      return { pid, name: nm.get(pid)!, cn, nx, others: new Set(other.map((a) => a.congress_id)).size, tema: doTema.has(pid), aulas };
    }).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
    const aulasT = gl.filter(isF).sort((a, b) => ((a.day || "9") + (a.start || "")).localeCompare((b.day || "9") + (b.start || "")) || a.talk.localeCompare(b.talk, "pt-BR"));
    const reach = x.reachHosp.map((c) => hospFacts(lo, c));
    const hist = [...x.editions].filter((e) => e.start_date).sort((a, b) => a.start_date!.localeCompare(b.start_date!)).map((e) => { const g = lessons(talks.filter((a) => a.congress_id === e.id) as any), n = g.filter(isF).length; return { y: e.start_date!.slice(0, 4), n: g.length, fam: n, share: g.length ? n / g.length : 0 }; }).filter((h) => h.n >= 20);
    // congresso que vem sem programação própria: quem falou da linha na edição anterior (outro congresso, dito com o ano dele; nenhum número entra nesta edição)
    const ab = !base && x.ant?.base ? x.ant.base : null, glA = ab ? lessons(talks.filter((a) => a.congress_id === ab.id) as any).filter(isF) : [];
    const antRows = ab ? [...new Set(glA.flatMap((l) => l.people))].filter((p) => nm.get(p)).map((pid) => ({ pid, name: nm.get(pid)!, cn: [...(lo.linksBy.byPerson.get(pid) || [])].sort((a, b) => (hBy.get(b)?.q12 || 0) - (hBy.get(a)?.q12 || 0)), nx: undefined as any, others: 0, tema: true, aulas: glA.filter((l) => l.people.includes(pid)) })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")) : [];
    return { rows, aulasT, reach, hist, hBy, nm, antRows };
  }, [I.talks, x, lo, ls.people]); // eslint-disable-line react-hooks/exhaustive-deps
  const { rows, aulasT, reach, hist, nm, antRows } = D;
  const deu = x.status === "realizada", perfil = (id: string) => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id);
  const do_ = rows.filter((r) => r.tema), resto = rows.filter((r) => !r.tema && r.cn.length), lista = do_.length ? do_ : resto;
  const lim = 9, vis = all ? lista : lista.slice(0, lim), outros = do_.length ? resto : [];
  const pc = (v: number) => `${p1(v)}%`;

  /* o caminho do palco ao mercado: quatro fatos ligados */
  const passos: Fato[] = x.base ? fatos(
    { k: "No palco", n: carimbo("cg_aulas", x.c.id), v: x.talks, u: x.speakers > x.talks * 1.5 ? "mesas e aulas" : "aulas", s: `com ${s1(x.speakers, "palestrante", "palestrantes")}, em ${s1(x.days, "dia", "dias")}` },
    x.famTalks ? { k: "Do seu tema", n: carimbo("cg_tema", x.c.id), v: x.famTalks, u: x.famTalks === 1 ? "aula" : "aulas", s: `${tema}, ${x.famPeople.length > x.famTalks ? "em conjunto, " : ""}com ${s1(x.famPeople.length, "médico", "médicos")}` } : { k: "Do seu tema", v: "Fora", s: `das ${x.talks} aulas, nenhuma ${tema}` },
    x.reachHosp.length ? { k: "Onde eles atendem", v: x.reachHosp.length, u: x.reachHosp.length === 1 ? "hospital" : "hospitais", s: `que ${x.reachHosp.length === 1 ? "faz" : "fazem"} ${proc} pelo SUS` } : x.inCnes ? { k: "Onde eles atendem", v: x.inCnes, u: x.inCnes === 1 ? "médico" : "médicos", s: "localizados em hospital ou clínica" } : null,
    x.reachVol ? { k: "O peso no mercado", n: carimbo("cg_peso", x.c.id), v: x.reachShare < 0.0005 ? "menos de 0,1%" : x.reachShare * 100, dig: 1, suf: "%", s: `${dosP(proc)} ${proc} do Brasil saem ${x.reachHosp.length === 1 ? "desse hospital" : "desses hospitais"}` } : null,
  ) : [];

  /* o que o cruzamento mostra, sem repetir a capa */
  const nHab = reach.filter((r) => r.habs.length).length, nEq = reach.filter((r) => r.eq).length, nBuy = reach.filter((r) => r.buys.length).length, abertos = reach.filter((r) => r.open.length), nTr = reach.filter((r) => r.trials.length).length, volta = rows.filter((r) => r.nx);
  const ufG = variaUF(lo, x.c.state);
  const why: { s: SrcK; t: React.ReactNode }[] = [];
  if (nHab || nEq) why.push({ s: "CNES", t: <>{nHab ? <><b>{s1(nHab, "hospital", "hospitais")}</b> {nHab === 1 ? "tem" : "têm"} habilitação da linha</> : null}{nHab && nEq ? " e " : ""}{nEq ? <><b>{nHab ? f(nEq) : s1(nEq, "hospital", "hospitais")}</b> {nEq === 1 ? "tem" : "têm"} {equipOf(fam).label}</> : null}.</> });
  if (nBuy) why.push({ s: "PNCP", t: <><b>{s1(nBuy, "hospital", "hospitais")}</b> {nBuy === 1 ? "publicou" : "publicaram"} edital com itens da linha nos últimos 2 anos{abertos.length ? <>. Com prazo aberto agora: <Nomes list={abertos.filter((r) => r.h).map((r) => ({ id: r.h!.cnes, name: r.h!.name }))} max={3} go={(id) => nav.go("hospitais", id)} /></> : null}.</> });
  if (nTr) why.push({ s: "Estudos", t: <><b>{s1(nTr, "hospital", "hospitais")}</b> {nTr === 1 ? "é centro" : "são centros"} de estudo clínico ativo da linha: <Nomes list={reach.filter((r) => r.trials.length && r.h).map((r) => ({ id: r.h!.cnes, name: r.h!.name }))} max={3} go={(id) => nav.go("hospitais", id)} />.</> });
  if (volta.length) why.push({ s: "Congressos", t: <><b>{s1(volta.length, "palestrante", "palestrantes")}</b> já {volta.length === 1 ? "está" : "estão"} em outra programação dos próximos meses: <Nomes list={volta.map((r) => ({ id: r.pid, name: r.name }))} max={3} go={perfil} />.</> });
  if (x.c.state && x.ufShare) why.push({ s: "SUS", t: <>{OUF(x.c.state)}, onde o congresso acontece, faz <b>{pc(x.ufShare)}</b> {dosP(proc)} {proc} do Brasil{ufG != null ? <>, volume que <b>{moveu(ufG)}</b> em um ano</> : null}.</> });

  /* como o tema aparece na programação */
  const c = x.clash, mine = (acc || []).filter((a) => a.status !== "perdida" && a.status !== "inativa"), inGrid = mine.filter((a) => x.reachHosp.includes(a.cnes));
  const grade: { k: string; v: React.ReactNode; s: string }[] = [];
  if (x.base && x.famTalks) {
    if (x.yearShare) { const r = x.famShare / x.yearShare; grade.push({ k: `Contra os outros congressos de ${ano}`, v: Math.abs(r - 1) <= 0.1 ? "na média" : r > 1 ? `${r.toFixed(1).replace(".", ",")}× a média` : `${parte(1 - r)} abaixo da média`, s: `${pc(x.famShare)} das aulas aqui, ${pc(x.yearShare)} na média das programações` }); }
    if (x.prevShare != null) { const d = (x.famShare - x.prevShare) * 100; grade.push({ k: "Contra a edição anterior dele", v: Math.abs(d) < 0.5 ? "igual" : d > 0 ? "cresceu" : "diminuiu", s: `de ${pc(x.prevShare)} para ${pc(x.famShare)} das aulas` }); }
    if (x.famDirect || x.famRelated) grade.push({ k: "Como o tema aparece", v: x.famDirect ? s1(x.famDirect, "título", "títulos") : "na sessão", s: facts(x.famDirect ? "citam o tema no nome da aula" : null, x.famRelated ? `${x.famRelated} pelo tema da sessão` : null) });
    if (c.timed >= 2) grade.push({ k: "Para assistir a tudo do tema", v: s1(Math.max(1, c.peak), "pessoa", "pessoas"), s: c.peak > 1 ? `até ${c.peak} aulas do tema ao mesmo tempo; sozinha, uma pessoa assiste a ${c.attend} de ${c.timed}` : `nenhuma aula do tema bate com outra: dá para ver as ${c.timed}` });
    if (x.cooc.length) grade.push({ k: "Com quem divide a sessão", v: x.cooc[0][0], s: `${x.famSessions === 1 ? "na única sessão do tema" : `em ${x.cooc[0][1]} de ${x.famSessions} sessões`}${x.cooc.length > 1 ? `; também com ${x.cooc.slice(1).map((k) => k[0].toLowerCase()).join(", ").replace(/, ([^,]*)$/, " e $1")}` : ""}` });
  }
  { const as = x.base ? assuntosDoCongresso(lo, I.talks as any, x.c.id) : []; if (as.length) grade.unshift({ k: "Do que mais se falou", v: as[0].n, s: `${s1(as[0].q, "aula", "aulas")}${as.length > 1 ? `; também ${as.slice(1, 4).map((a) => `${a.n.toLowerCase()} (${a.q})`).join(", ").replace(/, ([^,]*)$/, " e $1")}` : ""}` }); }
  if (mine.length && inGrid.length) grade.push({ k: "Da sua carteira", v: `${inGrid.length} de ${mine.length} contas`, s: `com especialista que ${deu ? "deu" : "dá"} aula ${edWhere(x)}` });
  const site = safeHref(x.c.official_url);
  /* uma pessoa por linha: nome · aula(s) · onde atende (o cruzamento, com o diamante) · próximo palco. Nenhum sinal ao lado do nome. */
  const pessoa = (r: (typeof rows)[number]) => {
    const F = r.cn[0] ? hospFacts(lo, r.cn[0]) : null, h = F?.h;
    return (
      <div key={r.pid} className="cg-ln">
        <button className="nm" onClick={() => perfil(r.pid)}>{r.name}</button>
        <div className="au">{r.aulas.slice(0, 2).map((a) => <p key={a.key}>{tituloAula(a.talk, (a as any).session)}{a.day || a.start ? <small> {facts(dayLabel(a.day), a.start ? a.start.slice(0, 5) : null)}</small> : null}</p>)}{r.aulas.length > 2 ? <p className="mm">e mais {s1(r.aulas.length - 2, "aula", "aulas")}</p> : null}</div>
        <div className="at">{r.cn.length ? <><button onClick={() => nav.go("hospitais", r.cn[0])} disabled={!h}><Diamante size={13} />{h?.name || estName(lo, r.cn)}</button><span>{facts(h ? place(h.city, h.uf) : estCity(lo, r.cn), h?.q12 ? `${s1(h.q12, "procedimento", "procedimentos")} em 12 meses${h.growth != null ? `, ${pct(h.growth) === "estável" ? "estável em um ano" : `${pct(h.growth)} em um ano`}` : ""}` : null, F?.open.length ? "edital aberto" : null, r.cn.length > 1 ? `atende em mais ${s1(r.cn.length - 1, "local", "locais")}` : null)}</span></> : <span className="sem">Hospital ainda não localizado no cadastro</span>}</div>
        {r.nx ? <div className="nx"><span>Também em</span><button onClick={() => nav.go("eventos", r.nx!.congress_id)}>{marca(r.nx.c.name)}</button><span>{fmtD(r.nx.c.start_date)}</span></div> : <div className="nx" />}
      </div>
    );
  };
  return (
    <div className="cg-doc">
      <Capa pg="eventos" nome k={<span className={`cg-when s-${x.status}`}><i />{falta(x)}</span>} t={x.c.name} list={passos}
        p={<p>{quando(x)}<br />{[x.c.venue, x.c.city, x.c.state && ufName(x.c.state) !== x.c.city ? ufName(x.c.state) : null].filter(Boolean).join(", ") || "Local a confirmar"}{x.predicted ? " (local da última edição)" : ""}</p>}
        nota={passos.length ? (x.status === "realizada" ? <>Programação lida, edição de {ano}.</> : <><b>A programação desta edição já saiu</b> e foi lida.</>)
          : <>{x.status === "realizada" ? <><b>A programação desta edição está em pesquisa.</b> Quando for localizada e conferida, aparece aqui quem falou, o quê e onde atende.</> : <><b>{edWait(x).replace(/^a/, "A")}.</b> Assim que sair, a Lonora lê e mostra aqui quem fala, o quê e onde atende.</>}{x.c.state && x.ufShare ? <> Enquanto isso: {oUF(x.c.state)}, onde acontece o congresso, faz {pc(x.ufShare)} {dosP(proc)} {proc} do Brasil.</> : null}{x.editions.length > 1 ? ` Edições já na base: ${[...new Set(x.editions.map((e) => (e.start_date || "").slice(0, 4)).filter((y) => y && y <= t.slice(0, 4)))].join(", ")}.` : ""}</>}
        acts={<>
          {site ? <a href={safeHref(site)} target="_blank" rel="noreferrer">Site oficial ↗</a> : null}
          {x.ant ? <button type="button" onClick={() => nav.go("eventos", x.ant!.c.id)}>Abrir a edição de {(x.ant.c.start_date || "").slice(0, 4)}</button> : null}
          {!x.predicted && x.future && x.c.start_date ? <button type="button" onClick={() => baixaIcs({ id: x.c.id, titulo: x.c.name, quando: x.c.start_date!, ate: x.c.end_date, local: [x.c.city, x.c.state].filter(Boolean).join("/"), link: safeHref(site) || undefined })}>Pôr no calendário</button> : null}
          <button className={inCmp ? "on" : ""} onClick={toggle}>{inCmp ? "✓ Na comparação" : "Adicionar à comparação"}</button>
          {!x.predicted ? <Acompanhar k="congresso" id={x.c.id} l={x.c.name} area={ls.area} /> : null}
        </>} />
      {x.base && parcialDe(x.base) ? <p className="cg-ind"><b>{parcialDe(x.base)}</b></p> : null}
      <p className="cg-ind">Leitura da Lonora com informação pública. Não é material oficial do congresso nem fala em nome dele. Programação oficial, cotas e inscrição: só com o organizador{site ? <>, no <a href={safeHref(site)} target="_blank" rel="noreferrer">site oficial ↗</a></> : null}.</p>
      <Guia chave={x.c.id} mapa={[["Quem ", "Quem fala"], ["Os hospitais por trás", "Hospitais"], ["O que esse encontro", "Cruzamentos"], ["O tema, edição", "Edições"], ["O tema dentro", "O tema na grade"], ["Os outros nomes", "Outros nomes"], ["O mercado", "Mercado"], ["Na mesma data", "Mesma data"]]} />

      {x.base && lista.length ? <Sec sl="d" className="ps-gr cg-p" t={do_.length ? <>{deu ? "Quem falou" : "Quem vai falar"} <em className="gc">{tema}</em></> : <>{deu ? "Quem deu aula" : "Quem vai dar aula"} e <em className="gc">onde atende</em></>} s={do_.length ? `${edWhere(x).replace(/^n/, "N")}, com a aula e o hospital de cada um. De A a Z, sem avaliação de pessoas.` : `Nenhuma aula foi ${tema} ${edWhere(x)}. Estes são os palestrantes localizados em hospital, de A a Z.`}>
        {do_.length && aulasT.length > 1 ? <div className="seg cg-seg"><button className={ord === "pessoa" ? "on" : ""} onClick={() => setOrd("pessoa")}>Por pessoa</button><button className={ord === "hora" ? "on" : ""} onClick={() => setOrd("hora")}>Na ordem da programação</button></div> : null}
        {ord === "hora" && do_.length ? <div className="cg-hr">{(all ? aulasT : aulasT.slice(0, 12)).map((l) => <div key={l.key}><span>{facts(dayLabel(l.day), l.start ? l.start.slice(0, 5) : null) || "sem horário"}</span><b>{tituloAula(l.talk)}</b><small><Nomes list={l.people.filter((p) => nm.has(p)).map((p) => ({ id: p, name: nm.get(p)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"))} go={perfil} /></small></div>)}</div>
          : <div className="cg-lns">{vis.map(pessoa)}</div>}
        {(ord === "hora" ? aulasT.length > 12 : lista.length > lim) ? <button className="ps-mais" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : ord === "hora" ? `Ver as ${aulasT.length} aulas` : `Ver os ${lista.length} nomes`}</button> : null}
      </Sec> : x.base ? <Sec t="Onde os palestrantes atendem">{lo.miss?.includes("Vínculos") || lo.miss?.includes("Especialistas") ? <Instead>O cadastro de hospitais não respondeu agora. Recarregue em instantes.</Instead> : <Instead>Os palestrantes desta programação ainda não têm vínculo único no cadastro de hospitais. A ligação só é feita quando não há dúvida de quem é a pessoa.</Instead>}</Sec> : null}

      {!x.base && x.ant && antRows.length ? <Sec sl="d" className="ps-gr cg-p cg-ant" t={<><span className="tx-past">Na edição de {(x.ant.c.start_date || "").slice(0, 4)}</span>, quem falou <em className="gc">{tema}</em></>} s={<>Outro congresso: a edição de {(x.ant.c.start_date || "").slice(0, 4)}, com as aulas daquela programação. {edWait(x).replace(/^a/, "A")}; quem vai falar nesta edição só se sabe quando ela sair. De A a Z, sem avaliação de pessoas.</>}>
        <div className="cg-lns">{(all ? antRows : antRows.slice(0, lim)).map(pessoa)}</div>
        {antRows.length > lim ? <button className="ps-mais" onClick={() => setAll(!all)}>{all ? "Mostrar menos" : `Ver os ${antRows.length} nomes`}</button> : null}
        <button className="ps-mais" onClick={() => nav.go("eventos", x.ant!.c.id)}>Abrir a edição de {(x.ant.c.start_date || "").slice(0, 4)}</button>
      </Sec> : null}

      {x.base && (reach.length || why.length) ? <div className="ps-two">
        {reach.length ? <Sec sl="d" t="Os hospitais por trás do palco" s={`Onde atende quem ${deu ? "deu" : "dá"} aula, pelo volume de ${proc} no SUS em 12 meses.`}>
          <div className="ps-div cg-h">{reach.slice(0, 7).filter((r) => r.h).map((r) => <button key={r.h!.cnes} onClick={() => nav.go("hospitais", r.h!.cnes)}><span>{r.h!.name}<small>{place(r.h!.city, r.h!.uf)}</small></span><i><u style={{ width: `${Math.max(2, (r.h!.q12 / (reach[0].h?.q12 || 1)) * 100)}%` }} /></i><b>{f(r.h!.q12)}</b></button>)}</div>
          {reach.length > 7 ? <p className="ps-note">E mais {s1(reach.length - 7, "hospital", "hospitais")} com volume da linha.</p> : null}
        </Sec> : null}
        {why.length && x.base ? <Sec t={<><Encontro size={22} /> O que esse encontro mostra</>} s={<><Descoberta de={[BASE_N.Congressos, ...why.map((w) => BASE_N[w.s])]} /></>}>
          <ul className="cg-why">{why.map((w, i) => <li key={i}><i style={{ background: SRC_COLOR[w.s] }} /><span>{w.t}<small title={SRC_HINT[w.s]}>{SRC_LABEL[w.s]}</small></span></li>)}</ul>
        </Sec> : null}
      </div> : null}

      {grade.length || (x.base && hist.length > 1) ? <div className="ps-two">
        {x.base && hist.length > 1 ? <Sec t="O tema, edição por edição" s={<>Aulas {tema} em cada programação lida desta marca. <Nature k="fato" /></>}>
          <ol className="cg-ed">{hist.slice(-6).map((h) => <li key={h.y}><b>{h.y}</b><i aria-hidden="true"><u style={{ width: `${(h.share / Math.max(...hist.slice(-6).map((q) => q.share), 0.0001)) * 100}%` }} /></i><span><b>{pc(h.share)}</b> das aulas<small>{f(h.fam)} de {f(h.n)}</small></span></li>)}</ol>
        </Sec> : null}
        {grade.length ? <Sec t="O tema dentro da programação" s="Medido na programação desta edição.">
          <dl className="cg-gr">{grade.map((g) => <div key={g.k}><dt><Tm>{g.k}</Tm><small><Tm>{g.s}</Tm></small></dt><dd>{g.v}</dd></div>)}</dl>
        </Sec> : null}
      </div> : null}

      {outros.length ? <Sec t="Os outros nomes da programação" s={`Falaram de outros assuntos e atendem em hospital localizado no cadastro. De A a Z.`}>
        {all2 ? <div className="cg-lns">{outros.map(pessoa)}</div> : null}
        {outros.length ? <button className="ps-mais" onClick={() => setAll2(!all2)}>{all2 ? "Mostrar menos" : `Ver os ${outros.length} nomes`}</button> : null}
      </Sec> : null}

      {<div className="ps-two">
        {x.overlap.length ? <Sec t="Na mesma data" s="Outros congressos da área nos mesmos dias, ou até três dias antes e depois.">
          <div className="cg-mesma">{x.overlap.slice(0, 5).map((o) => <button key={o.id} onClick={() => nav.go("eventos", o.id)}><span><b>{o.name}</b><small>{fmtRange(o.start_date, o.end_date)} · {place(o.city, o.state)}</small></span><Go /></button>)}</div>
        </Sec> : null}
        {/* o mercado segue o que a pessoa escolheu ver (Thiago, 29/12: com o Brasil escolhido, a ficha mostrava só o estado da sede) */}
        {(() => { const pu = prefs?.ufs || [], sede = x.c.state, uf = pu.length === 0 ? undefined : sede && pu.includes(sede) ? sede : pu.length === 1 ? pu[0] : undefined;
          const t = uf ? `O mercado ${emUF(uf)}` : "O mercado no Brasil", s = uf && uf === sede ? "Mês a mês no SUS. É a sede do congresso e um dos estados que você acompanha." : uf ? `Mês a mês no SUS, no estado que você acompanha. O congresso acontece ${sede ? emUF(sede) : "fora dele"}.` : pu.length > 1 ? `Mês a mês no SUS, no país inteiro: os seus estados aparecem juntos em Território. O congresso acontece ${sede ? emUF(sede) : "no Brasil"}.` : `Mês a mês no SUS, no país inteiro, como você escolheu ver.${sede ? ` O congresso acontece ${emUF(sede)}.` : ""}`;
          return <Sec sl="c" t={t} s={s}><Pulse lo={lo} uf={uf} compact /></Sec>; })()}
      </div>}
    </div>
  );
}

/**
 * A linha do ano (23/12): escolher e ver ficam na mesma tela. Em cima, o ano em um fio, com um ponto por congresso na data certa;
 * embaixo, os congressos na ordem da data. A luz corre até o escolhido e desce para a capa, que troca logo abaixo.
 */
function Linha({ list, sel, cmp, tema, porData, abre }: { list: CI[]; sel: string; cmp: string[]; tema: string; porData: boolean; abre: (id: string) => void }) {
  const faixa = useRef<HTMLDivElement>(null), ja = useRef(false);
  const l = useMemo(() => (porData ? [...list].sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")) : list), [list, porData]);
  const i = l.findIndex((x) => x.c.id === sel);
  // régua: do mês do primeiro ao mês do último; cada ponto na data de verdade
  const R = useMemo(() => {
    const ds = l.map((x) => x.c.start_date!).sort(), a = ds[0], z = ds[ds.length - 1], y0 = Number(a.slice(0, 4)), m0 = Number(a.slice(5, 7)) - 1;
    let n = (Number(z.slice(0, 4)) - y0) * 12 + Number(z.slice(5, 7)) - 1 - m0 + 1; n = Math.max(n, 6);
    const pos = (d: string) => (((Number(d.slice(0, 4)) - y0) * 12 + Number(d.slice(5, 7)) - 1 - m0 + (Number(d.slice(8, 10)) - 1) / 31) / n) * 100;
    return { pos, meses: Array.from({ length: n }, (_, k) => ({ m: (m0 + k) % 12, y: y0 + Math.floor((m0 + k) / 12), k })) };
  }, [l]);
  useEffect(() => {
    const f0 = faixa.current, e = f0?.children[i] as HTMLElement | undefined; if (!f0 || !e) return;
    const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches;
    // para sempre no começo de um cartão: nada aparece cortado na borda
    const w = e.getBoundingClientRect().width, n = Math.max(1, Math.round(f0.clientWidth / w)), k = Math.max(0, Math.min(l.length - n, i - Math.floor((n - 1) / 2)));
    f0.scrollTo({ left: k * w, behavior: ja.current && !calmo ? "smooth" : "auto" }); ja.current = true;
  }, [i, l]);
  const passo = (d: number) => { const x = l[i + d]; if (x) abre(x.c.id); };
  const luz = i >= 0 ? R.pos(l[i].c.start_date!) : 0, muitos = R.meses.length > 14;
  return (
    <nav className="ln" aria-label="Agenda de congressos" onKeyDown={(e) => { if (e.key === "ArrowRight" || e.key === "ArrowLeft") { e.preventDefault(); passo(e.key === "ArrowRight" ? 1 : -1); } }}>
      <div className="ln-top">
        <div className="ln-regua" style={{ ["--x" as any]: `${luz}%`, ["--v" as any]: i < 0 ? 0 : 1 }} aria-hidden="true">
          <i className="fio" /><i className="corre" /><i className="luz" />
          {l.map((x) => <button key={x.c.id} tabIndex={-1} title={`${marca(x.c.name)}, ${x.predicted ? "previsto para " : ""}${x.predicted ? MESL[Number(x.c.start_date!.slice(5, 7)) - 1] : fmtD(x.c.start_date)}`} className={`${x.predicted ? "p" : ""} ${x.c.id === sel ? "on" : ""}`} style={{ left: `${R.pos(x.c.start_date!)}%` }} onClick={() => abre(x.c.id)} />)}
          <div className="ms">{R.meses.map((m) => <span key={m.k} className={muitos && m.k && (m.k === 1 || m.m % 3) ? "off" : ""}>{MES[m.m]}{m.k === 0 || m.m === 0 ? <b>{m.y}</b> : null}</span>)}</div>
        </div>
        <div className="ln-set"><button onClick={() => passo(-1)} disabled={i <= 0} aria-label="Congresso anterior"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4.5 6.500 10l5.500 5.500" /></svg></button><button onClick={() => passo(1)} disabled={i >= l.length - 1} aria-label="Próximo congresso"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4.500 13.500 10 8 15.500" /></svg></button></div>
      </div>
      <div className="ln-faixa" ref={faixa}>{l.map((x) => {
        const d = x.c.start_date!, e = x.c.end_date || d, m = MESL[Number(d.slice(5, 7)) - 1], on = x.c.id === sel, passada = x.status === "realizada";
        return (
          <button key={x.c.id} className={`ln-it ${on ? "on" : ""} ${x.predicted ? "p" : ""}`} aria-current={on ? "true" : undefined} onClick={() => abre(x.c.id)}>
            <span className="d">{x.predicted ? <><b className="m">{m}</b><small>data prevista</small></> : <><b>{Number(d.slice(8, 10))}</b><small>{e !== d && e.slice(0, 7) === d.slice(0, 7) ? `a ${Number(e.slice(8, 10))} ` : ""}de {m}{porData ? "" : ` de ${d.slice(0, 4)}`}</small></>}</span>
            <strong>{marca(x.c.name)}</strong>
            <span className="l">{x.c.city || ufName(x.c.state)}{x.status === "acontecendo" ? <em className="ag"> · agora</em> : null}</span>
            <span className={`t ${x.famTalks ? (passada ? "tx-past" : "tx-cur") : ""}`}>{x.famTalks ? `${s1(x.famTalks, "aula", "aulas")} ${tema} em ${yr(x)}` : x.base ? `Sem aula ${tema} em ${yr(x)}` : x.status === "realizada" ? "Programação em pesquisa" : "Aguardando programação"}</span>
            {cmp.includes(x.c.id) ? <span className="ck" title="Na comparação">✓</span> : null}
          </button>
        ); })}</div>
    </nav>
  );
}

/** Já realizados = todo o histórico da base (desde 2021); o corte de 2 anos escondia, por exemplo, o Foz Vascular 2024 no Paraná (30/12/2026) */
const DESDE = "2021-01-01";
export function LoEvents({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo), capa = useRef<HTMLDivElement>(null), topo = useRef<HTMLDivElement>(null), antes = useRef("");
  // congressos atraem o país todo: a agenda abre no Brasil inteiro; "Meu recorte" fica a um clique
  const sc = useUfScope(true), uf = sc.uf;
  const [when, setWhen] = useState<"prox" | "real">("prox"), [cmp, setCmp] = useState<string[]>([]), [ord, setOrd] = useState<CgSort>("data"), [showCmp, setShowCmp] = useState(false), [mais, setMais] = useState(false);
  const t = today();
  const list = useMemo(() => {
    const l = ci.filter((x) => (when === "prox" ? x.future && (x.daysTo ?? 999) <= 400 : !x.future && x.c.start_date! >= DESDE) && sc.inScope(x.c.state));
    const byDate = (a: CI, b: CI) => (when === "prox" ? 1 : -1) * (a.c.start_date || "").localeCompare(b.c.start_date || "");
    // ordem por um FATO que o próprio usuário escolheu; sem programação vai para o fim nessas ordens
    const key = (x: CI) => (ord === "tema" ? x.famTalks : ord === "rede" ? x.reachShare : ord === "porte" ? x.talks : 0);
    return [...l].sort((a, b) => (ord === "data" ? byDate(a, b) : Number(!a.base) - Number(!b.base) || key(b) - key(a) || byDate(a, b)));
  }, [ci, when, uf, t, ord]); // eslint-disable-line react-hooks/exhaustive-deps
  const escolha = ci.find((x) => x.c.id === nav.sel);
  useEffect(() => { const e = capa.current; if (!nav.sel || !e) return; const y = e.getBoundingClientRect().top;
    // a ficha do congresso escolhido fica sempre à vista: volta ao começo dela, ou sobe a linha do ano para o topo da tela
    if (y < 0) (innerWidth > 860 && topo.current ? topo.current : e).scrollIntoView({ block: "start", behavior: "smooth" }); else if (innerWidth > 860 && y > innerHeight * 0.56) topo.current?.scrollIntoView({ block: "start", behavior: "smooth" }); }, [nav.sel]);
  // quem chega por link em um congresso que já aconteceu (ou de outro estado) encontra a linha do ano no lugar certo
  useEffect(() => { if (!escolha) return; const w = escolha.future ? "prox" : "real"; if (w !== when) setWhen(w); if (!sc.inScope(escolha.c.state)) sc.setUf(sc.mine.length ? "__br" : ""); }, [escolha?.c.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { antes.current = nav.sel || ""; }, [nav.sel]);
  if (!lo.ready) return <Wait lo={lo} />;
  const fam = lo.fam, tema = fam?.members ? "das suas linhas" : `sobre ${fam?.short.toLowerCase()}`;
  // abre no primeiro da agenda que já traz o tema; se nenhum traz, no primeiro da agenda
  const sel = escolha || (ord === "data" && when === "prox" ? list.find((x) => x.famTalks) : null) || list[0];
  const nm = new Map(ls.people.map((p) => [p.id, p.name])), gente = (x: CI) => x.famPeople.filter((i) => nm.has(i)).map((i) => ({ id: i, name: nm.get(i)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const ufs = [...new Set(ci.map((x) => x.c.state).filter(Boolean) as string[])].sort();
  const toggle = (id: string) => setCmp((l) => (l.includes(id) ? l.filter((x) => x !== id) : [...l, id].slice(-3)));
  const comp = cmp.map((id) => ci.find((x) => x.c.id === id)).filter(Boolean) as CI[];
  const comT = list.filter((x) => x.famTalks).length, vis = when === "real" && !mais ? list.slice(0, 24) : list;
  const grupos: { k: string; l: string; y: string; x: CI[] }[] = [];
  if (ord === "data") for (const x of vis) { const k = x.c.start_date!.slice(0, 7), g = grupos[grupos.length - 1]; if (g?.k === k) g.x.push(x); else grupos.push({ k, l: MESL[Number(k.slice(5)) - 1], y: k.slice(0, 4), x: [x] }); }
  else grupos.push({ k: "todos", l: CG_SORT[ord], y: "", x: vis });
  const item = (x: CI) => (
    <article key={x.c.id} className={`cg-it ${x.c.id === sel?.c.id ? "on" : ""} ${x.famTalks ? "t" : ""} ${x.predicted ? "p" : ""} ${x.base ? (x.status === "realizada" ? "ant" : "atu") : ""}`}>
      <button onClick={() => nav.go("eventos", x.c.id)} aria-current={x.c.id === sel?.c.id ? "true" : undefined}>
        <span className="d"><b>{x.predicted ? MES[Number(x.c.start_date!.slice(5, 7)) - 1] : x.c.start_date!.slice(8, 10)}</b><small>{x.status === "acontecendo" ? "agora" : x.predicted ? "previsto" : ord === "data" ? "" : `${MES[Number(x.c.start_date!.slice(5, 7)) - 1]} ${x.c.start_date!.slice(2, 4)}`}</small><small className="so-cel">{x.predicted ? "" : `${MES[Number(x.c.start_date!.slice(5, 7)) - 1]} ${x.c.start_date!.slice(0, 4)}`}</small></span>
        <span className="n"><b className="ap">{marca(x.c.name)}</b><b className="in">{x.c.name}</b><small><span className="so-cel">{place(x.c.city, x.c.state)}</span><span className="so-pc">{x.c.city || ufName(x.c.state)}</span></small><em {...(x.famTalks ? carimbo("cg_tema", x.c.id) : {})}>{x.famTalks ? <>{s1(x.famTalks, "aula", "aulas")}<i> {tema}, <Tm>{edWhere(x)}</Tm></i></> : x.base ? <i className="v">sem aula {tema} <Tm>{edWhere(x)}</Tm></i> : <i className="v">{x.status === "realizada" ? "programação em pesquisa" : "aguardando programação"}</i>}</em></span>
        {cmp.includes(x.c.id) ? <span className="ck" title="Na comparação">✓</span> : null}
      </button>
      {x.famTalks ? <p><Nomes list={gente(x)} max={3} go={(id) => nav.go("perfis", id)} /></p> : null}
    </article>
  );
  return (
    <div className="page fade-in ps cg">
      <header className="cg-top">
        <h1>Congressos</h1>
        <div className="cg-tr">
          <div className="seg"><button className={when === "prox" ? "on" : ""} onClick={() => { setWhen("prox"); nav.go("eventos"); }}>Próximos</button><button className={when === "real" ? "on" : ""} onClick={() => { setWhen("real"); nav.go("eventos"); }}>Já realizados</button></div>
          <UfSelect s={sc} ufs={ufs} />
          <select className="lx-select" value={ord} onChange={(e) => setOrd(e.target.value as CgSort)} aria-label="Ordenar por">{(Object.keys(CG_SORT) as CgSort[]).map((k) => <option key={k} value={k}>{CG_SORT[k]}</option>)}</select>
          <FamPicker />
        </div>
        <p>{list.length ? <>{when === "prox" ? (() => { const p = list.filter((x) => x.predicted).length, d = list.length - p; return <>{d ? <><b {...(sc.uf === "__br" || (!sc.uf && !sc.mine.length) ? carimbo("congressos") : {})}>{s1(d, "congresso", "congressos")}</b> com data marcada</> : null}{d && p ? " e " : ""}{p ? <><b {...(sc.uf === "__br" || (!sc.uf && !sc.mine.length) ? carimbo("previstos") : {})}>{p}</b> {p === 1 ? "previsto" : "previstos"} pelo histórico</> : null}. </>; })() : <><b>{s1(list.length, "congresso realizado", "congressos realizados")}</b> desde 2021. </>}{when === "prox" ? (() => { const pub = list.filter((x) => x.base).length; return pub ? <><b className="r">{pub}</b> com a programação nova já lida.</> : <>A Lonora aguarda as programações novas.</>; })() : comT ? <>Em <b className="r">{comT}</b> deles houve aula {tema}.</> : <>Nenhuma programação lida trouxe aula {tema} até agora.</>}</> : <>Nenhum congresso {uf && uf !== "__br" ? emUF(uf) : "nos seus estados"} neste período. Troque para Brasil inteiro para ver a agenda toda.</>}</p>
      </header>
      <div ref={topo} className="cg-topo">{list.length && sel ? <Linha list={vis.some((x) => x.c.id === sel.c.id) ? vis : [...vis, sel]} sel={sel.c.id} cmp={cmp} tema={tema} porData={ord === "data"} abre={(id) => nav.go("eventos", id)} /> : null}</div>
      {list.length ? <nav className={`cg-ano ${ord === "data" ? (list.length > 16 ? "cheio" : "") : "uma"}`} aria-label="Agenda de congressos">{grupos.map((g, i) => <section key={g.k}><h3>{g.l}{g.y && g.y !== (grupos[i - 1]?.y || "") ? <small>{g.y}</small> : null}</h3><div>{g.x.map(item)}</div></section>)}</nav> : null}
      {vis.length < list.length ? <button className="ps-mais cg-mais" onClick={() => setMais(true)}>Ver os {list.length} realizados</button> : null}
      {comp.length >= 2 && showCmp ? <Compara ls={ls} lo={lo} comp={comp} nav={nav} close={() => setShowCmp(false)} refere={(id) => setCmp((l) => [id, ...l.filter((y) => y !== id)])} /> : null}
      <div ref={capa} className="cg-anc" data-dir={sel && antes.current && (ci.find((x) => x.c.id === antes.current)?.c.start_date || "") > (sel.c.start_date || "") ? "volta" : "vai"}>{sel ? <Ficha key={sel.c.id} ls={ls} lo={lo} x={sel} nav={nav} inCmp={cmp.includes(sel.c.id)} toggle={() => toggle(sel.c.id)} /> : null}</div>
      <Assuntos ls={ls} lo={lo} nav={nav} />
      <div className="cg-pe"><span>Só fatos públicos, por data. A Lonora não avalia, não recomenda e não fala em nome dos congressos.</span>{THEMES[ls.area] ? <button onClick={() => nav.go("calendario")}>Ver o ano em barras e por estado</button> : null}<button disabled={!list.length} onClick={() => exportCsv(`Congressos · ${lo.fam?.short}`, ["Congresso", "Início", "Cidade", "UF", "Situação", "Programação usada", "Palestras", "Palestrantes", "Dias", "Palestras do tema", "% do tema na programação", "Hospitais na rede", "% do volume SUS da rede", "% do volume SUS do estado"], list.map((x) => [x.c.name, x.c.start_date, x.c.city, x.c.state, x.status, x.base ? "esta edição" : "sem aula lida", x.base ? x.talks : "", x.base ? x.speakers : "", x.base ? x.days : "", x.base ? x.famTalks : "", x.base ? arred(x.famShare * 100, 1) : "", x.base ? x.reachHosp.length : "", x.base ? arred(x.reachShare * 100, 1) : "", arred(x.ufShare * 100, 1)]), { linha: lo.fam?.short, fonte: "Sites e programações oficiais dos congressos; SIH/SUS e CNES (DATASUS) para os hospitais", nota: "Fatos públicos por data. A Lonora não avalia nem recomenda congressos e não fala em nome deles." })}>Exportar planilha</button></div>
      {comp.length ? (
        <div className="lo-tray" role="region" aria-label="Comparação">
          <span className="lo-tray-k">Na comparação</span>
          {comp.map((x) => <span key={x.c.id} className="lo-tray-c">{x.c.name.length > 34 ? x.c.name.slice(0, 32) + "…" : x.c.name}<button aria-label="Tirar" onClick={() => toggle(x.c.id)}>×</button></span>)}
          {comp.length < 3 ? <span className="lo-tray-h">{comp.length === 1 ? "escolha mais um ou dois" : "pode somar mais um"}</span> : null}
          <button className="lo-tray-go" disabled={comp.length < 2} onClick={() => { setShowCmp(true); setTimeout(() => document.querySelector(".lo-cmp")?.scrollIntoView({ block: "start", behavior: "smooth" }), 80); }}>Ver comparação lado a lado</button>
          <button className="lo-tray-clear" onClick={() => { setCmp([]); setShowCmp(false); }}>Limpar</button>
        </div>
      ) : null}
      <div className="cg-fim"><Src>Programações públicas dos congressos, cadastro de hospitais (CNES), produção do SUS (SIH), editais (PNCP) e estudos (ClinicalTrials.gov). O palestrante só é ligado ao hospital quando há um único candidato; pode haver erro. Nada aqui mostra quem estará na plateia.</Src></div>
    </div>
  );
}
