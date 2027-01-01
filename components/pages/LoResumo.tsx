"use client";
/** Telas da Lonora separadas de Lonora.tsx na consolidação de 31/12/2026 (mesmo código, mesmo comportamento). */
import { ACERTO } from "@/lib/intel/prova";
import { GOV } from "@/lib/legal";
import { Tm } from "../Tempo";
import { Instead, Waiting, facts } from "../Live";
import { useContext, useEffect, useState } from "react";
import { useQuem, Nomes } from "../Quem";
import type { LS } from "../store";
import type { Nav } from "../App";
import { AREA_META } from "./Home";
import { useIntel } from "./Intel";
import { Nucleo, type Entra, type Sai } from "../Nucleo";
import { type LO, compLabel, pct, isBid, MIN_PREV, parte, FamCtx, famIds, pagos, dosP, moveu, nomeHosp } from "../lonora";
import { useMe } from "../me";
import { today } from "../ui";
import { supa } from "@/lib/supa";
import { Capa, fatos } from "../Folha";
import { diasAte } from "@/lib/intel/prazos";
import { oUF, OUF, noLugar, doLugar, maiu, THEMES } from "@/lib/intel/themes";
import { emDias, diversify, SRC_COLOR, SRC_LABEL, SRC_HINT, TONE, type Insight, type Src as SrcK, type Tone } from "../insights";
import { useObras } from "../lonora";
import { variaUF, lugar, soDe, semQuem, porQueFora, carimbo, proxAnunciado, proxTema } from "../livro";
import { edWait, edWhere, teveTema, type CI } from "../congressIntel";
import { Brain } from "../Brand";
import { LinesStrip } from "./Lines";
import { Congelar } from "./Empresa";
import { FamPicker } from "../FamPicker";
import { PERFIS, usePrefs, type Prefs } from "../prefs";
import { Bar, Base, EdBadge, Head, InsightCard, InsightRow, Onboarding, Pulse, ShareRing, Src, Wait, When, brlShort, cap1, fmtD, fmtN, frase, frase1, motivo, place, thesisOf, ufName, useCI, useInsights, useSignals, useTerritory } from "./Lonora";
const decap1 = (t: string) => (t && !/^[A-Z]{2}/.test(t) ? t.charAt(0).toLowerCase() + t.slice(1) : t);
/** alta em água, queda em laranja, estável sem cor */
const tomG = (g?: number | null) => (!g ? "" : g > 0 ? "a" : "l");
/** os três maiores hospitais da rede, pelo nome */
const hospNomes = (lo: LO, cs: string[]) => { const l = lo.hospitals.filter((h) => cs.includes(h.cnes)).slice(0, 3).map((h) => h.name); return l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`; };
/** Mapa das fontes cruzadas: cada base com o que trouxe, todas ligadas ao núcleo de cruzamento. */
function CrossHero({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const q12 = lo.hospitals.reduce((a, h) => a + h.q12, 0);
  const spec = lo.peopleBR.n;
  const prices = lo.buys.reduce((a, b) => a + (b.prices?.length || 0), 0);
  const SG = useSignals(ls, lo), famTalks = SG.famLessons.length, famEds = SG.aortaCongs.size;
  const pz = lo.pulse, pNow = pz[pz.length - 1]?.stats, pOld = [...pz].reverse().find((p) => Date.parse(p.day) <= Date.parse(pz[pz.length - 1]?.day || "") - 6 * 864e5)?.stats;
  const dw = (k: string) => (pNow && pOld && Number(pNow[k]) - Number(pOld[k])) || 0;
  const wk: Record<string, number> = { SUS: dw("q12"), CNES: dw("especialistas"), PNCP: dw("editais"), Congressos: dw("palestras_tema"), "Ciência": dw("publicacoes"), Estudos: dw("estudos") };
  const E = (k: SrcK, valor: string, frase: string, go: string): Entra => ({ id: k, nome: SRC_LABEL[k], cor: SRC_COLOR[k], valor, frase, dica: SRC_HINT[k], semana: wk[k] > 0 ? `+${fmtN(wk[k])} na semana` : undefined, go: () => nav.go(go as any) });
  const n0 = lo.hospitals.filter((h) => h.q12).length, tema = lo.fam?.members ? "sobre as suas linhas" : `sobre ${lo.fam?.short.toLowerCase()}`;
  // base sem nada para a linha não entra no desenho (nunca um zero na tela)
  const entra = [
    q12 ? E("SUS", fmtN(q12), `${lo.fam?.proc} em 12 meses, em ${fmtN(n0)} hospitais`, "hospitais") : null,
    spec ? E("CNES", fmtN(spec), `especialistas em ${fmtN(lo.peopleBR.hosp)} estabelecimentos`, "hospitais") : null,
    lo.buys.length ? E("PNCP", fmtN(lo.buys.length), `editais com itens da linha${prices ? ` e ${fmtN(prices)} preços homologados` : ""}`, "compras") : null,
    famTalks ? E("Congressos", fmtN(famTalks), `aulas ${tema}, em ${fmtN(famEds)} ${famEds === 1 ? "congresso" : "congressos"}`, "eventos") : null,
    lo.works.length ? E("Ciência", fmtN(lo.works.length), "publicações com autor no Brasil", "ciencia") : null,
    lo.trials.length ? E("Estudos", fmtN(lo.trials.length), "estudos clínicos com centro no Brasil", "ciencia") : null,
  ].filter(Boolean) as Entra[];
  const sai = (Object.keys(TONE) as Tone[]).map((t) => ({ t, l: ins.filter((x) => x.tone === t) })).filter((x) => x.l.length).sort((a, b) => b.l.length - a.l.length).slice(0, 6).map(({ t, l }): Sai => ({ id: t, nome: TONE[t].l, cor: TONE[t].c, n: l.length, ex: l[0].title, go: () => nav.go(l[0].go[0], l[0].go[1]) }));
  if (!ins.length || entra.length < 2) return null;
  const ext = ["", "", "Duas", "Três", "Quatro", "Cinco", "Seis"][entra.length] || fmtN(entra.length);
  return <Nucleo entra={entra} sai={sai} total={ins.length} go={() => nav.go("descobertas")} titulo={<>{ext} bases entram. Cruzadas, viram <em>{fmtN(ins.length)} {ins.length === 1 ? "sinal" : "sinais"} de mercado</em>.</>} nota="Números do Brasil inteiro, nas linhas que você acompanha. Toque em qualquer um para abrir." />;
}


/* ───────────── Sistema vivo: batimento e "hoje" ───────────── */
/** "Hoje": o que mudou desde a última visita + o que merece atenção agora. Tudo com data e fonte. */
function TodayBrief({ ls, lo, ins, nav }: { ls: LS; lo: LO; ins: Insight[]; nav: Nav }) {
  const ci = useCI(ls, lo);
  const key = `lonora.visto.${ls.area}.${lo.fam?.id || "-"}`;
  const [since] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  useEffect(() => { const t = setTimeout(() => { try { localStorage.setItem(key, new Date().toISOString()); } catch {} }, 8000); return () => clearTimeout(t); }, [key]);
  const tday = today();
  const firstAll = ls.congresses.map((c) => c.first_seen_at || "").filter(Boolean).sort()[0] || "";
  const bootEnd = firstAll ? new Date(Date.parse(firstAll) + 7 * 864e5).toISOString() : "";
  // programação nova = de congresso que ainda vai acontecer (ler hoje a grade de 2021 não é novidade de mercado)
  const futIds = new Set(ls.congresses.filter((c) => (c.end_date || c.start_date || "") >= tday).map((c) => c.id));
  const countFrom = (from: string) => ({
    newC: ls.congresses.filter((c) => c.status !== "descartado" && (c.first_seen_at || "") > from && (c.first_seen_at || "") > bootEnd && (c.start_date || "") >= tday),
    newP: new Set(((ls as any).files || []).filter((f: any) => futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd).map((f: any) => f.congress_id)).size,
    newB: lo.buys.filter((b) => (b.published_at || "") > from).length,
    newS: ins.filter((x) => (x.first_seen || "") > from).length,
  });
  // nunca abre com tudo zerado: se nada mudou desde a última visita, mostra 7 dias; se ainda nada, 30 dias
  const d7 = new Date(Date.now() - 7 * 864e5).toISOString(), d30 = new Date(Date.now() - 30 * 864e5).toISOString();
  const tries: [string, string][] = [...(since ? [[since, "visita"] as [string, string]] : []), [d7, "7"], [d30, "30"]];
  const pick = tries.find(([f]) => { const c = countFrom(f); return c.newC.length + c.newP + c.newB + c.newS > 0; }) || tries[tries.length - 1];
  const from = pick[0], winL = pick[1];
  const { newC, newP, newB, newS } = countFrom(from);
  // próximo congresso com o tema na programação, por DATA (nunca por nota)
  const next = proxTema(ci), diz = (x: CI) => (x.base ? `${x.famTalks} aula${x.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(x)}` : edWait(x));
  const soon = ci.filter((x) => x.future && !x.predicted && (x.daysTo ?? 999) <= 30).sort((a, b) => (a.daysTo || 0) - (b.daysTo || 0))[0];
  const meus = usePrefs().prefs?.ufs || [], meu = (u?: string | null) => !meus.length || (!!u && meus.includes(u));
  const bids = lo.buys.filter(isBid).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || "")), closing = bids.find((b) => meu(b.uf)) || bids[0];
  // o edital já tem o seu lugar: o outro destaque é de outro assunto, de preferência nos estados da pessoa
  const outros = ins.filter((x) => x.tone !== "agenda" && !(closing && (x.buy?.id === closing.id || x.id.startsWith("jan")))), top = outros.find((x) => meus.length && !!x.uf && meus.includes(x.uf)) || outros[0];
  const d = new Date().toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", timeZone: "America/Sao_Paulo" });
  const tiles: { k: string; l: string; go?: () => void }[] = [
    ...(lo.signals.length ? [{ k: fmtN(newS), l: `sina${newS === 1 ? "l novo" : "is novos"}`, go: () => nav.go("descobertas") }] : []),
    { k: fmtN(newC.length), l: `congresso${newC.length === 1 ? "" : "s"} anunciado${newC.length === 1 ? "" : "s"}`, go: () => nav.go("eventos") },
    { k: fmtN(newP), l: `programaç${newP === 1 ? "ão nova publicada" : "ões novas publicadas"}`, go: () => nav.go("eventos") },
    { k: fmtN(newB), l: newB === 1 ? "edital novo com itens da linha" : "editais novos com itens da linha", go: () => nav.go("compras") },
  ];
  // nunca um zero na frente: mostra só o que mudou; se for pouco, completa com o panorama de hoje (o que está valendo)
  const moved = tiles.filter((x) => x.k !== "0");
  const openB = lo.buys.filter(isBid).length, futC = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).length;
  const stock = [
    { k: fmtN(ins.length), l: "sinais ativos agora", go: () => nav.go("descobertas"), stock: true },
    { k: fmtN(openB), l: `edita${openB === 1 ? "l aberto" : "is abertos"}`, go: () => nav.go("compras"), stock: true },
    { k: fmtN(futC), l: "congressos nos próximos 12 meses", go: () => nav.go("eventos"), stock: true },
  ].filter((x) => x.k !== "0");
  const show: { k: string; l: string; go?: () => void; stock?: boolean }[] = moved.length >= 2 ? moved : [...moved, ...stock].slice(0, 4);
  const focus: { tag: string; t: string; s: string; go: () => void }[] = [];
  if (soon) focus.push({ tag: cap1(emDias(soon.daysTo, soon.status === "acontecendo")), t: soon.c.name, s: `${[soon.c.city, soon.c.state].filter(Boolean).join("/")}${soon.base ? ` · ${soon.famTalks ? `${soon.famTalks} aula${soon.famTalks === 1 ? "" : "s"} sobre ${lo.fam?.short.toLowerCase()} ${edWhere(soon)}` : ""}` : " · aguardando programação"}`, go: () => nav.go("eventos", soon.c.id) });
  else if (next) focus.push({ tag: !next.base ? "Próximo congresso que já teve o tema" : "Próximo congresso com o tema", t: next.c.name, s: `${next.predicted ? "edição prevista" : emDias(next.daysTo, next.status === "acontecendo")} · ${diz(next)}`, go: () => nav.go("eventos", next.c.id) });
  if (top) focus.push({ tag: TONE[top.tone].l, t: top.title, s: frase1(top.body), go: () => nav.go(top.go[0], top.go[1]) });
  if (closing) focus.push({ tag: meus.length && !meu(closing.uf) ? "Edital encerrando, fora dos seus estados" : "Edital encerrando", t: closing.orgao_name || "Órgão público", s: `encerra em ${new Date(closing.closes_at!).toLocaleDateString("pt-BR")}${closing.uf ? ` · ${closing.uf}` : ""}`, go: () => nav.go("compras", closing.id) });
  else if (next && soon && next.c.id !== soon.c.id) focus.push({ tag: !next.base ? "Próximo congresso que já teve o tema" : "Próximo congresso com o tema", t: next.c.name, s: `${next.predicted ? "edição prevista" : emDias(next.daysTo, next.status === "acontecendo")} · ${diz(next)}`, go: () => nav.go("eventos", next.c.id) });
  return (
    <section className="rd-hj">
      <header><h2>{!moved.length ? "Panorama de hoje" : winL === "visita" && since ? "Desde a sua última visita" : `Nos últimos ${winL} dias`}</h2><span>{!moved.length ? "Sem mudanças nos últimos 30 dias. Isto é o que está valendo agora." : winL === "visita" && since ? `${new Date(since).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}, às ${new Date(since).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : cap1(d)}</span></header>
      <div className="rd-n">{show.map((x) => <button key={x.l} onClick={x.go}><b>{x.k}</b>{x.l}</button>)}</div>
      {focus.length ? <div className="rd-f">{focus.slice(0, 3).map((f, i) => <button key={i} onClick={f.go}><em>{f.tag}</em><b>{f.t}</b><small><Tm>{f.s}</Tm></small></button>)}</div> : null}
    </section>
  );
}

