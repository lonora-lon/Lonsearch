"use client";
/** Telas da Lonora separadas de Lonora.tsx na consolidação de 31/12/2026 (mesmo código, mesmo comportamento). */
import { Brilho, Check, Diamante } from "../Selo";
import { facts } from "../Live";
import { Fragment, useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { exportCsv } from "./Talks";
import { type LO, type Purchase, brl, pct, isBid, itemsValue, semRepub, famIds } from "../lonora";
import { SaveBtn, useMe } from "../me";
import { useAcompanho } from "../acompanho";
import { today, fmtRange } from "../ui";
import { readAll } from "@/lib/supa";
import { Capa, fatos } from "../Folha";
import { noLugar } from "@/lib/intel/themes";
import { itemNome, itemMudo } from "@/lib/intel/itemClaro";
import { TONE, type Tone } from "../insights";
import { useMore, MoreBtn } from "../More";
import { lugar } from "../livro";
import { useEmpresa } from "../empresa";
import { usePrefs } from "../prefs";
import { Empty, Head, InsightRow, Src, UfSelect, Wait, Xls, cap1, daLinhaNoTitulo, diasK, fmtN, frase, frase1, useInsights, useUfScope } from "./Lonora";
/** Sinal em linha: tipo colorido, número, título e fontes; a evidência abre embaixo, sem sair da lista. */
/** o que o edital pede, em poucas palavras: primeiro item da linha */
const oQue = (b: Purchase) => { const l = (b.items || []).slice(0, 12).map((i) => itemNome(i.descricao)); return l.find((x) => !itemMudo(x)) || (b.title ? itemNome(daLinhaNoTitulo(frase(b.title), b.id.split(":")[0])) : l[0] || ""); };
/** por que um aviso saiu da lista, em palavras simples */
// o id vem como "<linha>:<tipo>:…" (ex.: aorta:jan:123); antes lia o 1º pedaço (a linha) e caía sempre na frase genérica (30/12/2026)
const FIM: Record<string, string> = { jan: "não tem mais edital com prazo aberto", rec: "a ata saiu do prazo de aviso", alta: "deixou de crescer acima do país", cap: "não está mais entre os que têm estrutura e fazem pouco", palco: "saiu da lista de equipes que falaram do tema", uf: "o estado passou a ter congresso anunciado", est: "o estudo clínico deixou de aparecer como ativo", preco: "o preço típico foi recalculado com resultados novos", cg: "o congresso já aconteceu" };
const tipoDe = (id: string) => id.split(":").find((x) => x in FIM || x === "novo" || x === "grade") || "";
/** por que um aviso saiu da lista, em palavras simples; sem motivo claro, o aviso não aparece */
const fimDe = (id: string): string | null => FIM[tipoDe(id)] || null;

/* ───────────── 7. Salvos (empresa cliente) ───────────── */
export function LoSaved({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { saved, me } = useMe();
  const ins = useInsights(ls, lo);
  const kinds: Record<string, string> = { hospital: "Contas-chave", congresso: "Congressos", compra: "Compras públicas", publicacao: "Publicações" };
  /** o que mudou desde que salvou: sinais ativos daquele item que nasceram depois da data do salvamento */
  const changes = (s: { kind: string; ref: string; created_at: string }) => ins.filter((x) => (s.kind === "hospital" ? x.cnes === s.ref : s.kind === "congresso" ? x.go[0] === "eventos" && x.go[1] === s.ref : false) && x.first_seen && x.first_seen > s.created_at);
  const nNew = saved.reduce((a, s) => a + changes(s).length, 0);
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Minha lista" sub={<>Contas e congressos que a {me?.org?.name || "sua empresa"} acompanha. Só a sua equipe vê.{saved.length ? <> {nNew ? <b>{nNew} novidade{nNew === 1 ? "" : "s"} desde que vocês salvaram.</b> : "Sem novidades desde o último salvamento."}</> : null}</>} />
      {!saved.length ? <Capa t={<>Escolha os hospitais e congressos que importam. A Lonora passa a vigiar cada um e avisa aqui <b className="a">o que mudou</b>.</>} p={<p>Toque em Salvar na página de qualquer hospital ou congresso. Só a sua equipe vê esta lista.</p>} acts={<><button onClick={() => nav.go("hospitais")}>Escolher hospitais</button><button onClick={() => nav.go("eventos")}>Escolher congressos</button></>} /> : Object.keys(kinds).map((k) => {
        const l = saved.filter((s) => s.kind === k);
        if (!l.length) return null;
        return (
          <div key={k} className="ix-box" style={{ marginBottom: 14 }}>
            <div className="ix-box-h">{kinds[k]} · {l.length}</div>
            {l.map((s) => { const ch = changes(s); const h = k === "hospital" ? lo.hospitals.find((x) => x.cnes === s.ref) : null; return (
              <div key={s.id} className="ix-li ix-li-row">
                <a onClick={() => k === "hospital" ? nav.go("hospitais", s.ref) : k === "compra" ? nav.go("compras", s.ref) : k === "publicacao" ? nav.go("ciencia") : nav.go("eventos", s.ref)}>
                  <b>{s.label || s.ref}</b>
                  <small>salvo em {new Date(s.created_at).toLocaleDateString("pt-BR")}{h ? ` · ${fmtN(h.q12)} ${lo.fam?.proc} em 12 meses${h.growth != null ? ` (${pct(h.growth)})` : ""}` : ""}</small>
                  {ch.length ? ch.slice(0, 3).map((x) => <span key={x.id} className="lo-change"><i />{x.title}{x.k ? ` · ${x.k} ${x.kl}` : ""}</span>) : <span className="lo-change lo-dim">Sem mudança desde que foi salvo.</span>}
                </a>
                <div style={{ justifySelf: "end" }}><SaveBtn kind={s.kind} refId={s.ref} label={s.label || s.ref} /></div>
              </div>
            ); })}
          </div>
        );
      })}
    </div>
  );
}

/* ───────────── 8. Descobertas (todas as do cruzamento) ───────────── */
export function LoDiscoveries({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo), mv = useMore(`${lo.fam?.id}`, typeof window !== "undefined" && window.innerWidth <= 640 ? 8 : 16);
  const [tone, setTone] = useState<Tone | "">(""), [disp, setDisp] = useState(false), { ret } = useEmpresa();
  const sc = useUfScope();
  if (!lo.ready) return <Wait lo={lo} />;
  // "já sabia" e "não serve para nós" saem da lista (continuam a um toque); o resto fica com a resposta à vista
  const fora = new Set(ret.filter((r) => r.verdict === "ja_sabia" || r.verdict === "irrelevante").map((r) => r.sig_id));
  const noRec = ins.filter((x) => !x.uf || sc.inScope(x.uf)), todos = noRec.filter((x) => !tone || x.tone === tone), list = todos.filter((x) => disp || !fora.has(x.id)), nd = todos.length - todos.filter((x) => !fora.has(x.id)).length;
  const ufs = [...new Set(ins.map((x) => x.uf).filter(Boolean) as string[])].sort();
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Sinais de mercado" sub={<>O que mudou ou tem prazo em {lo.fam?.label.toLowerCase()}, do mais urgente para o menos.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Sinais de mercado · ${lo.fam?.short}`, ["Tipo", "Sinal", "Detalhe", "Fontes", "UF"], list.map((x) => [TONE[x.tone].l, x.title, x.body, x.chips.map((c) => `${c.s}: ${c.t}`).join(" | "), x.uf]), { linha: lo.fam?.short, fonte: "Cruzamento da Lonora: SIH/SUS, CNES, PNCP, programações de congressos e estudos clínicos", nota: "Conteúdo informativo, não é recomendação comercial." })} />} />
      {list[0] && !tone ? <Capa pg="descobertas" t={<><b>{fmtN(list.length)} {list.length === 1 ? "sinal ativo" : "sinais ativos"}</b> hoje. O mais urgente: {list[0].title}.</>} list={(Object.keys(TONE) as Tone[]).map((k) => ({ k, n: todos.filter((x) => x.tone === k).length })).filter((x) => x.n).sort((a, b) => b.n - a.n).slice(0, 4).map((x) => ({ k: TONE[x.k].l, v: x.n, u: x.n === 1 ? "sinal" : "sinais", go: () => setTone(x.k) }))} fio={false} /> : null}
      <div className="lx-bar">
        <div className="lx-filters">
          <div className="seg"><button className={!tone ? "on" : ""} onClick={() => setTone("")}>Todas · {noRec.length}</button>{(Object.keys(TONE) as Tone[]).map((t) => { const n = noRec.filter((x) => x.tone === t).length; return n ? <button key={t} className={tone === t ? "on" : ""} onClick={() => setTone(t)}>{TONE[t].l} · {n}</button> : null; })}</div>
          <UfSelect s={sc} ufs={ufs} />
        </div>
      </div>
      {!ins.length ? <Empty lo={lo} what="sinais (os motores de inteligência ainda estão cruzando as bases)" /> : <div className="lo-sig-list">{list.slice(0, mv.n).map((x) => <InsightRow key={x.id} x={x} nav={nav} />)}<MoreBtn total={list.length} m={mv} /></div>}
      {nd ? <button className="lo-more" onClick={() => setDisp(!disp)}>{disp ? "Esconder os dispensados" : `Mostrar ${nd} ${nd === 1 ? "sinal dispensado" : "sinais dispensados"} pela sua equipe`}</button> : null}
      <Src>Regras fixas e auditáveis, sem IA. Cada sinal cita a fonte de cada fato: SIH/SUS, CNES, PNCP, programações de congressos, OpenAlex e ClinicalTrials.gov. Conteúdo informativo de inteligência de mercado a partir de dados públicos. Não é recomendação de compra, venda ou investimento; as decisões são do usuário.</Src>
    </div>
  );
}

