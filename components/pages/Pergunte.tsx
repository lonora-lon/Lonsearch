"use client";
/**
 * Pergunte à base: a pergunta escrita como se fala, a resposta em uma frase, quem e o quê logo abaixo. Por regras, sem IA.
 * Quem entende é lib/intel/pergunta.ts; quem conta é o Livro (o mesmo número das outras telas). Médico sempre de A a Z; congresso sempre por data.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { buscar } from "@/lib/intel/busca";
import { naoAula } from "@/lib/intel/naoAula";
import { talkId } from "../congressIntel";
import { entende, type Pergunta } from "@/lib/intel/pergunta";
import { UF_NAMES, emUF, maiu, noLugar, nomeLugar } from "@/lib/intel/themes";
import { estadoProg, ROTULO } from "@/lib/intel/estadoProg";
import { type LO, type Purchase, brl, cresceu, doBR, isBid, itemsValue, pct, semRepub, useFam, useLonora } from "../lonora";
import { diasAte } from "@/lib/intel/prazos";
import { carimbo, compras, lugar, porVolume, semQuem, soDe, temasDaArea } from "../livro";
import { priceGroups } from "../insights";
import { buildSeries, normTxt, today } from "../ui";
import { Waiting } from "../Live";
import { tituloAula } from "../Quem";
import { Tm } from "../Tempo";
import { More } from "./PergunteMais";
import { EXAMPLES, useIntel, LegalNote } from "./Intel";
import { Head, useCI } from "./Lonora";
import { noPalco } from "./Palco";
import { dateLabel, placeLabel } from "./lists";
import { NF } from "../../lib/intel/nf";
import { variacao } from "@/lib/intel/firme";

const f = (n: number) => NF.format(Math.round(n));
const s1 = (n: number, a: string, b: string) => `${f(n)} ${n === 1 ? a : b}`;
const isLead = (r?: string | null) => /moderador|coordenador|presidente|debatedor|secret/.test(r || "");
type Linha = { id: string; t: React.ReactNode; s?: React.ReactNode; v?: React.ReactNode; go?: () => void };
type Resp = { frase: React.ReactNode; nota?: React.ReactNode; linhas?: Linha[]; ir?: { l: string; go: () => void }; seguir?: string[] };

export function Pergunte({ ls, lo: loTela, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { fams, fam: famTela } = useFam(), I = useIntel(ls), ex = EXAMPLES[ls.area] || EXAMPLES.vascular;
  const [q, setQ] = useState(nav.sel || ""), [ask, setAsk] = useState(nav.sel || ex.list[0]), antes = useRef<Pergunta | null>(null), campo = useRef<HTMLInputElement>(null);
  const temas = useMemo(() => temasDaArea(ls.area).filter((t) => !t.fam || fams.some((x) => x.id === t.fam!.id)), [ls.area, fams]);
  const base = useMemo(() => ({ temas, pessoas: ls.people, hospitais: loTela.hospitals.map((h) => ({ cnes: h.cnes, name: h.name, city: h.city, uf: h.uf, q12: h.q12 })), congressos: ls.congresses }), [temas, ls.people, loTela.hospitals, ls.congresses]);
  const [P, setP] = useState<Pergunta | null>(null);
  useEffect(() => { if (nav.sel) { setQ(nav.sel); setAsk(nav.sel); } }, [nav.sel]);
  const ult = useRef("");
  useEffect(() => { const nova = ult.current !== ask, x = entende(ask, base, nova ? P : antes.current); if (nova) { antes.current = P; ult.current = ask; } setP(x); }, [ask, base]); // eslint-disable-line react-hooks/exhaustive-deps
  const linhaId = P?.linha && fams.some((x) => x.id === P.linha) ? P.linha : undefined, mesma = !linhaId || (!famTela?.members && famTela?.id === linhaId);
  const mercado = !!P && ["volume", "hospitais", "editais", "precos", "atas", "cruza"].includes(P.oque);
  const outra = useLonora(ls.area, linhaId ? [linhaId] : undefined, mercado && !mesma), lo = mercado && !mesma ? outra : loTela;
  const ci = useCI(ls, lo);
  const go = (v: string) => { setQ(v); setAsk(v); campo.current?.blur(); if (typeof window !== "undefined") window.scrollTo({ top: 0, behavior: "smooth" }); };
  const espera = !!P && (!ls.peopleReady || (!!fams.length && (mercado || P.oque === "hospital" || P.oque === "medico") && !lo.done));
  // critério pedido e não cruzado = crescimento: os hospitais que mais cresceram no lugar, já na resposta (31/12/2026)
  const cresc = useMemo(() => {
    if (!P?.fora?.includes("crescimento") || !lo.done || !lo.full || !lo.fam) return [];
    return lo.hospitals.filter((h) => (!P.ufs.length || P.ufs.includes(h.uf || "")) && !lo.gapUF.has(h.uf || "") && h.qprev >= 30).map((h) => ({ h, g: variacao(h.q12, h.qprev, lo.fam) })).filter((x) => x.g != null && x.g > 0).sort((a, b) => (b.h.q12 - b.h.qprev) - (a.h.q12 - a.h.qprev)).slice(0, 5);
  }, [P, lo]);
  // pergunta composta (31/12/2026): "cresceu E tem edital aberto" numa lista só; edital de outro órgão da mesma cidade fica à parte, a conferir
  const ambos = useMemo(() => {
    if (P?.oque !== "editais" || !P.fora?.includes("crescimento") || !lo.done || !lo.full || !lo.fam) return null;
    const hj = today(), ab = (b: Purchase) => isBid(b) && !!b.closes_at && diasAte(b.closes_at, hj) >= 0;
    const subiu = lo.hospitals.filter((h) => (!P.ufs.length || P.ufs.includes(h.uf || "")) && !lo.gapUF.has(h.uf || "") && h.qprev >= 30).map((h) => ({ h, g: variacao(h.q12, h.qprev, lo.fam) })).filter((x) => x.g != null && x.g > 0);
    const doc = subiu.map((x) => ({ ...x, b: lo.buysOf(x.h).filter(ab).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || "")) })).filter((x) => x.b.length).sort((a, b) => b.h.q12 - a.h.q12);
    const com = new Set(doc.map((x) => x.h.cnes));
    const conf = subiu.filter((x) => !com.has(x.h.cnes) && x.h.city).map((x) => ({ ...x, b: lo.buys.filter((b) => ab(b) && b.uf === x.h.uf && normTxt(b.city || "") === normTxt(x.h.city || "")) })).filter((x) => x.b.length).sort((a, b) => b.h.q12 - a.h.q12).slice(0, 8);
    return { n: subiu.length, doc, conf };
  }, [P, lo]);
  const R = useMemo(() => (P && !espera ? responde(P, { ls, lo, I, ci, nav, fams: fams.length, exemplos: ex.list, texto: ask }) : null), [P, espera, ls.people, ls.congresses, lo, I, ci]); // eslint-disable-line react-hooks/exhaustive-deps

  // enquanto digita: só o que existe na base
  const dicas = useMemo(() => {
    const t = q.trim(); if (t.length < 3 || t === ask) return [];
    const pe = buscar(ls.people, t, (x) => [x.name, ...(x.aliases || [])]).slice(0, 4).map((x) => ({ k: "Médico", l: x.name })), h = buscar(loTela.hospitals.filter((x) => x.q12), t, (x) => `${x.name} ${x.city || ""}`).slice(0, 3).map((x) => ({ k: "Hospital", l: x.name }));
    const hoje = today(), c = buscar(ls.congresses.filter((x) => x.status !== "descartado"), t, (x) => x.name).sort((a, b) => Number((b.start_date || "") >= hoje) - Number((a.start_date || "") >= hoje) || (b.start_date || "").localeCompare(a.start_date || "")).slice(0, 3).map((x) => ({ k: "Congresso", l: x.name }));
    const tm = buscar(temas, t, (x) => x.label).slice(0, 2).map((x) => ({ k: "Pergunta", l: `Quem fala de ${x.label.charAt(0).toLowerCase() + x.label.slice(1)}?` }));
    return [...tm, ...pe, ...h, ...c].slice(0, 7);
  }, [q, ask, ls.people, ls.congresses, loTela.hospitals, temas]);

  return (
    <div className="page fade-in pg-ask">
      <Head ls={ls} lo={lo} title="Pergunte à base" sub="Escreva como falaria com alguém: médico, hospital, congresso, estado, volume, edital ou preço." />
      <form className="ix-ask" onSubmit={(e) => { e.preventDefault(); if (q.trim()) go(q.trim()); }}>
        <input ref={campo} value={q} onChange={(e) => setQ(e.target.value)} placeholder={ex.ph} aria-label="Sua pergunta" /><button type="submit">Perguntar</button>
      </form>
      {dicas.length ? <div className="pa-dica">{dicas.map((d) => <button key={d.k + d.l} type="button" onClick={() => go(d.l)}><small>{d.k}</small>{d.l}</button>)}</div> : null}
      {R ? (
        <section className="pa-r" aria-live="polite">
          <small className="pa-q">{!nav.sel && !q ? "Um exemplo já respondido" : P?.seguiu ? "Continuando a pergunta anterior" : "Sua pergunta"}: {ask}</small>
          {P && P.oque !== "nada" ? <p className="pa-ent" aria-label="Como a pergunta foi entendida"><small>Entendi assim</small>{entendeu(P, temas, fams).map((c) => <span key={c}>{c}</span>)}</p> : null}
          <h2><Tm>{R.frase}</Tm></h2>
          {P?.fora?.length ? (() => { const fo = P.fora.filter((k) => !(ambos && k === "crescimento")); return fo.length ? <p className="pa-fora">{maiu(juntaE(fo.map((k) => FORA[k] || k)))} {fo.length === 1 ? "não foi cruzado" : "não foram cruzados"} nesta resposta. {!ambos && cresc.length && fo.length === 1 ? "Os hospitais que mais cresceram vêm logo abaixo." : `Pergunte em separado para ver ${fo.length === 1 ? "essa parte" : "essas partes"}${!ambos && cresc.length ? "; o crescimento já vem aqui embaixo" : ""}.`}</p> : null; })() : null}
          {ambos ? <div className="pa-cresc pa-ambos"><small>Cresceram em um ano E têm edital aberto da linha com o próprio CNPJ ou o da mantenedora, {P!.ufs.length ? noLugar(P!.ufs) : "no Brasil"}</small>
            {ambos.doc.length ? ambos.doc.map(({ h, g, b }) => <button key={h.cnes} type="button" onClick={() => nav.go("compras", b[0].id)}><b>{h.name}</b><span>{[h.city, h.uf].filter(Boolean).join("/")} · {b.length === 1 ? "1 edital aberto" : `${b.length} editais abertos`}</span><em>{f(h.qprev)} → {f(h.q12)} · {pct(g!)}</em></button>)
              : <p className="pa-vz">{ambos.n === 1 ? "O único hospital que cresceu não tem" : ambos.n ? `Dos ${f(ambos.n)} hospitais que cresceram, nenhum tem` : "Nenhum hospital com base para comparar cresceu, e nenhum tem"} edital aberto com o próprio CNPJ ou o da mantenedora agora.</p>}
            {ambos.conf.length ? <div className="pa-cf"><small>A conferir: cresceram e há edital aberto de outro órgão na mesma cidade</small>{ambos.conf.map(({ h, b }) => <button key={h.cnes} type="button" className="cf" onClick={() => nav.go("compras", b[0].id)}><b>{h.name}</b><span>{[h.city, h.uf].filter(Boolean).join("/")}</span><em>{b[0].orgao_name || "órgão público"}</em></button>)}</div> : null}
          </div> : null}
          {!ambos && cresc.length ? <div className="pa-cresc"><small>Mais cresceram em um ano, {P!.ufs.length ? noLugar(P!.ufs) : "no Brasil"}, em {lo.fam?.proc}</small>{cresc.map(({ h, g }) => <button key={h.cnes} type="button" onClick={() => nav.go("hospitais", h.cnes)}><b>{h.name}</b><span>{[h.city, h.uf].filter(Boolean).join("/")}</span><em>{f(h.qprev)} → {f(h.q12)} · {pct(g!)}</em></button>)}</div> : null}
          {R.nota ? <p className="ps-note">{R.nota}</p> : null}
          {R.linhas?.length ? <More key={ask} list={R.linhas} /> : null}
          {R.ir ? <button className="ps-mais" onClick={R.ir.go}>{R.ir.l}</button> : null}
          {R.seguir?.length ? <div className="pa-s"><small>Pergunte também</small>{R.seguir.map((x) => <button key={x} type="button" className="ix-tag" onClick={() => go(x)}>{x}</button>)}</div> : null}
        </section>
      ) : <Waiting />}
      <LegalNote />
    </div>
  );
}

// termo amplo de produto (31/12/2026): "endoprótese" cabe em mais de uma categoria de preço; a resposta oferece as que existem em vez de escolher calada
const PARA = new Set(["tipico", "preco", "quanto", "custa", "valor", "saiu", "media", "medio", "qual", "quais", "brasil", "estado", "compras", "publicas", "hospital", "hospitais"]);
const toks = (t: string) => [...new Set(normTxt(t).split(/[^a-z0-9]+/).filter((w) => w.length >= 4 && !PARA.has(w)).map((w) => w.replace(/s$/, "")))];
function catsDe<G extends { label: string }>(texto: string, g: G[]): G[] {
  if (!g.length) return [];
  const L = g.map((y) => normTxt(y.label)), ts = toks(texto).filter((w) => { const n = L.filter((l) => l.includes(w)).length; return n > 0 && (n < g.length || g.length === 1); });
  if (!ts.length) return [];
  const sc = g.map((_, i) => ts.filter((w) => L[i].includes(w)).length), mx = Math.max(...sc);
  return mx ? g.filter((_, i) => sc[i] === mx) : [];
}
const temW = (l: string, w: string) => normTxt(l).indexOf(w) >= 0;
const palavrasLinha = (lo: LO) => new Set(toks([lo.fam?.short, lo.fam?.label].filter(Boolean).join(" ")));
const termoItem = (lo: LO, texto: string) => { const fora = palavrasLinha(lo), ds = lo.buys.flatMap((b) => (b.items || []).map((i) => normTxt(i.descricao || ""))); return toks(texto).find((w) => !fora.has(w) && ds.some((d) => d.includes(w))); };
const palavraOriginal = (texto: string, w: string) => texto.split(/[^\p{L}\p{N}]+/u).find((x) => normTxt(x).replace(/s$/, "").startsWith(w)) || w;

function responde(P: Pergunta, x: { ls: LS; lo: LO; I: ReturnType<typeof useIntel>; ci: ReturnType<typeof useCI>; nav: Nav; fams: number; exemplos: string[]; texto?: string }): Resp {
  const { ls, lo, I, ci, nav } = x, fam = lo.fam, onde = P.cidade ? `em ${maiuNome(P.cidade)}` : P.ufs.length > 3 ? "nos estados perguntados" : noLugar(P.ufs), Onde = maiu(onde), hoje = today();
  const T = temasDaArea(ls.area), tema = T.find((t) => t.id === P.temas[0]), nomeT = tema ? tema.label.charAt(0).toLowerCase() + tema.label.slice(1) : "", uf0 = P.ufs[0], nl = fam?.members ? "das suas linhas" : `de ${fam?.short.toLowerCase()}`;
  const perfil = (id: string) => nav.go("perfis", id), ficha = (id: string) => nav.go(x.fams ? "eventos" : "ficha", id), hosp = (id: string) => nav.go("hospitais", id);
  const naoSei = (): Resp => ({ frase: <>Não entendi essa pergunta. Tente com o nome de um médico, hospital ou congresso, ou use uma destas.</>, seguir: x.exemplos.slice(0, 4) });
  // termo curto de produto sem intenção clara ("endoprótese bifurcada"): vira pergunta de preço, ou a escolha da categoria
  if (x.texto && !["precos", "editais", "atas"].includes(P.oque) && (x.texto.trim().split(/\s+/).length <= 2 || P.oque === "nada") && x.fams && !lo.noSus) {
    const gp = priceGroups(lo).filter((y) => y.n >= 3 && !y.wide), c = catsDe(x.texto, gp);
    if (c.length === 1) return responde({ ...P, oque: "precos" }, x);
    if (c.length > 1) { const w = toks(x.texto).find((t) => c.every((y) => temW(y.label, t))) || ""; return { frase: <>“{palavraOriginal(x.texto, w)}” aparece em {s1(c.length, "categoria", "categorias")} de produto com preço no Brasil. Escolha uma:</>, seguir: c.slice(0, 6).map((y) => `Qual o preço típico de ${y.label.toLowerCase()}?`) }; }
  }
  if (P.oque === "nada") return P.sobra ? { frase: <>Não encontrei “{P.sobra}” entre os médicos, hospitais e congressos da base.</>, nota: "Confira a grafia ou tente só o sobrenome.", seguir: x.exemplos.slice(0, 3) } : naoSei();
  const mercado = ["volume", "hospitais", "editais", "precos", "atas", "cruza"].includes(P.oque);
  if (mercado && !x.fams) return { frase: <>Nesta especialidade a Lonora acompanha congressos, temas e palestrantes.</>, seguir: x.exemplos.slice(0, 3) };
  if (mercado && lo.noSus && ["volume", "hospitais", "cruza"].includes(P.oque)) return { frase: <>{maiu(fam?.label || "Esta linha")} não tem procedimento próprio na tabela do SUS, então não há volume por hospital.</>, seguir: [`Quem fala de ${fam?.short.toLowerCase()}?`] };
  const segueM = [P.oque !== "hospitais" ? `Quais hospitais mais fazem ${fam?.short.toLowerCase()}${uf0 ? ` ${emUF(uf0)}` : ""}?` : "", P.oque !== "editais" ? `Tem edital aberto de ${fam?.short.toLowerCase()}?` : "", P.oque !== "cruza" ? `Quais hospitais têm médico que fala de ${fam?.short.toLowerCase()}?` : ""].filter(Boolean);

  if (P.oque === "volume") {
    const l = lugar(lo, P.ufs); if (!l.vol) return { frase: <>{Onde}, a fonte oficial não registra {fam?.proc} nos últimos 12 meses.</>, seguir: segueM };
    if (P.porEstado) {
      const e = [...new Set(lo.hospitals.map((h) => h.uf).filter(Boolean) as string[])].map((u) => ({ u, L: lugar(lo, [u]) })).filter((x) => x.L.vol > 0).sort((a, b) => b.L.vol - a.L.vol);
      if (e.length) { const [a1, a2, a3] = e; return { frase: <><b>{UF_NAMES[a1.u]}</b> é o estado que mais faz {fam?.proc} pelo SUS: <span {...carimbo("vol", [a1.u])}>{f(a1.L.vol)}</span> em 12 meses, <span {...carimbo("share", [a1.u])}>{doBR(a1.L.share)}</span>.{a2 ? <> Depois vêm {UF_NAMES[a2.u]}, com <span {...carimbo("vol", [a2.u])}>{f(a2.L.vol)}</span>{a3 ? <>, e {UF_NAMES[a3.u]}, com <span {...carimbo("vol", [a3.u])}>{f(a3.L.vol)}</span></> : null}.</> : null}</>, nota: `${s1(e.length, "estado registra", "estados registram")} estes procedimentos, do maior para o menor volume.`, linhas: e.map(({ u, L }) => ({ id: u, t: UF_NAMES[u], s: `${doBR(L.share)}`, v: `${f(L.vol)} em 12 meses`, go: () => nav.go("mapa", u) })), ir: { l: "Abrir no mapa", go: () => nav.go("mapa") }, seguir: segueM }; }
    }
    return { frase: <>{Onde}, <b {...carimbo("vol", P.ufs)}>{f(l.vol)}</b> {fam?.proc} pelo SUS em 12 meses{l.g != null ? <>. {soDe(l) ? `${maiu(soDe(l))}, o` : "O"} volume <span {...carimbo("varia", P.ufs)}>{cresceu(l.g)}</span> em um ano{!soDe(l) && semQuem(l) ? `, ${semQuem(l)}` : ""}</> : null}.</>,
      nota: <>{P.ufs.length ? <>É <span {...carimbo("share", P.ufs)}>{doBR(l.share)}</span>. </> : null}{s1(l.hosp, "hospital faz", "hospitais fazem")} estes procedimentos {onde}.{P.anos.length ? " A conta é sempre dos últimos 12 meses publicados." : ""}</>,
      linhas: porVolume(lo, P.ufs).slice(0, 10).map((h) => lh(h, hosp)), ir: { l: "Abrir no mapa", go: () => nav.go("mapa", P.ufs.length === 1 ? uf0 : undefined) }, seguir: segueM };
  }
  if (P.oque === "hospitais") {
    const l = porVolume(lo, P.ufs).filter((h) => !P.cidade || normTxt(h.city || "") === P.cidade); if (!l.length) return { frase: <>{Onde}, nenhum hospital registrou {fam?.proc} pelo SUS em 12 meses.</>, seguir: segueM };
    if (P.cresc) {
      const g = l.filter((h) => !lo.gapUF.has(h.uf || "") && h.qprev >= 30).map((h) => ({ h, g: variacao(h.q12, h.qprev, lo.fam) })).filter((x) => x.g != null && x.g > 0).sort((a, b) => (b.h.q12 - b.h.qprev) - (a.h.q12 - a.h.qprev));
      if (!g.length) return { frase: <>{Onde}, nenhum hospital com base para comparar cresceu {fam?.proc ? `em ${fam.proc}` : ""} em um ano.</>, nota: "Comparação só com 30 procedimentos ou mais no ano anterior e estados com os 24 meses lidos.", seguir: segueM };
      const x = g[0];
      return { frase: <>{Onde}, quem mais cresceu em {fam?.proc} pelo SUS em um ano foi <b>{x.h.name}</b>: de {f(x.h.qprev)} para <span {...carimbo("hosp_vol", x.h.cnes)}>{f(x.h.q12)}</span>, {pct(x.g!)}.</>, nota: `${s1(g.length, "hospital cresceu", "hospitais cresceram")}, do que mais ganhou para o que menos ganhou. Comparação só com base de 30 procedimentos ou mais.`, linhas: g.slice(0, 200).map(({ h, g: v }) => ({ ...lh(h, hosp), v: `${f(h.qprev)} → ${f(h.q12)} · ${pct(v!)}` })), seguir: segueM };
    }
    return { frase: <>{Onde}, quem mais faz {fam?.proc} pelo SUS é <b>{l[0].name}</b>, com <span {...carimbo("hosp_vol", l[0].cnes)}>{f(l[0].q12)}</span> em 12 meses.</>, nota: `${s1(l.length, "hospital", "hospitais")} no total, do maior para o menor volume.`, linhas: l.slice(0, 200).map((h) => lh(h, hosp)), seguir: segueM.filter((y) => !/mais fazem/.test(y)) };
  }
  if (P.oque === "cruza") {
    const l = noPalco(ls, lo, I.talks as any, ci).filter((h) => (!P.ufs.length || P.ufs.includes(h.uf || "")) && (!P.cidade || normTxt(h.cidade || "") === P.cidade)).map((h) => ({ h, g: [...new Map(h.falas.filter((y) => y.tema).map((y) => [y.pid, y.nome])).entries()].sort((a, b) => a[1].localeCompare(b[1], "pt-BR")) })).filter((y) => y.g.length);
    if (!l.length) return { frase: <>{Onde}, as programações lidas dos últimos 24 meses não trazem aula {nl} de médico ligado a hospital com volume.</>, seguir: segueM };
    return { frase: <>{Onde}, <b {...(P.cidade ? {} : carimbo("palco_hosp", P.ufs))}>{s1(l.length, "hospital tem", "hospitais têm")}</b> médico que deu aula {nl} nos congressos dos últimos 24 meses.</>, nota: "Hospitais do maior para o menor volume no SUS; médicos de A a Z.",
      linhas: l.map(({ h, g }) => ({ id: h.cnes, t: h.nome, s: <>{[h.cidade, h.uf].filter(Boolean).join("/")}. {g.slice(0, 4).map((y) => y[1]).join(", ")}{g.length > 4 ? ` e mais ${g.length - 4}` : ""}</>, v: s1(g.length, "médico", "médicos"), go: () => hosp(h.cnes) })), ir: { l: "Ver as aulas de cada um", go: () => nav.go("palco") }, seguir: segueM };
  }
  if (P.oque === "editais") {
    const l = compras(lo, P.ufs).abertos.filter((b) => !P.cidade || normTxt(b.city || "") === P.cidade).sort((a, b) => (a.closes_at || "").localeCompare(b.closes_at || ""));
    if (!l.length) { const br = compras(lo).abertos.length; return { frase: <>{Onde}, nenhum edital aberto com itens {nl} hoje.</>, nota: P.ufs.length && br ? `No Brasil, ${s1(br, "edital está aberto", "editais estão abertos")}.` : "A base é lida todo dia.", ir: { l: "Abrir Compras públicas", go: () => nav.go("compras") }, seguir: segueM }; }
    return { frase: <>{Onde}, <b {...(P.cidade ? {} : carimbo("abertos", P.ufs))}>{s1(l.length, "edital aberto", "editais abertos")}</b> com itens {nl}. O primeiro a fechar, em {dia(l[0].closes_at)}: {l[0].orgao_name || "órgão público"}.</>,
      linhas: l.map((b) => ({ id: b.id, t: b.orgao_name || b.unit_name || "Órgão público", s: [[b.city, b.uf].filter(Boolean).join("/"), itemsValue(b) ? `${brl(itemsValue(b))} em itens da linha` : ""].filter(Boolean).join(". "), v: `até ${dia(b.closes_at)}`, go: () => nav.go("compras", b.id) })), seguir: segueM };
  }
  if (P.oque === "atas") {
    const l = semRepub(lo.buys).filter((b) => b.valid_until && b.valid_until >= hoje && (!P.ufs.length || P.ufs.includes(b.uf || ""))).sort((a, b) => a.valid_until!.localeCompare(b.valid_until!));
    if (!l.length) return { frase: <>{Onde}, nenhuma ata de preços {nl} vigente na base.</>, seguir: segueM };
    return { frase: <>{Onde}, a próxima ata de preços a vencer é a de <b>{l[0].orgao_name}</b>, em {dia(l[0].valid_until)}.</>, nota: "Data calculada: um ano depois do resultado, como prevê a Lei 14.133. Confirme no edital.", linhas: l.slice(0, 100).map((b) => ({ id: b.id, t: b.orgao_name || "Órgão público", s: [b.city, b.uf].filter(Boolean).join("/"), v: `vence ${dia(b.valid_until)}`, go: () => nav.go("compras", b.id) })), seguir: segueM };
  }
  if (P.oque === "precos") {
    // o lugar da pergunta vale na conta; sem 3 editais nele, o Brasil, e a frase diz isso (30/12/2026)
    const loc = P.ufs.length ? priceGroups(lo, undefined, (u) => !!u && P.ufs.includes(u)).filter((y) => y.n >= 3 && !y.wide) : [], g = loc.length ? loc : priceGroups(lo).filter((y) => y.n >= 3 && !y.wide), ondeP = loc.length ? noLugar(P.ufs) : "no Brasil inteiro", recuo = P.ufs.length && !loc.length;
    if (!g.length) return { frase: <>Ainda não há editais suficientes para dizer o preço típico {nl}.</>, nota: "São precisos pelo menos 3 resultados comparáveis.", ir: { l: "Ver os editais", go: () => nav.go("compras") }, seguir: segueM };
    const alvo = [P.sobra, x.texto].filter(Boolean).join(" "), pedidas = catsDe(alvo, g);
    if (pedidas.length > 1) { const w = toks(alvo).find((t) => pedidas.every((y) => temW(y.label, t))) || ""; return { frase: <>“{palavraOriginal(x.texto || alvo, w)}” aparece em {s1(pedidas.length, "categoria", "categorias")} de produto com preço {ondeP}. Escolha uma:</>, seguir: pedidas.slice(0, 6).map((y) => `Qual o preço típico de ${y.label.toLowerCase()}?`) }; }
    if (!pedidas.length) { const w = termoItem(lo, alvo); if (w) return { frase: <>Não há categoria de “{palavraOriginal(x.texto || alvo, w)}” com 3 editais com resultado {ondeP}. Estas são as que têm preço típico:</>, linhas: g.map((y) => ({ id: y.label, t: y.label, s: `De ${brl(y.p25)} a ${brl(y.p75)}, em ${s1(y.n, "edital", "editais")}`, v: brl(y.med), go: () => nav.go("compras", "precos") })), seguir: segueM }; }
    if (pedidas.length === 1) { const i = g.indexOf(pedidas[0]); if (i > 0) { g.splice(i, 1); g.unshift(pedidas[0]); } }
    return { frase: <><b>{g[0].label}</b> sai por {brl(g[0].med)} no preço típico das compras públicas {ondeP}.</>, nota: `${recuo ? `${maiu(noLugar(P.ufs))} não há 3 editais com resultado para o mesmo produto; a conta é do Brasil inteiro. ` : ""}Metade dos resultados ficou entre ${brl(g[0].p25)} e ${brl(g[0].p75)}, em ${s1(g[0].n, "edital", "editais")}. É preço homologado, não tabela de fornecedor.`, linhas: g.map((y) => ({ id: y.label, t: y.label, s: `De ${brl(y.p25)} a ${brl(y.p75)}, em ${s1(y.n, "edital", "editais")}`, v: brl(y.med), go: () => nav.go("compras") })), seguir: segueM };
  }

  if (P.oque === "medico") {
    const l = ls.people.filter((p) => P.achados.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, "pt-BR")); if (!l.length) return naoSei();
    if (l.length > 1) return { frase: <>Encontrei <b>{l.length} médicos</b> com esse nome. Qual deles?</>, linhas: l.map((p) => ({ id: p.id, t: p.name, s: resumoP(I.byId.get(p.id)), go: () => perfil(p.id) })) };
    const p = l[0], d = I.byId.get(p.id), onde1 = [...(lo.linksBy.byPerson.get(p.id) || [])].map((c) => lo.hospitals.find((h) => h.cnes === c)).filter(Boolean) as LO["hospitals"], ja = new Set<string>();
    const aulas = I.tagged.filter(({ t }) => t.person_id === p.id && t.talk && !isLead(t.role) && !naoAula(t.talk)).sort((a, b) => (b.t.c.start_date || "").localeCompare(a.t.c.start_date || "")).filter(({ t }) => { const k = talkId(t as any); return ja.has(k) ? false : (ja.add(k), true); });
    return { frase: <><b>{p.name}</b> {d?.talks ? <>tem {s1(d.talks, "aula", "aulas")} na base e participou de {s1(d.congs.size, "congresso", "congressos")}.</> : <>aparece em {s1(d?.congs.size || 0, "congresso", "congressos")} da base, sem aula própria lida.</>}</>,
      nota: onde1.length ? `Atende em ${onde1.slice(0, 3).map((h) => h.name).join(", ")}${onde1.length > 3 ? ` e mais ${onde1.length - 3}` : ""}, segundo o cadastro nacional de estabelecimentos.` : undefined,
      linhas: aulas.map(({ t }) => ({ id: t.id, t: tituloAula(t.talk, t.session), s: t.c.name, v: (t.c.start_date || "").slice(0, 4), go: () => ficha(t.congress_id) })), ir: { l: "Abrir o perfil", go: () => perfil(p.id) } };
  }
  if (P.oque === "hospital") {
    const l = lo.hospitals.filter((h) => P.achados.includes(h.cnes) && (!P.ufs.length || P.ufs.includes(h.uf || ""))).sort((a, b) => b.q12 - a.q12 || a.name.localeCompare(b.name, "pt-BR")); if (!l.length) return { frase: <>Nenhum hospital com esse nome {onde} fez {fam?.proc} pelo SUS em 12 meses.</>, seguir: segueM };
    if (l.length > 1) return { frase: <>Encontrei <b>{l.length} hospitais</b> com esse nome{P.ufs.length ? ` ${onde}` : ""}. Qual deles?</>, linhas: l.map((h) => lh(h, hosp)) };
    const h = l[0], g = noPalco(ls, lo, I.talks as any, ci).find((y) => y.cnes === h.cnes), m = [...new Map((g?.falas || []).filter((y) => y.tema).map((y) => [y.pid, y])).values()].sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
    return { frase: <><b>{h.name}</b>{h.city ? `, ${h.city}/${h.uf},` : ""} fez <span {...carimbo("hosp_vol", h.cnes)}>{f(h.q12)}</span> {fam?.proc} pelo SUS em 12 meses{h.growth != null ? <>: <span {...carimbo("hosp_varia", h.cnes)}>{pct(h.growth)}</span> em um ano</> : null}.</>,
      nota: m.length ? `${s1(m.length, "médico de lá deu", "médicos de lá deram")} aula ${nl} nos congressos dos últimos 24 meses:` : undefined, linhas: m.map((y) => ({ id: y.pid, t: y.nome, s: <>{tituloAula(y.aula, y.ses)}. {y.cong}</>, v: y.ano, go: () => perfil(y.pid) })), ir: { l: "Abrir a ficha do hospital", go: () => hosp(h.cnes) }, seguir: segueM };
  }
  const lc = (c: LS["congresses"][number]): Linha => ({ id: c.id, t: c.name, s: [placeLabel(c), ROTULO[estadoProg(ls.apps.filter((a) => a.congress_id === c.id).length, c.end_date || c.start_date, hoje)]].filter(Boolean).join(". "), v: dateLabel(c.start_date, c.end_date), go: () => ficha(c.id) });
  if (P.oque === "congresso") {
    let l = ls.congresses.filter((c) => P.achados.includes(c.id) && (!P.anos.length || P.anos.includes((c.start_date || "").slice(0, 4)))).sort((a, b) => (b.start_date || "").localeCompare(a.start_date || "")); const fut = l.filter((c) => (c.end_date || c.start_date || "") >= hoje).pop(); if (!l.length) { const o = ls.congresses.filter((c) => P.achados.includes(c.id)); return { frase: <>A base não tem edição de {P.anos.join(" ou ")} desse congresso.</>, linhas: o.sort((a, b) => (b.start_date || "").localeCompare(a.start_date || "")).map(lc) }; }
    if (l.length === 1) { const c = l[0]; return { frase: <><b>{c.name}</b>: {dateLabel(c.start_date, c.end_date)}{placeLabel(c) ? `, ${placeLabel(c)}` : ""}.</>, linhas: [lc(c)], ir: { l: "Abrir a ficha", go: () => ficha(c.id) } }; }
    const serie = !fut ? buildSeries(ls.congresses).find((s) => s.predicted && s.editions.some((e) => l.some((c) => c.id === e.id))) : undefined;
    return { frase: fut ? <>O próximo é <b>{fut.name}</b>: {dateLabel(fut.start_date, fut.end_date)}.</> : serie ? <>A última edição foi <b>{l[0].name}</b>. A próxima ainda não tem data anunciada; pelo histórico, seria por volta de {serie.predicted!.slice(5, 7)}/{serie.predicted!.slice(0, 4)}.</> : <>Encontrei <b>{l.length} congressos</b> com esse nome. O mais recente é {l[0].name}.</>, linhas: l.map(lc) };
  }
  if (P.oque === "congressos") {
    const comT = P.temas.length ? new Set(I.tagged.filter((y) => P.temas.some((t) => y.th.includes(t))).map((y) => y.t.congress_id)) : null, soFut = !P.anos.length;
    const l = ls.congresses.filter((c) => c.status !== "descartado" && c.start_date && (!P.ufs.length || P.ufs.includes(c.state || "")) && (P.anos.length ? P.anos.includes(c.start_date.slice(0, 4)) : (c.end_date || c.start_date) >= hoje || !!comT) && (!comT || comT.has(c.id))).sort((a, b) => (soFut && comT ? b.start_date!.localeCompare(a.start_date!) : a.start_date!.localeCompare(b.start_date!)));
    const nota = P.limite ? "A Lonora não indica em qual congresso estar. Mostra os fatos de cada um, sempre por data, e a escolha é sua." : undefined, quando = P.anos.length ? ` em ${P.anos.join(" e ")}` : "";
    if (!l.length) return { frase: <>{Onde}, a base ainda não tem congresso{quando}{tema ? ` com aula lida sobre ${nomeT}` : " com data marcada"}.</>, nota, ir: { l: "Ver a agenda toda", go: () => nav.go(x.fams ? "eventos" : "congressos") } };
    return { frase: comT ? <>{Onde}, <b>{s1(l.length, "congresso teve", "congressos tiveram")}</b> aula sobre {nomeT}{quando}.</> : <>{Onde}, <b>{s1(l.length, "congresso", "congressos")}</b>{quando || " com data marcada"}. {(l[0].end_date || l[0].start_date!) >= hoje ? "O primeiro é" : "Começa por"} {l[0].name}.</>, nota, linhas: l.map(lc), seguir: tema ? [`Quem fala de ${nomeT}?`] : [] };
  }
  // aulas e médicos: a mesma conta de Temas e Palestrantes
  const vale = (y: { t: any; th: string[] }) => (!P.temas.length || P.temas.some((t) => y.th.includes(t))) && (!P.ufs.length || P.ufs.includes(y.t.c.state || "")) && (!P.anos.length || P.anos.includes((y.t.c.start_date || "").slice(0, 4))), sobre = tema ? ` sobre ${nomeT}` : "", quando = P.anos.length ? ` em ${P.anos.join(" e ")}` : "", lugarC = P.ufs.length ? `, em congressos ${onde}` : "";
  const segueT = tema ? [P.oque !== "aulas" ? `Aulas sobre ${nomeT}` : `Quem fala de ${nomeT}?`, `Congressos com ${nomeT}`, ...(tema.fam ? [`Quais hospitais têm médico que fala de ${nomeT}?`] : [])] : [];
  if (P.oque === "aulas") {
    // "quais temas mais cresceram": a fatia de cada tema ano a ano mora em Temas (com os dois percentuais e a base de cada ano, nunca "subiu/caiu")
    if (P.cresc && !P.temas.length) return { frase: <>A fatia de cada tema, ano a ano, está em <b>Temas</b>: cada ano com o seu percentual e o número de aulas lidas, para comparar com a base certa.</>, nota: "A base de programações ainda é inicial: compare anos com muitas programações lidas.", ir: { l: "Abrir Temas", go: () => nav.go("temas") }, seguir: segueT };
    const l = I.dist.filter(vale).sort((a, b) => (b.t.c.start_date || "").localeCompare(a.t.c.start_date || "")); if (!l.length) return { frase: <>As programações lidas não trazem aula{sobre}{quando}{lugarC}.</>, seguir: segueT };
    return { frase: <><b>{s1(l.length, "aula", "aulas")}</b>{sobre}{quando}{lugarC}. A mais recente foi {(l[0].t.c.start_date || "") > hoje ? "programada" : "dada"} por {l[0].t.medico}.</>, linhas: l.slice(0, 300).map(({ t }) => ({ id: t.id, t: tituloAula(t.talk, t.session), s: `${t.medico}. ${t.c.name}`, v: (t.c.start_date || "").slice(0, 4), go: () => ficha(t.congress_id) })), seguir: segueT };
  }
  const n = new Map<string, { nome: string; k: Set<string> }>(); for (const y of (I.tagged as any[]).filter(vale)) { const t = y.t; if (P.mesa ? !isLead(t.role) : !t.talk || isLead(t.role) || naoAula(t.talk)) continue; const o = n.get(t.person_id) || { nome: t.medico, k: new Set<string>() }; o.k.add(P.mesa ? `${t.congress_id}|${normTxt(t.session || t.talk || "")}` : talkId(t)); n.set(t.person_id, o); }
  const l = [...n.entries()].sort((a, b) => a[1].nome.localeCompare(b[1].nome, "pt-BR")), nota = P.limite ? "A Lonora não classifica médicos nem diz quem é melhor. Os nomes vêm sempre de A a Z, com o que cada um apresentou." : "De A a Z.";
  if (!l.length) return { frase: <>As programações lidas não trazem ninguém{sobre}{quando}{lugarC}.</>, seguir: segueT };
  const doLivro = !P.mesa && !P.ufs.length && !P.anos.length && P.temas.length === 1 && !!tema?.fam && tema.fam.id === fam?.id;
  return { frase: <><b {...(doLivro ? carimbo("falou") : {})}>{s1(l.length, "médico", "médicos")}</b> {P.mesa ? (l.length === 1 ? "conduziu mesa" : "conduziram mesa") : l.length === 1 ? "deu aula" : "deram aula"}{sobre}{quando}{lugarC}.</>, nota, linhas: l.map(([id, o]) => ({ id, t: o.nome, v: P.mesa ? s1(o.k.size, "mesa", "mesas") : s1(o.k.size, "aula", "aulas"), go: () => perfil(id) })), seguir: segueT };
}
const lh = (h: LO["hospitals"][number], go: (id: string) => void): Linha => ({ id: h.cnes, t: h.name, s: [h.city, h.uf].filter(Boolean).join("/"), v: <><span {...carimbo("hosp_vol", h.cnes)}>{f(h.q12)}</span> em 12 meses</>, go: () => go(h.cnes) });
const dia = (s?: string | null) => (s ? `${s.slice(8, 10)}/${s.slice(5, 7)}/${s.slice(0, 4)}` : "data a confirmar");
const maiuNome = (s: string) => s.replace(/(^|\s)(\p{L})/gu, (m) => m.toUpperCase()).replace(/\s(De|Do|Da|Dos|Das)\s/g, (m) => m.toLowerCase());
const resumoP = (d?: { talks: number; congs: Set<string> }) => (d ? `${d.talks ? `${s1(d.talks, "aula", "aulas")}, ` : ""}${s1(d.congs.size, "congresso", "congressos")}` : "");

/** O que a pergunta virou, em português, antes da resposta (30/12/2026): só o que foi aplicado na conta. */
const OQUE: Record<string, string> = { volume: "volume no SUS", hospitais: "hospitais", editais: "editais", precos: "preços homologados", atas: "atas de preços", cruza: "palco × hospitais", congressos: "congressos", aulas: "aulas", medicos: "médicos que deram aula", medico: "um médico", hospital: "um hospital", congresso: "um congresso" };
export function entendeu(P: Pergunta, temas: { id: string; label: string }[], fams: { id: string; short: string }[]) {
  const c = [OQUE[P.oque] || P.oque];
  const ln = P.linha ? fams.find((f) => f.id === P.linha)?.short : null; if (ln) c.push(`linha ${ln.toLowerCase()}`);
  for (const t of P.temas) { const l = temas.find((x) => x.id === t)?.label; if (l && !(ln && l.toLowerCase().startsWith(ln.toLowerCase()))) c.push(`tema ${l.toLowerCase()}`); }
  c.push(P.ufs.length ? nomeLugar(P.ufs) : "Brasil inteiro");
  if (P.anos.length) c.push(P.anos.join(" e "));
  if (P.proximo) c.push("o que ainda vai acontecer");
  if (P.mesa) c.push("mesa e moderação");
  return c;
}

/** nome por extenso do que ficou fora da resposta */
const FORA: Record<string, string> = { crescimento: "o crescimento dos hospitais", edital: "os editais", preco: "o preço", ata: "as atas de preços", congresso: "os congressos" };
const juntaE = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
