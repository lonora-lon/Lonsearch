"use client";
import { Check, Diamante } from "./Selo";
/**
 * Natureza de cada número na tela — regra da plataforma inteira (Thiago, 16/12/2026):
 *  · Fato       → dado oficial, com fonte e data.
 *  · Projeção   → tendência com faixa provável (95% de confiança) e método aberto.
 *  · Estimativa → valor mínimo observado (piso) ou categoria aproximada; nunca somado a fato de outra fonte.
 * Quem lê precisa saber, em qualquer tela, qual dos três está vendo.
 */
export type NatureK = "fato" | "projecao" | "estimativa";
export const NATURE: Record<NatureK, { l: string; d: string }> = {
  fato: { l: "Fato", d: "Dado oficial publicado pela fonte, com data." },
  projecao: { l: "Projeção", d: "Tendência calculada sobre a série oficial, com faixa provável de 95% de confiança. Não é fato: o resultado real pode ficar fora da faixa." },
  estimativa: { l: "Estimativa", d: "Valor mínimo observado (piso) ou categoria aproximada. Não representa o total do mercado." },
};

export function Nature({ k, children }: { k: NatureK; children?: React.ReactNode }) {
  return <span className={`nat nat-${k}`} title={NATURE[k].d}>{k === "fato" ? <Check size={12} /> : <i />}{NATURE[k].l}{children ? <small> · {children}</small> : null}</span>;
}

/** Legenda fixa no rodapé das telas: os três selos e o que cada um quer dizer. */
export function NatureLegend() {
  return (
    <span className="nat-legend">
      <span><Diamante /> descoberta: nasceu do cruzamento de duas ou mais bases</span>
      <span><Nature k="fato" /> dado oficial, com fonte e data</span>
      <span><Nature k="projecao" /> tendência com faixa provável de 95%</span>
      <span><Nature k="estimativa" /> piso observado ou categoria aproximada</span>
    </span>
  );
}
