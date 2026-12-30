"use client";
/**
 * Território em painel (30/12/2026, pedido do Thiago: "mapa que só tem efeito não serve para nada").
 * O mapa fica no centro, como âncora; em volta, sempre à vista, o que dá para decidir:
 *  · à esquerda o mercado (lista de estados ou o estado escolhido, com hospitais e quem puxou a variação);
 *  · à direita o que está acontecendo agora (editais com prazo, atas, próximos congressos, estudos e, no estado, preço, especialistas e quem deu aula);
 *  · embaixo, quatro números do lugar e a série de 24 meses.
 * Tudo segue o mesmo lugar (Brasil, região ou estado). Congressos por data, nomes de A a Z, sem nota.
 */
import type { ReactNode } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, isBid, semRepub, brl, pct } from "../lonora";
import type { CI } from "../congressIntel";
import { teveTema } from "../congressIntel";
import { lugar, carimbo } from "../livro";
import type { NoPalco } from "./Palco";
import { precoDoLugar } from "../precoLugar";
import { today } from "../ui";
import { nomeLugar, noLugar, maiu } from "@/lib/intel/themes";
import { NF } from "../../lib/intel/nf";
import { Descoberta, Check, BASE_N } from "../Selo";
import { Tm } from "../Tempo";

const fmtN = (n: number) => NF.format(Math.round(n));
const dia = (d?: string | null) => (d ? new Date(d.slice(0, 10) + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "short" }).replace(/\./g, "") : "");
const ate = (t: string, d?: string | null) => (d ? Math.round((Date.parse(d.slice(0, 10)) - Date.parse(t)) / 864e5) : null);
const prazo = (n: number | null) => (n == null ? "prazo a confirmar" : n <= 0 ? "fecha hoje" : n === 1 ? "fecha amanhã" : `fecha em ${n} dias`);
const s = (n: number, um: string, v: string) => `${fmtN(n)} ${n === 1 ? um : v}`;

