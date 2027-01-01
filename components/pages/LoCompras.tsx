"use client";
/** Telas da Lonora separadas de Lonora.tsx na consolidação de 31/12/2026 (mesmo código, mesmo comportamento). */
import { buscar } from "@/lib/intel/busca";
import { Check } from "../Selo";
import { Instead } from "../Live";
import { useEffect, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { exportCsv } from "./Talks";
import { type LO, type Purchase, compLabel, brl, isOpen, isBid, isCred, itemsValue, sumItems, semRepub, parte, arred } from "../lonora";
import { safeHref, today, normTxt } from "../ui";
import { Capa, Partes, fatos } from "../Folha";
import { emUF, noLugar, doLugar, maiu, nomeLugar, ufsDe } from "@/lib/intel/themes";
import { precoDoLugar, periodoPreco, mesAno, type Sc } from "../precoLugar";
import { useMore, MoreBtn } from "../More";
import { FAIXAS_PRAZO, diasAte, naFaixa } from "@/lib/intel/prazos";
import { lugar, carimbo } from "../livro";
import { Nature } from "../Nature";
import { Historico, fraseMudanca, mudancasDe, registrado, conferidoCompras } from "../Mudou";
import { Planos } from "../Planos";
import { BuyLine, Empty, Head, LineChart, MyShare, Src, UfSelect, Wait, Xls, brlShort, dBr, fmtN, ufName, useUfScope } from "./Lonora";
/* ───────────── 3. Compras públicas ───────────── */
export function LoPurchases({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const [st0, setSt] = useState<"abertas" | "todas" | null>(null), [q, setQ] = useState("");
  const sc = useUfScope(), mb = useMore(`${st0}|${q}|${sc.uf}|${lo.fam?.id}`, 8), [pt, setPt] = useState("editais"), [br, setBr] = useState(false);
  // aviso que leva a um edital abre ESTE edital no topo, com a volta para a lista (31/12/2026)
  // endereços especiais: "prazo:N" (faixa da régua da Personal) e "precos" (sinal de preço); qualquer outro é o id de um edital
  const faixa = nav.sel?.startsWith("prazo:") ? Number(nav.sel.slice(6)) : null, esp = faixa != null || nav.sel === "precos";
  const foco = nav.sel && !esp ? lo.buys.find((b) => b.id === nav.sel) : undefined;
  useEffect(() => { if (foco) { setPt("editais"); requestAnimationFrame(() => document.getElementById("cp-foco")?.scrollIntoView({ block: "start", behavior: "smooth" })); } }, [foco?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (nav.sel === "precos") setPt("precos"); if (faixa != null) { setPt("editais"); setSt("abertas"); requestAnimationFrame(() => document.getElementById("cp-foco")?.scrollIntoView({ block: "start", behavior: "smooth" })); } }, [nav.sel]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!lo.ready) return <Wait lo={lo} />;
  // abre em "Abertas" só quando existe edital aberto no recorte; senão já mostra o histórico
  const hasOpen = lo.buys.some((b) => isOpen(b) && sc.inScope(b.uf)), st = st0 || (hasOpen ? "abertas" : "todas");
  const buys = semRepub(lo.buys); // edital republicado aparece uma vez
  // mudança que pesa nos últimos 7 dias, dita acima do edital (o histórico inteiro abre na ficha do edital)
  const mudou = (b: Purchase) => { const c = mudancasDe(lo, b).filter((x) => Date.now() - Date.parse(x.detected_at) < 7 * 864e5).sort((x, y) => y.detected_at.localeCompare(x.detected_at))[0]; return c ? <>{fraseMudanca(c).t} · registrado {registrado(c.detected_at)}</> : undefined; };
  const conf = conferidoCompras(lo);
  const hoje = today(), naF = (b: Purchase) => faixa == null || (isBid(b) && !!b.closes_at && naFaixa(diasAte(b.closes_at, hoje), faixa));
  const list = [...buscar(buys.filter((b) => (st === "todas" || isOpen(b)) && sc.inScope(b.uf) && naF(b)), q, (b) => `${b.orgao_name} ${b.unit_name} ${b.title} ${b.city} ${(b.items || []).map((i) => i.descricao).join(" ")}`)]
    .sort((a, b) => Number(isOpen(b)) - Number(isOpen(a)) || (b.published_at || "").localeCompare(a.published_at || ""));
  const ufs = [...new Set(lo.buys.map((b) => b.uf).filter(Boolean) as string[])].sort();
  const total = sumItems(list); // só os itens da linha, não o edital inteiro
  const pr = precoDoLugar(lo, sc, br), lugarSc = nomeLugar(ufsDe(sc)), t0 = today();
  // a exportação leva o que a aba aberta mostra (30/12/2026: em Preços, o botão baixava a lista de editais)
  const atasL = (() => { const todas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t0).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || "")), aqui = todas.filter((b) => sc.inScope(b.uf)); return { l: aqui.length ? aqui : todas, lugar: aqui.length ? lugarSc : "Brasil inteiro" }; })();
  const baixa = pt === "precos"
    ? { l: "Exportar preços", n: pr.groups.length, run: () => exportCsv(`Preços homologados · ${lo.fam?.short}`, ["Produto", "Situação", "Lugar", "Preço por", "Editais com resultado", "Estados", "Menor (R$)", "Metade dos editais: de (R$)", "Preço típico (R$)", "Metade dos editais: até (R$)", "Maior (R$)", "Primeiro resultado", "Último resultado"], pr.groups.map((g) => g.wide
      // grupo que reúne produtos muito diferentes: sem número de preço no arquivo, só o motivo (30/12/2026: copiar "Produto" e "Preço típico" apagava a ressalva)
      ? [g.label, "Sem preço de referência: o mesmo nome reúne produtos muito diferentes", pr.lugar, "unidade", g.n, g.ufs, "", "", "", "", "", mesAno(g.de), mesAno(g.ate)]
      : [g.label, "Preço de referência", pr.lugar, "unidade", g.n, g.ufs, arred(g.min, 2), arred(g.p25, 2), arred(g.med, 2), arred(g.p75, 2), arred(g.max, 2), mesAno(g.de), mesAno(g.ate)]), { linha: lo.fam?.short, lugar: pr.lugar, periodo: periodoPreco(pr.groups), fonte: "PNCP (Portal Nacional de Contratações Públicas), preços homologados", nota: pr.recuo ? `${maiu(noLugar(pr.quer))} não há 3 editais com resultado para o mesmo produto; os preços são do Brasil inteiro.` : "Mediana por unidade, um voto por edital. Sem nome de fornecedor e sem marca." }) }
    : pt === "ritmo"
    ? (() => { const r = ritmoMeses(lo, sc.inScope); return { l: "Exportar série mensal", n: r.months.length, run: () => exportCsv(`Ritmo dos editais · ${lo.fam?.short}`, ["Mês", "Editais publicados", "Valor estimado dos itens da linha (R$)"], r.months.map((m, i) => [mesAno(m), r.n[i], arred(r.v[i], 2) || ""]), { linha: lo.fam?.short, lugar: lugarSc, periodo: `${mesAno(r.months[0])} a ${mesAno(r.months[r.months.length - 1])}, pelo mês de publicação`, fonte: "PNCP (Portal Nacional de Contratações Públicas)", nota: "Edital republicado conta uma vez. Valor estimado pelos órgãos, só nos itens da linha; não é preço contratado." }) }; })()
    : pt === "atas"
    ? { l: "Exportar atas", n: atasL.l.length, run: () => exportCsv(`Atas de preços a vencer · ${lo.fam?.short}`, ["Órgão", "Cidade", "UF", "Vigência estimada até", "Link"], atasL.l.map((b) => [b.orgao_name, b.city, b.uf, b.valid_until?.slice(0, 10), b.url]), { linha: lo.fam?.short, lugar: atasL.lugar, fonte: "PNCP (Portal Nacional de Contratações Públicas)", nota: "Vigência ESTIMADA: um ano depois do resultado homologado (Lei 14.133, art. 84). Não é prazo oficial de edital. Confirme na ata." }) }
    : { l: "Exportar editais", n: list.length, run: () => exportCsv(`Editais · ${lo.fam?.short}`, ["Situação", "Órgão", "Cidade", "UF", "Objeto", "Modalidade", "Publicação", "Encerramento", "Valor dos itens da linha (R$)", "Itens", "Link"], list.map((b) => [isOpen(b) ? "Aberta" : b.status, b.orgao_name, b.city, b.uf, b.title, b.modality, b.published_at?.slice(0, 10), b.closes_at?.slice(0, 16).replace("T", " "), itemsValue(b) || "", (b.items || []).map((i) => `${i.qtd || ""} ${i.descricao}`).join(" | "), b.url]), { linha: lo.fam?.short, lugar: lugarSc, periodo: st === "abertas" ? "editais abertos hoje" : "todos os editais lidos", fonte: "PNCP (Portal Nacional de Contratações Públicas)", nota: "Valor estimado pelos órgãos, só nos itens da linha; não é preço contratado." }) };
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Compras públicas" sub={<>Quem publica edital com itens {lo.fam?.members ? "das suas linhas" : `de ${lo.fam?.short.toLowerCase()}`} no Brasil, quanto pede, até quando e por que preço saiu.</>}
        right={<Xls n={baixa.n} label={baixa.l} onClick={baixa.run} />} />
      {lo.buys.length ? (() => {
        const openBR = lo.buys.filter(isBid), open = openBR.filter((b) => sc.inScope(b.uf)).sort((x, y) => (x.closes_at || "9").localeCompare(y.closes_at || "9")), pg = pr.groups.find((g) => !g.wide && g.n >= 3), t = today();
        const exp = lo.buys.filter((b) => b.valid_until && b.valid_until >= t && sc.inScope(b.uf) && b.valid_until <= new Date(Date.now() + 120 * 864e5).toISOString().slice(0, 10)).sort((x, y) => x.valid_until!.localeCompare(y.valid_until!));
        const y1 = new Date(Date.parse(t) - 365 * 864e5).toISOString().slice(0, 10), ano = buys.filter((b) => sc.inScope(b.uf) && (b.published_at || "") >= y1), v = sumItems(ano), p0 = open[0], n0 = p0?.closes_at ? Math.max(0, Math.round((Date.parse(p0.closes_at.slice(0, 10)) - Date.parse(t)) / 864e5)) : null;
        return <Capa pg="compras"
          t={open.length ? <><b className="l" {...carimbo("abertos", sc.uf === "__br" ? [] : sc.uf ? [sc.uf] : sc.mine)}>{open.length === 1 ? "Um edital aberto" : `${fmtN(open.length)} editais abertos`}</b> {open.length === 1 ? "tem" : "têm"} itens da linha agora. {open.length === 1 ? "Fecha" : "O primeiro fecha"} {n0 == null ? "em data a confirmar" : n0 === 0 ? "hoje" : n0 === 1 ? "amanhã" : `em ${n0} dias`}: {p0.orgao_name || "órgão público"}{p0.uf && !normTxt(p0.orgao_name || "").includes(normTxt(ufName(p0.uf))) ? `, ${emUF(p0.uf)}` : ""}.</> : openBR.length ? <>Nenhum edital aberto {sc.mine.length === 1 ? "no seu estado" : "nos seus estados"} hoje. No Brasil, <b className="l">{openBR.length === 1 ? "há um" : `há ${openBR.length}`}</b> com prazo correndo.</> : <>Nenhum edital da linha com prazo correndo hoje. Abaixo, o que já saiu e por quanto; o próximo aparece aqui no dia em que for publicado.</>}
          list={fatos(
            pg ? { k: "Preço típico", v: brl(pg.med), s: `${pg.label.toLowerCase()}, ${pr.ufs.length ? noLugar(pr.ufs) : "no Brasil inteiro"}, em ${pg.n} editais com resultado` } : null,
            exp.length ? { k: "Atas que vencem", v: exp.length, u: exp.length === 1 ? "ata" : "atas", s: `em até 120 dias; a primeira em ${dBr(exp[0].valid_until!.slice(0, 10))}` } : null,
            ano.length ? { k: "Publicados em um ano", v: ano.length, u: ano.length === 1 ? "edital" : "editais", s: `${sc.uf && sc.uf !== "__br" ? emUF(sc.uf) : sc.uf === "__br" || !sc.mine.length ? "em todo o Brasil" : (sc.mine.length === 1 ? "no seu estado" : "nos seus estados")}, com item da linha` } : null,
            v > 0 ? { k: "Valor estimado", v: brlShort(v).replace("R$ ", "R$ "), s: "pelos órgãos, só nos itens da linha; não é preço contratado" } : null)} />;
      })() : null}
      {foco ? <section id="cp-foco" className="cp-foco"><header><b>{foco.valid_until && !isOpen(foco) ? "A ata do aviso" : "O edital do aviso"}</b><button type="button" className="lo-more" onClick={() => nav.go("compras")}>Ver todos os editais</button></header><div className="lo-buys"><BuyLine b={foco} /></div><Historico lo={lo} b={foco} /></section>
        : faixa != null && FAIXAS_PRAZO[faixa] ? <section id="cp-foco" className="cp-foco"><header><b>Editais abertos que fecham em {FAIXAS_PRAZO[faixa][2]} · {list.length === 1 ? "1 edital" : `${fmtN(list.length)} editais`}</b><button type="button" className="lo-more" onClick={() => nav.go("compras")}>Ver todos os editais</button></header></section>
        : nav.sel && !esp && lo.done ? <section id="cp-foco" className="cp-foco"><header><b>Este edital saiu da lista da linha</b><button type="button" className="lo-more" onClick={() => nav.go("compras")}>Ver todos os editais</button></header><p className="lo-a">O portal pode ter cancelado ou corrigido o edital, ou os itens deixaram de ser da linha escolhida.</p></section> : null}
      <MyShare lo={lo} />
      {lo.buys.length ? <Partes nome="Partes de Compras públicas" on={pt} set={setPt} list={[
        { id: "editais", i: "prazo", l: "Editais", s: hasOpen ? "do prazo mais curto ao mais longo" : "o que já saiu" }, { id: "precos", i: "preco", l: "Preços", s: "por quanto saiu cada produto" },
        { id: "atas", i: "ata", l: "Atas a vencer", s: "preços registrados que terminam" }, { id: "ritmo", i: "mes", l: "Ritmo", s: "por mês, estado e planejamento" }]} /> : null}
      {pt === "editais" ? <>
      <div className="ix-box" style={{ marginTop: 34 }}><div className="ix-box-h">{st === "abertas" ? "Editais abertos agora" : "Editais da linha, do mais novo para o mais antigo"}</div></div>
      <div className="lx-bar">
        <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar órgão, cidade ou item" /></label>
        <div className="lx-filters">
          <div className="seg">{hasOpen ? <button className={st === "abertas" ? "on" : ""} onClick={() => setSt("abertas")}>Abertas</button> : null}<button className={st === "todas" ? "on" : ""} onClick={() => setSt("todas")}>Todas</button></div>
          <UfSelect s={sc} ufs={ufs} />
        </div>
      </div>
      {!lo.buys.length ? <Empty lo={lo} what="compras públicas carregadas" /> : (
        <>
          {list.length ? <p className="lo-a" style={{ margin: "0 0 14px" }}>{(() => { const c = st === "abertas" ? list.filter(isCred).length : 0, n = list.length - c; return <>{n ? `${n} edita${n === 1 ? "l" : "is"}${c ? " com prazo" : ""}` : ""}{c ? `${n ? " e " : ""}${c === 1 ? "1 credenciamento contínuo" : `${c} credenciamentos contínuos`}` : ""}</>; })()}{(() => { const d = list.map((b) => b.published_at || "").filter(Boolean).sort()[0]; return d ? ` · publicados desde ${mesAno(d.slice(0, 7))}` : ""; })()}{total ? <> · itens da linha somam <b>{brl(total)}</b> estimados</> : null}</p> : null}
          {conf ? <p className="mu-conf"><span>Portal de compras conferido {registrado(conf.em)}</span>{conf.parcial ? <span className="p">parte dos órgãos não respondeu nessa leitura; a próxima tenta de novo</span> : null}</p> : null}
          {st === "abertas" ? porPrazo(list).map((g) => <section key={g.l} className="cp-p"><header><b>{g.l}</b><small>{g.x.length} {g.x.length === 1 ? "edital" : "editais"}</small></header><div className="lo-buys">{g.x.slice(0, mb.n).map((b) => <BuyLine key={b.id} b={b} mud={mudou(b)} />)}</div></section>)
            : <div className="lo-buys">{list.slice(0, mb.n).map((b) => <BuyLine key={b.id} b={b} mud={mudou(b)} />)}</div>}<MoreBtn total={st === "abertas" ? Math.max(0, ...porPrazo(list).map((g) => g.x.length)) : list.length} m={mb} />
          {!list.length ? <Instead tone="piscina" act={{ l: "Ver todos os editais", go: () => { setQ(""); setSt("todas"); sc.setUf(sc.mine.length ? "__br" : ""); } }}>{q ? <>A busca “{q}” não aparece nestes editais.</> : <>Os editais desta linha saíram em outros estados. Veja o Brasil inteiro.</>}</Instead> : null}
        </>
      )}
      </> : null}
      {pt === "precos" || pt === "atas" ? <div className="lx-bar"><div className="lx-filters"><UfSelect s={sc} ufs={ufs} /></div></div> : null}
      {pt === "precos" ? <PricePanel lo={lo} parte="precos" sc={sc} pr={pr} br={br} setBr={setBr} /> : pt === "atas" ? <PricePanel lo={lo} parte="atas" sc={sc} pr={pr} br={br} setBr={setBr} /> : pt === "ritmo" ? <><BuyRhythm lo={lo} inScope={sc.inScope} /><Planos lo={lo} inScope={sc.inScope} /></> : null}
      <Src>Fonte: PNCP (Portal Nacional de Contratações Públicas). Só editais de compra de material; credenciamento de serviço fica fora. Edital não é compra realizada; valor estimado não é preço contratado. Preço homologado é mostrado só agregado (mediana e faixa), nunca o nome de quem venceu.</Src>
    </div>
  );
}