/* ───────────── 1. Visão (as 5 perguntas) ───────────── */
export function LoOverview({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const obras = useObras(lo);
  const S = useSignals(ls, lo);
  const ci = useCI(ls, lo);
  const ins = useInsights(ls, lo);
  if (!lo.ready) return <Wait lo={lo} />;
  const H = lo.hospitals.filter((h) => h.q12 > 0);
  const q12 = H.reduce((a, h) => a + h.q12, 0);
  const ref = lo.hospitals[0]?.ref_comp;
  const byUf = new Map<string, { q: number; p: number }>();
  for (const h of lo.hospitals) { if (!h.uf) continue; const v = byUf.get(h.uf) || { q: 0, p: 0 }; v.q += h.q12; v.p += h.qprev; byUf.set(h.uf, v); }
  const ufMoves = !lo.full ? [] : [...byUf.entries()].filter(([u, v]) => v.p >= MIN_PREV && !lo.gapUF.has(u)).map(([uf, v]) => ({ uf, ...v, d: variaUF(lo, uf) ?? 0 })).sort((a, b) => b.d - a.d);
  const aortaC = [...S.aortaCongs.entries()].map(([id, n]) => ({ c: ls.byId.get(id), n })).filter((x) => x.c && (x.c.end_date || x.c.start_date || "") < today() && (x.c.start_date || "") >= new Date(Date.parse(today()) - 730 * 864e5).toISOString().slice(0, 10)).sort((a, b) => (b.c!.start_date || "").localeCompare(a.c!.start_date || ""));
  // decidir é no futuro: próximos 12 meses que têm o tema na programação ou que já o tiveram na edição anterior (sem número emprestado)
  const nextCg = ci.filter((x) => x.future && teveTema(x) && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const speakers = new Map<string, { name: string; congs: Set<string> }>();
  for (const t of S.famTalks) { const v = speakers.get(t.person_id) || { name: t.medico, congs: new Set() }; v.congs.add(t.congress_id); speakers.set(t.person_id, v); }
  const spk = [...speakers.entries()].sort((a, b) => a[1].name.localeCompare(b[1].name, "pt-BR"));
  const brAuthors = new Set<string>(); for (const w of obras) for (const a of w.authors || []) if (a.br && a.name) brAuthors.add(a.name);
  const Q = ({ n, q, a, children, go, goL }: { n: number; q: string; a: React.ReactNode; children?: React.ReactNode; go?: () => void; goL?: string }) => (
    <section className="lo-q">
      <div className="lo-q-n">{n}</div>
      <div className="lo-q-b">
        <h3>{q}</h3>
        <p className="lo-a"><Tm>{a}</Tm></p>
        {children}
        {go ? <button className="lo-more" onClick={go}>{goL || "Ver tudo"} →</button> : null}
      </div>
    </section>
  );
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title={lo.fam?.members ? "Radar de mercado" : `Radar · ${lo.fam?.short || ""}`} sub="Tudo o que a Lonora lê, cruzado em um só lugar. O que entrou, o que saiu e o que pede atenção hoje." />
      <CrossHero ls={ls} lo={lo} ins={ins} nav={nav} />
      <TodayBrief ls={ls} lo={lo} ins={ins} nav={nav} />
      <Pulse lo={lo} />
      {ins.length ? (
        <section className="lo-detect">
          <div className="lo-detect-h"><h2><span className="lo-spark" />Inteligência Lonora</h2><p>O que só aparece quando as bases se cruzam.</p><button className="lo-more" onClick={() => nav.go("descobertas")}>Ver os {ins.length} sinais →</button></div>
          <div className="lo-sig-list">{diversify(ins, 6).map((x) => <InsightRow key={x.id} x={x} nav={nav} />)}</div>
        </section>
      ) : null}
      <StrategicStrip ls={ls} lo={lo} nav={nav} />
      <h2 className="lo-h2">As cinco perguntas estratégicas</h2>
      <div className="lo-qs">
        <Q n={1} q={`Quais hospitais concentram ${lo.fam?.proc}?`} go={() => nav.go("hospitais")} goL="Todos os hospitais"
          a={H.length ? <>Os 10 primeiros concentram <b>{parte(H.slice(0, 10).reduce((a, h) => a + h.q12, 0) / (q12 || 1))}</b> {dosP(lo.fam?.proc)} {fmtN(q12)} {lo.fam?.proc} {pagos(lo.fam?.proc)} pelo SUS nos 12 meses até {compLabel(ref)}.</> : "A produção do SUS ainda está sendo carregada."}>
          {H.slice(0, 6).map((h) => <a key={h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("hospitais", h.cnes)}><span><b>{h.name}</b><small>{h.city || "Cidade não informada"} · {h.uf} · CNES {h.cnes}</small></span><Bar v={h.q12} max={H[0].q12} /><b>{fmtN(h.q12)}</b></a>)}
        </Q>
        <Q n={2} q="Quais regiões mudaram de volume?" go={() => nav.go("hospitais")} goL="Ver por estado"
          a={ufMoves.length ? <>Maior alta: <b>{ufName(ufMoves[0].uf)}</b> ({pct(ufMoves[0].d)}).{ufMoves[ufMoves.length - 1].d < 0 ? <> Maior queda: <b>{ufName(ufMoves[ufMoves.length - 1].uf)}</b> ({pct(ufMoves[ufMoves.length - 1].d)}).</> : " Todos os estados comparáveis em alta."} Comparação dos últimos 12 meses com os 12 anteriores.</> : <>A comparação precisa de 24 meses de produção. Já carregados: <b>{lo.comps.length} de 24</b> — o motor completa a série nas próximas execuções.{byUf.size ? " Por enquanto, os estados com mais procedimentos:" : ""}</>}>
          {!ufMoves.length ? [...byUf.entries()].sort((a, b) => b[1].q - a[1].q).slice(0, 6).map(([uf, v]) => <div key={uf} className="ix-row"><span>{ufName(uf)}</span><Bar v={v.q} max={Math.max(...[...byUf.values()].map((x) => x.q))} /><b>{fmtN(v.q)}</b></div>) : null}
          {[...ufMoves.slice(0, 3), ...ufMoves.slice(-3).reverse()].filter((x, i, l) => l.indexOf(x) === i).map((x) => <div key={x.uf} className="ix-row"><span>{ufName(x.uf)}</span><Bar v={x.q} max={Math.max(...ufMoves.map((u) => u.q))} color={x.d >= 0 ? "#1FC8B0" : "#F59A4A"} /><b>{pct(x.d)}</b></div>)}
        </Q>
        <Q n={3} q="Quais próximos congressos têm ou já tiveram o tema na programação?" go={() => nav.go("eventos")} goL="Todos os congressos"
          a={nextCg.length ? <><b>{nextCg.length}</b> congresso{nextCg.length === 1 ? "" : "s"} dos próximos 12 meses {nextCg.every((x) => !x.base) ? (nextCg.length === 1 ? "já teve" : "já tiveram") : nextCg.every((x) => x.base) ? (nextCg.length === 1 ? "tem" : "têm") : "têm ou já tiveram"} {lo.fam?.short.toLowerCase()} na programação{nextCg.some((x) => !x.base) ? "; onde a Lonora ainda aguarda a nova, não há número" : ""}. O primeiro: <b>{nextCg[0].c.name}</b>.</> : `Nenhum congresso dos próximos 12 meses com ${lo.fam?.short.toLowerCase()} na programação lida até agora.`}>
          {nextCg.slice(0, 6).map((x) => <a key={x.c.id} className="ix-li lo-li-when" onClick={() => nav.go("eventos", x.c.id)}><When status={x.status} days={x.daysTo} date={x.c.start_date} /><b>{x.c.name}</b><small>{place(x.c.city, x.c.state)}{x.famTalks ? <> · {x.famTalks} aula{x.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}</> : null}<Base x={x} /></small></a>)}
          {aortaC.length ? <p className="lo-evid">Evidência: nos últimos 2 anos, {aortaC.length} congressos já realizados somaram {fmtN(aortaC.reduce((a, x) => a + x.n, 0))} aulas sobre {lo.fam?.short.toLowerCase()}. <a onClick={() => nav.go("congressos")}>Ver na agenda →</a></p> : null}
        </Q>
        <Q n={4} q="Quais profissionais aparecem nessas sessões ou em publicações?" go={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos")} goL={THEMES[ls.area] ? "Perfis de palestrantes" : "Médicos"}
          a={<>{fmtN(spk.length)} médicos palestraram sobre {lo.fam?.short.toLowerCase()} nas programações públicas{(() => { const n = spk.filter(([id]) => lo.linksBy.byPerson.has(id)).length; return n ? <>, <b>{fmtN(n)}</b> deles no cadastro de hospitais da base</> : null; })()}. Outros {fmtN(brAuthors.size)} autores com vínculo no Brasil publicaram sobre o tema desde 2021. Lista de A a Z, só com fatos.</>}>
          <div className="lo-names">{spk.slice(0, 18).map(([id, v]) => <a key={id} onClick={() => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id)}>{v.name}<small>{v.congs.size}</small></a>)}</div>
        </Q>
        <Q n={5} q="Quais hospitais juntam vários sinais?" go={() => nav.go("oportunidades")} goL="Todas as oportunidades"
          a={S.ranked.length ? <><b>{S.ranked[0].h.name}</b> é o que mais faz: {decap1(motivo(lo, S.ranked[0]))}.</> : "Os sinais aparecem quando a produção do SUS estiver carregada."}>
          {S.ranked.slice(0, 6).map((x) => <a key={x.h.cnes} className="ix-row ix-click lo-hrow" onClick={() => nav.go("oportunidades", x.h.cnes)}><span><b>{x.h.name}</b><small>{x.h.city || "Cidade não informada"} · {x.h.uf}. {motivo(lo, x, false)}</small></span><Bar v={x.h.q12} max={Math.max(...S.ranked.slice(0, 6).map((y) => y.h.q12))} color="#0a1733" /><b>{fmtN(x.h.q12)}</b></a>)}
        </Q>
      </div>
      <Src>Fontes: produção do SUS (SIH/DATASUS: internações aprovadas, por mês de processamento), cadastro de hospitais e especialistas (CNES), compras públicas (PNCP), ciência (OpenAlex), estudos clínicos (ClinicalTrials.gov) e programações públicas de congressos. Não inclui saúde suplementar nem particular. Inteligência informativa a partir de dados públicos; não é recomendação comercial.</Src>
    </div>
  );
}
const dateCell = (x: CI) => x.predicted ? new Date(x.c.start_date! + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "numeric" }).replace(".", "") : fmtD(x.c.start_date);
/** Vitrine do Radar: os próximos congressos com o tema na programação, por DATA (nunca por nota). */
function StrategicStrip({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ci = useCI(ls, lo);
  const list = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365 && teveTema(x)).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 4);
  if (!list.length) return null;
  return (
    <section className="lo-detect">
      <div className="lo-detect-h"><h2><span><Tm>{list.every((x) => !x.base) ? <>Próximos congressos que já tiveram {lo.fam?.short.toLowerCase()}</> : <>Próximos congressos e {lo.fam?.short.toLowerCase()}</>}</Tm></span></h2><p>Em ordem de data, sem avaliação.</p><button className="lo-more" onClick={() => nav.go("eventos")}>Ver todos →</button></div>
      <div className="lo-cg-grid">
        {list.map((x) => (
          <button key={x.c.id} className="lo-cg" onClick={() => nav.go("eventos", x.c.id)}>
            <div className="lo-cg-top"><span className="lo-cg-date"><b>{dateCell(x)}</b><small>{x.predicted ? "data prevista" : emDias(x.daysTo, x.status === "acontecendo")}</small></span></div>
            <b className="lo-cg-n">{x.c.name}</b>
            <small className="lo-cg-l">{[x.c.city, x.c.state].filter(Boolean).join("/") || "Local a confirmar"}</small>
            <EdBadge x={x} />
            {x.famTalks ? <small className="lo-cg-f"><b>{x.famTalks}</b> aula{x.famTalks === 1 ? "" : "s"} sobre {lo.fam?.short.toLowerCase()}{x.famHosp.length ? <> · palestrantes em <b>{x.famHosp.length}</b> hospita{x.famHosp.length === 1 ? "l" : "is"}</> : null}</small> : null}
          </button>
        ))}
      </div>
    </section>
  );
}



