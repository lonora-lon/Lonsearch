"use client";
/**
 * Telas e peças dos motores da Sala de controle v03:
 *  · HospitalPayers  — quem o hospital atende (CNES ST), ambulatório SUS (SIA) e cirurgia particular/plano (CIHA, piso)
 *  · AccountTag      — status do hospital na CARTEIRA da empresa (privado)
 *  · LoRegulation    — Regulação e comércio: Anvisa (agregado + registros da própria empresa), tecnovigilância, Conitec, Comex
 *  · LoPortfolio     — Portfólio e carteira da empresa + lacunas de cobertura (fatos, sem nota)
 *  · LoAcervo        — Central de acervo (só o dono): envio → prévia privada → revisão humana → publicação
 * Regra: todo número com selo de natureza (Fato · Projeção · Estimativa). Nada de nome de concorrente.
 */
import { Facts, facts } from "../Live";
import { useEffect, useMemo, useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { type LO, type Hospital, compLabel, brl, famIds, pct } from "../lonora";
import { useMe } from "../me";
import { readAll } from "@/lib/supa";
import { safeHref } from "../ui";
import { Gem } from "../Gem";
import { UF_NAMES } from "@/lib/intel/themes";
import { Head, Src, LineChart } from "./Lonora";
import { Nature } from "../Nature";
import { AcervoLeitor } from "./AcervoLeitor";
import { EtapaConta, Trilha, relerContas, useEmpresa } from "../empresa";
import { ETAPAS, CAMINHO, caminhoOf, etapaOf } from "../jornada";

/** nomes técnicos da Anvisa chegam sem acento: recoloca os acentos das palavras comuns do setor */
const ACC_PT: Record<string, string> = { arterias: "artérias", arteria: "artéria", perifericas: "periféricas", periferica: "periférica", periferico: "periférico", perifericos: "periféricos", protese: "prótese", proteses: "próteses", endoprotese: "endoprótese", balao: "balão", baloes: "balões", farmacologico: "farmacológico", farmacologica: "farmacológica", bioabsorvivel: "bioabsorvível", valvula: "válvula", valvulas: "válvulas", cardiaco: "cardíaco", cardiaca: "cardíaca", aortica: "aórtica", aortico: "aórtico", coronaria: "coronária", coronario: "coronário", urologico: "urológico", ortopedico: "ortopédico", implantavel: "implantável", nao: "não", dialise: "diálise", hemodialise: "hemodiálise", embolizacao: "embolização", ablacao: "ablação", oclusao: "oclusão", protecao: "proteção", cranio: "crânio" };
const accPT = (t: string) => t.replace(/[a-zà-ú]+/gi, (w) => { const r = ACC_PT[w.toLowerCase()]; return r ? (w[0] === w[0].toUpperCase() ? r[0].toUpperCase() + r.slice(1) : r) : w; });
const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR");
const usd = (v: number) => v >= 1e6 ? `US$ ${(v / 1e6).toFixed(1).replace(".", ",")} mi` : `US$ ${fmtN(v / 1e3)} mil`;
async function priv(action: string, body: Record<string, unknown> = {}) {
  const r = await fetch("/api/priv", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action, ...body }) });
  return r.json().catch(() => ({ error: "falha" }));
}
const mBack = (c: string, k: number) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
/** 12 meses CORRIDOS terminando no último mês com registro (mês sem registro vale zero); antes juntava 12 meses soltos ao longo de anos. */
const last12 = <T extends { comp: string }>(rows: T[]) => {
  const to = rows.map((r) => r.comp).sort().pop() || "", from = to ? mBack(to, 11) : "";
  const l = rows.filter((r) => r.comp >= from);
  return { rows: l, from, to, n: new Set(l.map((r) => r.comp)).size };
};

/* ───────────── hospital: quem atende, ambulatório e cirurgia fora do SUS ───────────── */
type Flags = { cnes: string; comp: string; int_sus: boolean; int_part: boolean; int_plano: boolean; amb_sus: boolean; amb_part: boolean; amb_plano: boolean; surg_center: boolean; hosp: boolean };
const PAYER_L: Record<string, string> = { plano: "Plano de saúde", particular: "Particular", gratuito: "Gratuito", sus: "SUS", consorcio: "Consórcio público" };

