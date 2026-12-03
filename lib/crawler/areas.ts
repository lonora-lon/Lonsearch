// Contexto de área por execução do robô (cada motor roda isolado, mesmo com execuções simultâneas).
import { AsyncLocalStorage } from "node:async_hooks";
import { setAreaProvider, type AreaId } from "./text";
import type { Source } from "./types";

const als = new AsyncLocalStorage<AreaId>();
setAreaProvider(() => als.getStore() || "vascular");
export function withArea<T>(area: AreaId, fn: () => Promise<T>): Promise<T> { return als.run(area, fn); }
export const AREAS: AreaId[] = ["vascular", "urologia", "cardiologia"];
export const isArea = (a: any): a is AreaId => AREAS.includes(a);
export const AREA_LABEL: Record<AreaId, string> = { vascular: "Vascular", urologia: "Urologia", cardiologia: "Cardiologia" };

export const AREA_SOURCES: Record<AreaId, Partial<Source>[]> = {
  vascular: [],
  urologia: [
    { name: "Sympla", kind: "sympla", layer: "plataforma", query: "urologia, congresso de urologia, jornada de urologia, uro-oncologia, endourologia, andrologia, uroginecologia, urologia pediátrica, cirurgia robótica urologia", config: {} },
    { name: "SBU Nacional · congressos", kind: "site", layer: "sociedade", url: "https://portaldaurologia.org.br/novidades/congressos/1", config: { cards: true, trusted: true } },
    { name: "SBU-RJ", kind: "tribe", layer: "sociedade", url: "https://sburj.com.br", config: { trusted: true } },
    { name: "AMB · agenda de eventos médicos", kind: "site", layer: "sociedade", url: "https://amb.org.br", config: { wpEvents: "evento", trusted: false } },
    { name: "Google Notícias", kind: "rss", layer: "noticias", query: "congresso urologia, congresso brasileiro de urologia, jornada urologia, simpósio uro-oncologia, encontro urologia, congresso endourologia, jornada paulista de urologia", config: { days: 2250 } },
    { name: "Calendário de congressos médicos (bip)", kind: "site", layer: "agregador", url: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-2027", config: { calendar: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-{y}" } },
    { name: "DIREVE · diretório de eventos em saúde (BVS)", kind: "direve", layer: "agregador", query: "urologia, uro-oncologia, endourologia, andrologia, uroginecologia, urologia pediátrica", config: {} },
    { name: "Google Notícias · regionais", kind: "rss", layer: "noticias", query: "congresso paulista de urologia, jornada paulista de urologia, congresso sul-brasileiro de urologia, congresso norte-nordeste de urologia, congresso mineiro de urologia, jornada carioca de urologia, jornada brasiliense de urologia, jornada gaúcha de urologia, congresso centro-oeste de urologia, jornada baiana de urologia, jornada pernambucana de urologia, jornada cearense de urologia, jornada paranaense de urologia, jornada catarinense de urologia, jornada alagoana de urologia, jornada goiana de urologia, congresso internacional de uro-oncologia, simpósio de endourologia, congresso de cirurgia robótica urologia, congresso brasileiro de urologia", config: { days: 2250 } },
    { name: "Sentinela de domínios", kind: "domain", layer: "sentinela", config: {} },
  ],
  cardiologia: [
    { name: "Sympla", kind: "sympla", layer: "plataforma", query: "cardiologia, congresso de cardiologia, jornada de cardiologia, simpósio de cardiologia, arritmia, hemodinâmica, ecocardiografia, insuficiência cardíaca, cardiologia intervencionista, cardio-oncologia", config: {} },
    { name: "SBC · agenda de eventos", kind: "site", layer: "sociedade", url: "https://www.portal.cardiol.br/eventos", config: { cards: "heading", pageParam: "49e0fd7f_page", trusted: true } },
    { name: "SOCERJ", kind: "tribe", layer: "sociedade", url: "https://socerj.org.br", config: { trusted: true } },
    { name: "AMB · agenda de eventos médicos", kind: "site", layer: "sociedade", url: "https://amb.org.br", config: { wpEvents: "evento", trusted: false } },
    { name: "Google Notícias", kind: "rss", layer: "noticias", query: "congresso brasileiro de cardiologia, congresso de cardiologia, congresso socesp, congresso socerj, congresso sbhci, congresso sobrac, jornada de cardiologia, simpósio de cardiologia, congresso de hemodinâmica, congresso de arritmia", config: { days: 2250 } },
    { name: "Calendário de congressos médicos (bip)", kind: "site", layer: "agregador", url: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-2027", config: { calendar: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-{y}" } },
    { name: "DIREVE · diretório de eventos em saúde (BVS)", kind: "direve", layer: "agregador", query: "cardiologia, arritmias, hemodinâmica, cirurgia cardiovascular, insuficiência cardíaca, ecocardiografia, cardiologia intervencionista", config: {} },
    { name: "Google Notícias · regionais", kind: "rss", layer: "noticias", query: "congresso socergs cardiologia, congresso mineiro de cardiologia, congresso paranaense de cardiologia, congresso catarinense de cardiologia, congresso de cardiologia da bahia, congresso pernambucano de cardiologia, congresso cearense de cardiologia, congresso norte-nordeste de cardiologia, congresso de cardiologia de brasília, congresso goiano de cardiologia, congresso capixaba de cardiologia, congresso paraense de cardiologia, congresso amazonense de cardiologia, congresso alagoano de cardiologia, congresso piauiense de cardiologia, congresso socesp, congresso brasileiro de cirurgia cardiovascular, congresso sbhci, simpósio de arritmias, congresso brasileiro de ecocardiografia, congresso derc ergometria, congresso brasileiro de insuficiência cardíaca, congresso de cardiologia da mulher, simpósio einstein cardiologia, simpósio incor", config: { days: 2250 } },
    { name: "Sentinela de domínios", kind: "domain", layer: "sentinela", config: {} },
  ],
};