/** Com várias linhas, o boletim abre pela notícia da semana e, embaixo, uma manchete por linha. */
function BulletinIndex({ lo }: { lo: LO }) {
  const { fams, setSel } = useContext(FamCtx);
  const ids = famIds(lo.fam).join(",");
  const [rows, setRows] = useState<{ family: string; edition: number; week_start: string; stats: any; items: any }[] | null>(null);
  useEffect(() => { let on = true; const l = ids.split(","); supa().from("lo_digests").select("family,edition,week_start,stats,items").in("family", l.slice(0, 40)).order("week_start", { ascending: false }).order("family").limit(120).then(({ data }) => { if (!on) return; const m = new Map<string, any>(); for (const d of data || []) if (!m.has(d.family)) m.set(d.family, d); setRows([...m.values()]); }, () => on && setRows([])); return () => { on = false; }; }, [ids]);
  if (!rows) return <Waiting>Abrindo a edição desta semana…</Waiting>;
  const l = rows.map((r) => ({ r, f: fams.find((x) => x.id === r.family), t: r.items?.top?.[0] })).filter((x) => x.f).sort((a, b) => b.r.week_start.localeCompare(a.r.week_start) || (b.r.stats?.ativos || 0) - (a.r.stats?.ativos || 0));
  if (!l.length) return <Instead tone="agua">A próxima edição sai na segunda-feira, depois da leitura completa das fontes.</Instead>;
  const sem = l[0].r.week_start, desta = l.filter((x) => x.r.week_start === sem), soma = (k: string) => desta.reduce((a, x) => a + (x.r.stats?.[k] || 0), 0), ht = (x: any) => (x.cnes ? String(x.title).replace(/^([^:]+)(?=:)/, (n: string) => nomeHosp(n)) : x.title);
  return (
    <>
      <Capa pg="boletim" k={<>Semana de {new Date(sem + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</>} t={desta[0].t ? <>{ht(desta[0].t)}.</> : <>A semana das suas linhas em uma página.</>} p={desta[0].t ? <p>É a notícia que abre a edição de {desta[0].f!.short.toLowerCase()}. As outras linhas estão logo abaixo.</p> : null}
        list={fatos(soma("novos") ? { k: "Surgiram na semana", v: soma("novos"), u: soma("novos") === 1 ? "sinal novo" : "sinais novos" } : null, { k: "Valendo nesta edição", v: soma("ativos"), u: "sinais", s: `somando ${desta.length} linhas` })} />
      <h2 className="lo-h2">Uma manchete por linha</h2>
      <div className="bo-l">{l.map(({ r, f, t }) => (
        <button key={r.family} onClick={() => setSel([r.family])}><span className="l"><b>{f!.short}</b><small>Edição nº {r.edition}, de {new Date(r.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}</small></span><span className="m">{t ? ht(t) : "Agenda e mercado da semana"}</span><small className="n">{r.stats?.ativos ? `${fmtN(r.stats.ativos)} ${r.stats.ativos === 1 ? "sinal" : "sinais"} para ler` : "agenda da semana"}</small></button>
      ))}</div>
    </>
  );
}

/* ───────────── 11. Boletim de Inteligência (edição semanal numerada) ───────────── */
export function LoBulletin({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [i, setI] = useState(0), { prefs } = usePrefs(), meus = prefs?.ufs || [];
  if (!lo.ready) return <Wait lo={lo} />;
  const ed = lo.digests[i], ufDe = new Map(lo.hospitals.map((h) => [h.cnes, h.uf])), meu = (x: any) => meus.length > 0 && meus.includes((x.cnes && ufDe.get(x.cnes)) || x.uf || (x.go?.[0] === "mapa" ? x.go[1] : ""));
  const st = ed?.stats || {};
  const top: Insight[] = (ed?.items?.top || []).map((x: any) => ({ ...x, w: 0, title: x.cnes ? String(x.title).replace(/^([^:]+)(?=:)/, (n: string) => nomeHosp(n)) : x.title })).sort((a: any, b: any) => Number(meu(b)) - Number(meu(a))); // o que é dos estados da pessoa abre a edição
  const nMeus = top.filter(meu).length;
  const cg: { id: string; name: string; start: string; uf: string; famTalks?: number; hosp?: number; status?: string; base?: string | null }[] = ed?.items?.congressos || [];
  const wk = ed ? new Date(ed.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "long", year: "numeric" }) : "";
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Boletim da semana" sub="Toda segunda-feira, a semana em uma página: o que surgiu, o que mudou e os congressos que vêm aí." right={ed ? <button className="lx-xls no-print" onClick={() => window.print()}><span className="lx-kind" style={{ background: "#0a1733" }}>PDF</span>Baixar edição</button> : null} />
      {!ed ? (lo.fam?.members ? <BulletinIndex lo={lo} /> : <div className="ix-box"><Instead tone="agua">A primeira edição desta linha sai na próxima segunda-feira.</Instead></div>) : (
        <>
          {lo.digests.length > 1 ? <div className="lo-lens no-print">{lo.digests.map((d, k) => <button key={d.id} className={k === i ? "on" : ""} onClick={() => setI(k)}>Nº {d.edition} · {new Date(d.week_start + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" })}</button>)}</div> : null}
          <Capa pg="boletim" k={<>Edição nº {ed.edition}, semana de {wk}</>} t={top[0] ? <>{top[0].title}.</> : <>A semana em uma página.</>} p={<p>{st.ativos ? <>{nMeus ? (meus.length === 1 ? "É a notícia do seu estado nesta semana." : "É a notícia dos seus estados nesta semana.") : meus.length ? "É a notícia que abre a semana no Brasil; nos seus estados, nenhum aviso ficou entre os principais." : "É a notícia que abre a semana."} Ao todo, <b>{fmtN(st.ativos)} {st.ativos === 1 ? "sinal" : "sinais"}</b> {st.ativos === 1 ? "valia" : "valiam"} nesta edição{st.novos ? <>, {fmtN(st.novos)} {st.novos === 1 ? "novo" : "novos"}</> : null}.</> : lo.fam?.label}</p>}
            list={fatos({ k: "Produção no SUS", v: st.q12, s: `${lo.fam?.proc} em 12 meses` }, { k: "Hospitais", v: st.hospitais, s: "com produção na linha" }, { k: "Aulas do tema", v: st.palestras_tema, s: "nas programações já lidas" }, { k: "Editais públicos", v: st.editais, s: "da linha na base, abertos e encerrados" })} />
          <h2 className="lo-h2">Os sinais da semana</h2>
          <div className="lo-ins-grid">{top.map((x) => <InsightCard key={x.id} x={x} nav={nav} detail />)}</div>
          {cg.length ? (
            <>
              <h2 className="lo-h2">{cg.some((c) => c.base) ? "Próximos congressos e o tema" : "Próximos congressos com o tema na programação"}</h2>
              <div className="lo-cg-grid">{cg.map((c) => <button key={c.id} className="lo-cg" onClick={() => nav.go("eventos", c.id)}><div className="lo-cg-top"><span className="lo-cg-date"><b>{c.status === "prevista" ? `${new Date(c.start + "T12:00:00").toLocaleDateString("pt-BR", { month: "short", year: "2-digit" }).replace(". de ", "/").replace(".", "")}` : fmtD(c.start)}</b>{c.uf ? <small>{c.uf}</small> : null}</span></div><b className="lo-cg-n">{c.name}</b>{c.famTalks && !c.base ? <small className="lo-cg-f"><b>{c.famTalks}</b> aula{c.famTalks === 1 ? "" : "s"} do tema{c.hosp ? <> · <b>{c.hosp}</b> hospita{c.hosp === 1 ? "l" : "is"} na rede</> : null}</small> : <small className="lo-cg-l">{c.status === "prevista" ? "edição prevista" : "programação em acompanhamento"}</small>}</button>)}</div>
            </>
          ) : null}
          <Src>Edição fechada em {new Date(ed.created_at).toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" })}, por regras fixas, sem IA. Os números são a foto daquele dia.</Src>
        </>
      )}
    </div>
  );
}

/* ═════════════ Briefing executivo · recorte por perfil · conclusões ═════════════ */
const printBrief = () => { document.body.classList.add("print-brief"); setTimeout(() => { window.print(); document.body.classList.remove("print-brief"); }, 60); };

/** Página de entrada: briefing executivo numerado, com três conclusões na ordem do perfil. */
export function LoBriefing({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const S = useSignals(ls, lo);
  const ci = useCI(ls, lo);
  const T = useTerritory(lo, S);
  const { me } = useMe();
  const Q = useQuem(ls, lo, useIntel(ls).talks as any);
  const { prefs, loaded, save } = usePrefs();
  const [edit, setEdit] = useState(false);
  if (!lo.ready) return <Wait lo={lo} />;
  const p: Prefs = prefs || { perfil: "marketing", ufs: [] };
  const inT = (uf?: string | null) => !p.ufs.length || (!!uf && p.ufs.includes(uf));
  const qs = lo.hospitals.map((h) => h.q12).filter((x) => x > 0).sort((a, b) => a - b);
  const pctl = (q: number) => { let i = 0; while (i < qs.length && qs[i] < q) i++; return qs.length ? i / qs.length : 0; };
  // congressos dos próximos 12 meses com o tema na programação, por DATA: a Lonora descreve, não indica
  const nmOf = new Map(ls.people.map((p) => [p.id, p.name])), gente = (ids: string[]) => ids.filter((id) => nmOf.has(id)).map((id) => ({ id, name: nmOf.get(id)! })).sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const fut = ci.filter((x) => x.future && teveTema(x) && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const futAll = ci.filter((x) => x.future && (x.daysTo ?? 999) <= 365).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  // a lista mistura os 3 mais próximos no calendário com os que já têm o tema na programação lida (sempre por data)
  const bfRows = [...new Map([...fut.slice(0, 3), ...futAll.slice(0, 3)].map((x) => [x.c.id, x])).values()].sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 5);
  const predUF = new Set(futAll.filter((x) => x.predicted && x.c.state).map((x) => x.c.state as string)), nPred = futAll.filter((x) => x.predicted).length;
  const allPrev = fut.length > 0 && fut.every((x) => !x.base);
  const contas = S.ranked.filter((r) => inT(r.h.uf)).slice(0, 5);
  // estados que mais crescem em %, só entre os que pesam no mercado (≥ 3% do volume nacional): sem exagero de base pequena
  const terr = T.rows.filter((r) => inT(r.uf) && r.g != null && (r.share >= 0.03 || p.ufs.length)).sort((a, b) => b.g! - a.g!).slice(0, 3);
  // recorte com menos de 3 estados: completa com a referência nacional (maiores altas entre os estados de peso), rotulada
  const ref = p.ufs.length && terr.length < 3 ? T.rows.filter((r) => !inT(r.uf) && r.g != null && r.share >= 0.03).sort((a, b) => b.g! - a.g!).slice(0, 4 - terr.length) : [];
  const recV = T.rows.filter((r) => inT(r.uf)).reduce((a, r) => a + r.q12, 0);
  const recR = lo.hospitals.filter((h) => inT(h.uf)).reduce((a, h) => a + (h.v12 || 0), 0);
  const ansR = lo.ans?.ready ? (p.ufs.length ? p.ufs.reduce((a, u) => a + (lo.ans!.byUf.get(u)?.value || 0), 0) : lo.ans.value) : 0;
  const recSpec = p.ufs.length ? p.ufs.reduce((a, u) => a + (lo.peopleUF.get(u)?.n || 0), 0) : 0;
  const short = (n: string) => n.split(/\s[–—-]\s/)[0].trim();
  const ed = lo.digests[0]?.edition;
  const date = new Date().toLocaleDateString("pt-BR", { day: "numeric", month: "long", year: "numeric" });
  const proc = lo.fam?.proc || "procedimentos";
  const topUF = terr[0], topC = proxAnunciado(futAll) || futAll[0], topT = proxTema(futAll), meuL = lugar(lo, p.ufs), foraU = porQueFora(meuL), semBR = semQuem(lugar(lo));
  const scope = p.ufs.length ? (p.ufs.length <= 3 ? p.ufs.map(ufName).join(", ") : `${p.ufs.length} estados`) : "Brasil";
  const sec = {
    congressos: (
      <section key="c" className="lo-bf-sec s-cong">
        <div className="lo-bf-k">Congressos · próximos 12 meses</div>
        {futAll.length ? <><h3>{futAll.length} congresso{futAll.length === 1 ? "" : "s"} nos próximos 12 meses. {fut.length ? <>Em {fut.length === futAll.length ? "todos" : fut.length === 1 ? "um deles" : `${fut.length} deles`} {allPrev ? "já se falou" : "se fala"} {lo.fam?.members ? "das suas linhas" : `de ${lo.fam?.short.toLowerCase()}`}. </> : null}{topC.predicted ? "O mais próximo tem data prevista" : "O primeiro com data anunciada"}: {short(topC.c.name)}{topC.predicted ? "" : `, ${topC.status === "acontecendo" ? "acontecendo agora" : emDias(topC.daysTo)}`}.{topT && topT !== topC ? <> O primeiro que já teve {lo.fam?.members ? "as suas linhas" : "o tema"}: {short(topT.c.name)}, {topT.predicted ? "previsto para daqui a" : "em"} {topT.daysTo} dias.</> : null}</h3>
          <p className="lo-bf-n2"><Tm>{facts(nPred && nPred < futAll.length ? `${futAll.length - nPred} com data anunciada e ${nPred} ${nPred === 1 ? "previsto" : "previstos"} pelo histórico` : null, fut.some((x) => !x.base) ? "cada um só mostra números depois que publica a própria programação" : null)}</Tm></p></> : <h3>O robô procura as próximas datas todo dia; a última edição de cada marca está em Congressos.</h3>}
        {futAll.length ? <div className="lo-bf-rings">
          {(() => { const pub = futAll.filter((x) => x.base).length; return pub ? <ShareRing size={62} v={pub / futAll.length} label="Com programação desta edição publicada" sub={`${pub} de ${futAll.length} congressos`} /> : null; })()}
          {(() => { const dt = futAll.filter((x) => !x.predicted).length; return dt ? <ShareRing size={62} v={dt / futAll.length} label="Já têm data anunciada" sub={`${dt} de ${futAll.length} congressos`} /> : null; })()}
          {(() => {
            // a relação que só a Lonora faz: palestrantes do tema → hospitais onde atuam (CNES) → peso no SUS (contagem distinta)
            const lidas = fut.map((x) => (x.base ? x : x.ant)).filter(Boolean) as CI[], hs = new Set(lidas.flatMap((x) => x.famHosp)), spk = new Set(lidas.flatMap((x) => x.famPeople));
            const tot = lo.hospitals.reduce((a, h) => a + h.q12, 0), vol = lo.hospitals.filter((h) => hs.has(h.cnes)).reduce((a, h) => a + h.q12, 0);
            return hs.size && tot ? <ShareRing size={62} v={vol / tot} label="Do volume SUS está nos hospitais de quem já falou do tema" sub={`${fmtN(spk.size)} palestrantes · ${fmtN(hs.size)} hospita${hs.size === 1 ? "l" : "is"}`} /> : null;
          })()}
        </div> : null}
        {bfRows.map((x) => (
          <div role="link" tabIndex={0} key={x.c.id} className="lo-bf-row" onClick={() => nav.go("eventos", x.c.id)}>
            <span className="lo-bf-n">{x.predicted ? (x.c.start_date ? `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(x.c.start_date.slice(5, 7)) - 1]}` : "prevista") : fmtD(x.c.start_date)}<small>{x.predicted ? "prevista" : x.status === "acontecendo" ? "agora" : emDias(x.daysTo)}</small></span>
            <span><b>{x.c.name}</b><small>{facts(x.c.state ? ufName(x.c.state) : null, x.famTalks ? `${x.famTalks} aula${x.famTalks === 1 ? "" : "s"} ${lo.fam?.members ? (lo.fam.members.length === lo.fams.length ? "das linhas da área" : "das suas linhas") : `sobre ${lo.fam?.short.toLowerCase()}`}` : null, null)}<Base x={x} /></small>{x.famPeople.length ? <small onClick={(e) => e.stopPropagation()}>Quem falou: <Nomes list={gente(x.famPeople)} max={3} go={(id) => nav.go("perfis", id)} />{x.famHosp.length ? <>. {x.famPeople.length === 1 ? "Atende" : "Atendem"} em {hospNomes(lo, x.famHosp)}</> : null}</small> : null}</span>
          </div>
        ))}
        <div className="lo-bf-src">Bases: produção SUS · hospitais e especialistas · programações · <a onClick={() => nav.go("eventos")}>Ver todos os congressos →</a></div>
      </section>
    ),
    contas: (
      <section key="a" className="lo-bf-sec s-acc">
        <div className="lo-bf-k">Hospitais · {scope}</div>
        {contas[0] ? <h3>{contas[0].h.name} é o que mais faz: {decap1(motivo(lo, contas[0]))}.</h3> : <h3>Amplie os estados: nestes estados o SUS ainda não registrou {proc} no período.</h3>}
        {contas.length ? <div className="lo-bf-rings">
          {(() => { const top = lo.hospitals.filter((h) => inT(h.uf) && h.q12 > 0).sort((a, b) => b.q12 - a.q12).slice(0, 6), q = top.reduce((x, h) => x + h.q12, 0); return <ShareRing size={62} v={q / Math.max(1, recV)} label={`do volume ${doLugar(p.ufs)} está nos ${top.length} maiores hospitais`} sub={`${fmtN(q)} ${proc}`} />; })()}
          {(() => { const top = lo.hospitals.filter((h) => inT(h.uf) && h.q12 > 0).sort((a, b) => b.q12 - a.q12).slice(0, 6), n = top.filter((h) => Q.daConta(h.cnes).length).length; return n ? <ShareRing size={62} v={n / top.length} label="Com médico que deu aula em congresso" sub={`${n} de ${top.length} maiores hospitais`} /> : null; })() /* os mesmos 6 maiores e a mesma regra da Personal (No palco): um número só nas duas telas */}
        </div> : null}
        {contas.map((r) => { const th = thesisOf(lo, r.h, pctl(r.h.q12), Q.daConta(r.h.cnes)); return (
          <a key={r.h.cnes} className="lo-bf-row" onClick={() => nav.go("hospitais", r.h.cnes)}>
            <span className="lo-bf-n" {...carimbo("hosp_vol", r.h.cnes)}>{fmtN(r.h.q12)}<small>em 12 meses</small></span>
            <span><b>{r.h.name}</b><small>{r.h.city}/{r.h.uf} · {th.t}</small></span>
          </a>
        ); })}
        <div className="lo-bf-src">Bases: produção SUS · cadastro CNES · compras públicas · congressos · <a onClick={() => nav.go("hospitais")}>Ver todos os hospitais →</a></div>
      </section>
    ),
    territorio: (
      <section key="t" className="lo-bf-sec s-ter">
        <div className="lo-bf-k">Território · onde o mercado se move</div>
        {topUF ? <h3>{p.ufs.length ? (terr.length > 1 ? topUF.g ? <>Entre os seus estados, {oUF(topUF.uf)} {topUF.g! >= 0 ? "é o que mais cresce" : "é o que menos cai"}: {pct(topUF.g!)} em 12 meses</> : <>Nos seus estados, nenhum volume mudou além da oscilação normal em um ano</> : <>{OUF(topUF.uf)}: {pct(topUF.g!)} em 12 meses{topUF.g! < 0 ? `, enquanto o Brasil ${moveu(T.g || 0)}` : ""}</>) : topUF.g! > 0 ? <>{OUF(topUF.uf)} é onde {proc} mais crescem entre os estados de peso: {pct(topUF.g!)} em 12 meses</> : <>Estados de peso em queda: {oUF(topUF.uf)} tem a menor ({pct(topUF.g!)})</>}{topUF.next ? `, com ${topUF.next} congresso${topUF.next === 1 ? "" : "s"} da especialidade com data anunciada` : predUF.has(topUF.uf) ? ", com congresso previsto pelo histórico da marca" : ", sem congresso com data anunciada"}.</h3> : <h3>Série de 24 meses ainda incompleta para comparar estados.</h3>}
        {foraU ? <p className="lo-bf-n2">{foraU}</p> : null}
        <div className="lo-bf-rings">
          <ShareRing size={62} v={p.ufs.length ? recV / (T.tot || 1) : terr.reduce((a, r) => a + r.share, 0)} label={p.ufs.length ? `${p.ufs.length === 1 ? "O seu estado" : "Os seus estados"} no volume do Brasil` : "Os 3 estados no volume do Brasil"} sub={`${fmtN(p.ufs.length ? recV : terr.reduce((a, r) => a + r.q12, 0))} ${proc}`} />
          {p.ufs.length && lo.peopleBR.n ? <ShareRing size={62} v={recSpec / lo.peopleBR.n} label={`Especialistas · ${scope}`} sub={`${fmtN(recSpec)} de ${fmtN(lo.peopleBR.n)} no Brasil`} /> : <ShareRing size={62} v={T.rows.filter((r) => r.g != null && r.g > 0).length / Math.max(1, T.rows.filter((r) => r.g != null).length)} label="Estados que cresceram" sub={`${T.rows.filter((r) => r.g != null && r.g > 0).length} de ${T.rows.filter((r) => r.g != null).length} com base de comparação`} />}
        </div>
        {terr.map((r) => (
          <a key={r.uf} className="lo-bf-row" onClick={() => nav.go("mapa", r.uf)}>
            <span className={`lo-bf-n ${r.g! >= 0 ? "up" : "down"}`}>{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {parte(r.share)} do volume nacional · {r.next ? `${r.next} congresso${r.next === 1 ? "" : "s"} em 12 meses` : predUF.has(r.uf) ? "congresso previsto pelo histórico da marca" : "sem data anunciada no estado"}</small></span>
          </a>
        ))}
        {ref.length ? <div className="lo-bf-sub-k">Referência nacional · maiores altas</div> : null}
        {ref.map((r) => (
          <a key={r.uf} className="lo-bf-row ref" onClick={() => nav.go("mapa", r.uf)}>
            <span className={`lo-bf-n ${r.g! >= 0 ? "up" : "down"}`}>{pct(r.g!)}<small>12 meses</small></span>
            <span><b>{ufName(r.uf)}</b><small>{fmtN(r.q12)} {proc} · {parte(r.share)} do volume nacional</small></span>
          </a>
        ))}
        {lo.ans?.ready ? (() => { const a = lo.ans!; const mineE = p.ufs.length ? p.ufs.reduce((x, u) => x + (a.byUf.get(u)?.events || 0), 0) : a.events; return (
          <a className="lo-bf-row ref" onClick={() => nav.go("mapa")}>
            <span className="lo-bf-n">{fmtN(mineE)}<small>planos de saúde</small></span>
            <span><b>Planos de saúde {noLugar(p.ufs)}</b><small>internações com {proc} pagas por planos, {compLabel(a.from)} a {compLabel(a.to)} · ANS</small></span>
          </a>
        ); })() : null}
        <div className="lo-bf-src">Bases: produção SUS{lo.ans?.ready ? " · ANS (planos de saúde)" : ""} · agenda de congressos · <a onClick={() => nav.go("mapa")}>Ver o território →</a></div>
      </section>
    ),
  };
  return (
    <div className="page fade-in lo-brief">
      {loaded && (!prefs || edit) ? <Onboarding initial={prefs} hospUFs={[...new Set(lo.hospitals.map((h) => h.uf).filter(Boolean) as string[])].sort()} onDone={(x) => { save(x); setEdit(false); }} onClose={prefs ? () => setEdit(false) : undefined} /> : null}
      <div className="lo-bf-cover">
        <Brain size={30} stroke={1.1} />
        <div className="lo-bf-cover-k">Briefing executivo{ed ? ` nº ${ed}` : ""}</div>
        <div className="lo-bf-cover-t">{lo.fam?.label}</div>
        <div className="lo-bf-cover-s">{date} · {scope}{me?.org?.name ? ` · preparado para ${me.org.name}` : ""}</div>
      </div>
      <header className="fo-top lo-bf-head">
        <h1>Resumo para a diretoria</h1>
        <div className="fo-tr"><Congelar ls={ls} lo={lo} nav={nav} /><button className="fo-bt" onClick={printBrief}>Exportar PDF</button><FamPicker /></div>
        <p>{!lo.fam?.members ? lo.fam?.label : lo.fam.members.length === lo.fams.length ? `Todas as linhas de ${AREA_META[ls.area].label.toLowerCase()}` : `${lo.fam.members.length} linhas`} · {scope} · {date}{ed ? ` · edição ${ed}` : ""}. Congressos, hospitais e território em uma página, para {PERFIS[p.perfil].l.toLowerCase()}.</p>
      </header>
      <Capa pg="briefing"
        t={lo.noSus ? <>{lo.fam?.short} não tem código próprio no SUS. A leitura desta linha vem dos congressos e da ciência.</> : lo.soAmb ? <>{lo.fam?.short} é feito no ambulatório, sem internação. O volume por unidade está em Hospitais; aqui, os congressos da linha.</> : <>{maiu(noLugar(p.ufs))}, o SUS pagou <b className="p" {...carimbo("vol", p.ufs)}>{fmtN(p.ufs.length ? recV : T.tot)} {proc}</b> em 12 meses{T.g != null ? (p.ufs.length ? <>{meuL.g != null ? (soDe(meuL) ? <>. {maiu(soDe(meuL))}, o volume <b className={tomG(meuL.g)} {...carimbo("varia", p.ufs)}>{moveu(meuL.g)}</b> em um ano</> : <>, volume que <b className={tomG(meuL.g)} {...carimbo("varia", p.ufs)}>{moveu(meuL.g)}</b> em um ano</>) : null}. No Brasil{semBR ? `, ${semBR}` : ""}, <b className={tomG(T.g)} {...carimbo("varia")}>{moveu(T.g)}</b></> : <>, volume que <b className={tomG(T.g)} {...carimbo("varia")}>{moveu(T.g)}</b> em um ano{semBR ? `, ${semBR}` : ""}</>) : null}.{topUF && topUF.g! > 0 && (!p.ufs.length || terr.length > 1) ? <> {OUF(topUF.uf)} é onde mais cresce, entre os {p.ufs.length ? "seus estados" : "estados de maior volume"}: <b className="a">{pct(topUF.g!)}</b>.</> : null}</>}
        list={fatos(
          topC ? { k: topC.predicted ? "Próximo congresso previsto" : "Próximo com data marcada", v: topC.daysTo || "agora", u: topC.daysTo ? (topC.daysTo === 1 ? "dia" : "dias") : undefined, s: short(topC.c.name) + (topC.predicted ? ", data prevista" : ""), go: () => nav.go("eventos", topC.c.id) } : null,
          contas[0] ? { k: "Hospital que mais faz", n: carimbo("hosp_vol", contas[0].h.cnes), v: contas[0].h.q12, u: "procedimentos", s: `${contas[0].h.name}, em 12 meses pelo SUS`, go: () => nav.go("hospitais", contas[0].h.cnes) } : null,
          recR ? { k: "Pagos pelo SUS", v: brlShort(recR), s: `12 meses até ${compLabel(lo.hospitals[0]?.ref_comp)}; reembolso, não faturamento` } : null,
          lo.ans?.ready && ansR ? { k: "Pagos por planos", v: brlShort(ansR), s: `${compLabel(lo.ans.from)} a ${compLabel(lo.ans.to)}, ANS` } : null)} />
      {/* três fatos para a reunião (31/12/2026, avaliação do Osvaldo): fato, evidência e o que pede atenção, sem recomendar compra nem patrocínio */}
      {(() => {
        const hj = today(), abertos = lo.buys.filter((b) => isBid(b) && inT(b.uf) && !!b.closes_at).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || "")), b0 = abertos[0];
        const g = p.ufs.length ? meuL.g : T.g, it: { f: React.ReactNode; e: string; a: React.ReactNode; bt?: [string, () => void] }[] = [];
        if (!lo.noSus && !lo.soAmb && (p.ufs.length ? recV : T.tot)) it.push({ f: <>{maiu(noLugar(p.ufs))}, o SUS pagou <b {...carimbo("vol", p.ufs)}>{fmtN(p.ufs.length ? recV : T.tot)} {proc}</b> em 12 meses.{g != null ? <> O volume <b {...carimbo("varia", p.ufs)}>{moveu(g)}</b> em um ano.</> : null}</>, e: `SIH/SUS, 12 meses até ${compLabel(lo.hospitals[0]?.ref_comp)}`, a: contas[0] ? <>Quem mais faz: <b>{nomeHosp(contas[0].h.name)}</b>. Veja em Hospitais quais contas puxaram a variação.</> : <>Veja em Hospitais quais contas puxaram a variação.</>, bt: ["Abrir Hospitais", () => nav.go("hospitais")] });
        if (abertos.length && b0) { const d = diasAte(b0.closes_at!, hj); it.push({ f: <>Há <b {...carimbo("abertos", p.ufs)}>{abertos.length === 1 ? "1 edital aberto" : `${fmtN(abertos.length)} editais abertos`}</b> da linha {noLugar(p.ufs)}.</>, e: "PNCP, editais com prazo correndo", a: <>O primeiro fecha {d <= 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`}: <b>{b0.orgao_name || "órgão público"}{b0.uf ? `, ${b0.uf}` : ""}</b>.</>, bt: ["Abrir o edital", () => nav.go("compras", b0.id)] }); }
        if (topC) it.push({ f: <>O próximo congresso da área é o <b>{short(topC.c.name)}</b>{topC.daysTo ? <>, {topC.predicted ? "previsto para daqui a" : "daqui a"} <b>{topC.daysTo} {topC.daysTo === 1 ? "dia" : "dias"}</b></> : null}.</>, e: topC.predicted ? "Data prevista pelo calendário das edições anteriores" : "Data publicada pelo congresso", a: topC.base ? <>A programação desta edição já foi lida: veja quem fala da linha.</> : <>{maiu(edWait(topC))}. Quando sair, a Lonora mostra quem fala da linha.</>, bt: ["Abrir o congresso", () => nav.go("eventos", topC.c.id)] });
        return it.length ? <section className="lo-bf-3"><h2>Para a reunião{me?.org?.name ? ` · ${me.org.name}` : ""}</h2><p className="lo-bf-3s">Três fatos, de onde vêm e o que pede atenção.</p><ol>{it.map((x, i) => <li key={i}><span className="n">{i + 1}</span><div><p className="f">{x.f}</p><p className="e">{x.e}</p><p className="a"><b>Pede atenção:</b> {x.a}</p>{x.bt ? <button type="button" onClick={x.bt[1]}>{x.bt[0]} →</button> : null}</div></li>)}</ol></section> : null;
      })()}
      <LinesStrip ls={ls} nav={nav} />
      <div className="lo-bf-grid">{PERFIS[p.perfil].order.filter((k) => !(lo.noSus || lo.soAmb) || k === "congressos").map((k) => sec[k])}</div>
      {lo.noSus ? <Instead act={{ l: "Ver ciência da linha", go: () => nav.go("ciencia") }}>O SUS não tem código próprio para {(lo.fam?.short || "").toLowerCase()}: hospitais e território não se medem nesta linha. O retrato dela está nos congressos e nas {fmtN(lo.works.length)} publicações com autor no Brasil.</Instead> : null}
      <p className="lo-bf-foot">Como a Lonora chega a essas conclusões: <a onClick={() => nav.go("metodo")}>método, bases e limites →</a></p>
      <Src>Fatos de bases públicas oficiais (SIH/SUS, CNES, PNCP, programações científicas, OpenAlex, ClinicalTrials.gov), cruzados por regras fixas e auditáveis. Hospitais em ordem de volume; congressos e pessoas, só fatos.</Src>
    </div>
  );
}

/** Método: como a Lonora chega às conclusões (rigor e limites, por escrito). */
export function LoMethod({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  return (
    <div className="page fade-in lo-method">
      <Head ls={ls} lo={lo} title="Como a Lonora chega às conclusões" sub="Bases públicas oficiais, regras fixas e auditáveis, método exposto. Sem inteligência artificial nas conclusões." />
      <Capa t={<>Toda conclusão da Lonora nasce de <b className="p">base pública oficial</b>, passa por <b className="r">regra fixa</b> e chega com <b className="a">fonte e data</b>.</>} p={<p>Quem confere o número chega ao mesmo resultado. Aqui está, por escrito, de onde vem cada dado, como as bases se encontram e onde elas param.</p>} list={[{ k: "Fato", v: "Oficial", s: "publicado pela fonte, com data" }, { k: "Projeção", v: "95%", s: "de confiança na faixa provável" }, { k: "Estimativa", v: "Piso", s: "valor mínimo ou categoria aproximada" }, { k: "Pessoas", v: "Sem nota", s: "médico nunca recebe posição nem avaliação" }]} />
      <div className="lo-method-grid">
        <section><h3>De onde vêm os dados</h3><p><b>Produção SUS</b> (SIH/DATASUS): procedimentos aprovados por hospital e mês. <b>CNES</b>: habilitações, equipamentos, leitos e especialistas de cada estabelecimento. <b>ANS · D-TISS</b>: internações pagas por planos de saúde, por município do hospital, com a mesma lista de procedimentos (tabela TUSS) de cada linha; só 12 meses fechados e completos. <b>PNCP</b>: editais e preços homologados de órgãos públicos, sem nome de fornecedor na tela (o CNPJ do fornecedor fica em tabela privada, só para mostrar a cada cliente a própria participação). <b>Programações científicas</b> publicadas pelos congressos. <b>OpenAlex</b> e <b>ClinicalTrials.gov</b>: ciência e estudos clínicos com centro no Brasil.</p></section>
        <section><h3>Como as bases se encontram</h3><p>Palestrante → hospital: nome e especialidade iguais aos do cadastro público, candidato único no país (na dúvida, não liga). {ACERTO} Hospital → mercado: volume SUS da linha de produto. Congresso → mercado: soma do volume dos hospitais onde atuam os palestrantes.</p></section>
        <section><h3>Congressos e ordem dos hospitais</h3><p><b>Congressos</b>: a Lonora não avalia, não classifica nem recomenda congressos. Mostra só fatos das programações públicas (tamanho, aulas do tema, hospitais onde os palestrantes atuam e o volume do SUS deles, peso do estado), sempre dizendo de qual edição é a programação usada. <b>Ordem dos hospitais</b>: sempre a mesma, em toda tela, do maior para o menor volume no SUS em 12 meses. Crescimento, edital e agenda aparecem ao lado, como fato. Não há nota nem índice de hospital, congresso ou pessoa.</p></section>
        <section><h3>Fato, projeção e estimativa</h3><p>A Lonora mostra três tipos de número, sempre com selo: <b>Fato</b> (dado oficial publicado pela fonte, com data), <b>Projeção</b> (tendência calculada sobre a série oficial, com faixa provável de 95% de confiança; o resultado real pode ficar fora da faixa) e <b>Estimativa</b> (valor mínimo observado, como a cirurgia particular informada à CIHA, ou categoria aproximada, como uma NCM que junta duas linhas). Projeção e estimativa nunca são apresentadas como fato, e números de fontes diferentes não são somados.</p></section>
        <section><h3>Curadoria humana</h3><p>A tecnologia lê as bases e a inteligência artificial ajuda a localizar programações. Pessoas da equipe Lonora pesquisam, conferem e corrigem: nomes repetidos, congressos duvidosos, programações difíceis de ler. Os números e as conclusões seguem regras fixas, sem inteligência artificial. {GOV} define os critérios e supervisiona a curadoria.</p></section>
        <section><h3>Como a projeção é feita</h3><p>Sempre rotuladas como projeção. Tendência por mínimos quadrados com correção de sazonalidade (36 meses ou mais) e faixa de previsão de 95% (inclui a incerteza da própria tendência). Supõem que a tendência continue; não preveem mudanças de política.</p></section>
        <section><h3>Quando atualiza</h3><p>Compras públicas todo dia; produção SUS, cadastro e ciência toda semana; planos de saúde (ANS) todo mês; agenda e programações de congressos todo dia. Cada número mostra a data de referência.</p></section>
        <section><h3>Onde os dados param</h3><p>O SUS não mostra o mercado privado; a saúde suplementar (ANS) cobre os planos de saúde, não o particular pago do próprio bolso, e chega com alguns meses de atraso. Participação nos editais: só para a própria empresa, contra o mercado somado. Programações dependem do que cada congresso publica. Conteúdo informativo de inteligência a partir de dados públicos: não é recomendação comercial; as decisões são do usuário.</p></section>
      </div>
    </div>
  );
}
