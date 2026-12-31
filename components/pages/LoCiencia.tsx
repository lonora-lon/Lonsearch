"use client";
/** Telas da Lonora separadas de Lonora.tsx na consolidação de 31/12/2026 (mesmo código, mesmo comportamento). */
import { buscar } from "@/lib/intel/busca";
import { Check } from "../Selo";
import { useState } from "react";
import type { LS } from "../store";
import type { Nav } from "../App";
import { exportCsv } from "./Talks";
import { type LO } from "../lonora";
import { SaveBtn } from "../me";
import { safeHref } from "../ui";
import { Capa, fatos } from "../Folha";
import { Guia } from "../Guia";
import { useObras } from "../lonora";
import { useMore, MoreBtn } from "../More";
import { TresCurvas } from "./Pesquisa";
import { Bar, Empty, Head, Src, TrialLine, Wait, Xls, fmtN } from "./Lonora";
/* ───────────── 4. Ciência ───────────── */
export function LoScience({ ls, lo }: { ls: LS; lo: LO; nav: Nav }) {
  const obras = useObras(lo);
  const mo = useMore(lo.fam?.id || "", 12);
  const [q, setQ] = useState(""), [y, setY] = useState(""), [trialsN, setTrialsN] = useState(4);
  if (!lo.ready) return <Wait lo={lo} />;
  const years = [...new Set(lo.works.map((w) => w.year).filter((x) => x && x <= new Date().getFullYear()) as number[])].sort(); // artigo adiantado, já datado do ano que vem, fica na lista e fora do gráfico
  const perY = years.map((yy) => lo.works.filter((w) => w.year === yy).length);
  const inst = new Map<string, number>(); for (const w of obras) for (const i of w.institutions || []) if (i.name) inst.set(i.name, (inst.get(i.name) || 0) + 1);
  const insts = [...inst.entries()].sort((a, b) => b[1] - a[1]);
  const list = [...buscar(obras.filter((w) => !y || String(w.year) === y), q, (w) => [`${w.title} ${w.venue} ${(w.institutions || []).map((i) => i.name).join(" ")}`, ...(w.authors || []).map((a) => a.name || "")])].sort((a, b) => (b.year || 0) - (a.year || 0) || (a.title || "").localeCompare(b.title || ""));
  return (
    <div className="page fade-in">
      <Head ls={ls} lo={lo} title="Publicações e estudos clínicos" sub={<>O que a ciência brasileira publica e testa sobre {lo.fam?.sci}, com o link de cada trabalho.</>}
        right={<Xls n={list.length} onClick={() => exportCsv(`Publicações · ${lo.fam?.short}`, ["Ano", "Título", "Periódico", "Instituições no Brasil", "Autores", "DOI", "PMID"], list.map((w) => [w.year, w.title, w.venue, (w.institutions || []).map((i) => i.name).join("; "), (w.authors || []).map((a) => a.name).join("; "), w.doi, w.pmid]), { linha: lo.fam?.short, fonte: "OpenAlex e PubMed, autoria com instituição brasileira" })} />} />
      {lo.works.length || lo.trials.length ? (() => {
        const fim = years.filter((x) => x < new Date().getFullYear()), i0 = years.indexOf(fim[0]), i1 = years.indexOf(fim[fim.length - 1]), a = perY[i0] || 0, b = perY[i1] || 0, at = lo.trials.filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || "")).length, rec = lo.trials.filter((t) => /^RECRUITING|^ENROLLING/i.test(t.status || "")).length;
        return <Capa pg="ciencia"
          t={fim.length > 1 && a && b ? <>Os artigos brasileiros sobre {lo.fam?.sci} foram de <b>{fmtN(a)}</b> em {fim[0]} para <b className={b >= a ? "a" : "l"}>{fmtN(b)}</b> em {fim[fim.length - 1]}.{at ? <> E {at === 1 ? "um estudo clínico está" : `${at} estudos clínicos estão`} em andamento no país.</> : null}</> : <>Tudo o que se publica e se estuda no Brasil sobre {lo.fam?.sci}, em um lugar só.</>}
          list={fatos({ k: "Publicações", v: lo.works.length, u: "artigos", s: "com autor de instituição brasileira, desde 2021" }, { k: "De onde vêm", v: insts.length, u: insts.length === 1 ? "instituição" : "instituições", s: insts[0] ? `a mais presente: ${insts[0][0]}` : undefined }, { k: "Estudos clínicos", v: lo.trials.length, u: lo.trials.length === 1 ? "estudo" : "estudos", s: `com centro no Brasil${rec ? `, ${rec} ${rec === 1 ? "recrutando" : "recrutando agora"}` : ""}` })} />;
      })() : null}
      <Guia mapa={[["Palco, publicações", "Ano a ano"], ["Publicações e estudos", "Ano a ano"], ["Instituições", "Quem publica"], ["Estudos clínicos", "Estudos clínicos"], ["Os artigos", "Artigos"]]} />
      <TresCurvas ls={ls} lo={lo} />
      {!lo.works.length ? <Empty lo={lo} what="publicações carregadas" /> : (
        <>
          <div>
            <div className="ix-box">
              <div className="ix-box-h"><Check size={17} /> Instituições brasileiras que mais publicam</div>
              {insts.slice(0, 8).map(([n, c]) => <a key={n} className="ix-row ix-click" onClick={() => setQ(n)}><span>{n}</span><Bar v={c} max={insts[0][1]} color="#0a1733" /><b>{c}</b></a>)}
            </div>
          </div>
          {lo.trials.length ? (
            <div className="ix-box" style={{ marginTop: 16 }}>
              <div className="ix-box-h">Estudos clínicos com centro no Brasil · {lo.trials.filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || "")).length} ativos de {lo.trials.length}</div>
              {[...lo.trials].sort((a, b) => Number(/RECRUITING|NOT_YET/i.test(b.status || "")) - Number(/RECRUITING|NOT_YET/i.test(a.status || "")) || (b.start_date || "").localeCompare(a.start_date || "")).slice(0, trialsN).map((t) => <TrialLine key={t.id} t={t} />)}
              {lo.trials.length > trialsN ? <button className="lo-more" onClick={() => setTrialsN(trialsN + 20)}>Mostrar mais</button> : null}
              <p className="ix-note">Fonte: ClinicalTrials.gov. Sem patrocinador por regra da Lonora: só estudo, fase, situação e centros.</p>
            </div>
          ) : null}
          <div className="ix-box"><div className="ix-box-h">Os artigos, do mais novo para o mais antigo</div></div>
          <div className="lx-bar" style={{ marginTop: 16 }}>
            <label className="lx-search"><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Buscar título, autor, instituição ou periódico" /></label>
            <div className="lx-filters"><div className="seg"><button className={!y ? "on" : ""} onClick={() => setY("")}>Todos os anos</button>{[...years].reverse().map((yy) => <button key={yy} className={y === String(yy) ? "on" : ""} onClick={() => setY(String(yy))}>{yy}</button>)}</div></div>
          </div>
          <div className="lo-works">
            {list.slice(0, mo.n).map((w) => (
              <div key={w.id} className="lo-work">
                <div className="lo-buy-h"><span className="lo-pill">{w.year}</span><b>{w.title}</b><SaveBtn kind="publicacao" refId={w.id} label={w.title || w.id} /></div>
                <small>{[w.venue, (w.institutions || []).slice(0, 3).map((i) => i.name).join(" · "), w.cited_by ? `${w.cited_by} citaç${w.cited_by === 1 ? "ão" : "ões"}` : null].filter(Boolean).join(" · ")}</small>
                <p>{(w.authors || []).slice(0, 8).map((a) => a.name).join(", ")}{(w.authors || []).length > 8 ? ` e mais ${(w.authors || []).length - 8}` : ""}</p>
                {safeHref(w.url) ? <a className="lo-link" href={safeHref(w.url)} target="_blank" rel="noreferrer">{w.doi ? `DOI ${w.doi}` : "Abrir"} ↗</a> : null}
              </div>
            ))}
            <MoreBtn total={list.length} m={mo} />
          </div>
        </>
      )}
      <Src>Fonte: OpenAlex (metadados em domínio público, CC0). Afiliação brasileira não comprova CRM nem especialidade. Publicação não indica uso de produto.</Src>
    </div>
  );
}
