"use client";
/**
 * Hospitais no palco (23/12/2026): quem de cada hospital fala, sobre o quê, em qual congresso e quando volta.
 * Abre pronto pelos estados e pela linha: nada para marcar, salvar ou configurar, e nada do cliente é guardado.
 * Hospital em ordem de volume no SUS (fato da instituição); pessoas sempre de A a Z, só com a aula pública. Nunca nota nem indicação.
 */
import { buscar, nomesDe } from "@/lib/intel/busca";
import { useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, talkOf, pct, janela12 } from "../lonora";
import { lessons, type CI } from "../congressIntel";
import { carimbo } from "../livro";
import { sameBrand, today, normTxt } from "../ui";
import { THEMES, noLugar, maiu, nomeLugar, ufsDe } from "@/lib/intel/themes";
import { Tm } from "../Tempo";
import { tituloAula } from "../Quem";
import { Descoberta, BASE_N } from "../Selo";
import { Instead } from "../Live";
import { Capa, fatos } from "../Folha";
import { useIntel } from "./Intel";
import { exportCsv } from "./Talks";
import { s1, short } from "./Personal";
import { Head, Src, UfSelect, Wait, Xls, useCI, useUfScope } from "./Lonora";
import "./personal.css";
import "./congressos.css";
import "./palco.css";
import { NF } from "../../lib/intel/nf";

const f = (n: number) => NF.format(Math.round(n));
export type Fala = { pid: string; nome: string; aula: string; ses?: string | null; tema: boolean; cid: string; cong: string; ano: string; ja: boolean; nx: CI | null };
export type NoPalco = { cnes: string; nome: string; cidade: string | null; uf: string | null; q12: number; growth: number | null; falas: Fala[] };

/** cada hospital com volume da linha e as aulas de quem atende nele: próximos congressos e os dos últimos 24 meses */
export function noPalco(ls: LS, lo: LO, talks: any[], ci: CI[], t = today()): NoPalco[] {
  const nome = new Map<string, string>(ls.people.map((p) => [p.id, p.name])); for (const a of talks) if (!nome.has(a.person_id) && a.medico) nome.set(a.person_id, a.medico);
  const de = new Date(Date.parse(t) - 730 * 864e5).toISOString().slice(0, 10), fut = ci.filter((x) => x.future).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
  const volta = new Map<string, CI | null>(), out = new Map<string, NoPalco>(), hBy = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  for (const l of lessons(talks as any)) {
    const cid = l.key.split("|")[0], c = ls.byId.get(cid); if (!c || c.status === "descartado" || !c.start_date || c.start_date < de) continue;
    const ja = (c.end_date || c.start_date) < t;
    if (!volta.has(cid)) volta.set(cid, ja ? fut.find((x) => sameBrand(x.c, c)) || null : fut.find((x) => x.c.id === cid) || null);
    for (const pid of l.people) {
      const n = nome.get(pid); if (!n) continue;
      for (const cnes of lo.linksBy.byPerson.get(pid) || []) {
        const h = hBy.get(cnes); if (!h?.q12) continue;
        let o = out.get(cnes); if (!o) out.set(cnes, (o = { cnes, nome: h.name, cidade: h.city, uf: h.uf, q12: h.q12, growth: h.growth, falas: [] }));
        o.falas.push({ pid, nome: n, aula: l.talk, ses: l.session, tema: talkOf(lo.fam, l.talk, l.session), cid, cong: short(c.name), ano: c.start_date.slice(0, 4), ja, nx: volta.get(cid) || null });
      }
    }
  }
  return [...out.values()].sort((a, b) => b.q12 - a.q12 || a.nome.localeCompare(b.nome, "pt-BR"));
}
const quando = (x: CI) => (x.status === "acontecendo" ? "acontece agora" : `${x.predicted ? "previsto para daqui a" : "em"} ${s1(x.daysTo ?? 0, "dia", "dias")}`);