/** o que fecha antes vem antes, em faixas que a pessoa entende sem fazer conta */
function porPrazo(l: Purchase[]): { l: string; x: Purchase[] }[] {
  const t = today(), d = (b: Purchase) => (isCred(b) || !b.closes_at ? 1e6 : Math.round((Date.parse(b.closes_at.slice(0, 10)) - Date.parse(t)) / 864e5));
  const s = [...l].sort((a, b) => d(a) - d(b));
  return [{ l: "Fecha em até 7 dias", x: s.filter((b) => d(b) <= 7) }, { l: "Fecha em até 30 dias", x: s.filter((b) => d(b) > 7 && d(b) <= 30) }, { l: "Tem mais de 30 dias", x: s.filter((b) => d(b) > 30 && d(b) < 1e6) }, { l: "Sem data de fechamento", x: s.filter((b) => d(b) >= 1e6) }].filter((g) => g.x.length);
}
/** Ritmo das compras públicas: editais publicados por mês (24 meses) e onde estão — fato do PNCP. */
/** série mensal dos editais (24 meses): a mesma conta para a tela Ritmo e para a planilha dela */
function ritmoMeses(lo: LO, inScope: (u?: string | null) => boolean) {
  const buys = semRepub(lo.buys).filter((b) => b.published_at && inScope(b.uf));
  const end = new Date(); const months: string[] = [];
  for (let i = 23; i >= 0; i--) { const d = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - i, 1)); months.push(d.toISOString().slice(0, 7)); }
  const n = months.map((m) => buys.filter((b) => b.published_at!.slice(0, 7) === m).length);
  const v = months.map((m) => sumItems(buys.filter((b) => b.published_at!.slice(0, 7) === m)));
  return { buys, months, n, v };
}
function BuyRhythm({ lo, inScope }: { lo: LO; inScope: (u?: string | null) => boolean }) {
  const { buys, months, n } = ritmoMeses(lo, inScope);
  const byUf = [...buys.filter((b) => b.published_at! >= months[12]).reduce((m, b) => m.set(b.uf || "?", (m.get(b.uf || "?") || 0) + 1), new Map<string, number>())].filter(([u]) => u !== "?").sort((a, b) => b[1] - a[1]).slice(0, 6);
  const mx = Math.max(1, ...byUf.map((x) => x[1]));
  if (buys.length < 3) return null;
  return (
    <div className="ix-grid2 lo-rhythm">
      <div className="ix-box">
        <div className="ix-box-h">Editais publicados por mês <Nature k="fato" /></div>
        <LineChart values={n} picked={n.length - 1 - Math.max(0, [...n].reverse().findIndex((x) => x > 0))} labels={months.map((m) => compLabel(m.replace("-", "")))} height={130} fmt={(x) => `${fmtN(x)} edita${x === 1 ? "l" : "is"}`} />
        
      </div>
      <div className="ix-box">
        <div className="ix-box-h">Onde os editais saíram · desde {compLabel(months[12].replace("-", ""))} <Nature k="fato" /></div>
        {byUf.map(([u, c]) => <div key={u} className="ln-bar"><span>{ufName(u)}</span><i style={{ width: `${(c / mx) * 100}%` }} /><b>{fmtN(c)}</b></div>)}
        <p className="ix-note">Valor estimado do órgão, só dos itens da linha; não é preço contratado. Data de publicação no PNCP. O número de editais cresce também porque mais órgãos passaram a publicar no portal.</p>
      </div>
    </div>
  );
}

