"use client";
/** A folha da Lonora (22/12/2026): o mesmo começo em toda página. Uma capa noite que já responde, com até quatro fatos ligados; embaixo, papel contínuo, sem caixa. */
import { Check, Diamante } from "./Selo";
import { Tm } from "./Tempo";
import { useId } from "react";
import { Num } from "./Live";
import { Fios } from "./Fios";
import { ProvaBtn } from "./Prova";
import { PR } from "@/lib/intel/prova";

/** o que cada fato é: nasceu de cruzamento (diamante) ou veio pronto de fonte oficial (check). Os demais ficam sem sinal */
const CRUZA = new Set(["Onde eles atendem", "O peso no mercado", "Quem sobe ao palco", "Índice do hospital", "Hospital de índice mais alto", "Com estrutura e pouco volume", "Sem congresso à vista", "No cadastro de hospitais", "Já no palco", "Sem edital da linha"]);
const OFICIAL = new Set(["O que faz", "O que fez", "Com que estrutura", "A equipe", "Publicados em um ano", "Pagos pelo SUS", "Pagos por planos", "Produção no SUS", "Editais públicos", "Liberados pela Anvisa", "Problemas notificados", "Importação", "Última decisão no SUS", "Valor aprovado", "Maior unidade"]);
export type Fato = { k: string; v: number | string | null | undefined; u?: string; s?: string; pre?: string; suf?: string; dig?: number; go?: () => void };
export const fatos = (...l: (Fato | null | undefined | false)[]) => (l.filter(Boolean) as Fato[]).filter((x) => x.v != null && x.v !== "" && x.v !== 0).slice(0, 4);
export function Passos({ list, fio = true }: { list: Fato[]; fio?: boolean }) {
  if (!list.length) return null;
  // "R$ 22,9 milhões": o número grande e a unidade pequena, na mesma linha
  list = list.map((p) => { const m = !p.u && typeof p.v === "string" ? p.v.match(/^(.*\d) (mil|milhão|milhões|bilhão|bilhões|mi|bi)$/) : null; return m ? { ...p, v: m[1], u: m[2] } : p; });
  return <>{fio && list.length > 2 ? <Fios n={list.length} /> : null}
    <ol className="fo-ps" style={{ ["--n" as any]: list.length }}>{list.map((p) => <li key={p.k}><small>{CRUZA.has(p.k) ? <Diamante size={14} /> : OFICIAL.has(p.k) ? <Check size={13} /> : null}{p.k}</small><b>{typeof p.v === "number" ? <Num v={p.v} dig={p.dig} pre={p.pre} suf={p.suf} /> : p.v}{p.u ? <u> {p.u}</u> : null}</b>{p.s ? <span><Tm>{p.s}</Tm></span> : null}{p.go ? <button onClick={p.go} aria-label={`${p.k}: ver`} /> : null}</li>)}</ol></>;
}
/** o número como se lê: "6.638 procedimentos" */
export const txtFato = (x: Fato) => `${x.pre || ""}${typeof x.v === "number" ? x.v.toLocaleString("pt-BR", { maximumFractionDigits: x.dig || 0 }) : x.v}${x.suf || ""}${x.u ? ` ${x.u}` : ""}`;
/** k = onde estamos · t = a resposta em uma frase · p = o que fazer com ela */
export function Capa({ prova, k, t, p, list = [], acts, fio, nome, nota, children }: { /** de que assunto são os números, no topo da prova */ prova?: string; k?: React.ReactNode; t: React.ReactNode; p?: React.ReactNode; list?: Fato[]; acts?: React.ReactNode; fio?: boolean; /** título é um nome próprio (hospital, pessoa), não uma frase */ nome?: boolean; /** o que vale para todos os números da capa (ex.: de que edição são) */ nota?: React.ReactNode; children?: React.ReactNode }) {
  const id = useId();
  return (
    <section className={`fo-capa ${nome ? "nm" : ""}`} aria-labelledby={id}>
      <div className="fo-luz" aria-hidden="true"><i /><i /><i /></div>
      <div className="fo-hd"><div>{k ? <span className="fo-k">{k}</span> : null}<h2 id={id}><Tm>{t}</Tm></h2>{p ? <div className="fo-p"><Tm>{p}</Tm></div> : null}</div>{acts ? <div className="fo-ac">{acts}</div> : null}</div>
      {list.length || nota ? <div className="fo-via">{nota ? <p className="fo-nota"><Tm>{nota}</Tm></p> : null}<Passos list={list} fio={fio} /><ProvaBtn titulo={prova} list={list.filter((x) => PR[x.k]).map((x) => ({ k: x.k, v: txtFato(x) }))} /></div> : null}
      {children}
    </section>
  );
}
