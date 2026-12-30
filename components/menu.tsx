import { GUARDA_CLIENTE } from "@/lib/guarda";
import type { Page } from "./App";

/**
 * O menu do sistema: 10 lugares (aprovado pelo Thiago em 22/12/2026). Página que respondia à mesma pergunta virou aba do mesmo lugar;
 * nenhum conteúdo saiu e os endereços antigos continuam abrindo. "Personal" é sempre a primeira e tem página própria.
 * O que é só do dono (robôs, clientes, funcionamento) fica todo na Sala de controle: nem aparece para o cliente, nem o servidor entrega.
 */
const S = ({ children }: { children: React.ReactNode }) => <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export const IC = {
  personal: <S><circle cx="10" cy="8.2" r="3.7" /><path d="M3.5 20c.5-3.7 3-5.7 6.5-5.7 1.3 0 2.4.3 3.4.8" /><path d="m18 12.4 1 2.6 2.6 1-2.6 1-1 2.6-1-2.6-2.6-1 2.6-1Z" /></S>,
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
    (fam || temas) && { id: "personal", l: "Personal", i: IC.personal, g: "Início", tabs: [["personal", "Personal"]] },
    // Novidades responde "o que mudou e por que conferir agora": abre em O que mudou; o Resumo executivo (que repetia a Personal) fica por último (29/12/2026)
    fam && { id: "alertas", l: "Novidades", i: IC.novo, g: "Início", tabs: [["alertas", "O que mudou desde a sua visita"], ["boletim", "Boletim para a reunião da semana"], ["descobertas", "Sinais de mercado"], ["briefing", "Resumo para a diretoria"], ...(dono ? [["visao", "Radar"] as [Page, string]] : [])] },
    { id: fam ? "eventos" : "congressos", l: "Congressos", i: IC.congresso, g: "Congressos", tabs: [...(fam ? [["eventos", "O ano dos congressos"]] as [Page, string][] : []), ["programacoes", "Programações"], ["congressos", "Todas as edições"], ...(temas && !fam ? [["calendario", "Calendário"] as [Page, string]] : [])] },
    { id: temas ? "perfis" : "medicos", l: "Palestrantes", i: IC.pessoas, g: "Congressos", tabs: [[temas ? "perfis" : "medicos", "Palestrantes"], ["palestras", "Todas as palestras"]] },
    temas && { id: "temas", l: "Temas", i: IC.temas, g: "Congressos", tabs: [["temas", "Temas"]] },
    fam && { id: "palco", l: "Hospitais", i: IC.hospital, g: "Mercado", tabs: [["palco", "Hospitais no palco"], ["hospitais", "Todos os hospitais"], ["oportunidades", "Oportunidades"], ["particular", "Particular e planos"]] },
    fam && { id: "mapa", l: "Território", i: IC.mapa, g: "Mercado", tabs: [["mapa", "Território"], ["leitura", "Leitura do mercado"]] },
    fam && { id: "compras", l: "Compras públicas", i: IC.compras, g: "Mercado", tabs: [["compras", "Compras públicas"]] },
    // abre em Fora dos palcos, o cruzamento que só a Lonora faz; Publicações e estudos segue como segunda aba (29/12/2026)
    fam && { id: "pesquisadores", l: "Ciência e regulação", i: IC.ciencia, g: "Mercado", tabs: [["pesquisadores", "Pesquisadores fora dos palcos"], ["ciencia", "Publicações e estudos clínicos"], ["regulacao", "Anvisa e importações"]] },
    GUARDA_CLIENTE && !dono && { id: "salvos", l: "Minha empresa", i: IC.empresa, g: "Sua empresa", tabs: [...(fam ? [["salvos", "Minha lista"], ["portfolio", "Carteira e produtos"]] as [Page, string][] : []), ["decisoes", "Decisões"], ["relatorios", "Relatórios guardados"], ["linhas", "Minhas linhas"]] },
    dono && { id: "sistema", l: "Sala de controle", i: IC.sala, g: "Só para você", tabs: [["sistema", "Tudo funcionando"], ["clientes", "Clientes e acessos"], ["linhas", "Linhas dos clientes"], ["buscas", "Buscas e registros"], ["radar", "Radar de notícias"], ["nomes", "Nomes a revisar"], ["acervo", "Acervo"], ["fontes", "Fontes"]] },
  ];
  return L.filter(Boolean) as Lugar[];
}
/** telas de apoio, sem lugar no menu, e onde elas acendem */
export const APOIO: Partial<Record<Page, Page>> = { medicos: "perfis", calendario: "eventos", novidades: "briefing", pergunte: "personal", ficha: "eventos", visita: "hospitais", metodo: "briefing", motores: "sistema" };
