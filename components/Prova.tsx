"use client";
/** "Ver a prova destes números": um botão por capa. Abre fonte, período, data da leitura, conta e limite de cada um, pronto para copiar ou baixar. */
import { useContext, useState } from "react";
import { LoCtx } from "./lonora";
import { Sheet } from "./Pop";
import { safeHref } from "./ui";
import { Check } from "./Selo";
import { exportCsv } from "./csv";
import { provaDe, provaLinha, PROVA_CAB, RESP, type Prova } from "@/lib/intel/prova";
import "./prova.css";

export type Programa = { id: string; nome: string; ano: string; url: string };
export function ProvaBtn({ list, titulo, claro, programas }: { /** programações usadas na conta, com o endereço público */ programas?: Programa[]; list: { k: string; v: string }[]; titulo?: string; /** sobre papel claro (fora da capa) */ claro?: boolean }) {
  const lo = useContext(LoCtx) as any, [ab, setAb] = useState(false);
  const ps = list.map((x) => provaDe(lo, x.k, x.v)).filter(Boolean) as Prova[]; if (!ps.length) return null;
  return <>
    <button type="button" className={`pv-bt ${claro ? "cl" : ""}`} aria-haspopup="dialog" onClick={() => setAb(true)}><Check size={14} />Ver a prova {ps.length === 1 ? "deste número" : "destes números"}</button>
    {ab ? <ProvaFolha ps={ps} titulo={titulo} programas={programas} onClose={() => setAb(false)} /> : null}
  </>;
}
export function ProvaFolha({ ps, titulo, programas = [], onClose }: { programas?: Programa[]; ps: Prova[]; titulo?: string; onClose: () => void }) {
  const [ok, setOk] = useState(false);
  const txt = ps.map((p) => `${p.k}: ${p.v}\nPeríodo: ${p.periodo}\nFonte: ${p.fontes.map((f) => `${f.n}, ${f.o}${f.u ? ` (${f.u})` : ""}${f.lido ? `, lida em ${f.lido}` : ""}`).join("; ")}\nComo foi contado: ${p.como}\nO que não mostra: ${p.limite}`).join("\n\n") + `\n\n${RESP.join("\n")}`;
  const copia = async () => { try { await navigator.clipboard.writeText(txt); setOk(true); setTimeout(() => setOk(false), 2200); } catch { window.prompt("Copie a prova:", txt); } };
  return (
    <Sheet label="A prova dos números" onClose={onClose} width={860} className="pv">
      <header><h2>A prova {ps.length === 1 ? "do número" : "dos números"}</h2><p>{titulo ? `${titulo}. ` : ""}Quem refizer a conta com a mesma fonte chega ao mesmo resultado.</p></header>
      <ol>{ps.map((p) => <li key={p.k}>
        <div className="n"><small>{p.k}</small><b>{p.v}</b><span className={`t ${p.nat === "Fato" ? "" : "e"}`}>{p.nat}</span></div>
        <dl>
          <div><dt>Período</dt><dd>{p.periodo}</dd></div>
          <div><dt>De onde vem</dt><dd>{p.fontes.map((f) => <span key={f.n}>{f.u ? <a href={safeHref(f.u)} target="_blank" rel="noreferrer">{f.n} ↗</a> : <b>{f.n}</b>}<small>{f.o}; {f.a}{f.lido ? `. Lido em ${f.lido}` : ""}</small></span>)}</dd></div>
          <div><dt>Como foi contado</dt><dd>{p.como}</dd></div>
          <div><dt>O que não mostra</dt><dd>{p.limite}</dd></div>
        </dl>
      </li>)}</ol>
      {programas.length ? <details><summary>As {programas.length} programações lidas, com o endereço de cada uma</summary><ul>{programas.map((c) => <li key={c.id}>{safeHref(c.url) ? <a href={safeHref(c.url)} target="_blank" rel="noreferrer">{c.nome}{c.nome.includes(c.ano) ? "" : `, ${c.ano}`} ↗</a> : <>{c.nome}{c.nome.includes(c.ano) ? "" : `, ${c.ano}`}<small> (página pública que não está mais no ar)</small></>}</li>)}</ul></details> : null}
      <section className="rs"><h3>Quem responde pelo quê</h3>{RESP.map((t) => <p key={t}>{t}</p>)}</section>
      <footer><button onClick={copia}>{ok ? "✓ Copiado" : "Copiar"}</button><button onClick={() => exportCsv(`Prova dos números${titulo ? ` · ${titulo}` : ""}`, PROVA_CAB, ps.map(provaLinha), { fonte: "Registro de provas da Lonora: fonte, período e conta de cada número" })}>Baixar planilha</button></footer>
    </Sheet>
  );
}
