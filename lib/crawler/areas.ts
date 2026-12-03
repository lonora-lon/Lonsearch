// Contexto de área por execução do robô (cada motor roda isolado, mesmo com execuções simultâneas).
import { AsyncLocalStorage } from "node:async_hooks";
import { setAreaProvider, type AreaId } from "./text";
import type { Source } from "./types";

const als = new AsyncLocalStorage<AreaId>();
setAreaProvider(() => als.getStore() || "vascular");
export function withArea<T>(area: AreaId, fn: () => Promise<T>): Promise<T> { return als.run(area, fn); }
export const AREAS: AreaId[] = ["vascular", "urologia", "cardiologia", "oncologia"];
export const isArea = (a: any): a is AreaId => AREAS.includes(a);
export const AREA_LABEL: Record<AreaId, string> = { vascular: "Vascular", urologia: "Urologia", cardiologia: "Cardiologia", oncologia: "Oncologia" };

export const AREA_SOURCES: Record<AreaId, Partial<Source>[]> = {
  vascular: [],
  urologia: [
    { name: "Sympla", kind: "sympla", layer: "plataforma", query: "urologia, congresso de urologia, jornada de urologia, uro-oncologia, endourologia, andrologia, uroginecologia, urologia pediátrica, cirurgia robótica urologia", config: {} },
    { name: "SBU Nacional · congressos", kind: "site", layer: "sociedade", url: "https://portaldaurologia.org.br/novidades/congressos/1", config: { cards: true, trusted: true } },
    { name: "SBU-RJ", kind: "tribe", layer: "sociedade", url: "https://sburj.com.br", config: { trusted: true } },
    { name: "AMB · agenda de eventos médicos", kind: "site", layer: "sociedade", url: "https://amb.org.br", config: { wpEvents: "evento", trusted: false } },
    { name: "Google Notícias", kind: "rss", layer: "noticias", query: "congresso urologia, congresso brasileiro de urologia, jornada urologia, simpósio uro-oncologia, encontro urologia, congresso endourologia, jornada paulista de urologia", config: { days: 2250 } },
    { name: "Calendário de congressos médicos (bip)", kind: "site", layer: "agregador", url: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-2027", config: { calendar: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-{y}" } },
    { name: "ABM Educação Permanente (BA) · agenda", kind: "site", layer: "agregador", url: "https://www.abmeducacaopermanente.org.br/eventos/", config: { agenda: true, trusted: false } },
    { name: "Levita · agenda de congressos (urologia)", kind: "site", layer: "agregador", url: "https://www.levitatur.com.br/congressos-e-eventos/urologia", config: { agenda: true, trusted: false } },
    { name: "SBU · notícias de congressos", kind: "site", layer: "sociedade", url: "https://portaldaurologia.org.br/area-da-saude/noticias/1?tag=+Congressos", config: { cards: true, trusted: false, pagePath: "https://portaldaurologia.org.br/area-da-saude/noticias/{n}?tag=+Congressos", maxPages: 12 } },
    { name: "SBU-SC · eventos realizados", kind: "site", layer: "sociedade", url: "https://www.sbu-sc.com.br/eventos-realizados", config: { agenda: true, trusted: true } },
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
    { name: "ABM Educação Permanente (BA) · agenda", kind: "site", layer: "agregador", url: "https://www.abmeducacaopermanente.org.br/eventos/", config: { agenda: true, trusted: false } },
    { name: "SOCERGS · eventos institucionais", kind: "site", layer: "sociedade", url: "https://www.socergs.org.br/eventos-institucionais-socergs/pagina/1", config: { agenda: true, trusted: true, pagePath: "https://www.socergs.org.br/eventos-institucionais-socergs/pagina/{n}" } },
    { name: "SBHCI · eventos", kind: "site", layer: "sociedade", url: "https://www.sbhci.org.br/eventos-sbhci", config: { agenda: true, trusted: true } },
    { name: "SPC (Paraná) · eventos", kind: "site", layer: "sociedade", url: "https://prcardio.org/eventos/", config: { agenda: true, trusted: true } },
    { name: "Levita · agenda de congressos (cardiologia)", kind: "site", layer: "agregador", url: "https://www.levitatur.com.br/congressos-e-eventos/cardiologia", config: { agenda: true, trusted: false } },
    { name: "DIREVE · diretório de eventos em saúde (BVS)", kind: "direve", layer: "agregador", query: "cardiologia, arritmias, hemodinâmica, cirurgia cardiovascular, insuficiência cardíaca, ecocardiografia, cardiologia intervencionista", config: {} },
    { name: "Google Notícias · regionais", kind: "rss", layer: "noticias", query: "congresso socergs cardiologia, congresso mineiro de cardiologia, congresso paranaense de cardiologia, congresso catarinense de cardiologia, congresso de cardiologia da bahia, congresso pernambucano de cardiologia, congresso cearense de cardiologia, congresso norte-nordeste de cardiologia, congresso de cardiologia de brasília, congresso goiano de cardiologia, congresso capixaba de cardiologia, congresso paraense de cardiologia, congresso amazonense de cardiologia, congresso alagoano de cardiologia, congresso piauiense de cardiologia, congresso socesp, congresso brasileiro de cirurgia cardiovascular, congresso sbhci, simpósio de arritmias, congresso brasileiro de ecocardiografia, congresso derc ergometria, congresso brasileiro de insuficiência cardíaca, congresso de cardiologia da mulher, simpósio einstein cardiologia, simpósio incor", config: { days: 2250 } },
    { name: "Sentinela de domínios", kind: "domain", layer: "sentinela", config: {} },
  ],
  oncologia: [
    { name: "Sympla", kind: "sympla", layer: "plataforma", query: "oncologia, congresso de oncologia, simpósio de oncologia, câncer de mama, radioterapia, cirurgia oncológica, onco-hematologia, oncologia pediátrica, mastologia, uro-oncologia, cancerologia", config: {} },
    { name: "SBOC · agenda de eventos", kind: "site", layer: "sociedade", url: "https://sboc.org.br/eventos", config: { agenda: true, trusted: true } },
    { name: "SBCO · eventos", kind: "site", layer: "sociedade", url: "https://sbco.org.br/eventos", config: { agenda: true, trusted: true } },
    { name: "AMB · agenda de eventos médicos", kind: "site", layer: "sociedade", url: "https://amb.org.br", config: { wpEvents: "evento", trusted: false } },
    { name: "Google Notícias", kind: "rss", layer: "noticias", query: "congresso brasileiro de oncologia clínica, congresso sboc, congresso de radioterapia, congresso brasileiro de cirurgia oncológica, congresso brasileiro de mastologia, congresso hemo abhh, simpósio câncer de mama, congresso de oncologia pediátrica, congresso brasileiro de cancerologia, congresso internacional de oncologia", config: { days: 2250 } },
    { name: "Calendário de congressos médicos (bip)", kind: "site", layer: "agregador", url: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-2027", config: { calendar: "https://www.usebip.com/blogs/bip-insights/calendario-de-congressos-medicos-{y}" } },
    { name: "ABM Educação Permanente (BA) · agenda", kind: "site", layer: "agregador", url: "https://www.abmeducacaopermanente.org.br/eventos/", config: { agenda: true, trusted: false } },
    { name: "Levita · agenda de congressos (oncologia)", kind: "site", layer: "agregador", url: "https://www.levitatur.com.br/congressos-e-eventos/oncologia", config: { agenda: true, trusted: false } },
    { name: "DIREVE · diretório de eventos em saúde (BVS)", kind: "direve", layer: "agregador", query: "oncologia, câncer, radioterapia, cirurgia oncológica, mastologia, hematologia, oncologia pediátrica", config: {} },
    { name: "Google Notícias · regionais", kind: "rss", layer: "noticias", query: "congresso de oncologia da bahia, simpósio de oncologia minas gerais, congresso oncologia nordeste, congresso amazônico de oncologia, jornada de oncologia, simpósio de oncologia paraná, congresso gaúcho de oncologia, simpósio de oncologia santa catarina, congresso oncologia d'or, congresso oncoclínicas", config: { days: 2250 } },
    { name: "Sentinela de domínios", kind: "domain", layer: "sentinela", config: {} },
  ],
};
