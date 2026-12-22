import { type LO, type Hospital, type Purchase, isOpen, isCred } from "./lonora";
import { todayBR } from "@/lib/crawler/dates";

/**
 * Jornada de compra da conta. A etapa pública sai do último fato com data no portal de compras; sem fato, "etapa não confirmada".
 * No hospital privado, só a própria empresa informa (carteira, privado dela).
 */
export const ETAPAS = ["Necessidade", "Especificação", "Edital", "Disputa", "Contrato", "Nova compra"] as const;
export type Etapa = { n: number; fato: string; data: string; acao: string; b: Purchase };
const br = (d: string) => new Date(`${d.slice(0, 10)}T12:00`).toLocaleDateString("pt-BR");
const dias = (d: string) => Math.round((Date.parse(d.slice(0, 10)) - Date.parse(todayBR())) / 864e5);
export function etapaOf(lo: LO, h: Hospital): Etapa | null {
  const bs = lo.buysOf(h).filter((b) => !isCred(b)), t = todayBR();
  const open = bs.filter(isOpen).sort((a, b) => a.closes_at!.localeCompare(b.closes_at!))[0];
  if (open) return { n: 3, b: open, data: open.closes_at!, fato: `Edital aberto, prazo até ${br(open.closes_at!)}`, acao: "Conferir exigências e documentos antes do prazo" };
  const atas = bs.filter((b) => b.valid_until && b.valid_until.slice(0, 10) >= t).sort((a, b) => b.valid_until!.localeCompare(a.valid_until!));
  const fim = atas[0]; // a ata que vence por último é a que diz quando a compra se renova
  if (fim && dias(fim.valid_until!) <= 120) return { n: 6, b: fim, data: fim.valid_until!, fato: `Ata com vigência estimada até ${br(fim.valid_until!)}`, acao: "Confirmar com o hospital se haverá novo processo" };
  const disp = bs.filter((b) => b.closes_at && b.closes_at.slice(0, 10) < t && dias(b.closes_at) >= -180 && !b.prices?.length && !/revog|anul|suspen|desert|fracass|homolog/i.test(b.status || "")).sort((a, b) => b.closes_at!.localeCompare(a.closes_at!))[0];
  if (disp && (!fim || (disp.closes_at || "") > (fim.result_at || ""))) return { n: 4, b: disp, data: disp.closes_at!, fato: `Prazo encerrado em ${br(disp.closes_at!)}, resultado ainda não publicado`, acao: "Acompanhar a publicação do resultado" };
  if (fim) return { n: 5, b: fim, data: fim.valid_until!, fato: `Ata com vigência estimada até ${br(fim.valid_until!)}`, acao: "Acompanhar a execução e a entrega" };
  return null;
}
/** Quem assina a compra desta linha: o próprio hospital, a mantenedora dele ou a rede (mantenedora de vários hospitais). Falta de edital não prova compra privada. */
export type Caminho = "proprio" | "mantenedora" | "rede" | null;
export const CAMINHO: Record<Exclude<Caminho, null>, string> = { proprio: "Compra com o próprio CNPJ", mantenedora: "Compra pela mantenedora", rede: "A mantenedora compra para a rede" };
export function caminhoOf(lo: LO) {
  const org = new Set(lo.buys.map((b) => b.orgao_cnpj).filter(Boolean) as string[]);
  const n = new Map<string, number>(); for (const h of lo.hospitals) if (h.est?.owner_cnpj) n.set(h.est.owner_cnpj, (n.get(h.est.owner_cnpj) || 0) + 1);
  return (h: Hospital): Caminho => (h.est?.cnpj && org.has(h.est.cnpj) ? "proprio" : h.est?.owner_cnpj && org.has(h.est.owner_cnpj) ? (n.get(h.est.owner_cnpj) === 1 ? "mantenedora" : "rede") : null);
}
