import type { Page } from "./App";

/**
 * O menu do sistema: 10 lugares (aprovado pelo Thiago em 22/12/2026) mais "Vou patrocinar", que ele pediu à vista. Página que respondia à mesma pergunta virou aba do mesmo lugar;
 * nenhum conteúdo saiu e os endereços antigos continuam abrindo. "Personal" é sempre a primeira e tem página própria.
 * O que é só do dono (robôs, clientes, funcionamento) fica todo na Sala de controle: nem aparece para o cliente, nem o servidor entrega.
 */
const S = ({ children }: { children: React.ReactNode }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export const IC = {
  personal: <S><circle cx="10" cy="8.2" r="3.7" /><path d="M3.5 20c.5-3.7 3-5.7 6.5-5.7 1.3 0 2.4.3 3.4.8" /><path d="m18 12.4 1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" /></S>,
  patrocinio: <S><path d="M3.5 17.5c2-7.6 5-11.4 8.5-11.4s6.5 3.8 8.5 11.4" /><circle cx="12" cy="6.1" r="2.1" /><path d="M3.5 17.5h17" /></S>,
  novo: <S><path d="M3 12h3.4l2-5.6 3.6 11.4 2.8-7.6 1.5 1.8H21" /></S>,
  congresso: <S><path d="M4 5h16v9.5H4z" /><path d="M12 14.5V20M8.5 20h7" /><path d="m8 11 2.6-2.6 2 1.8L16 7.6" /></S>,
  pessoas: <S><rect x="9.2" y="3" width="5.6" height="10" rx="2.8" /><path d="M5.8 10.5a6.2 6.2 0 0 0 12.4 0M12 16.8V21M9 21h6" /></S>,
  temas: <S><path d="M4 19.5V13M9.3 19.5V9M14.7 19.5v-7M20 19.5V5" /></S>,
  hospital: <S><path d="M4.5 20.5v-12L12 4l7.5 4.5v12M2.8 20.5h18.4" /><path d="M12 9.6v5M9.5 12.1h5" /></S>,
  mapa: <S><path d="M12 21s-6.4-5.5-6.4-10.9a6.4 6.4 0 0 1 12.8 0C18.4 15.5 12 21 12 21Z" /><circle cx="12" cy="10" r="2.4" /></S>,
  compras: <S><path d="M6.5 3.5h8l3.5 3.6v13.4H6.5z" /><path d="M14.3 3.6v3.8H18M9.4 12h5.2M9.4 15.4h5.2" /></S>,
  ciencia: <S><path d="M9.6 3.5h4.8M10.6 3.5v5.8L5.4 18a1.7 1.7 0 0 0 1.5 2.5h10.2a1.7 1.7 0 0 0 1.5-2.5l-5.2-8.7V3.5" /><path d="M8.2 14.6h7.6" /></S>,
  empresa: <S><rect x="3.8" y="7.5" width="16.4" height="12" rx="2.4" /><path d="M9 7.5V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8v1.7M3.8 12.6h16.4" /></S>,
  sala: <S><circle cx="12" cy="12" r="2.6" /><path d="M12 3.2v3.2M12 17.6v3.2M3.2 12h3.2M17.6 12h3.2M5.8 5.8 8 8M16 16l2.2 2.2M18.2 5.8 16 8M8 16l-2.2 2.2" /></S>,
};
export type Lugar = { id: Page; l: string; i: React.ReactNode; g: string; tabs: [Page, string][] };
/** lugares que a pessoa vê, na ordem; `fam` = área com linhas de produto; `temas` = área com dicionário de temas */
export function lugares({ dono, fam, temas }: { dono: boolean; fam: boolean; temas: boolean }): Lugar[] {
  const L: (Lugar | false)[] = [
    fam && { id: "personal", l: "Personal", i: IC.personal, g: "Início", tabs: [["personal", "Personal"]] },
    fam && { id: "patrocinio", l: "Vou patrocinar", i: IC.patrocinio, g: "Início", tabs: [["patrocinio", "Vou patrocinar"]] },
    fam && { id: "briefing", l: "Novidades", i: IC.novo, g: "Início", tabs: [["briefing", "Resumo executivo"], ["alertas", "O que mudou"], ...(dono ? [["visao", "Radar"] as [Page, string]] : []), ["descobertas", "Sinais de mercado"]] },
    { id: fam ? "eventos" : "congressos", l: "Congressos", i: IC.congresso, g: "Congressos", tabs: [...(fam ? [["eventos", "O tema em cada congresso"]] as [Page, string][] : []), ["congressos", "Agenda"], ["programacoes", "Programações"], ...(temas ? [["calendario", "Calendário"] as [Page, string]] : [])] },
    { id: temas ? "perfis" : "medicos", l: "Palestrantes", i: IC.pessoas, g: "Congressos", tabs: [...(temas ? [["perfis", "Em 3 ou mais congressos"] as [Page, string]] : []), ["medicos", "Todos os médicos"], ["palestras", "Todas as palestras"]] },
    temas && { id: "temas", l: "Temas", i: IC.temas, g: "Congressos", tabs: [["temas", "Temas"]] },
    fam && { id: "hospitais", l: "Hospitais", i: IC.hospital, g: "Mercado", tabs: [["hospitais", "Contas-chave"], ["oportunidades", "Oportunidades"], ["particular", "Particular e planos"]] },
    fam && { id: "mapa", l: "Território", i: IC.mapa, g: "Mercado", tabs: [["mapa", "Território"]] },
    fam && { id: "compras", l: "Compras públicas", i: IC.compras, g: "Mercado", tabs: [["compras", "Compras públicas"]] },
    fam && { id: "ciencia", l: "Ciência e regulação", i: IC.ciencia, g: "Mercado", tabs: [["ciencia", "Publicações e estudos"], ["pesquisadores", "Fora dos palcos"], ["regulacao", "Anvisa e comércio exterior"]] },
    !dono && { id: "salvos", l: "Minha empresa", i: IC.empresa, g: "Sua empresa", tabs: [...(fam ? [["salvos", "Minha lista"], ["portfolio", "Carteira e produtos"]] as [Page, string][] : []), ["decisoes", "Decisões"], ["relatorios", "Relatórios guardados"], ["linhas", "Minhas linhas"]] },
    dono && { id: "sistema", l: "Sala de controle", i: IC.sala, g: "Só para você", tabs: [["sistema", "Tudo funcionando"], ["clientes", "Clientes e acessos"], ["linhas", "Linhas dos clientes"], ["relatorios", "Relatórios guardados"], ["buscas", "Buscas e registros"], ["radar", "Radar de notícias"], ["nomes", "Nomes a revisar"], ["acervo", "Acervo"], ["fontes", "Fontes"]] },
  ];
  return L.filter(Boolean) as Lugar[];
}
/** telas de apoio, sem lugar no menu, e onde elas acendem */
export const APOIO: Partial<Record<Page, Page>> = { boletim: "briefing", novidades: "briefing", pergunte: "personal", ficha: "eventos", visita: "hospitais", metodo: "briefing", motores: "sistema" };