export function TerrPainel({ ls, lo, nav, sel, escopo, ci, palco, trials, foraSUS, esquerda, mapa }: {
  ls: LS; lo: LO; nav: Nav; sel?: string; escopo: string[]; ci: CI[]; palco: NoPalco[]; trials: number; foraSUS?: number | null;
  esquerda: ReactNode; mapa: ReactNode;
}) {
  const t = today(), em = (u?: string | null) => !escopo.length || (!!u && escopo.includes(u));
  const onde = escopo.length ? noLugar(escopo) : "no Brasil";
  const L = lugar(lo, escopo);
  const abertos = semRepub(lo.buys).filter((b) => isBid(b) && em(b.uf)).sort((a, b) => (a.closes_at || "9").localeCompare(b.closes_at || "9"));
  const in120 = new Date(Date.parse(t) + 120 * 864e5).toISOString().slice(0, 10), in12 = new Date(Date.parse(t) + 365 * 864e5).toISOString().slice(0, 10);
  const atas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t && b.valid_until <= in120 && em(b.uf)).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || ""));
  const ciBy = new Map(ci.map((x) => [x.c.id, x]));
  const congs = ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= t && (c.start_date || "") <= in12 && em(c.state)).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  // no estado: preço do estado, especialistas e quem deu aula da linha atendendo lá
  const pr = sel ? precoDoLugar(lo, { uf: sel, mine: [], inScope: (u) => u === sel }) : null, g = pr && !pr.recuo ? pr.groups.find((x) => !x.wide) : null;
  const spec = sel ? lo.peopleUF.get(sel)?.n || 0 : 0;
  const gente = (() => { if (!sel) return [] as { pid: string; nome: string }[]; const m = new Map<string, string>(); for (const h of palco) if (h.uf === sel) for (const f of h.falas) if (f.tema) m.set(f.pid, f.nome); return [...m].map(([pid, nome]) => ({ pid, nome })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")); })();
  const perfil = (id: string) => nav.go("perfis", id);
  return (
    <div className="tp">
      <aside className="tp-l" aria-label="O mercado">{esquerda}</aside>
      <div className="tp-c">{mapa}</div>
      <aside className="tp-r" aria-label="Acontecendo agora">
        <div className="tp-h"><span>Acontecendo agora</span><small>{maiu(onde)}</small></div>

        <section className="tp-s">
          <header><b>Editais abertos</b>{abertos.length ? <em>{s(abertos.length, "edital", "editais")}</em> : null}</header>
          {abertos.slice(0, 4).map((b) => (
            <a key={b.id} className="tp-i" onClick={() => nav.go("compras")}><span className="tp-dot tp-ab" /><span><b>{b.orgao_name || "Órgão público"}</b><small>{[b.city, b.uf].filter(Boolean).join("/")} · {prazo(ate(t, b.closes_at))}</small></span></a>
          ))}
          {abertos.length > 4 ? <button className="tp-mais" onClick={() => nav.go("compras")}>Ver os {fmtN(abertos.length)} editais</button> : null}
          {!abertos.length ? <p className="tp-v">Sem edital com prazo correndo {onde}. Quando abrir um, ele aparece aqui e pisca no mapa.</p> : null}
        </section>

        {atas.length ? <section className="tp-s">
          <header><b>Atas de preços que vencem</b><em>{s(atas.length, "ata", "atas")} em 120 dias</em></header>
          <a className="tp-i" onClick={() => nav.go("compras")}><span className="tp-dot tp-at" /><span><b>{atas[0].orgao_name || "Órgão público"}</b><small>vigência estimada até {dia(atas[0].valid_until)}{atas.length > 1 ? ` · e mais ${atas.length - 1}` : ""}</small></span></a>
        </section> : null}

        <section className="tp-s">
          <header><b>Próximos congressos</b>{congs.length ? <em>{fmtN(congs.length)} com data em 12 meses</em> : null}</header>
          {congs.slice(0, 4).map((c) => { const x = ciBy.get(c.id), tema = x ? teveTema(x) : false; return (
            <a key={c.id} className="tp-i" onClick={() => nav.go("eventos", c.id)}><span className="tp-dot tp-cg" /><span><b>{c.name}</b><small>{dia(c.start_date)}{c.city ? ` · ${c.city}/${c.state || ""}` : ""}{tema ? <> · <Tm>{x?.base ? "a linha está na programação" : "a linha já esteve na edição anterior"}</Tm></> : null}</small></span></a>
          ); })}
          {!congs.length ? <p className="tp-v">Nenhum congresso da especialidade com data anunciada {onde} nos próximos 12 meses.</p> : null}
          <p className="tp-n">Por data. A Lonora não avalia nem indica congresso.</p>
        </section>

        {sel ? <section className="tp-s">
          <header><b>O que mais cruza {noLugar([sel])}</b><Descoberta de={[BASE_N.PNCP, BASE_N.CNES, BASE_N.Congressos]} /></header>
          <ul className="tp-f">
            {g ? <li><b>{brl(g.med)}</b><span>preço típico de {g.label.toLowerCase()} {noLugar([sel])}, em {s(g.n, "edital", "editais")} com resultado</span></li> : null}
            {spec ? <li><b>{fmtN(spec)}</b><span>especialistas da área no cadastro CNES</span></li> : null}
            {foraSUS ? <li><b>{fmtN(foraSUS)}+</b><span>registros fora do SUS em 12 meses (mínimo informado pelos hospitais)</span></li> : null}
            {gente.length ? <li><b>{fmtN(gente.length)}</b><span>{gente.length === 1 ? "médico que deu aula da linha atende" : "médicos que deram aula da linha atendem"} no estado:</span></li> : null}
          </ul>
          {!g ? <p className="tp-v">Preço do estado: ainda não há 3 editais com resultado para o mesmo produto. O preço do Brasil está em Compras.</p> : null}
          {gente.length ? <p className="tp-g">{gente.slice(0, 8).map((p, i) => <span key={p.pid}>{i ? ", " : ""}<a onClick={() => perfil(p.pid)}>{p.nome}</a></span>)}{gente.length > 8 ? ` e mais ${gente.length - 8}` : ""}. <small>De A a Z, sem nota.</small></p> : null}
        </section> : null}

        {trials ? <section className="tp-s">
          <header><b>Estudos clínicos da linha</b><em>{s(trials, "estudo", "estudos")} com centro {onde}</em></header>
          <button className="tp-mais" onClick={() => nav.go("ciencia")}>Ver os estudos</button>
        </section> : null}
      </aside>

      <div className="tp-b" aria-label={`Números ${onde}`}>
        <div className="tp-k"><small>{maiu(lo.fam?.proc || "procedimentos")} pelo SUS</small><b {...carimbo("vol", escopo)}>{fmtN(L.vol)}</b><span>12 meses · {nomeLugar(escopo)}</span></div>
        {L.g != null ? <div className="tp-k"><small>Variação em um ano</small><b className={!L.g ? "" : L.g > 0 ? "up" : "dn"}>{pct(L.g)}</b><span>{L.fora.length ? `sem ${nomeLugar(L.fora)}, com meses faltando` : `de ${fmtN(L.antes)} para ${fmtN(L.agora)}`}</span></div> : null}
        <div className="tp-k"><small>Hospitais com produção</small><b {...carimbo("hosp", escopo)}>{fmtN(L.hosp)}</b><span>{lo.fam?.short.toLowerCase()} no SUS</span></div>
        {abertos.length ? <div className="tp-k"><small>Editais abertos</small><b {...carimbo("abertos", escopo)}>{fmtN(abertos.length)}</b><span>{atas.length ? `e ${s(atas.length, "ata vencendo", "atas vencendo")}` : "com itens da linha"}</span></div> : null}
        {congs.length ? <div className="tp-k"><small>Congressos com data</small><b>{fmtN(congs.length)}</b><span>nos próximos 12 meses</span></div> : null}
        <p className="tp-src"><Check size={13} /> SIH/SUS, CNES, PNCP, programações dos congressos e ClinicalTrials.gov. Conteúdo informativo, não é recomendação comercial.</p>
      </div>
    </div>
  );
}