export function LoStage({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const I = useIntel(ls), ci = useCI(ls, lo), sc = useUfScope();
  const [q, setQ] = useState(""), [tudo, setTudo] = useState(false), [n, setN] = useState(12), [abre, setAbre] = useState<Set<string>>(new Set());
  const all = useMemo(() => (lo.ready ? noPalco(ls, lo, I.talks as any, ci) : []), [lo.ready, lo.hospitals, lo.linksBy, lo.fam?.id, I.talks, ci, ls.people]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!lo.ready) return <Wait lo={lo} />;
  const fam = lo.fam, tema = fam?.members ? "sobre as suas linhas" : `sobre ${fam?.short.toLowerCase()}`, busca = normTxt(q).trim();
  const lugar = all.filter((h) => sc.inScope(h.uf)), comTema = lugar.filter((h) => h.falas.some((x) => x.tema));
  const base = tudo || !comTema.length ? lugar : comTema, vale = (x: Fala) => tudo || !comTema.length || x.tema;
  const list = buscar(base, busca, (h) => [`${h.nome} ${h.cidade || ""} ${h.uf || ""}`, ...h.falas.map((x) => `${nomesDe(ls.people.find((p) => p.id === x.pid)) || x.nome} ${x.cong}`)]);
  const medicos = new Set(base.flatMap((h) => h.falas.filter(vale).map((x) => x.pid))), voltam = new Map(base.flatMap((h) => h.falas.filter((x) => vale(x) && x.nx).map((x) => [x.nx!.c.id, x.nx!] as const)));
  const prox = [...voltam.values()].sort((a, b) => (a.daysTo ?? 999) - (b.daysTo ?? 999))[0], ufs = [...new Set(all.map((h) => h.uf).filter(Boolean) as string[])].sort();
  const onde = sc.uf === "__br" ? "No Brasil" : maiu(noLugar(sc.uf ? [sc.uf] : sc.mine)), perfil = (id: string) => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id);
  /** uma linha por pessoa: a aula do tema mais próxima de acontecer (ou a mais recente) e quantas outras */
  const gente = (h: NoPalco) => {
    const by = new Map<string, Fala[]>(); for (const x of h.falas) if (vale(x)) by.set(x.pid, [...(by.get(x.pid) || []), x]);
    return [...by.values()].map((l) => { const o = [...l].sort((a, b) => Number(b.tema) - Number(a.tema) || Number(!!b.nx) - Number(!!a.nx) || b.ano.localeCompare(a.ano) || a.aula.localeCompare(b.aula, "pt-BR")); return { f: o[0], mais: l.length - 1 }; }).sort((a, b) => a.f.nome.localeCompare(b.f.nome, "pt-BR"));
  };
  // o arquivo leva quantidades por hospital; nome de médico fica só na tela (30/12/2026)
  const baixa = () => exportCsv(`Hospitais no palco · ${fam?.short}`, ["Hospital", "Cidade", "UF", "Procedimentos no SUS em 12 meses", "Médicos que deram aula", "Aulas", "Aulas da linha", "Congressos"], list.map((h) => { const f = h.falas.filter(vale); return [h.nome, h.cidade, h.uf, h.q12, new Set(f.map((x) => x.pid)).size, f.length, f.filter((x) => x.tema).length, [...new Set(f.map((x) => `${x.cong} (${x.ano})`))].sort().join(" | ")]; }), { linha: fam?.short, lugar: nomeLugar(ufsDe(sc)), periodo: "aulas dos últimos 24 meses; volume em " + janela12(lo), fonte: "Programações oficiais dos congressos; SIH/SUS e CNES (DATASUS)", nota: "Os nomes dos médicos ficam só na tela da Lonora, com a fonte de cada aula." });
  return (
    <div className="page fade-in ps cg pk">
      <Head ls={ls} lo={lo} title="Hospitais no palco" sub="Quem de cada hospital dá aula, sobre o quê, em qual congresso e quando o congresso volta." right={<><UfSelect s={sc} ufs={ufs} /><Xls n={list.length} onClick={baixa} /></>} />
      {base.length ? <>
        <Capa pg="palco" t={<>{onde}, nos congressos dos últimos 24 meses, <b className="a">{s1(base.length, "hospital tem", "hospitais têm")}</b> médico que {comTema.length && !tudo ? <>deu aula {tema}</> : "deu aula"}.</>}
          p={prox ? <p>O próximo congresso onde alguém desses hospitais já falou: <a role="link" tabIndex={0} onClick={() => nav.go("eventos", prox.c.id)}>{short(prox.c.name)}</a>, {quando(prox)}.</p> : undefined}
          list={fatos({ k: "Onde eles atendem", n: tudo || !comTema.length || busca ? undefined : carimbo("palco_hosp", sc.uf === "__br" ? [] : sc.uf ? [sc.uf] : sc.mine), v: base.length, u: base.length === 1 ? "hospital" : "hospitais", s: `que ${base.length === 1 ? "faz" : "fazem"} ${fam?.proc || "procedimentos"} pelo SUS` }, { k: "Quem sobe ao palco", n: tudo || !comTema.length ? undefined : carimbo("palco_med", sc.uf === "__br" ? [] : sc.uf ? [sc.uf] : sc.mine), v: medicos.size, u: medicos.size === 1 ? "médico" : "médicos", s: "nos congressos dos últimos 24 meses e nos próximos" }, { k: "Congressos que voltam", v: voltam.size, u: voltam.size === 1 ? "congresso" : "congressos", s: "com data marcada ou prevista" })} />
        <div className="pk-bar"><label className="lx-search"><input value={q} onChange={(e) => { setQ(e.target.value); setN(12); }} placeholder="Buscar hospital, cidade, médico ou congresso" /></label>
          {comTema.length ? <div className="seg"><button className={tudo ? "" : "on"} onClick={() => { setTudo(false); setN(12); }}>Só a sua linha</button><button className={tudo ? "on" : ""} onClick={() => { setTudo(true); setN(12); }}>Todos os assuntos</button></div> : null}</div>
        {!comTema.length && !tudo ? <p className="ps-note">Nenhuma aula {tema} ainda nas programações lidas deste lugar. Estes são os hospitais com médico no palco em outros assuntos da área.</p> : null}
        <div className="pk-l">{list.slice(0, n).map((h) => { const g = gente(h), ab = abre.has(h.cnes), v = ab ? g : g.slice(0, 3); return (
          <section key={h.cnes}>
            <header><button onClick={() => nav.go("hospitais", h.cnes)}>{h.nome}</button><span>{[h.cidade, h.uf].filter(Boolean).join("/")}</span><span><b {...carimbo("hosp_vol", h.cnes)}>{f(h.q12)}</b> {h.q12 === 1 ? "procedimento" : "procedimentos"} em 12 meses{h.growth != null ? <>, <span {...carimbo("hosp_varia", h.cnes)}>{pct(h.growth)}</span> em um ano</> : ""}</span></header>
            <div className="cg-gente">{v.map(({ f: x, mais }) => (
              <article key={x.pid}><button className="nm" onClick={() => perfil(x.pid)}>{x.nome}</button><p>{tituloAula(x.aula, x.ses)}{x.tema && x.ses && !tudo && fam && !fam.talk.test(x.aula) && !/^(Na sessão|Em simp|Partic)/.test(tituloAula(x.aula, x.ses)) ? <small className="ses">Na sessão “{tituloAula(x.ses)}”</small> : null}</p>
                <p className="on"><Tm>{x.ja ? `${x.cong.replace(/\s*(19|20)\d\d\s*$/, "")}, edição de ${x.ano}` : `${x.cong}, na programação desta edição`}</Tm>{x.nx ? <> · <a role="link" tabIndex={0} onClick={() => nav.go("eventos", x.nx!.c.id)}>{x.ja ? "o congresso volta " : ""}{quando(x.nx).replace("previsto para daqui a", x.ja ? "em cerca de" : "previsto para daqui a")}</a></> : null}</p>
                {mais ? <p className="mm">e mais {s1(mais, "aula", "aulas")}</p> : null}</article>))}</div>
            {g.length > 3 ? <button className="ps-mais" onClick={() => setAbre((s) => { const o = new Set(s); o.has(h.cnes) ? o.delete(h.cnes) : o.add(h.cnes); return o; })}>{ab ? "Mostrar menos" : `Ver os ${g.length} médicos`}</button> : null}
          </section>); })}</div>
        {!list.length ? <Instead>Essa busca não encontra ninguém no palco. Apague a busca ou veja o Brasil inteiro.</Instead> : null}
        {list.length > n ? <button className="ps-mais" onClick={() => setN(n + 12)}>Ver mais hospitais ({f(list.length - n)})</button> : null}
        <p className="pk-d"><Descoberta de={[BASE_N.Congressos, BASE_N.CNES, BASE_N.SUS]} /></p>
      </> : <Instead act={{ l: "Ver congressos", go: () => nav.go("eventos") }}>{onde}, as programações lidas ainda não trazem médico de hospital com volume desta linha. Escolha outro estado ou o Brasil inteiro.</Instead>}
      <Src>Programações públicas dos congressos, cadastro nacional de hospitais (CNES) e produção do SUS (SIH). O médico só é ligado ao hospital quando há um único candidato; pode haver erro. Hospitais por volume no SUS, pessoas de A a Z, sem avaliação de ninguém.</Src>
    </div>
  );
}