/* ═════════════ O que mudou (alertas dentro da Lonora) ═════════════ */
type Ended = { id: string; title: string; tone: Tone; k: string; kl: string; last_seen: string; ended_at: string | null; go: [string, string?] | null; cnes: string | null };
export function LoAlerts({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const ins = useInsights(ls, lo);
  const { list: sigo } = useAcompanho(ls.area), { prefs } = usePrefs(), meus = prefs?.ufs || [];
  const [onde, setOnde] = useState<"meus" | "br">("meus"), [abre, setAbre] = useState(false);
  const key = `lonora.visto.${ls.area}.${lo.fam?.id || "-"}`; // a mesma "última visita" do Radar
  const [since] = useState<string | null>(() => { try { return localStorage.getItem(key); } catch { return null; } });
  const [win, setWin] = useState<"visita" | "7" | "30">("30");
  useEffect(() => { const t = setTimeout(() => { try { localStorage.setItem(key, new Date().toISOString()); } catch {} }, 8000); return () => clearTimeout(t); }, [key]);
  // janela estável (início do dia em Brasília): sem isso a hora mudava a cada render e a busca não parava
  const from = useMemo(() => (win === "visita" && since ? since : new Date(Date.parse(today() + "T03:00:00Z") - (win === "30" ? 30 : 7) * 864e5).toISOString()), [win, since]);
  const [ended, setEnded] = useState<Ended[]>([]);
  useEffect(() => {
    if (!lo.fam) return; let alive = true;
    readAll<Ended>("lo_signals", "id,title,tone,k,kl,last_seen,ended_at,go,cnes", (q: any) => q.in("family", famIds(lo.fam!)).eq("status", "encerrado") /* AUDIT-OK: até 15 linhas */.gte("ended_at", from)).then((d) => alive && setEnded([...new Map(d.map((x) => [x.title, x])).values()])).catch(() => alive && setEnded([]));
    return () => { alive = false; };
  }, [lo.fam?.id, from]);
  if (!lo.ready) return <Wait lo={lo} />;
  const t = today(), in60 = new Date(Date.parse(t + "T12:00:00Z") + 60 * 864e5).toISOString().slice(0, 10);
  const firstAll = ls.congresses.map((c) => c.first_seen_at || "").filter(Boolean).sort()[0] || "";
  const bootEnd = firstAll ? new Date(Date.parse(firstAll) + 7 * 864e5).toISOString() : "";
  const so = onde === "meus" && meus.length > 0, ufDe = new Map(lo.hospitals.map((h) => [h.cnes, h.uf])), dentro = (u?: string | null) => !so || (!!u && meus.includes(u));
  // aviso de um hospital segue o estado dele; congresso vale para todo o país, porque atrai gente de todo lugar
  const naTela = (x: { cnes?: string | null; uf?: string | null; tone?: string }) => (x.cnes ? dentro(ufDe.get(x.cnes) || x.uf) : x.tone === "agenda" || !x.uf || dentro(x.uf));
  const born = ins.filter((x) => (x.first_seen || "") > from && naTela(x));
  const newC = ls.congresses.filter((c) => c.status !== "descartado" && (c.first_seen_at || "") > from && (c.first_seen_at || "") > bootEnd && (c.start_date || "") >= t).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  const futIds = new Map(ls.congresses.filter((c) => (c.end_date || c.start_date || "") >= t).map((c) => [c.id, c]));
  const progIds = [...new Set(((ls as any).files || []).filter((f: any) => futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd).map((f: any) => f.congress_id as string))].map((id) => futIds.get(id as string)!).sort((a, b) => (a.start_date || "").localeCompare(b.start_date || ""));
  // edital lançado no portal depois de já ter fechado (registro tardio) não é novidade: o prazo já tinha passado quando apareceu (30/12/2026)
  const newB = semRepub(lo.buys).filter((b) => (b.published_at || "") > from && dentro(b.uf) && !(b.closes_at && b.closes_at < (b.published_at || ""))).sort((a, b) => (b.published_at || "").localeCompare(a.published_at || ""));
  const atas = lo.buys.filter((b) => dentro(b.uf) && b.valid_until && b.valid_until >= t && b.valid_until <= in60).sort((a, b) => (a.valid_until || "").localeCompare(b.valid_until || ""));
  // o que mudou em cada hospital e congresso que a pessoa acompanha (escolha guardada só no navegador dela)
  const mineH = new Set(sigo.filter((s) => s.k === "hospital").map((s) => s.id)), mineC = new Set(sigo.filter((s) => s.k === "congresso").map((s) => s.id));
  const onList = [
    ...born.filter((x) => (x.cnes && mineH.has(x.cnes)) || (x.go[0] === "eventos" && x.go[1] && mineC.has(x.go[1]))).map((x) => ({ id: "s" + x.id, tag: "Novo", t: x.title, s: `${x.k} ${x.kl}`, go: () => nav.go(x.go[0], x.go[1]) })),
    ...newB.filter((b) => lo.hospitals.some((h) => mineH.has(h.cnes) && lo.buysOf(h).some((y) => y.id === b.id))).map((b) => ({ id: "b" + b.id, tag: "Edital novo", t: b.orgao_name || "Órgão público", s: `publicado em ${new Date(b.published_at!).toLocaleDateString("pt-BR")}${b.closes_at ? ` · prazo ${new Date(b.closes_at).toLocaleDateString("pt-BR")}` : ""}`, go: () => nav.go("compras", b.id) })),
    ...progIds.filter((c) => mineC.has(c.id)).map((c) => ({ id: "p" + c.id, tag: "Programação nova publicada", t: c.name, s: `programação desta edição · ${fmtRange(c.start_date, c.end_date)}`, go: () => nav.go("eventos", c.id) })),
  ];
  // linha do tempo: tudo o que aconteceu na janela, por data (cada fato com a sua fonte)
  type Ev = { id: string; at: string; c: string; tag: string; t: string; s: string; go: () => void };
  const progAt = new Map<string, string>(); for (const f of ((ls as any).files || []) as any[]) if (futIds.has(f.congress_id) && ls.gradeIds.has(f.congress_id) && (f.captured_at || "") > from && (f.captured_at || "") > bootEnd) progAt.set(f.congress_id, f.captured_at > (progAt.get(f.congress_id) || "") ? f.captured_at : progAt.get(f.congress_id)!);
  const evs: Ev[] = [
    ...born.map((x) => ({ id: "s" + x.id, at: x.first_seen || "", c: "aqua", tag: `Novo · ${TONE[x.tone]?.l}`, t: x.title, s: frase1(x.body) || `${diasK(x.k)} ${x.kl}`, go: () => nav.go(x.go[0], x.go[1]) })), // a segunda linha explica (quem, onde, quando), nunca repete o título
    ...newC.map((c) => ({ id: "c" + c.id, at: c.first_seen_at || "", c: "lav", tag: "Congresso anunciado", t: c.name, s: `${fmtRange(c.start_date, c.end_date)}${c.city ? ` · ${c.city}` : ""}`, go: () => nav.go("eventos", c.id) })),
    ...progIds.map((c) => ({ id: "p" + c.id, at: progAt.get(c.id) || "", c: "lav", tag: "Programação nova publicada", t: c.name, s: `programação desta edição · ${fmtRange(c.start_date, c.end_date)}`, go: () => nav.go("eventos", c.id) })),
    ...newB.map((b) => ({ id: "n" + b.id, at: b.published_at || "", c: "steel", tag: "Edital publicado", t: b.orgao_name || "Órgão público", s: `${b.city ? `${b.city}/${b.uf}` : b.uf || ""}${itemsValue(b) ? ` · ${brl(itemsValue(b))} em itens da linha` : ""}${oQue(b) ? ` · ${oQue(b)}` : ""}`, go: () => nav.go("compras", b.id) })),
  ].filter((e) => e.at).sort((x, y) => y.at.localeCompare(x.at));
  // o que deixou de valer não é notícia: vai para o fim, fechado, com o motivo
  // só o que deixou de valer por um motivo que importa: "recém-anunciado" que envelheceu não é notícia, e aviso sem motivo claro não aparece
  const saiu = ended.filter((x) => fimDe(x.id)).map((x) => ({ id: "e" + x.id, t: x.title.split(": ")[0], s: fimDe(x.id)!, go: () => { if (x.go) nav.go(x.go[0], x.go[1]); } }));
  // por quem: o mesmo hospital, órgão ou congresso aparece uma vez, com tudo o que aconteceu nele (antes eram 115 linhas soltas)
  const quem = (e: Ev) => (e.tag === "Edital publicado" || e.id[0] === "s" ? e.t.split(": ")[0] : e.t);
  const grupos = [...evs.reduce((m, e) => { const k = quem(e); (m.get(k) || m.set(k, []).get(k)!).push(e); return m; }, new Map<string, Ev[]>())].map(([n, l]) => ({ n, l, d: l.some((e) => e.id[0] === "s"), dois: new Set(l.map((e) => e.tag.split(" ")[0])).size > 1 }));
  const dia = (d: string) => { const x = new Date(d.slice(0, 10) + "T12:00"), diff = Math.round((Date.parse(t + "T12:00") - x.getTime()) / 864e5); return diff <= 0 ? "Hoje" : diff === 1 ? "Ontem" : x.toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", ""); };
  const resto = (e: Ev) => (e.t.includes(": ") && e.id[0] === "s" ? cap1(e.t.slice(e.t.indexOf(": ") + 2)) : e.id[0] === "n" ? "Edital publicado" : e.tag);
  const visG = abre ? grupos : grupos.slice(0, 8);
  // o que vem aí: prazos, atas e congressos dos próximos dias (não é mudança; é agenda)
  const in30 = new Date(Date.parse(t + "T12:00:00Z") + 30 * 864e5).toISOString().slice(0, 10);
  const soon = [
    ...lo.buys.filter((b) => isBid(b) && dentro(b.uf) && b.closes_at && b.closes_at.slice(0, 10) <= in30).map((b) => ({ id: "x" + b.id, d: b.closes_at!.slice(0, 10), c: "steel", tag: "Prazo de edital", t: b.orgao_name || "Órgão público", s: oQue(b), go: () => nav.go("compras", b.id) })),
    ...atas.map((b) => ({ id: "a" + b.id, d: b.valid_until!.slice(0, 10), c: "steel", tag: "Ata de preços vence", t: b.orgao_name || "Órgão público", s: oQue(b), go: () => nav.go("compras", b.id) })),
  ].sort((x, y) => x.d.localeCompare(y.d)).slice(0, 6);
  soon.push(...ls.congresses.filter((c) => c.status !== "descartado" && (c.start_date || "") >= t).sort((a, b) => a.start_date!.localeCompare(b.start_date!)).slice(0, 3).map((c) => ({ id: "g" + c.id, d: c.start_date!, c: "lav", tag: "Congresso", t: c.name, s: [c.city, c.state].filter(Boolean).join("/"), go: () => nav.go("eventos", c.id) })));
  soon.sort((x, y) => x.d.localeCompare(y.d)); // o prazo mais curto primeiro, seja edital, ata ou congresso
  const nS = born.length, nB = newB.length, nC = new Set([...newC, ...progIds].map((c) => c.id)).size, vale = ins.filter(naTela).length;
  const total = nS + saiu.length + nB + nC, lugar = so ? noLugar(meus) : "no Brasil";
  const since2 = win === "visita" && since ? `desde a sua última visita, ${new Date(since).toLocaleDateString("pt-BR", { day: "numeric", month: "long" })}` : `nos últimos ${win} dias`;
  return (
    <div className="page fade-in lo-al">
      <Head ls={ls} lo={lo} title="O que mudou" sub={<>O que surgiu {lugar} {since2}. Congresso vale para o país todo.</>}
        right={<><div className="seg"><button className={win === "30" ? "on" : ""} onClick={() => setWin("30")}>30 dias</button><button className={win === "7" ? "on" : ""} onClick={() => setWin("7")}>7 dias</button>{since ? <button className={win === "visita" ? "on" : ""} onClick={() => setWin("visita")}>Desde a última visita</button> : null}</div>{meus.length ? <div className="seg"><button className={onde === "meus" ? "on" : ""} onClick={() => setOnde("meus")}>{meus.length === 1 ? "Seu estado" : "Seus estados"}</button><button className={onde === "br" ? "on" : ""} onClick={() => setOnde("br")}>Brasil</button></div> : null}</>} />
      <Capa pg="alertas" t={total ? <>{(() => { const parts = [nS ? <Fragment key="s"><b>{fmtN(nS)}</b> novidade{nS === 1 ? "" : "s"} na sua linha</Fragment> : null, nB ? <Fragment key="b"><b>{fmtN(nB)}</b> edita{nB === 1 ? "l foi publicado" : "is foram publicados"}</Fragment> : null, nC ? <Fragment key="c"><b>{fmtN(nC)}</b> congresso{nC === 1 ? "" : "s"} {progIds.length ? (newC.length ? (nC === 1 ? "anunciou data ou programação nova" : "anunciaram data ou programação nova") : nC === 1 ? "publicou a programação nova" : "publicaram a programação nova") : nC === 1 ? "anunciou data" : "anunciaram data"}</Fragment> : null, !nS && !nB && !nC ? <Fragment key="e"><b>{fmtN(saiu.length)}</b> aviso{saiu.length === 1 ? " saiu" : "s saíram"} da lista</Fragment> : null].filter(Boolean); return parts.map((x, i) => <Fragment key={i}>{i ? (i === parts.length - 1 ? " e " : ", ") : ""}{x}</Fragment>); })()}.</> : <>As fontes foram conferidas e seguem iguais {since2}. O que está valendo e o que vem aí estão abaixo.</>}
        list={fatos((() => { const n = newB.filter(isBid).length; return n ? { k: "Ainda com prazo", v: n, u: n === 1 ? "edital" : "editais", s: "entre os publicados no período", go: () => nav.go("compras") } : null; })(), onList.length ? { k: "No que você acompanha", v: onList.length, u: onList.length === 1 ? "novidade" : "novidades" } : null, saiu.length ? { k: "Saíram da lista", v: saiu.length, u: saiu.length === 1 ? "aviso" : "avisos" } : null, { k: "Valendo hoje", v: vale, u: vale === 1 ? "sinal" : "sinais", go: () => nav.go("descobertas") })} fio={false} />
      <div className="lo-al-cols">
        <section className="lo-al-tl">
          {onList.length ? <><div className="lo-al-h">No que você acompanha</div><div className="al-g sigo">{[...onList.reduce((m, x) => { (m.get(x.t) || m.set(x.t, []).get(x.t)!).push(x); return m; }, new Map<string, typeof onList>())].slice(0, 6).map(([n, l]) => <article key={n}><header><Brilho size={16} /><b>{n}</b></header>{l.slice(0, 3).map((x) => <button key={x.id} onClick={x.go}><time>{x.tag}</time><span>{x.s}</span></button>)}{l.length > 3 ? <p>e mais {l.length - 3}</p> : null}</article>)}</div></> : null}
          <div className="lo-al-h">Quem se mexeu<small>do mais recente para o mais antigo</small></div>
          {grupos.length ? <div className="al-g">{visG.map((g) => (
            <article key={g.n}><header>{g.d ? <Diamante size={17} /> : <Check size={16} />}<b>{g.n}</b></header>
              {g.l.slice(0, 3).map((e) => <button key={e.id} onClick={e.go}><time>{dia(e.at)}</time><span>{resto(e)}<small>{e.s}</small></span></button>)}
              {g.l.length > 3 ? <p>e mais {g.l.length - 3} no período</p> : null}
            </article>
          ))}{grupos.length > 8 ? <button className="ps-mais" onClick={() => setAbre(!abre)}>{abre ? "Mostrar menos" : `Ver os outros ${grupos.length - 8}`}</button> : null}</div>
          : <div className="lo-al-calm"><span className="lo-al-orb" /><b>Fontes conferidas, sem mudança {lugar} {since2}.</b><small>A Lonora confere todo dia. Quando algo mudar, aparece aqui com data e fonte.</small>{so ? <button className="lo-btn" onClick={() => setOnde("br")}>Ver o Brasil inteiro</button> : null}</div>}
          {saiu.length ? <details className="lo-al-fim"><summary>{saiu.length === 1 ? "Um aviso saiu da lista" : `${saiu.length} avisos saíram da lista`}<small>e por quê</small></summary>{saiu.map((e) => <button key={e.id} onClick={e.go}><b>{e.t}</b><small>{e.s}</small></button>)}</details> : null}
        </section>
        <aside className="lo-al-next">
          <div className="lo-al-h">O que vem aí<small>{so ? "nos seus estados, pela data" : "pela data"}</small></div>
          {soon.length ? soon.map((x) => { const n = Math.round((Date.parse(x.d + "T12:00") - Date.parse(t + "T12:00")) / 864e5); return (
            <button key={x.id} className={`lo-al-nx c-${x.c}`} onClick={x.go}><span className="lo-al-when"><b>{n <= 0 ? "hoje" : n === 1 ? "amanhã" : n}</b>{n > 1 ? <small>dias</small> : null}</span><span><em>{x.tag}</em><b>{x.t}</b><small>{facts(new Date(x.d + "T12:00").toLocaleDateString("pt-BR", { day: "numeric", month: "short" }).replace(".", ""), x.s)}</small></span></button>
          ); }) : <p className="lo-al-empty">Os próximos prazos e congressos estão a mais de 30 dias. A agenda completa fica em Congressos.</p>}
        </aside>
      </div>
      <Src>A lista é refeita a cada nova leitura das bases, com a mesma regra das outras telas. Edital entra pela data de publicação no portal oficial; congresso, pelo dia em que foi localizado.</Src>
    </div>
  );
}