export function HospitalPayers({ lo, h }: { lo: LO; h: Hospital }) {
  const [f, setF] = useState<Flags | null>(null);
  const [amb, setAmb] = useState<{ comp: string; proc: string; qty: number; value: number }[]>([]);
  const [ciha, setCiha] = useState<{ comp: string; proc: string; payer: string | null; qty: number }[]>([]);
  const codes = useMemo(() => lo.procs.filter((p) => p.include && !p.code.startsWith("0702")).map((p) => p.code), [lo.procs]);
  useEffect(() => {
    let alive = true; setF(null); setAmb([]); setCiha([]);
    readAll<Flags>("lo_payer_flags", "cnes,comp,int_sus,int_part,int_plano,amb_sus,amb_part,amb_plano,surg_center,hosp", (q: any) => q.eq("cnes", h.cnes)).then((r) => alive && setF(r[0] || null)).catch(() => {});
    if (codes.length) {
      readAll<any>("lo_amb_production", "comp,proc,qty,value", (q: any) => q.eq("cnes", h.cnes).in("proc", codes)).then((r) => alive && setAmb(r)).catch(() => {}); /* AUDIT-OK: códigos da linha */
      readAll<any>("lo_ciha_production", "comp,proc,payer,qty", (q: any) => q.eq("cnes", h.cnes).in("proc", codes)).then((r) => alive && setCiha(r)).catch(() => {}); /* AUDIT-OK: códigos da linha */
    }
    return () => { alive = false; };
  }, [h.cnes, codes.join(",")]);
  if (!f && !amb.length && !ciha.length) return null;
  const A = last12(amb), C = last12(ciha.filter((x) => x.payer && x.payer !== "sus"));
  const byPayer = new Map<string, number>(); for (const x of C.rows) byPayer.set(x.payer!, (byPayer.get(x.payer!) || 0) + x.qty);
  const chip = (on: boolean, l: string) => <span className={`lo-pay ${on ? "on" : ""}`}><i />{l}</span>;
  const both = !!f && !!(A.rows.length || C.rows.length);
  return (
    <div className={both ? "ix-grid2" : "lo-pay-one"}>
      {f ? (
        <div className="ix-box">
          <div className="ix-box-h">Quem atende · cadastro CNES {compLabel(f.comp)} <Nature k="fato" /></div>
          <div className="lo-pay-row"><span className="lo-dim">Internação</span>{chip(f.int_sus, "SUS")}{chip(f.int_plano, "Plano")}{chip(f.int_part, "Particular")}</div>
          <div className="lo-pay-row"><span className="lo-dim">Ambulatório</span>{chip(f.amb_sus, "SUS")}{chip(f.amb_plano, "Plano")}{chip(f.amb_part, "Particular")}</div>
          <div className="lo-pay-row"><span className="lo-dim">Estrutura</span>{chip(f.surg_center, "Centro cirúrgico")}{chip(f.hosp, "Internação hospitalar")}</div>
          <p className="ix-note">Declarado pelo próprio estabelecimento no CNES (tipos de atendimento × convênio). Mostra quem atende, não quanto produz.</p>
        </div>
      ) : null}
      {A.rows.length || C.rows.length ? (
        <div className="ix-box">
          {A.rows.length ? <>
            <div className="ix-box-h">Ambulatório SUS · {lo.fam?.short} <Nature k="fato" /></div>
            <div className="lx-kpis ix-kpis lo-mini-kpis"><span><b>{fmtN(A.rows.reduce((a, x) => a + x.qty, 0))}</b>procedimentos de {compLabel(A.from)} a {compLabel(A.to)}</span><span><b>{brl(A.rows.reduce((a, x) => a + Number(x.value || 0), 0))}</b>valor aprovado</span></div>
            <p className="ix-note">SIA/SUS, produção ambulatorial aprovada de {compLabel(A.from)} a {compLabel(A.to)} (mês de processamento). Separado das internações: não somar.</p>
          </> : null}
          {C.rows.length ? <>
            <div className="ix-box-h" style={{ marginTop: A.rows.length ? 12 : 0 }}>Fora do SUS · informado à CIHA <Nature k="estimativa">piso</Nature></div>
            {[...byPayer.entries()].sort((a, b) => b[1] - a[1]).map(([p, n]) => <div key={p} className="ix-row"><span>{PAYER_L[p] || p}</span><span className="lo-dim">{compLabel(C.from)} a {compLabel(C.to)}</span><b>{fmtN(n)}</b></div>)}
            <p className="ix-note">Comunicação obrigatória de internações e atendimentos por fonte de remuneração (CIHA/DATASUS). É o mínimo observado: só entra o que o hospital informou. Não somar com a ANS.</p>
          </> : null}
        </div>
      ) : null}
    </div>
  );
}

