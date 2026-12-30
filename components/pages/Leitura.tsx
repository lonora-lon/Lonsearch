"use client";
/**
 * Leitura do mercado (23/12/2026): o retrato da linha nos estados da pessoa, já escrito, para o plano do ano e para a reunião.
 * Abre pronto e baixa pronto (PowerPoint e Excel). Fala do MERCADO: congresso só entra somado, nunca pelo nome. Nome de médico fica na tela e não vai para o arquivo.
 */
import { carimbo } from "../livro";
import { useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, compLabel, pct } from "../lonora";
import { today } from "../ui";
import { THEMES, UF_NAMES } from "@/lib/intel/themes";
import { montaLeitura, parte, textos } from "@/lib/intel/leitura";
import { Capa } from "../Folha";
import { ProvaBtn } from "../Prova";
import { Nomes } from "../Quem";
import { SoAmb } from "../Ambulatorio";
import { useIntel } from "./Intel";
import { Sec, s1 } from "./Personal";
import { Head, LineChart, NoSus, Src, UfSelect, Wait, useCI, useUfScope } from "./Lonora";
import "./personal.css";
import "./leitura.css";
import { NF } from "../../lib/intel/nf";

const f = (n: number) => NF.format(Math.round(n));
export function LoReading({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const I = useIntel(ls), ci = useCI(ls, lo), sc = useUfScope(), [indo, setIndo] = useState(""), [erro, setErro] = useState(false);
  const chave = sc.uf === "__br" ? "" : sc.uf || sc.mine.join(",");
  const L = useMemo(() => (lo.ready && !lo.noSus && !lo.soAmb ? montaLeitura(ls, lo, I.talks as any, ci, chave ? chave.split(",") : [], today()) : null), [lo.ready, lo.hospitals, lo.month, lo.works, lo.linksBy, lo.fam?.id, I.talks, ci, chave, ls.people]); // eslint-disable-line react-hooks/exhaustive-deps
  const t = useMemo(() => (L ? textos(L, lo) : null), [L]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!lo.ready) return <Wait lo={lo} />;
  if (lo.noSus) return <NoSus ls={ls} lo={lo} nav={nav} title="Leitura do mercado" />;
  if (lo.soAmb) return <SoAmb ls={ls} lo={lo} nav={nav} title="Leitura do mercado" />;
  const ufs = [...new Set(lo.hospitals.map((h) => h.uf).filter(Boolean) as string[])].sort();
  if (!L || !t || !L.hs.length) return <div className="page fade-in ps"><Head ls={ls} lo={lo} title="Leitura do mercado" right={<UfSelect s={sc} ufs={ufs} />} /><Capa t="Neste lugar, o SUS ainda não registrou esta linha nos últimos 12 meses." p={<p>Escolha outro estado ou veja o Brasil inteiro, logo acima.</p>} /></div>;
  const perfil = (id: string) => nav.go(THEMES[ls.area] ? "perfis" : "medicos", id);
  const baixa = async (k: "ppt" | "xls") => { if (indo) return; setIndo(k); setErro(false); try { const m = await import("../leituraArquivo"); await (k === "ppt" ? m.baixaPpt : m.baixaXls)(L, t, lo); } catch { setErro(true); } finally { setIndo(""); } };
  const quem = (cnes: string) => [...new Map((L.palco.get(cnes)?.falas || []).filter((x) => x.tema).map((x) => [x.pid, { id: x.pid, name: x.nome }])).values()].sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  const topo = L.hs.slice(0, 10), gente = topo.some((h) => quem(h.cnes).length);
  const mE = L.estados[0]?.vol || 1, mH = L.hs[0]?.q12 || 1, u = L.tema[L.tema.length - 1], mT = Math.max(...L.tema.map((x) => x.share), 0.0001), mC = Math.max(...L.ciencia.map((x) => x.n), 1);
  const extra = [L.palco.size ? { k: "Com médico no palco", v: s1(L.palco.size, "hospital", "hospitais") } : null, u?.tema ? { k: "O tema nas aulas", v: `${parte(u.share)} em ${u.ano}` } : null, L.ciencia.length ? { k: "Publicações por ano", v: `${f(L.ciencia[L.ciencia.length - 1].n)} em ${L.ciencia[L.ciencia.length - 1].ano}` } : null].filter(Boolean) as { k: string; v: string }[];
  return (
    <div className="page fade-in ps lt">
      <Head ls={ls} lo={lo} title="Leitura do mercado" sub="O retrato da sua linha, já escrito, para o plano do ano e para a reunião." right={<UfSelect s={sc} ufs={ufs} />} />
      <Capa pg="leitura" t={t.manchete} prova="Leitura do mercado" list={t.fatos}
        acts={<><button onClick={() => baixa("ppt")} disabled={!!indo}>{indo === "ppt" ? "Montando…" : "Baixar PowerPoint"}</button><button onClick={() => baixa("xls")} disabled={!!indo}>{indo === "xls" ? "Montando…" : "Baixar Excel"}</button></>} />
      {erro ? <p className="ps-note" role="alert">O arquivo não saiu desta vez. Toque de novo para baixar.</p> : null}
      <Sec t={<>O mercado em <em className="gc">{t.frases.length === 4 ? "quatro frases" : t.frases.length === 1 ? "uma frase" : `${["", "", "duas", "três"][t.frases.length]} frases`}</em></>}>
        <dl className="lt-fr">{t.frases.map((q) => <div key={q.q}><dt>{q.q}</dt><dd>{q.t}</dd></div>)}</dl>
      </Sec>
      {L.estados.length > 1 ? <Sec sl="c" t="Estado por estado" s={`Procedimentos em 12 meses, até ${t.ate}, e o que cada estado pesa no Brasil.`} more={{ l: "Ver no mapa", go: () => nav.go("mapa") }}>
        <ol className="lt-es">{L.estados.slice(0, 12).map((e) => <li key={e.uf}><b>{UF_NAMES[e.uf] || e.uf}</b><i aria-hidden="true"><u style={{ width: `${(e.vol / mE) * 100}%` }} /></i><span className="n"><b {...carimbo("vol", e.uf)}>{f(e.vol)}</b> {e.vol === 1 ? "procedimento" : "procedimentos"}</span><span><span {...carimbo("share", e.uf)}>{parte(e.share)} do Brasil</span>{e.g != null ? <>, <span {...carimbo("varia", e.uf)}>{pct(e.g)}</span> em um ano</> : ""}</span><span>{s1(e.hosp, "hospital", "hospitais")}</span></li>)}</ol>
        {L.estados.length > 12 ? <p className="ps-note">Os 12 maiores de {L.estados.length}. O arquivo em Excel traz todos.</p> : null}
      </Sec> : null}
      <Sec sl="d" t="Hospital por hospital" s={!gente ? "Por volume no SUS, do maior para o menor." : `Hospitais do maior para o menor volume no SUS. Ao lado, quem atende ali e deu aula ${t.tema} nos últimos 24 meses, ou vai dar, com os nomes de A a Z. Sem nome ao lado: ninguém localizado nesse período.`} more={{ l: "Todos os hospitais", go: () => nav.go("hospitais") }}>
        <ol className={`lt-hs ${gente ? "" : "so"}`}>{topo.map((h) => { const q = quem(h.cnes); return <li key={h.cnes}><div><button onClick={() => nav.go("hospitais", h.cnes)}>{h.name}</button><small>{[h.city, h.uf].filter(Boolean).join("/")}</small></div><div className="v"><i aria-hidden="true"><u style={{ width: `${(h.q12 / mH) * 100}%` }} /></i><span><b {...carimbo("hosp_vol", h.cnes)}>{f(h.q12)}</b> {h.q12 === 1 ? "procedimento" : "procedimentos"}{h.growth != null ? <>, <span {...carimbo("hosp_varia", h.cnes)}>{pct(h.growth)}</span> em um ano</> : ""}</span></div>{gente ? <p>{q.length ? <Nomes list={q} go={perfil} max={3} /> : null}</p> : null}</li>; })}</ol>
      </Sec>
      {L.meses.length > 11 ? <Sec t="Mês a mês" s={`Procedimentos por mês${t.br ? "" : `, ${t.onde[0].toLowerCase()}${t.onde.slice(1)}`}.`}>
        <LineChart values={L.meses.map((m) => m.v)} labels={L.meses.map((m) => compLabel(m.c))} height={220} fmt={(n) => `${f(n)} no mês`} />
        {t.fora ? <p className="ps-note">{t.fora}</p> : null}
      </Sec> : null}
      {L.tema.some((x) => x.tema) || L.ciencia.length ? <Sec sl="d" t="O assunto, ano a ano" s="Quanto ele ocupa na soma dos congressos lidos e quanto se publica no Brasil.">
        <div className="lt-as">
          {L.tema.some((x) => x.tema) ? <div><h3>No palco</h3><ol className="r">{L.tema.map((x) => <li key={x.ano}><b>{x.ano}</b><i aria-hidden="true"><u style={{ width: `${(x.share / mT) * 100}%` }} /></i><span><b {...carimbo("fatia", x.ano)}>{parte(x.share)}</b> das aulas<small>{f(x.tema)} de {f(x.aulas)}</small></span></li>)}</ol></div> : null}
          {L.ciencia.length ? <div><h3>Em publicações</h3><ol className="a">{L.ciencia.map((x) => <li key={x.ano}><b>{x.ano}</b><i aria-hidden="true"><u style={{ width: `${(x.n / mC) * 100}%` }} /></i><span><b>{f(x.n)}</b> {x.n === 1 ? "artigo" : "artigos"}<small>com autor no Brasil</small></span></li>)}</ol></div> : null}
        </div>
        <p className="ps-note">Os congressos lidos mudam de um ano para o outro. Artigos do ano atual ainda estão entrando nas bases.</p>
      </Sec> : null}
      <section className="lt-fim"><div><h2>Pronto para levar</h2><p>O arquivo repete o que está nesta tela e termina com a prova: fonte, período, conta e limite de cada número, e quem responde por ele. Leva quantidades, sem nomes de médicos.</p><ProvaBtn claro list={extra} titulo="Palco e ciência" programas={L.programas} /></div>
        <div className="b"><button className="lo-btn" onClick={() => baixa("ppt")} disabled={!!indo}>{indo === "ppt" ? "Montando…" : "PowerPoint"}</button><button className="lo-btn" onClick={() => baixa("xls")} disabled={!!indo}>{indo === "xls" ? "Montando…" : "Excel"}</button></div></section>
      <Src>Produção do SUS (SIH), 12 meses até {t.ate}, cadastro nacional de hospitais (CNES), programações públicas de congressos e publicações (OpenAlex e PubMed). O médico só é ligado ao hospital quando há um único candidato; pode haver erro. Não é recomendação comercial.</Src>
    </div>
  );
}
