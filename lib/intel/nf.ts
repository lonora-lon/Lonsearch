/** Um formatador de número só, criado uma vez (30/12/2026). Mesmo resultado de toLocaleString("pt-BR"), sem montar um formatador por número. */
export const NF = new Intl.NumberFormat("pt-BR");