/* ───────────── carteira: status do hospital para a empresa (privado) ───────────── */
const ACC_ST: [string, string][] = [["alvo", "Alvo"], ["negociacao", "Em negociação"], ["ativa", "Conta ativa"], ["inativa", "Inativa"], ["perdida", "Perdida"]];
export function AccountTag({ cnes, label }: { cnes: string; label: string }) {
  const { me } = useMe();
  const [cur, setCur] = useState<{ id: string; status: string } | null | undefined>(undefined);
  useEffect(() => {
    if (me?.role !== "cliente") return;
    let alive = true;
    priv("accounts_list").then((j) => alive && setCur((j.results || []).find((x: any) => x.cnes === cnes) || null));
    return () => { alive = false; };
  }, [cnes, me?.role]);
  if (me?.role !== "cliente" || cur === undefined) return null;
  return (
    <label className="lo-acc" title="Sua carteira é privada: só a sua empresa vê.">
      <span>Carteira</span>
      <select value={cur?.status || ""} onChange={async (e) => {
        const v = e.target.value;
        if (!v) { if (cur) { await priv("accounts_remove", { id: cur.id }); setCur(null); relerContas(); } return; }
        const j = await priv("accounts_set", { cnes, status: v, label });
        if (j.result) { setCur(j.result); relerContas(); } else alert(j.error || "Não consegui salvar.");
      }}>
        <option value="">Fora da carteira</option>
        {ACC_ST.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
      </select>
    </label>
  );
}

/* ───────────── Regulação e comércio ───────────── */
type DevCount = { family: string; risk: string; n_reg: number; n_valid: number; n_holders: number; n_countries: number };
type TV = { family: string; year: number; kind: string; tech_name: string; n: number };
type Comex = { ncm: string; ym: string; flow: string; label: string; families: string[]; fob: number; qty: number };
type Conitec = { id: string; family: string; title: string; recommendation: string | null; decided_at: string | null; url: string | null };
type MyDev = { reg: string; family: string; tech_name: string; risk: string; trade_name: string; maker: string | null; country: string | null; published: string | null; valid: string | null };

export function LoRegulation({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const fid = lo.fam?.id || "", fids = famIds(lo.fam);
  const { me } = useMe();
  const [cnt, setCnt] = useState<DevCount[]>([]);
  const [tv, setTv] = useState<TV[]>([]);
  const [cx, setCx] = useState<Comex[]>([]);
  const [ct, setCt] = useState<Conitec[]>([]);
  const [mine, setMine] = useState<{ configured: boolean; devices?: MyDev[] } | null>(null);
  const [flow, setFlow] = useState<"import" | "export">("import");
  // três estados distintos: chegando, não respondeu, sem registro
  const [st, setSt] = useState<Record<string, "ok" | "erro">>({});
  const done = (k: string, v: "ok" | "erro" = "ok") => setSt((s) => ({ ...s, [k]: v }));
  const why = (k: string, none: string) => (st[k] === "ok" ? none : st[k] === "erro" ? "Esta base não respondeu agora. Recarregue em instantes." : "Carregando…");
  useEffect(() => {
    let alive = true; setSt({}); setCnt([]); setTv([]); setCx([]); setCt([]);
    readAll<DevCount>("lo_device_counts", "family,risk,n_reg,n_valid,n_holders,n_countries", (q: any) => q.in("family", fids) /* AUDIT-OK: linhas da área */).then((r) => { if (alive) { setCnt(r); done("cnt"); } }).catch(() => alive && done("cnt", "erro"));
    readAll<TV>("lo_techvig", "family,year,kind,tech_name,n", (q: any) => q.in("family", fids) /* AUDIT-OK: linhas da área */).then((r) => { if (alive) { setTv(r); done("tv"); } }).catch(() => alive && done("tv", "erro"));
    readAll<Comex>("lo_comex", "ncm,ym,flow,label,families,fob,qty", (q: any) => q.overlaps("families", fids)).then((r) => { if (alive) { setCx([...new Map(r.map((x) => [`${x.ncm}|${x.ym}|${x.flow}`, x])).values()]); done("cx"); } }).catch(() => alive && done("cx", "erro"));
    readAll<Conitec>("lo_conitec", "id,family,title,recommendation,decided_at,url", (q: any) => q.in("family", fids) /* AUDIT-OK: linhas da área */).then((r) => alive && setCt(r)).catch(() => {});
    if (me?.role === "cliente") priv("my_devices").then((j) => alive && setMine(j)); else setMine(null);
    return () => { alive = false; };
  }, [fid, me?.role]);
  const valid = cnt.reduce((a, x) => a + x.n_valid, 0), holders = Math.max(0, ...cnt.map((x) => x.n_holders));
  // várias linhas: soma os registros por classe; empresas e países não se somam (a mesma empresa está em várias linhas)
  const cntR = [...cnt.reduce((m, x) => { const o = m.get(x.risk); if (o) { o.n_valid += x.n_valid; o.one = false; } else m.set(x.risk, { ...x, one: true }); return m; }, new Map<string, DevCount & { one: boolean }>()).values()].sort((a, b) => a.risk.localeCompare(b.risk));
  const years = [...new Set(tv.map((x) => x.year))].sort().filter((y) => y < new Date().getFullYear());
  const tvY = years.map((y) => tv.filter((x) => x.year === y).reduce((a, x) => a + x.n, 0));
  const tvTop = Object.entries(tv.reduce((m: Record<string, number>, x) => ((m[x.tech_name] = (m[x.tech_name] || 0) + x.n), m), {})).sort((a, b) => b[1] - a[1]).slice(0, 5);
  const cxF = cx.filter((x) => x.flow === flow);
  // calendário corrido: mês sem embarque vale zero (juntar só os meses com registro já fez exportação de anos virar "12 meses")
  const ymEnd = cx.map((x) => x.ym).sort().pop() || "", ym0 = cx.map((x) => x.ym).sort()[0] || "";
  const yms: string[] = []; if (cxF.length) for (let c = ym0; c <= ymEnd && yms.length < 120; c = mBack(c, -1)) yms.push(c);
  const cxSeries = yms.map((m) => cxF.filter((x) => x.ym === m).reduce((a, x) => a + x.fob, 0));
  const ncms = [...new Map(cxF.map((x) => [x.ncm, x])).values()];
  const shared = ncms.some((x) => (x.families || []).length > 1);
  const y12 = cxSeries.slice(-12).reduce((a, b) => a + b, 0), y12p = cxSeries.slice(-24, -12).reduce((a, b) => a + b, 0);
  const myF = (mine?.devices || []).filter((d) => fids.includes(d.family));
  return (
    <div className="page lo-page">
      <Head ls={ls} lo={lo} title="Regulação e comércio" sub={`Registros na Anvisa, segurança de uso, decisões da Conitec e comércio exterior de ${lo.fam?.short.toLowerCase() || "da linha"}, por categoria e sem nome de empresa.`} />
      {valid || y12 || ct.length ? <div className="lo-facts"><div className="lo-facts-k"><Gem />Em resumo</div><p>{valid ? <>{lo.fam?.short} tem <b>{fmtN(valid)}</b> {valid === 1 ? "registro vigente" : "registros vigentes"} na Anvisa{holders > 1 && fids.length === 1 ? <>, de pelo menos <b>{holders}</b> empresas</> : null}. </> : null}{y12 && y12p && cxSeries.length >= 24 ? <>A {flow === "import" ? "importação" : "exportação"} {Math.abs((y12 - y12p) / y12p) < 0.03 ? <b>ficou estável</b> : <><b>{y12 > y12p ? "subiu" : "caiu"} {Math.abs(Math.round(((y12 - y12p) / y12p) * 100))}%</b></>} em 12 meses. </> : null}{ct.length ? (() => { const u = [...ct].sort((a, b) => (b.decided_at || "").localeCompare(a.decided_at || ""))[0]; return <>A decisão mais recente da Conitec é sobre <b>{u.title.toLowerCase()}</b>{u.recommendation ? `: ${u.recommendation.toLowerCase()}` : ""}{u.decided_at ? `, em ${u.decided_at.slice(0, 4)}` : ""}.</>; })() : null}</p></div> : null}
      {valid || cntR.length || y12 || tvY.length ? <div className="lo-bf-kpis">
        {valid ? <div className="k"><span>Registros vigentes na Anvisa</span><b>{fmtN(valid)}</b><small><Nature k="fato" /></small></div> : null}
        {holders && fids.length === 1 ? <div className="k"><span>Empresas com registro vigente, no mínimo</span><b>{fmtN(holders)}</b><small>contadas na classe de risco que tem mais empresas <Nature k="fato" /></small></div> : cntR.length ? <div className="k"><span>Classes de risco com registro</span><b>{cntR.length}</b><small>{cntR.map((x) => x.risk).join(", ")} <Nature k="fato" /></small></div> : null}
        {y12 ? <div className="k"><span>{flow === "import" ? "Importação" : "Exportação"} em 12 meses</span><b>{usd(y12)}</b><small>{y12p && cxSeries.length >= 24 ? `${pct((y12 - y12p) / y12p)} que nos 12 meses anteriores ` : ""}<Nature k={shared ? "estimativa" : "fato"}>{shared ? "categoria compartilhada" : undefined}</Nature></small></div> : null}
        {tvY.length && tvY[tvY.length - 1] ? <div className="k"><span>Notificações de tecnovigilância</span><b>{fmtN(tvY[tvY.length - 1])}</b><small>{years.length ? `em ${years[years.length - 1]} ` : ""}<Nature k="fato" /></small></div> : null}
      </div> : null}

      {me?.role === "cliente" ? (
        <div className="ix-box">
          <div className="ix-box-h">Seus registros na Anvisa · {lo.fam?.short} <Nature k="fato" /></div>
          {!mine ? <p className="ix-empty">Carregando…</p> : !mine.configured ? <p className="ix-empty">O CNPJ da sua empresa ainda não foi cadastrado. Fale com a equipe Lonora para ligar seus registros.</p>
            : myF.length ? myF.map((d) => <div key={d.reg} className="ix-li"><b>{d.trade_name}</b><small>{[d.tech_name, `classe ${d.risk}`, d.maker, d.country, `registro ${d.reg}`, d.valid && (d.valid.toUpperCase() === "VIGENTE" ? "vigente" : `validade ${d.valid}`)].filter(Boolean).join(" · ")}</small></div>)
            : <p className="ix-empty">Os registros da sua empresa estão em outras linhas. Troque a linha no Recorte para vê-los.</p>}
          <p className="ix-note">Só a sua empresa vê esta lista (pelo CNPJ cadastrado). Registros de outras empresas nunca aparecem.</p>
        </div>
      ) : null}

      <div className="ix-grid2">
        <div className="ix-box">
          <div className="ix-box-h">Registros vigentes por classe de risco <Nature k="fato" /></div>
          {cntR.length ? cntR.map((x) => <div key={x.risk} className="ix-row"><span>Classe {x.risk}</span><span className="lo-dim">{x.one && cntR.length === 1 ? `${x.n_holders} empresa${x.n_holders === 1 ? "" : "s"} · ${x.n_countries} ${x.n_countries === 1 ? "país" : "países"} de fabricação` : ""}</span><b>{fmtN(x.n_valid)}<small className="lo-un"> registro{x.n_valid === 1 ? "" : "s"}</small></b></div>) : <p className="ix-empty">{why("cnt", `A Anvisa não tem nome técnico inequívoco para ${fids.length > 1 ? "estas linhas" : "esta linha"}; por isso nada é contado.`)}</p>}
          {cntR.length > 1 && cntR.every((x) => x.one) ? <p className="ix-note">Por classe: {cntR.map((x) => `${x.risk}, ${x.n_holders} empresa${x.n_holders === 1 ? "" : "s"} e ${x.n_countries} ${x.n_countries === 1 ? "país" : "países"}`).join(" · ")}. A mesma empresa pode estar em mais de uma classe.</p> : null}
          <p className="ix-note">Anvisa · produtos para saúde regularizados (dados abertos). Família pelo nome técnico oficial; nomes ambíguos ficam de fora.</p>
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Tecnovigilância por ano <Nature k="fato" /></div>
          {tvY.length > 1 ? <LineChart values={tvY} labels={years.map(String)} height={110} /> : <p className="ix-empty">{why("tv", "Os arquivos abertos da Anvisa não trazem série de notificações desta linha.")}</p>}
          {tvTop.map(([t, n]) => <div key={t} className="ix-row"><span>{accPT(t.charAt(0) + t.slice(1).toLowerCase())}</span><b>{fmtN(n)}<small className="lo-un"> notificaç{n === 1 ? "ão" : "ões"}</small></b></div>)}
          <p className="ix-note">Total de todos os anos do gráfico. Notificações à Anvisa (queixas técnicas e eventos adversos) por categoria. Notificação não confirma defeito; o arquivo aberto não traz empresa, modelo nem lote.</p>
        </div>
      </div>

      <div className="ix-box">
        <div className="ix-box-h">Comércio exterior · US$ FOB por mês <Nature k={shared ? "estimativa" : "fato"}>{shared ? "categoria compartilhada" : undefined}</Nature>
          <span className="lo-seg" style={{ marginLeft: "auto" }}><button className={flow === "import" ? "on" : ""} onClick={() => setFlow("import")}>Importação</button><button className={flow === "export" ? "on" : ""} onClick={() => setFlow("export")}>Exportação</button></span></div>
        {cxSeries.length > 2 ? <LineChart values={cxSeries} labels={yms.map((m) => compLabel(m))} height={150} fmt={usd} /> : <p className="ix-empty">{why("cx", flow === "export" ? "O Brasil não registrou exportação nesta classificação fiscal no período. Veja a importação." : "Esta linha não tem classificação fiscal própria no comércio exterior.")}</p>}
        {ncms.map((x) => <div key={x.ncm} className="ix-row"><span>NCM {x.ncm.replace(/(\d{4})(\d{2})(\d{2})/, "$1.$2.$3")} · {x.label}</span><span className="lo-dim">{(x.families || []).length > 1 ? "inclui outra linha" : ""}</span></div>)}
        <p className="ix-note">Comex Stat (MDIC), por classificação fiscal. Quando a NCM reúne mais de uma linha (ex.: stents coronários e periféricos), o número é a categoria inteira — por isso o selo de estimativa.</p>
      </div>

      {ct.length ? (
        <div className="ix-box">
          <div className="ix-box-h">Decisões da Conitec <Nature k="fato" /></div>
          {[...ct].sort((a, b) => (b.decided_at || "").localeCompare(a.decided_at || "")).map((x) => <div key={x.id} className="ix-li"><b>{x.title}</b><small>{[x.recommendation, x.decided_at && new Date(x.decided_at.replace(" ", "T")).toLocaleDateString("pt-BR")].filter(Boolean).join(" · ")}</small></div>)}
          <p className="ix-note">Planilha oficial de recomendações da Conitec (incorporação ao SUS).</p>
        </div>
      ) : null}
      <Src>Fontes: Anvisa (dados abertos de produtos para saúde e tecnovigilância), Conitec, Comex Stat/MDIC.</Src>
    </div>
  );
}

/* ───────────── Portfólio e carteira (privado da empresa) ───────────── */
type Port = { id: string; family: string; product: string; reg: string | null; note: string | null };
type Acc = { id: string; cnes: string; status: string; label: string | null; note: string | null; updated_at: string };

export function LoPortfolio({ ls, lo, nav }: { ls: LS; lo: LO; nav: Nav }) {
  const { me } = useMe();
  const [port, setPort] = useState<Port[] | null>(null);
  const [acc, setAcc] = useState<Acc[] | null>(null);
  const [prod, setProd] = useState(""); const [reg, setReg] = useState("");
  const { contas } = useEmpresa();
  useEffect(() => {
    if (me?.role !== "cliente") return;
    priv("portfolio_list").then((j) => setPort(j.results || []));
    priv("accounts_list").then((j) => setAcc(j.results || []));
  }, [me?.role]);
  if (me?.role !== "cliente") return (
    <div className="page lo-page"><Head ls={ls} lo={lo} title="Portfólio e carteira" sub="Área privada de cada empresa cliente." />
      <div className="ix-box"><p className="ix-empty">Esta tela é da empresa cliente: cada uma vê só o próprio portfólio e a própria carteira. A equipe Lonora não mistura esses dados na base comum.</p></div></div>
  );
  const fid = lo.fam?.id || "";
  const est = new Map(lo.hospitals.map((h) => [h.cnes, h]));
  const myAcc = (acc || []).filter((a) => est.has(a.cnes));
  const inAcc = new Set(myAcc.filter((a) => a.status !== "perdida" && a.status !== "inativa").map((a) => a.cnes));
  // lacunas = fatos: estados com volume SUS da família e nenhuma conta ativa/alvo da carteira (contagem única por CNES)
  const byUf = new Map<string, { q: number; n: number; mine: number }>();
  for (const h of lo.hospitals) { if (!h.uf || !h.q12) continue; const x = byUf.get(h.uf) || { q: 0, n: 0, mine: 0 }; x.q += h.q12; x.n += 1; if (inAcc.has(h.cnes)) x.mine += 1; byUf.set(h.uf, x); }
  const total = [...byUf.values()].reduce((a, x) => a + x.q, 0);
  const gaps = [...byUf.entries()].filter(([, x]) => !x.mine).sort((a, b) => b[1].q - a[1].q).slice(0, 8);
  const covered = lo.hospitals.filter((h) => inAcc.has(h.cnes)).reduce((a, h) => a + h.q12, 0);
  const etp = new Map(contas.map((c) => [c.cnes, c])), cam = caminhoOf(lo), conf = myAcc.filter((a) => cam(est.get(a.cnes)!)).length;
  const hoje = new Date().toLocaleDateString("sv-SE", { timeZone: "America/Sao_Paulo" }), atras = contas.filter((c) => c.next_at && c.next_at < hoje && est.has(c.cnes)).length;
  const fids = famIds(lo.fam), single = fids.length === 1;
  const famPort = (port || []).filter((p) => fids.includes(p.family));
  return (
    <div className="page lo-page">
      <Head ls={ls} lo={lo} title="Portfólio e carteira" sub="Privado da sua empresa: produtos que você vende, hospitais que você acompanha e onde o mercado acontece sem a sua presença." />
      <Facts max={4} list={[
        { v: famPort.length, l: `produto${famPort.length === 1 ? "" : "s"} de ${lo.fam?.short.toLowerCase()} no portfólio`, tone: "roxo" },
        { v: inAcc.size, l: `conta${inAcc.size === 1 ? "" : "s"} na carteira`, tone: "agua" },
        covered && total ? { txt: covered / total < 0.01 ? "menos de 1%" : `${Math.round((covered / total) * 100)}%`, l: "do volume SUS está na sua carteira", tone: "piscina", gauge: (covered / total) * 100 } : null,
        atras > 0 && { v: atras, l: atras === 1 ? "próxima ação atrasada" : "próximas ações atrasadas", tone: "laranja" as const },
        conf > 0 && { txt: `${conf} de ${myAcc.length}`, l: "contas com o comprador confirmado em edital", tone: "roxo" as const, gauge: (conf / Math.max(1, myAcc.length)) * 100 },
        inAcc.size > 0 && { v: [...byUf.values()].filter((x) => !x.mine).length, l: "estados com produção e sem conta sua", tone: "laranja", gauge: ([...byUf.values()].filter((x) => !x.mine).length / Math.max(1, byUf.size)) * 100 },
        { v: byUf.size, l: "estados com produção SUS da linha", tone: "piscina" },
        { v: lo.hospitals.filter((h) => h.q12).length, l: "hospitais com produção para escolher", tone: "agua", go: () => nav.go("hospitais") },
      ]} />
      <div className="ix-grid2">
        <div className="ix-box">
          <div className="ix-box-h">Portfólio · {lo.fam?.short}</div>
          {famPort.map((p) => <div key={p.id} className="ix-row"><span><b>{p.product}</b>{p.reg ? <small className="lo-dim"> · registro {p.reg}</small> : null}</span><button className="lo-more" onClick={async () => { await priv("portfolio_remove", { id: p.id }); setPort((l) => (l || []).filter((x) => x.id !== p.id)); }}>remover</button></div>)}
          {single ? <form className="lo-port-add" onSubmit={async (e) => { e.preventDefault(); if (!prod.trim()) return; const j = await priv("portfolio_add", { family: fid, product: prod, reg }); if (j.result) { setPort((l) => [...(l || []), j.result]); setProd(""); setReg(""); } else alert(j.error || "Não consegui salvar."); }}>
            <input placeholder="Produto (ex.: endoprótese bifurcada)" value={prod} onChange={(e) => setProd(e.target.value)} />
            <input placeholder="Registro Anvisa (opcional)" value={reg} onChange={(e) => setReg(e.target.value)} />
            <button className="lo-btn" type="submit">Adicionar</button>
          </form> : <p className="ix-note">Para adicionar um produto, escolha uma linha só no seletor de linhas.</p>}
          <p className="ix-note">Só a sua empresa vê. Serve para cruzar o seu portfólio com o mercado de cada linha.</p>
        </div>
        <div className="ix-box">
          <div className="ix-box-h">Onde há mercado sem a sua carteira <Nature k="fato" /></div>
          {gaps.length ? gaps.map(([uf, x]) => <div key={uf} className="ix-row"><span>{UF_NAMES[uf] || uf}</span><span className="lo-dim">{x.n} hospitais com produção</span><b>{total ? `${((x.q / total) * 100).toFixed(1).replace(".", ",")}%` : ""}</b></div>) : <p className="ix-empty">{!lo.hospitals.length ? "O SUS não tem código próprio para esta linha: aqui não há volume por estado para comparar." : "Sua carteira já tem conta em todos os estados com produção."}</p>}
          <p className="ix-note">Participação de cada estado nos procedimentos SUS da linha (12 meses), entre os estados onde a carteira não tem conta. Cada hospital conta uma vez.</p>
        </div>
      </div>
      <div className="ix-box" style={{ marginTop: 16 }}>
        <div className="ix-box-h">Carteira{myAcc.length ? ` · ${myAcc.length} hospita${myAcc.length === 1 ? "l" : "is"}` : ""}</div>
        {myAcc.length ? myAcc.map((a) => { const h = est.get(a.cnes)!, e = etapaOf(lo, h), c = etp.get(a.cnes), k = cam(h); return (
          <div key={a.id} className="em-ct">
            <div className="ix-row lo-click" onClick={() => nav.go("hospitais", a.cnes)}><span><b>{h.name}</b><small className="lo-dim">{facts(h.city, h.uf, k ? CAMINHO[k] : "comprador a confirmar")}</small></span><span className="lo-pill">{ACC_ST.find(([x]) => x === a.status)?.[1]}</span><b>{fmtN(h.q12)}<small className="lo-un"> {h.q12 === 1 ? "procedimento" : "procedimentos"} em 12 meses</small></b></div>
            {e ? <p className="em-pub"><Trilha n={e.n} /><span>{e.n} de 6 · {ETAPAS[e.n - 1]}. {e.fato}. <b>{e.acao}.</b></span></p> : c?.stage ? <p className="em-pub"><Trilha n={c.stage} /></p> : null}
            <EtapaConta cnes={a.cnes} />
          </div>); })
          : <p className="ix-empty">Abra um hospital em Contas-chave e escolha o status em “Carteira”.</p>}
      </div>
      <Src>Fonte do volume: SIH/SUS (procedimentos da linha, 12 meses). Etapa pública: último fato com data no PNCP ligado ao CNPJ do hospital; sem edital, vale o que a sua equipe informar. Portfólio e carteira são dados privados da sua empresa.</Src>
    </div>
  );
}

/* ───────────── Central de acervo (só o dono) ───────────── */
type AcRow = { id: string; kind: string; title: string; area: string | null; status: string; method: string | null; parsed: any; note: string | null; published_ref: string | null; created_at: string };
const AC_ST: Record<string, string> = { previa: "Prévia privada", revisar: "Em revisão", publicado: "Publicado", descartado: "Descartado" };
export function LoAcervo({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const { isOwner } = useMe();
  const [rows, setRows] = useState<AcRow[] | null>(null);
  const [busy, setBusy] = useState(""); const [kind, setKind] = useState("programacao"); const [ler, setLer] = useState<AcRow | null>(null);
  const load = () => priv("acervo_list").then((j) => setRows(j.results || []));
  useEffect(() => { if (isOwner) load(); }, [isOwner]);
  if (!isOwner) return null;
  const send = async (file: File) => {
    setBusy(`Enviando ${file.name}…`);
    try {
      const buf = await file.arrayBuffer();
      const hash = [...new Uint8Array(await crypto.subtle.digest("SHA-256", buf))].map((b) => b.toString(16).padStart(2, "0")).join("");
      const j = await priv("acervo_upload", { hash, ext: file.name.split(".").pop(), kind, title: file.name.replace(/\.[^.]+$/, ""), area: ls.area, size: file.size, mime: file.type });
      if (j.duplicate) { alert(`Este arquivo já está no acervo: “${j.duplicate.title}” (${AC_ST[j.duplicate.status] || j.duplicate.status}).`); return; }
      if (!j.signedUrl) { alert(j.error || "Não consegui enviar."); return; }
      const up = await fetch(j.signedUrl, { method: "PUT", headers: { "content-type": file.type || "application/octet-stream", "x-upsert": "true" }, body: buf });
      if (!up.ok) alert("O arquivo não subiu. Tente de novo.");
      await load();
    } finally { setBusy(""); }
  };
  const upd = async (id: string, b: Record<string, unknown>) => { const j = await priv("acervo_update", { id, ...b }); if (j.error) alert(j.error); await load(); };
  return (
    <div className="page lo-page">
      <Head ls={ls} lo={lo} title="Central de acervo" sub="Programações e documentos enviados pela equipe: entram como prévia privada, passam por revisão humana e só então são publicados. Arquivo repetido é barrado." />
      <div className="ix-box">
        <div className="ix-box-h">Enviar arquivo</div>
        <div className="lo-acv-up">
          <select value={kind} onChange={(e) => setKind(e.target.value)}><option value="programacao">Programação</option><option value="pdf">PDF</option><option value="foto">Foto</option><option value="planilha">Planilha</option><option value="outro">Outro</option></select>
          <label className="lo-btn">{busy || "Escolher arquivo"}<input type="file" hidden disabled={!!busy} onChange={(e) => { const f = e.target.files?.[0]; if (f) send(f); e.target.value = ""; }} /></label>
        </div>
        <p className="ix-note">Melhor formato: planilha com as colunas Dia, Hora, Sessão, Tema, Nome, Papel e Clínica. PDF com texto, Word e PowerPoint também são lidos. Foto precisa ser transcrita antes. Use só material que a Longecta tem direito de usar.</p>
      </div>
      <div className="ix-box">
        <div className="ix-box-h">Acervo{rows?.length ? ` · ${rows.length} ite${rows.length === 1 ? "m" : "ns"}` : ""}</div>
        {!rows ? <p className="ix-empty">Carregando…</p> : rows.length ? rows.map((r) => (
          <div key={r.id} className="ix-li lo-acv">
            <b>{r.title}</b>
            <small>{[r.kind, r.area, AC_ST[r.status], r.parsed?.size ? (r.parsed.size > 1048576 ? `${(r.parsed.size / 1048576).toFixed(1).replace(".", ",")} MB` : `${fmtN(Math.max(1, r.parsed.size / 1024))} KB`) : null, new Date(r.created_at).toLocaleDateString("pt-BR"), r.published_ref && `publicado em: ${r.published_ref}`].filter(Boolean).join(" · ")}</small>
            <div className="lo-acv-act">
              <button className="lo-more" onClick={async () => { const j = await priv("acervo_preview", { id: r.id }); if (safeHref(j.url)) window.open(j.url, "_blank", "noopener"); else alert(j.error || "Sem prévia."); }}>Ver prévia</button>
              {r.status !== "publicado" && r.status !== "descartado" ? <button className="lo-more" onClick={() => setLer(r)}>Ler e revisar</button> : null}
              {r.status === "previa" ? <button className="lo-more" onClick={() => upd(r.id, { status: "revisar" })}>Deixar para revisão</button> : null}
              {r.status !== "publicado" && r.status !== "descartado" ? <button className="lo-more" onClick={() => { const ref = prompt("Onde foi publicado? (congresso, ficha ou link)", r.published_ref || ""); if (ref) upd(r.id, { status: "publicado", published_ref: ref }); }}>Marcar como já publicado</button> : null}
              {r.status !== "descartado" ? <button className="lo-more" onClick={() => upd(r.id, { status: "descartado" })}>Descartar</button> : null}
            </div>
          </div>
        )) : <p className="ix-empty">O primeiro arquivo enviado aparece aqui, com prévia privada e revisão antes de publicar.</p>}
      </div>
      {ler ? <AcervoLeitor ls={ls} id={ler.id} nome={ler.title} onClose={() => setLer(null)} onDone={() => { setLer(null); load(); }} /> : null}
      <Src>Acervo privado (armazenamento sem acesso público; prévia por link temporário de 10 minutos).</Src>
    </div>
  );
}