/** Preço homologado agregado e anônimo + atas que vencem (recompra prevista). */
function PricePanel({ lo, parte, sc, pr, br, setBr }: { lo: LO; parte: "precos" | "atas"; sc: Sc; pr: ReturnType<typeof precoDoLugar>; br: boolean; setBr: (v: boolean) => void }) {
  const inScope = sc.inScope, all = pr.groups,
     groups = all.filter((g) => !g.wide), wide = all.filter((g) => g.wide), noL = pr.ufs.length ? noLugar(pr.ufs) : "no Brasil inteiro";
  const [more, setMore] = useState(false);
  const t = today();
  // primeiro as dos estados da pessoa; sem nenhuma ali, as do Brasil, e a tela diz isso
  const todas = lo.buys.filter((b) => b.valid_until && b.valid_until >= t).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || "")), aqui = todas.filter((b) => inScope(b.uf)), atas = (aqui.length ? aqui : todas).slice(0, 20), so = aqui.length > 0 && aqui.length < todas.length;
  return (
    <>
      {parte === "precos" ? <div className="ix-box cp-pr">
        <div className="ix-box-h"><Check size={17} /> Preço típico por produto, <span className="cp-lugar">{noL}</span><small className="ix-h-s">por unidade · editais públicos com resultado{periodoPreco(groups) ? ` · ${periodoPreco(groups)}` : ""}</small></div>
        {pr.recuo ? <p className="lo-a cp-recuo">{maiu(noLugar(pr.quer))} ainda não há 3 editais com resultado para o mesmo produto. Os preços abaixo são do <b>Brasil inteiro</b>.</p>
          : pr.quer.length ? <p className="lo-a cp-recuo">{br ? <>Preços do <b>Brasil inteiro</b>. </> : <>Preços só dos editais {doLugar(pr.quer)}. </>}<button className="lo-more" onClick={() => setBr(!br)}>{br ? `Ver só ${noLugar(pr.quer)}` : "Ver o Brasil inteiro"}</button></p> : null}
        {groups.length ? (more ? groups : groups.slice(0, 6)).map((g) => (
          <div key={g.label} className="lo-pr">
            {(() => { const span = Math.max(1, g.max - g.min), at = (v: number) => `${Math.max(0, Math.min(100, ((v - g.min) / span) * 100))}%`; return (<>
            <div className="lo-pr-h"><b>{g.label}</b><span><em>{brl(g.med)}</em>preço típico</span></div>
            {/* faixa estática (não é controle): linha = do menor ao maior preço; trecho cheio = metade central dos editais; traço = preço do meio */}
            <div className="lo-pr-bar" aria-hidden="true"><i style={{ left: at(g.p25), width: `calc(${at(g.p75)} - ${at(g.p25)})` }} /><u style={{ left: at(g.med) }} /></div>
            <div className="lo-pr-l"><span>{brl(g.min)}<small>menor</small></span><span className="mid">{brl(g.p25)} a {brl(g.p75)}<small>metade dos editais</small></span><span>{brl(g.max)}<small>maior</small></span></div>
            <small className="lo-pr-n">{pr.lugar} · {g.n} edita{g.n === 1 ? "l" : "is"} com resultado · {g.ufs} estado{g.ufs === 1 ? "" : "s"}{periodoPreco([g]) ? ` · ${periodoPreco([g])}` : ""}</small>
            </>); })()}
          </div>
        )) : <p className="ix-empty">Os preços homologados aparecem quando os editais têm resultado publicado.</p>}
        {groups.length > 6 ? <button className="lo-more" onClick={() => setMore(!more)}>{more ? "Mostrar menos" : `Ver os ${groups.length} itens`}</button> : null}
        {wide.length ? <p className="lo-evid">Sem preço de referência, porque o mesmo nome reúne produtos muito diferentes: {wide.map((g) => g.label.toLowerCase()).join(", ")}.</p> : null}
        <p className="ix-note">Mediana dos preços homologados no Portal Nacional de Contratações Públicas (PNCP), sempre por unidade (caixa com 10 é dividida por 10), um voto por edital. Fora da conta: embalagem sem quantidade, serviço, lote, kit, pacote, item externo ou temporário e valores fora da faixa central. Sem nome de fornecedor e sem marca.</p>
      </div> : <div className="ix-box">
        <div className="ix-box-h"><Check size={17} /> Atas de preços que vão vencer{so ? "" : ", no Brasil"}</div>
        {atas.length ? atas.map((b) => { const d = Math.round((Date.parse(b.valid_until!.slice(0, 10)) - Date.parse(t)) / 864e5); return (
          <a key={b.id} className="ix-li" href={safeHref(b.url) || undefined} target="_blank" rel="noreferrer"><b>{b.orgao_name}</b><small>{b.city ? `${b.city}/${b.uf} · ` : ""}vigência estimada até {new Date(b.valid_until!).toLocaleDateString("pt-BR")} ({d} dia{d === 1 ? "" : "s"})</small></a>
        ); }) : <p className="ix-empty">As atas lidas já venceram. Novas atas entram aqui no dia em que o resultado é homologado.</p>}
        <p className="ix-note">Ata de registro de preços vale até 1 ano (Lei 14.133, art. 84). Data estimada a partir da homologação.</p>
      </div>}
    </>
  );
}
