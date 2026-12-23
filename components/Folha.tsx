"use client";
/** A folha da Lonora (22/12/2026): o mesmo começo em toda página. Uma capa noite que já responde, com até quatro fatos ligados; embaixo, papel contínuo, sem caixa. */
import { Check, Diamante } from "./Selo";
import { Tm } from "./Tempo";
import { useId } from "react";
import { Num } from "./Live";
import { Fios } from "./Fios";
import { ProvaBtn } from "./Prova";
import { PR } from "@/lib/intel/prova";
import { USO } from "@/lib/intel/uso";

/** o que cada fato é: nasceu de cruzamento (diamante) ou veio pronto de fonte oficial (check). Os demais ficam sem sinal */
const CRUZA = new Set(["Onde eles atendem", "O peso no mercado", "Quem sobe ao palco", "Com estrutura e pouco volume", "Sem congresso à vista", "No cadastro de hospitais", "Já no palco", "Sem edital da linha"]);
const OFICIAL = new Set(["O que faz", "O que fez", "Que lugar ocupa", "Hospital que mais faz", "Com que estrutura", "A equipe", "Publicados em um ano", "Pagos pelo SUS", "Pagos por planos", "Produção no SUS", "Editais públicos", "Liberados pela Anvisa", "Problemas notificados", "Importação", "Última decisão no SUS", "Valor aprovado", "Maior unidade"]);
export type Fato = { k: string; v: number | string | null | undefined; u?: string; s?: string; pre?: string; suf?: string; dig?: number; go?: () => void; /** carimbo do Livro: que número é e de que lugar (carimbo("vol", ufs)) */ n?: { "data-n": string } };
export const fatos = (...l: (Fato | null | undefined | false)[]) => (l.filter(Boolean) as Fato[]).filter((x) => x.v != null && x.v !== "" && x.v !== 0).slice(0, 4);
export function Passos({ list, fio = true }: { list: Fato[]; fio?: boolean }) {
  if (!list.length) return null;
  // "R$ 22,9 milhões": o número grande e a unidade pequena, na mesma linha
  list = list.map((p) => { const m = !p.u && typeof p.v === "string" ? p.v.match(/^(.*\d) (mil|milhão|milhões|bilhão|bilhões|mi|bi)$/) : null; return m ? { ...p, v: m[1], u: m[2] } : p; });
  return <>{fio && list.length > 2 ? <Fios n={list.length} /> : null}
    <ol className="fo-ps" style={{ ["--n" as any]: list.length }}>{list.map((p) => <li key={p.k}><small>{CRUZA.has(p.k) ? <Diamante size={14} /> : OFICIAL.has(p.k) ? <Check size={13} /> : null}{p.k}</small><b {...p.n}>{typeof p.v === "number" ? <Num v={p.v} dig={p.dig} pre={p.pre} suf={p.suf} /> : p.v}{p.u ? <u> {p.u}</u> : null}</b>{p.s ? <span><Tm>{p.s}</Tm></span> : null}{p.go ? <button onClick={p.go} aria-label={`${p.k}: ver`} /> : null}</li>)}</ol></>;
}
/** o número como se lê: "6.638 procedimentos" */
export const txtFato = (x: Fato) => `${x.pre || ""}${typeof x.v === "number" ? x.v.toLocaleString("pt-BR", { maximumFractionDigits: x.dig || 0 }) : x.v}${x.suf || ""}${x.u ? ` ${x.u}` : ""}`;
/** as duas perguntas que a frase da capa não responde: de onde vem e o que faço com isso */
export function Uso({ pg }: { pg: string }) {
  const u = USO[pg]; if (!u) return null;
  return <dl className="fo-uso"><div><dt><Check size={14} />De onde vem</dt><dd>{u.de}</dd></div><div><dt><svg className="sl-u" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6" /></svg>Para que serve</dt><dd>{u.para}</dd></div></dl>;
}
/** página de muitas partes: até cinco portas, cada uma já com a resposta curta. Uma parte por vez, sem rolar atrás dela */
export type Parte = { id: string; l: string; s?: string | null; i?: "gente" | "faz" | "tem" | "prazo" | "preco" | "ata" | "mes"; novo?: boolean };
const PI: Record<string, React.ReactNode> = { gente: <><circle cx="10" cy="6.800" r="3" /><path d="M4 16.500c.4-3.200 2.700-5 6-5s5.600 1.800 6 5" /></>, faz: <path d="M2.500 10.500h3l2-5.500 4 10.500 2.200-5h3.800" />, tem: <><path d="M4 17V7l6-3.500L16 7v10M2.500 17h15" /><path d="M10 8.500v4M8 10.500h4" /></>, prazo: <><circle cx="10" cy="10.500" r="6.800" /><path d="M10 6.800v4l2.600 1.600" /></>, preco: <path d="M3 13.500h14M3 13.500v2M17 13.500v2M7 13.500v3M11 13.500v3M10 4v5.500M7.500 7 10 9.500 12.500 7" />, ata: <><path d="M5 3h7l3.500 3.500V17H5z" /><path d="M8 10h4.500M8 13h4.500" /></>, mes: <path d="M3 16.500h14M5 16.500v-4M9 16.500V8M13 16.500v-6M17 16.500V5" /> };
export function Partes({ list, on, set, nome }: { list: Parte[]; on: string; set: (id: string) => void; nome: string }) {
  return <div className="pt" role="tablist" aria-label={nome} style={{ ["--n" as any]: list.length }}>{list.map((x) => <button key={x.id} role="tab" aria-selected={on === x.id} onClick={() => set(x.id)}>{x.i ? <svg viewBox="0 0 20 20" aria-hidden="true">{PI[x.i]}</svg> : null}<span><b>{x.l}</b>{x.s ? <small>{x.s}</small> : null}</span></button>)}</div>;
}
/** k = onde estamos · t = a resposta em uma frase · p = o que fazer com ela */
export function Capa({ pg, prova, k, t, p, list = [], acts, fio, nome, nota, children }: { /** a tela: traz "de onde vem" e "para que serve" (lib/intel/uso.ts) */ pg?: string; /** de que assunto são os números, no topo da prova */ prova?: string; k?: React.ReactNode; t: React.ReactNode; p?: React.ReactNode; list?: Fato[]; acts?: React.ReactNode; fio?: boolean; /** título é um nome próprio (hospital, pessoa), não uma frase */ nome?: boolean; /** o que vale para todos os números da capa (ex.: de que edição são) */ nota?: React.ReactNode; children?: React.ReactNode }) {
  const id = useId();
  return (
    <section className={`fo-capa ${nome ? "nm" : ""}`} aria-labelledby={id}>
      <div className="fo-luz" aria-hidden="true"><i /><i /><i /></div>
      <div className="fo-hd"><div>{k ? <span className="fo-k">{k}</span> : null}<h2 id={id}><Tm>{t}</Tm></h2>{p ? <div className="fo-p"><Tm>{p}</Tm></div> : null}</div>{acts ? <div className="fo-ac">{acts}</div> : null}</div>
      {list.length || nota ? <div className="fo-via">{nota ? <p className="fo-nota"><Tm>{nota}</Tm></p> : null}<Passos list={list} fio={fio} /><ProvaBtn titulo={prova} list={list.filter((x) => PR[x.k]).map((x) => ({ k: x.k, v: txtFato(x) }))} /></div> : null}
      {children}
      {pg ? <Uso pg={pg} /> : null}
    </section>
  );
}
