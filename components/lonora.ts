"use client";
import { obraDaLinha } from "@/lib/intel/obraDaLinha";
import { MIN_PREV, variacao, mesesVazios } from "@/lib/intel/firme";
export { p1, n1, parte, doBR, pct, moveu, cresceu, pontos, arred } from "@/lib/intel/conta";
import { acentos } from "@/lib/intel/acentos";
import { semMarca } from "@/lib/intel/semMarca";
import ITENS from "@/lib/intel/itens-fora.json";
import { daTela, precoOk } from "@/lib/intel/daTela";
import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { readAll, assina, supa } from "@/lib/supa";
import { doCofre, noCofre, respira } from "@/lib/cofre";
import type { Area } from "./store";
import { todayBR } from "@/lib/crawler/dates";
import { AREA_CBO } from "@/lib/intel/escopo";

/** Famílias de dispositivos por área (taxonomia M01 no worker/motores.py — mesmos ids).
 *  proc: como chamar os procedimentos; device: o produto nas compras; sci: tema na ciência; talk: palestras da família. */
export type Family = { id: string; short: string; label: string; trade?: string; proc: string; device: string; sci: string; talk: RegExp; prices?: [string, RegExp][]; habs?: string[]; trial?: RegExp; members?: string[] };
/** Especialidades (CBO) do CNES por área — o que conta como "especialista" no hospital. */
export { AREA_CBO };
/** Equipamentos do CNES que importam para a indústria de dispositivos (rótulo do DATASUS). */
export const KEY_EQUIP = /hemodin|arco cir|tom[oó]grafo|resson[aâ]ncia|litotri|rob[oó]tic|angi[oó]graf|videolaparosc|acelerador|ultrass.*doppler|endosc/i;
export const FAMILIES: Partial<Record<Area, Family[]>> = {
  vascular: [
    { id: "aorta", trade: "EVAR · TEVAR · cirurgia aberta", prices: [["Extensão ilíaca ou aórtica", /^(?!.*(bal[aã]o|v[aá]lv|bifurc|conjunto|sistema completo)).*(extens[aã]o|extensor|cuff|ramo contra|perna contra|ramo il[ií]ac)/i], ["Endoprótese ramificada ou fenestrada", /^(?!.*(bal[aã]o|v[aá]lv)).*(endopr[oó]tese|stent.?graft|endograft).*(ramific|fenestr|customiz|sob medida)/i], ["Endoprótese (corpo principal)", /^(?!.*(bal[aã]o|v[aá]lv)).*(endopr[oó]tese|stent.?graft|endograft)/i]], habs: ["0805", "0806", "0801", "0802"],  short: "Aorta", label: "Aorta · aneurisma e dissecção", proc: "procedimentos de aorta", device: "endoprótese de aorta", sci: "aorta, aneurisma e endopróteses", talk: /aort|\baaa\b|t[oó]raco[- ]?abdom|justarren|\bevar\b|\btevar\b|endopr[oó]tese|disseca[cç]|endoleak|aneurism\S*( \S+){0,4} (abdom|tor[aá]cic|il[ií]ac)|^(?!.*(pseudoaneur|safen|\bveia\b|venos[oa]|\bfav\b|subcl[aá]vi|extremidad|varic|varizes|popl[ií]te|hep[aá]tic|espl[eê]nic|viscera[il]|\brena(l|is)\b|cerebr|intracran|car[oó]tid|coron[aá]ri|femora[il]|mesent[eé]r|perif[eé]ric|membros|acesso|f[ií]stula|popliteal|braquia|cel[ií]ac)).*aneurism/i },
    { id: "dap", trade: "angioplastia periférica · stent · balão", prices: [["Stent periférico", /stent/i], ["Balão farmacológico", /bal[aã]o.*farmac|farmac.*bal[aã]o/i], ["Cateter balão", /bal[aã]o/i]], habs: ["0805", "0806", "0801", "0802"],  short: "Arterial periférica", label: "Doença arterial periférica", proc: "procedimentos arteriais periféricos", device: "stent e balão periféricos", sci: "doença arterial periférica e isquemia de membros", // grafias reais das programações (26/12/2026): fêmoro-poplíteo, BTK, infrapatelar, CLTI, FEPO. Fístula, carótida e subclávia ficam fora: o mesmo balão e a mesma palavra "revascularização" servem a elas
      talk: /^(?!.*(f[ií]stula|\bfavs?\b|venosa central|subcl[aá]vi|car[oó]t[ií]d|mesent[eé]ric|visceral|il[ií]aca inter|hipog[aá]stric|supra-?a[oó]rtic|aortotor|hemodi[aá]lis|\bde av\b)).*(?:arterial (obstrutiva |oclusiva )?perif|\bdap\b|\bdaop\b|\bpad\b|claudica|isquemia cr[ií]tica|isquemia aguda d[oe]s? membro|critical limb|limb[- ](threatening )?isch|limb salvage(?! and)|\bclti\b|\bcli\b|f[eê]m[ou]ro[- ]*popl|\bfem-?pop\b|\bfepo\b|infra[- ]?(popl|patelar|inguinal)|\bbtk\b|below[- ]the[- ]knee|inframaleolar|recanaliza[çc][ãa]o plantar|tibiopedal|p[ée] des[ée]rtico|(vein|venous) arteriali|aterectomia|atherectomy|litotripsia intravascular|peripheral ctos?\b|angioplastias? (de |do |dos )?(distais|membros? inferior)|lower limb angio|bal[aã]o farmacol|revasculariza)/i },
    { id: "varizes", trade: "termoablação · laser · espuma", prices: [["Cateter de radiofrequência", /radiofreq/i], ["Fibra/laser endovenoso", /laser|fibra/i], ["Esclerosante", /polidocanol|espuma|escleros/i]], habs: ["0805", "0806"],  short: "Varizes", label: "Varizes e doença venosa", proc: "procedimentos de varizes", device: "termoablação e escleroterapia", sci: "varizes e insuficiência venosa", talk: /varizes|safena|termoabla|radiofrequ|laser endovenoso|espuma|escleroter|insufici[eê]ncia venosa/i },
    { id: "acesso", trade: "fístula arteriovenosa · cateter de hemodiálise", prices: [["Cateter de hemodiálise", /cateter/i], ["Enxerto / PTFE", /enxerto|ptfe|pr[oó]tese/i]], habs: ["0805", "0806", "0801", "0802"], short: "Acesso de diálise", label: "Acesso para hemodiálise", proc: "procedimentos de acesso para diálise", device: "cateter e enxerto para hemodiálise", sci: "acesso vascular para hemodiálise", talk: /f[ií]stula arterio|acesso vascular|hemodi[aá]lise|\bfav\b|acesso para di[aá]lise/i },
    { id: "trombose", trade: "trombectomia · filtro de veia cava · fibrinólise", prices: [["Filtro de veia cava", /filtro/i], ["Cateter de trombectomia", /trombect|aspira/i]], habs: ["0805", "0806", "0801", "0802"], short: "Trombose", label: "Trombose venosa e embolia", proc: "procedimentos de trombose e embolia", device: "filtro de cava e trombectomia", sci: "trombose venosa e embolia pulmonar", talk: /trombose|\btvp\b|tromboemb|embolia pulmonar|\btep\b|trombect|filtro de (veia )?cava/i },
    { id: "venoso", trade: "stent venoso · reconstrução venosa", prices: [["Stent venoso", /stent/i]], habs: ["0805", "0806", "0801", "0802"], short: "Venoso profundo", label: "Doença venosa profunda", proc: "cirurgias do sistema venoso profundo", device: "stent venoso", sci: "doença venosa profunda e obstrução venosa", talk: /venoso profundo|stent venoso|compress[aã]o (da veia )?il[ií]aca|may.?thurner|p[oó]s.?tromb[oó]tic|obstru[cç][aã]o venosa|veia il[ií]aca/i },
    { id: "carotidas", trade: "endarterectomia · stent carotídeo", prices: [["Stent carotídeo", /stent/i], ["Filtro de proteção", /filtro|prote[cç]/i]], habs: ["0805", "0806", "0801", "0802"], short: "Carótidas", label: "Carótidas e troncos supra-aórticos", proc: "procedimentos de carótida", device: "stent carotídeo", sci: "doença carotídea", talk: /car[oó]tid|endarterectomia|troncos supra.?a[oó]rt/i },
    { id: "embolizacao", trade: "embolização · micromolas · partículas", prices: [["Micromola", /mola|coil/i], ["Microcateter", /microcateter/i], ["Partículas", /part[ií]cula|microesfera/i]], habs: ["0805", "0806", "0801", "0802"], short: "Embolização", label: "Embolização", proc: "embolizações", device: "material de embolização", sci: "embolização", talk: /emboliza/i },
    { id: "malformacoes", trade: "escleroterapia · embolização", habs: ["0805", "0806", "0801", "0802"], short: "Malformações", label: "Malformações vasculares", proc: "tratamentos de malformação vascular", device: "material para malformações vasculares", sci: "malformações e anomalias vasculares", talk: /malforma\S* vascular|hemangioma|anomalias vasculares|linfangioma/i },
    { id: "visceral", trade: "stent renal · TIPS · revascularização visceral", prices: [["Stent", /stent/i]], habs: ["0805", "0806", "0801", "0802"], short: "Visceral e renal", label: "Vasos viscerais e renais", proc: "procedimentos viscerais e renais", device: "stent visceral e renal", sci: "doença vascular visceral e renal", talk: /art[eé]ria renal|art[eé]ria hep[aá]tica|renovascular|mesent[eé]ric|visceral|\btips\b|hipertens[aã]o portal|espl[eê]nic/i },
    { id: "trauma_vasc", trade: "cirurgia do trauma vascular", habs: ["0805", "0806", "0801", "0802"], short: "Trauma vascular", label: "Trauma vascular", proc: "cirurgias de trauma vascular", device: "material para trauma vascular", sci: "trauma vascular", talk: /trauma vascular|les[aã]o vascular traum|trauma arterial|vascular no trauma/i },
    { id: "feridas", trade: "pé diabético · úlceras · amputações", prices: [["Pressão negativa", /press[aã]o negativa/i]], habs: ["0805", "0806", "0801", "0802"], short: "Feridas e pé diabético", label: "Feridas, pé diabético e amputações", proc: "tratamentos de feridas, pé diabético e amputações", device: "terapia de feridas", sci: "feridas, pé diabético e amputações", talk: /p[eé] diab[eé]tico|ferida|[uú]lcera|amputa[cç]|cicatriza|curativo/i },
    { id: "linfedema", trade: "cirurgia linfática", habs: ["0805", "0806", "0801", "0802"], short: "Linfedema", label: "Linfedema e sistema linfático", proc: "cirurgias de linfedema", device: "material para cirurgia linfática", sci: "linfedema", talk: /linfedema|linf[aá]tic|linfologia/i },
    { id: "lipedema", trade: "lipedema", habs: [], short: "Lipedema", label: "Lipedema", proc: "procedimentos de lipedema", device: "tecnologias para lipedema", sci: "lipedema", talk: /lipedema/i },
    { id: "diag_vasc", trade: "ecografia vascular · angiografia", prices: [["Ultrassom com doppler", /ultrass|doppler/i]], habs: [], short: "Ecografia e diagnóstico", label: "Ecografia vascular e angiografia", proc: "exames vasculares", device: "ultrassom vascular", sci: "diagnóstico vascular por imagem", talk: /doppler|ecografia vascular|ultrass(om|onografia) vascular|eco.?doppler|duplex|angiotomografia|angiorresson|arteriografia|flebografia|imagem vascular/i },
  ],
  cardiologia: [
    { id: "coronaria", trade: "angioplastia coronária · stent farmacológico", prices: [["Stent farmacológico", /farmac/i], ["Stent coronário", /^(?!.*revestid).*stent/i], ["Cateter balão", /bal[aã]o/i]], habs: ["0801", "0802", "0803", "0807"],  short: "Coronária", label: "Angioplastia coronária e stents", proc: "procedimentos coronários", device: "stent e balão coronários", sci: "intervenção coronária e stents", talk: /coron[aá]ri|angioplastia|\bstent|infarto|\bicp\b|revasculariza/i },
    { id: "valvas", trade: "TAVI · troca valvar cirúrgica", prices: [["Válvula transcateter", /transcateter|tavi/i], ["Bioprótese valvar", /biopr[oó]tese|biol[oó]gic/i], ["Prótese valvar", /v[aá]lv|pr[oó]tese/i]], habs: ["0801", "0802", "0803"],  short: "Valvas", label: "Valvas cardíacas e TAVI", proc: "procedimentos valvares", device: "prótese valvar", sci: "valvopatias e TAVI", talk: /valv|\btavi\b|\btavr\b|mitral|estenose a[oó]rtica|transcateter/i },
    { id: "ritmo", trade: "marcapasso · CDI · ablação", prices: [["Cardiodesfibrilador", /^(?=.*implant).*(desfibril|\bcdi\b)/i], ["Ressincronizador", /ressincron/i], ["Marcapasso", /marca.?passo|gerador/i], ["Cateter de ablação", /abla/i], ["Eletrodo", /eletrodo/i]], habs: ["0807", "0810", "0801", "0802"],  short: "Ritmo", label: "Marcapasso, CDI e ablação", proc: "procedimentos de ritmo", device: "marcapasso, CDI e cateter de ablação", sci: "arritmias e dispositivos implantáveis", talk: /marca.?passo|\bcdi\b|desfibrilador|abla[cç][aã]o|ressincroniza|fibrila[cç][aã]o atrial|arritm/i },
    { id: "ic", trade: "suporte circulatório · balão intra-aórtico", prices: [["Balão intra-aórtico", /bal[aã]o/i], ["Assistência ventricular / ECMO", /assist|ecmo|oxigena/i]], habs: ["0801", "0802", "0803"], short: "Insuficiência cardíaca", label: "Insuficiência cardíaca e suporte circulatório", proc: "internações e procedimentos de insuficiência cardíaca", device: "suporte circulatório", sci: "insuficiência cardíaca e suporte circulatório", talk: /insufici[eê]ncia card[ií]aca|choque cardiog|assist[eê]ncia ventricular|\becmo\b|bal[aã]o intra.?a[oó]rtico|miocardiopat|cardiomiopat|transplante card/i },
    { id: "congenitas", trade: "cirurgia congênita · oclusores", prices: [["Oclusor", /oclus/i]], habs: ["0801", "0802", "0803"], short: "Congênitas", label: "Cardiopatias congênitas", proc: "procedimentos de cardiopatia congênita", device: "oclusor e material congênito", sci: "cardiopatias congênitas", talk: /cong[eê]nit|cardiologia pedi[aá]tric|\bcia\b|\bciv\b|canal arterial|fallot/i },
    { id: "diag_cardio", trade: "cateterismo · eco · imagem", prices: [["Cateter diagnóstico", /cateter/i], ["Introdutor", /introdutor/i]], habs: ["0801", "0802"], short: "Diagnóstico e imagem", label: "Cateterismo e imagem cardiovascular", proc: "exames cardiológicos", device: "cateter diagnóstico e introdutor", sci: "diagnóstico e imagem cardiovascular", talk: /ecocardiogra|cintilografia|resson[aâ]ncia card|tomografia card|angiotomografia coron|cateterismo|cineangio|imagem card|holter|ergom[eé]tric|teste de esfor/i },
  ],
  urologia: [
    { id: "litiase", trade: "ureteroscopia · nefrolitotripsia · LECO", prices: [["Fibra laser", /holmium|fibra|laser/i], ["Cateter duplo J", /duplo.?j/i], ["Cesta extratora", /cesta/i], ["Ureteroscópio", /ureterosc/i]], habs: [],  short: "Litíase", label: "Cálculo urinário e endourologia", proc: "procedimentos de cálculo urinário", device: "material de endourologia", sci: "litíase e endourologia", talk: /c[aá]lculo|lit[ií]ase|litotri|ureteroscop|nefrolito|endourolog/i },
    { id: "prostata", trade: "RTU · enucleação a laser", prices: [["Alça de ressecção", /al[cç]a/i], ["Ressectoscópio", /ressectosc/i], ["Laser", /laser/i]], habs: [],  short: "Próstata", label: "Próstata (HPB e câncer)", proc: "procedimentos de próstata", device: "material para ressecção prostática", sci: "cirurgia da próstata", talk: /pr[oó]stat|\bhpb\b|\brtu\b|enuclea/i },
    { id: "uroonco", trade: "uro-oncologia cirúrgica", prices: [["Alça de ressecção", /al[cç]a/i], ["Ressectoscópio", /ressectosc/i]], habs: [], short: "Uro-oncologia", label: "Uro-oncologia (bexiga, rim, testículo)", proc: "cirurgias uro-oncológicas", device: "material de uro-oncologia", sci: "uro-oncologia", talk: /c[aâ]ncer|tumor|neoplasia|oncol|carcinoma|cistectomia|nefrectomia/i },
    { id: "incontinencia", trade: "sling · esfíncter artificial", prices: [["Sling", /sling/i], ["Esfíncter artificial", /esf[ií]ncter/i], ["Tela", /tela/i]], habs: [], short: "Incontinência", label: "Incontinência e assoalho pélvico", proc: "cirurgias de incontinência", device: "sling e esfíncter artificial", sci: "incontinência urinária e assoalho pélvico", talk: /incontin[eê]ncia|\bsling|esf[ií]ncter|bexiga hiperativa|bexiga neurog|assoalho p[eé]lvico|uroginecolog|prolapso|urodin[aâ]mica/i },
    { id: "andrologia", trade: "prótese peniana · microcirurgia", prices: [["Prótese peniana", /pr[oó]tese/i]], habs: [], short: "Andrologia", label: "Andrologia e saúde masculina", proc: "procedimentos de andrologia", device: "prótese peniana", sci: "andrologia", talk: /androlog|disfun[cç][aã]o er[eé]til|pr[oó]tese peniana|varicocele|vasectomia|infertilidade masculina|peyronie|hipogonadismo|sa[uú]de do homem/i },
    { id: "reconstrucao", trade: "uretroplastia · pieloplastia", habs: [], short: "Reconstrução", label: "Uretra e reconstrução urológica", proc: "cirurgias reconstrutivas urológicas", device: "material de reconstrução urológica", sci: "reconstrução urológica", talk: /uretroplastia|estenose (de )?uretra|estenose uretral|reconstru[cç][aã]o urol|pieloplastia/i },
  ],
  ortopedia: [
    { id: "quadril", trade: "artroplastia de quadril", prices: [["Haste femoral", /haste/i], ["Componente acetabular", /acet[aá]bul/i], ["Cabeça femoral", /cabe[cç]a/i], ["Prótese total", /pr[oó]tese/i]], habs: ["2501", "2502", "2514"],  short: "Quadril", label: "Prótese de quadril", proc: "artroplastias de quadril", device: "prótese de quadril", sci: "artroplastia de quadril", talk: /quadril|acet[aá]bul|artroplastia total do quadril/i },
    { id: "joelho", trade: "artroplastia de joelho", prices: [["Componente tibial", /tibial/i], ["Componente femoral", /femoral/i], ["Prótese total", /pr[oó]tese/i]], habs: ["2501", "2502", "2515"],  short: "Joelho", label: "Prótese de joelho", proc: "artroplastias de joelho", device: "prótese de joelho", sci: "artroplastia de joelho", talk: /joelho|artroplastia total do joelho|\batj\b/i },
    { id: "coluna", trade: "artrodese · parafuso pedicular", prices: [["Parafuso pedicular", /pedicular|parafuso/i], ["Cage intersomático", /cage|intersom/i], ["Placa cervical", /placa/i]], habs: ["2501", "2502", "2503", "2511", "1604"],  short: "Coluna", label: "Coluna (artrodese e descompressão)", proc: "cirurgias de coluna", device: "implante de coluna", sci: "cirurgia de coluna", talk: /coluna|lombar|cervical|artrodese|discectomia|vertebr/i },
    { id: "trauma_orto", trade: "osteossíntese · placa · haste", prices: [["Placa bloqueada", /placa/i], ["Haste intramedular", /haste/i], ["Parafuso", /parafuso/i], ["Fixador externo", /fixador/i]], habs: ["2501", "2502"], short: "Trauma", label: "Trauma ortopédico e fraturas", proc: "cirurgias de fratura", device: "implante de osteossíntese", sci: "trauma ortopédico", talk: /fratura|trauma|osteoss[ií]ntese|politrauma|pseudartrose|fixador externo/i },
    { id: "ombro", trade: "artroplastia de ombro · manguito", prices: [["Prótese de ombro", /pr[oó]tese/i], ["Âncora", /[aâ]ncora/i]], habs: ["2501", "2502"], short: "Ombro", label: "Ombro (artroplastia e manguito)", proc: "cirurgias de ombro", device: "prótese de ombro e âncora", sci: "cirurgia do ombro", talk: /ombro|manguito|escapul|umeral/i },
    { id: "esporte", trade: "ligamentos · menisco · artroscopia", prices: [["Parafuso de interferência", /interfer/i], ["Âncora", /[aâ]ncora/i]], habs: ["2501", "2502"], short: "Esporte e artroscopia", label: "Ligamentos, menisco e artroscopia", proc: "cirurgias de ligamento e menisco", device: "fixação ligamentar", sci: "medicina esportiva e artroscopia", talk: /ligamento|\blca\b|\blcp\b|menisco|artroscop|esportiv|cartilagem/i },
    { id: "pe", trade: "hálux · deformidades do pé", habs: ["2501", "2502"], short: "Pé e tornozelo", label: "Pé e tornozelo (deformidades)", proc: "cirurgias de pé", device: "implante de pé e tornozelo", sci: "cirurgia do pé e tornozelo", talk: /\bp[eé] (torto|plano|cavo)|tornozelo|h[aá]lux|joanete|calc[aâ]neo|antep[eé]/i },
  ],
};
/**
 * Termos que a leitura de 5.371 títulos de aula mostrou que faltavam (Guardião, 23/12/2026): "endolaser" não contava como varizes, "DAC" não contava como coronária.
 * Só ampliam o que é aula do tema; códigos do SUS, editais e ciência não mudam.
 */
const FALTAVA: Record<string, string> = {
  aorta: "(arco|doen[cç]as?|s[ií]ndromes?|patologias?|anatomia|dissec\\S*|aneurisma\\S*|[uú]lcera) a[oó]rtic",
  dap: "aterectom|infra.?patelar|femoral superficial|\\bclti\\b|arterializa[cç]|angiossoma",
  feridas: "osteomielite|salvamento (do |de )?(membro|p[eé])|hiperb[aá]ric",
  varizes: "endolaser|telangiect|perfurante|cianoacrilato|microvaso|\\bceap\\b|refluxo (venoso|d[ae] safena|p[eé]lvic|gonadal)",
  trombose: "\\btev\\b|anticoagul|tromb[oó]lise",
  venoso: "il[ií]aco.?cava|(oclus|obstru|reconstru|recanaliza|s[ií]ndrome)\\S* .{0,24}veia cava",
  acesso: "f[ií]stulas arterio|\\bavf\\b|matura[cç][aã]o|salvamento de f[ií]stula",
  carotidas: "carot[ií]d", diag_vasc: "ultrassonogr|ecografia|ecogr[aá]fic", trauma_vasc: "trauma .{0,20}(art[eé]ri|vascular|venos)",
  ic: "\\bic\\b|\\bicfe|fra[cç][aã]o de eje[cç][aã]o|transplante card", coronaria: "\\bdac\\b|\\biam\\b|\\bsca\\b|\\bangina|cardiopatia isqu|isquemia mioc",
  ritmo: "arritm|taquicard|bradicard|\\bfa\\b|flutter|eletrofisiol|s[ií]ncope|morte s[uú]bita", valvas: "tric[uú]spide|mitraclip|endocardite",
  diag_cardio: "(exame|m[eé]todo)s? de imagem|resson[aâ]ncia|tomografia|medicina nuclear|\\bstrain\\b|\\bpet\\b",
  litiase: "\\bleco\\b|duplo.?j|miniperc|\\becirs\\b", incontinencia: "mic[cç]ional|neuromodula|bexiga dolorosa",
  reconstrucao: "estenoses? (d[ae] )?(anastomose )?uretr|reconstru[cç]\\S* (d[ae] )?uretra|urologia reconstrutiva|cirurgias? .{0,14}reconstrutiva|uretra (bulbar|posterior|anterior|peniana)",
  joelho: "\\btka\\b|\\bknee\\b|patelar", ombro: "glenoid|\\bshoulder", coluna: "escoliose|cifose|\\bspine\\b", trauma_orto: "masquelet", pe: "aquiles|charcot",
};
for (const l of Object.values(FAMILIES)) for (const f of l || []) if (FALTAVA[f.id]) f.talk = new RegExp(`${f.talk.source}|${FALTAVA[f.id]}`, "i");


/** Ids das famílias que compõem a seleção (uma família = ela mesma). */
export const famIds = (f?: Family | null) => (f ? f.members || [f.id] : []);
/**
 * Visão consolidada (arquivo mãe, pp. 48–50): várias linhas marcadas viram UMA seleção. Contagem distinta: hospital,
 * edital, aula, artigo e estudo entram uma vez só, mesmo que pertençam a duas linhas (um código SIGTAP é de uma linha só).
 */
const ADJ: Partial<Record<Area, string>> = { vascular: "vasculares", cardiologia: "cardiológicos", urologia: "urológicos", ortopedia: "ortopédicos" };
export function combineFams(area: Area, list: Family[]): Family | undefined {
  if (list.length <= 1) return list[0];
  const all = FAMILIES[area] || [];
  const isAll = list.length === all.length;
  const names = list.map((f) => f.short);
  // "short" entra no meio das frases ("palestras sobre …", "têm … na programação"): nome genérico, sem sugerir "todas ao mesmo tempo"
  const short = isAll ? "Linhas da área" : "Suas linhas";
  const label = isAll ? "Todas as linhas da área" : list.length <= 3 ? names.join(" · ") : `${names.slice(0, 2).join(" · ")} e mais ${list.length - 2}`;
  return {
    id: list.map((f) => f.id).sort().join("+"), members: list.map((f) => f.id), short, label,
    trade: isAll ? undefined : list.map((f) => f.short).join(" · "),
    proc: isAll ? `procedimentos ${ADJ[area] || "da área"}` : "procedimentos das suas linhas", device: isAll ? `dispositivos ${ADJ[area] || "da área"}` : "dispositivos das suas linhas", sci: isAll ? "as linhas da área" : "as suas linhas",
    talk: new RegExp(list.map((f) => `(?:${f.talk.source})`).join("|"), "i"),
    prices: list.flatMap((f) => f.prices || []), habs: [...new Set(list.flatMap((f) => f.habs || []))],
  };
}

/**
 * A palestra é desta família? Vale o título da palestra; o tema da sessão só decide quando o título não fala de
 * nenhuma família da área (ex.: "Complicações tardias" numa sessão de aneurisma). Uma palestra sobre claudicação
 * numa sessão "Aortoilíaca" conta para doença arterial periférica, não para aorta.
 */
const sib = (id: string) => Object.values(FAMILIES).flat().find((f) => f?.id === id);
const LINHA_AULA = new Map<string, boolean>();
export function talkOf(fam: Family | undefined, talk: string | null | undefined, session?: string | null): boolean {
  if (!fam) return false;
  const k = `${famIds(fam).join(",")}\u0001${talk || ""}\u0001${session || ""}`; let r = LINHA_AULA.get(k); if (r === undefined) { r = talkOf0(fam, talk, session); if (LINHA_AULA.size > 300000) LINHA_AULA.clear(); LINHA_AULA.set(k, r); } return r;
}
function talkOf0(fam: Family, talk: string | null | undefined, session?: string | null): boolean {
  const t = talk || "", mine = famIds(fam);
  // balão farmacológico em sessão de diálise é acesso vascular, não arterial periférica
  if (mine.includes("dap") && /bal[aã]o farmacol/i.test(t) && !/arter|\bda(o)?p\b|popl|femor|patelar/i.test(t) && /nefro|acesso vascular|f[ií]stula|hemodi/i.test(session || "")) return mine.includes("acesso");
  // ponte de artéria com veia safena é cirurgia arterial, não tratamento de varizes
  if (mine.includes("varizes") && /safena/i.test(t) && /revasculariza|by-?pass|ponte|obstru[çc][ãa]o arterial|enxerto/i.test(t) && !/varizes|venosa cr[ôo]nica/i.test(t)) return mine.some((m) => m !== "varizes" && !!sib(m)?.talk.test(t));
  if (fam.talk.test(t)) return true;
  const sibs = Object.values(FAMILIES).find((l) => l?.some((f) => mine.includes(f.id))) || [];
  if (sibs.some((f) => !mine.includes(f.id) && f.talk.test(t))) return false;
  return !!session && fam.talk.test(session);
}

/**
 * Peneira de itens de edital (regra única, a mesma do motor M05): "endovenosa" já trouxe soro, scalp e água para injeção
 * como se fossem material de varizes; prótese externa de amputação não é artroplastia; desfibrilador de parede não é CDI.
 */
const RX = { nunca: new RegExp(ITENS.nunca), salvo: new RegExp(ITENS.salvo), todas: new RegExp(ITENS.todas) };
const RXF: Record<string, { fora?: RegExp; tem?: RegExp }> = Object.fromEntries(Object.entries(ITENS.linha as Record<string, { fora?: string; tem?: string }>).map(([k, v]) => [k, { fora: v.fora ? new RegExp(v.fora) : undefined, tem: v.tem ? new RegExp(v.tem) : undefined }]));
export function itemOk(fam: string, desc?: string | null): boolean {
  const d = (desc || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim()
    .replace(/^((BR ?\d+|CATMAT \d+|CODIGO GHC: ?\d+|ESPECIFICACAO:|ITEM \d*|COTA \w+|[\d.\-–:() /])+)/, "");
  const h = d.slice(0, 90), f = RXF[fam];
  if (RX.nunca.test(h) || f?.fora?.test(h) || (fam === "aorta" && /^\W*(ESPIRAL|MOLA) NEUROVASC/.test(h))) return false; // espiral neurovascular é de embolização, não de aorta
  if (RX.salvo.test(d)) return true;
  return !RX.todas.test(h) && (!f?.tem || f.tem.test(d));
}
export { daTela } from "@/lib/intel/daTela";
/** O PNCP publica em horário de Brasília sem dizer o fuso, e o banco guarda como UTC: devolve o fuso certo
 *  (sem isso, prazo e data de resultado à meia-noite apareciam um dia antes). Data sem hora fica ao meio-dia. */
export const brt = (v?: string | null): string | null => (!v ? null : /T00:00/.test(v) || v.length === 10 ? `${v.slice(0, 10)}T12:00:00-03:00` : `${v.slice(0, 19)}-03:00`);
/** Deixa no edital só o que é da linha; sem nenhum item da linha, o edital não existe para a Lonora. */
/** aspas e travessões que o portal grava em código de Windows aparecem como quadradinho */
const aspas = (s: string) => (s || "").replace(/[\u0091\u0092]/g, "'").replace(/[\u0093\u0094]/g, "\"").replace(/[\u0096\u0097]/g, "-").replace(/[\u0080-\u009f]/g, " ");
export function cleanBuy(b: Purchase): Purchase | null {
  const f = b.id.split(":")[0];
  const items = (b.items || []).filter((i) => itemOk(f, i.descricao) && daTela(f, i.descricao)).map((i) => ({ ...i, descricao: aspas(i.descricao), f }));
  if ((b.items || []).length && !items.length) return null;
  if (/\bagua e esgoto|saneamento|motobomba|materiais? eletricos?\b/i.test(`${b.orgao_name} ${b.title}`.normalize("NFD").replace(/[\u0300-\u036f]/g, ""))) return null; // "cabo de conexão" de painel elétrico não é de cateter
  // lance simbólico (centavos, R$ 1) não é preço de dispositivo
  const prices = (b.prices || []).filter((p) => precoOk(p.unit) && itemOk(f, p.descricao) && daTela(f, p.descricao)).map((p) => ({ ...p, f }));
  return { ...b, items, prices: prices.length ? prices : null, published_at: brt(b.published_at), opens_at: brt(b.opens_at), closes_at: brt(b.closes_at), result_at: brt(b.result_at), valid_until: brt(b.valid_until) };
}
/** O mesmo edital em duas linhas = um edital só, com os itens das duas (cada item lembra a sua linha). */
function mergeBuys(l: Purchase[]): Purchase[] {
  const m = new Map<string, Purchase>();
  for (const b of l) {
    const k = b.id.split(":").slice(1).join(":") || b.id, o = m.get(k);
    if (!o) { m.set(k, b); continue; }
    const seen = new Set((o.items || []).map((i: any) => i.n)); const ps = new Set((o.prices || []).map((p) => `${p.n}|${p.unit}|${p.at}`));
    m.set(k, { ...o, items: [...(o.items || []), ...(b.items || []).filter((i: any) => !seen.has(i.n))], prices: [...(o.prices || []), ...(b.prices || []).filter((p) => !ps.has(`${p.n}|${p.unit}|${p.at}`))] });
  }
  return [...m.values()].map((b) => ({ ...b, prices: b.prices?.length ? b.prices : null }));
}

export type HospRow = { cnes: string; uf: string | null; munic: string | null; q12: number; qprev: number; v12: number; endo12: number; open12: number; last_comp: string; ref_comp: string };
export type Est = { cnes: string; name: string | null; legal_name: string | null; cnpj: string | null; owner_cnpj: string | null; uf: string | null; city: string | null; kind: string | null; management: string | null; raw?: { lat?: number | null; lng?: number | null; bairro?: string | null } | null };
export type MonthRow = { comp: string; uf: string | null; rule: string; qty: number; value: number };
export type Proc = { code: string; name: string; include: boolean; rule: string | null; competence: string | null };
export type PriceRow = { n?: number; unit: number; qty?: number | null; at?: string | null; descricao?: string; unidade?: string; /** linha do item */ f?: string };
export type Purchase = { updated_at?: string | null; prices?: PriceRow[] | null; result_at?: string | null; valid_until?: string | null; id: string; orgao_cnpj: string | null; orgao_name: string | null; unit_name: string | null; uf: string | null; city: string | null; title: string | null; modality: string | null; status: string | null; value_est: number | null; published_at: string | null; opens_at: string | null; closes_at: string | null; url: string | null; items: { n?: number; descricao: string; qtd?: number; unidade?: string; valor_unit_est?: number; valor_total_est?: number; situacao?: string }[] | null };
/** mudança material de um edital, gravada pelo banco quando o robô relê (lo_purchase_changes, desde 1/1/2027) */
export type PurchaseChange = { id: number; purchase_id: string; kind: string; item_n: number | null; antes: string | null; depois: string | null; detected_at: string };
export type Work = { id: string; doi: string | null; pmid: string | null; title: string | null; year: number | null; venue: string | null; type: string | null; cited_by: number | null; institutions: { name: string; ror?: string }[] | null; authors: { name: string; br?: boolean; inst?: string[] }[] | null; url: string | null };
export type Capacity = { cnes: string; comp: string; habs: { c: string; d: string }[]; equip: Record<string, { n: number; sus: number; d: string }>; beds: { total?: number; sus?: number; uti?: number; by?: Record<string, number> } };
export type StaffCount = { cnes: string; cbo: string; n: number; n_sus: number; speakers: number };
export type StaffPeople = { uf: string; n: number; n_sus: number; hosp: number };
export type StaffHosp = { cnes: string; n: number; n_sus: number; speakers: number };
export type StaffLink = { cnes: string; person_id: string; name: string; cbo_name: string };
export type Trial = { id: string; nct: string; title: string; phase: string | null; status: string | null; start_date: string | null; completion_date: string | null; conditions: string[] | null; sites: { facility?: string; city?: string; state?: string }[] | null; url: string | null };
export type MotorRun = { id: number; motor: string; started_at: string; finished_at: string | null; status: string; accepted: number; rejected: number; notes: any };
export type Quar = { id: number; motor: string; ref: string | null; reason: string; at: string };
export type Hospital = HospRow & { name: string; city: string | null; est?: Est; growth: number | null };

export type SignalRow = { id: string; sig: string; tone: string; k: string | null; k_prev: string | null; kl: string | null; title: string; body: string | null; chips: any; go: any; uf: string | null; cnes: string | null; w: number; status: string; first_seen: string; last_seen: string };
export type Digest = { id: string; edition: number; week_start: string; stats: any; items: any; created_at: string };
export type PulseRow = { day: string; stats: any };
export type LoRaw = { /** hospitais, produção e quem dá aula já chegaram: basta para Congressos */ nucleo?: boolean; signals: SignalRow[]; digests: Digest[]; pulse: PulseRow[]; ready: boolean; error?: string; hosp: HospRow[]; est: Est[]; month: MonthRow[]; procs: Proc[]; buys: Purchase[]; chg?: PurchaseChange[]; works: Work[]; runs: MotorRun[]; quar: Quar[]; cap: Capacity[]; staff: StaffCount[]; people: StaffPeople[]; staffH: StaffHosp[]; links: StaffLink[]; trials: Trial[]; ans?: AnsRow[]; ansFiles?: string[]; multi?: boolean; /** todas as bases chegaram (o núcleo SUS chega antes) */ done?: boolean; /** bases que não responderam: a tela avisa, nunca mostra zero */ miss?: string[] };
export type AnsRow = { uf: string; comp: string; rule: string; events: number; value: number };
const EMPTY: LoRaw = { signals: [], digests: [], pulse: [], ready: false, hosp: [], est: [], month: [], procs: [], buys: [], works: [], runs: [], quar: [], cap: [], staff: [], people: [], staffH: [], links: [], trials: [] };

/** Nome oficial vindo TODO EM MAIÚSCULAS (PNCP) → grafia de nome próprio, com acentos comuns e siglas preservadas. */
const ACC: Record<string, string> = { SAUDE: "Saúde", EXERCITO: "Exército", TRANSITO: "Trânsito", CARDIACO: "Cardíaco", MUNICIPIO: "Município", MUNICIPAL: "Municipal", FUNDACAO: "Fundação", SERVICOS: "Serviços", CONCEICAO: "Conceição", UNIVERSITARIO: "Universitário", UNIVERSITARIA: "Universitária", CLINICAS: "Clínicas", GESTAO: "Gestão", URGENCIA: "Urgência", EMERGENCIA: "Emergência", SAO: "São", JOAO: "João", JOSE: "José", MARIO: "Mário", CEARA: "Ceará", PARANA: "Paraná", PIAUI: "Piauí", GOIAS: "Goiás", AMAPA: "Amapá", MARANHAO: "Maranhão", RONDONIA: "Rondônia", PARAIBA: "Paraíba", PUBLICA: "Pública", PUBLICO: "Público", ASSISTENCIA: "Assistência", ADMINISTRACAO: "Administração", ESTADUAL: "Estadual", HOSPITALAR: "Hospitalar", CARDIOLOGIA: "Cardiologia", ORTOPEDIA: "Ortopedia", TRAUMATOLOGIA: "Traumatologia", ONCOLOGIA: "Oncologia", REGIAO: "Região", SECRETARIA: "Secretaria", ASSOCIACAO: "Associação", MISERICORDIA: "Misericórdia", BENEFICENCIA: "Beneficência", BENEFICENTE: "Beneficente", INSTITUICAO: "Instituição", CONSORCIO: "Consórcio", INTERMUNICIPAL: "Intermunicipal", MEDICO: "Médico", MEDICA: "Médica", MEDICINA: "Medicina", CIRURGICO: "Cirúrgico", BELEM: "Belém", MACEIO: "Maceió", GOIANIA: "Goiânia", VITORIA: "Vitória", BRASILIA: "Brasília", FLORIANOPOLIS: "Florianópolis", CUIABA: "Cuiabá", JOINVILLE: "Joinville", LONDRINA: "Londrina", MARINGA: "Maringá", RIBEIRAO: "Ribeirão", PETROPOLIS: "Petrópolis", NITEROI: "Niterói", UBERLANDIA: "Uberlândia", TECNOLOGIA: "Tecnologia", CIENCIAS: "Ciências", ACADEMICO: "Acadêmico", CRITICO: "Crítico" };
const SMALL = new Set(["DE", "DA", "DO", "DAS", "DOS", "E", "EM", "NA", "NO", "PARA", "A", "O", "AS", "OS"]);
const KEEP = new Set(["SUS", "EBSERH", "FMS", "HC", "SA", "S/A", "LTDA", "ME", "EPP", "UF", "HU", "HCPA", "INCOR", "INCA", "UNICAMP", "USP", "UNIFESP", "UFPE", "UFMG", "UFRJ", "UFPR", "UFRGS", "UFSC", "UFBA", "UFC", "UNB", "PB", "PE", "RN", "RS", "SC", "SP", "RJ", "MG", "ES", "BA", "CE", "PI", "MA", "PA", "AM", "AC", "RO", "RR", "AP", "TO", "GO", "MT", "MS", "DF", "AL", "SE", "PR", "II", "III", "IV", "FHEMIG", "HEMOPE", "IMIP", "GHC", "FUNPEC", "IAMSPE", "HSPE", "HCFMUSP", "HCFMRP"]);
/** sigla escrita como palavra ("Hospital Bp", "Hcb"): palavra só de consoantes volta a maiúsculas */
export const siglas = (t: any) => typeof t === "string" ? t.replace(/(?<![A-Za-zÀ-ú])[B-DF-HJ-NP-TV-XZ][b-df-hj-np-tv-xz]{1,4}(?![A-Za-zÀ-ú.])/g, (w) => (/^(Dr|Dra|Sr|Sra|Jr|St|Ltd|Ltda|Prof|Pr|Ctr)$/.test(w) ? w : w.toUpperCase())) : t;
/** nome de hospital como as pessoas falam: sem prefixo de secretaria, sem sigla repetida, sem a cidade colada no fim */
export function nomeHosp(n?: string | null, city?: string | null): string {
  let t = String(siglas(n) || "").trim(); if (!t) return "";
  t = t.replace(/^(SMS|SMSA|SES|SESA)\s+(?:(?:AC|AL|AM|AP|BA|CE|DF|ES|GO|MA|MG|MS|MT|PA|PB|PE|PI|PR|RJ|RN|RO|RR|RS|SC|SE|SP|TO)\s+)?(?=\S)/i, "").replace(/^MS\s+(?:[A-Z]{2,5}\s+)?(?=Instituto|Hospital)/i, "").replace(/^Iecac\s+(?=Instituto)/i, "").replace(/^(?!HC )[A-Z]{2,6}\s+(?=Hospital|Instituto|Santa Casa)/, "")
    .replace(/^HC da FMUSP Hospital das Cl[íi]nicas.*$/i, "Hospital das Clínicas da FMUSP").replace(/^HC da FMUSP Instituto do Cora[çc][ãa]o.*$/i, "InCor, Instituto do Coração da FMUSP").replace(/^HC da FMUSP\s+/i, "Hospital das Clínicas da FMUSP, ")
    .replace(/\bInstituto Est Diabet\b( e)?/g, "Instituto Estadual de Diabetes e").replace(/\bServ Pub\b/g, "Servidor Público").replace(/\bGov(?=\s+[A-Z])/g, "Governador").replace(/\bMun\b\.?/g, "Municipal").replace(/\bInstituto Est de\b/g, "Instituto Estadual de").replace(/\bHospital Est\b/g, "Hospital Estadual").replace(/\bdo Est de\b/g, "do Estado de").replace(/\bUniv Fed\b/g, "Universidade Federal").replace(/\bTransp\b/g, "Transplantes").replace(/\s+Ap\s?\d+$/i, "").replace(/\s+S\/?A$/, "").replace(/\s+Idpc\b/, "").replace(/^(Procape|Imip|Hemope|Incor|Inca|Hupe|Hugol)$/i, (x) => x.toUpperCase()).replace(/(\s)(X{1,3}(?:i[xv]|v?i{0,3})|i[xv]|vi{0,3}|i{2,3})(?=\s|$)/gi, (_, e, x) => e + x.toUpperCase()).replace(/\bHcfmrp(usp)?\b/, (x) => x.toUpperCase());
  const c = (city || "").trim();
  if (c && t.length > c.length + 9 && t.toLowerCase().endsWith(" " + c.toLowerCase()) && !/\b(de|da|do|das|dos|e|santa casa|hospital)$/i.test(t.slice(0, -c.length).trim())) t = t.slice(0, -c.length).trim();
  // sigla do próprio nome repetida no fim: "Hospital Universitário Getúlio Vargas Hugv"
  { const w = t.split(/\s+/), f = w[w.length - 1], ini = w.slice(0, -1).filter((x) => !SMALL.has(x.toUpperCase())).map((x) => x.normalize("NFD")[0].toLowerCase()).join(""); if (w.length >= 4 && /^[A-Za-z]{3,6}$/.test(f) && f[0].toLowerCase() === ini[0]) { let i = 0; for (const c of f.toLowerCase()) { i = ini.indexOf(c, i) + 1; if (!i) break; } if (i) t = w.slice(0, -1).join(" "); } }
  t = acentos(t).replace(/(\S.*\S)\s+\((?:mantenedora|filial|matriz)\)$/i, "$1");
  return t || String(n);
}
/** "Secretaria -PB Saúde" → "Secretaria - PB Saúde"; "Fundo Municipal de Saúde - FMS" → sem a sigla, que só repete as iniciais */
const arruma = (t: string) => { const x = t.replace(/\b[A-Z](?: [A-Z]){1,4}\b/g, (m) => m.replace(/ /g, "")).replace(/(?<=\S )(Ao|Aos|De|Da|Do|Das|Dos|E|Em|Para)(?= )/g, (m) => m.toLowerCase()).replace(/\s+-(?=\S)/g, " - ").replace(/\s{2,}/g, " ").trim(), m = x.match(/^(.{12,}?)\s+-\s+([A-Za-z]{3,8})$/); if (!m) return x; const ini = m[1].split(/\s+/).filter((w) => w.length > 2).map((w) => w.normalize("NFD")[0].toLowerCase()).join(""); let i = 0; for (const c of m[2].toLowerCase()) { i = ini.indexOf(c, i) + 1; if (!i) return m[2].length > 5 && /^[A-Z][a-z]+$/.test(m[2]) ? m[1] : x; } return m[2].length < 5 ? m[1] : x; };
export function niceName(s?: string | null): string {
  const t = String(s || "").trim();
  if (!t || /[a-zà-ú]/.test(t)) return arruma(acentos(t)); // já vem com minúsculas: respeita a grafia da fonte e só repõe acento
  const parts = t.split(/(\s+|-|\/)/);
  return parts.map((w, i) => {
    const core = w.replace(/[^A-ZÀ-Ú0-9.]/g, ""), word = core.replace(/\./g, "");
    if (!/[A-ZÀ-Ú]/.test(word)) return w;
    const fix = (x: string) => w.replace(core, x);
    if (KEEP.has(word) || (parts[i - 1] === "/" && word.length <= 2)) return w; // siglas e "S/A"
    if (i > 0 && SMALL.has(word)) return fix(core.toLowerCase());
    if (ACC[word]) return fix(ACC[word]);
    return fix(core.charAt(0) + core.slice(1).toLowerCase());
  }).join("").replace(/^[\s\S]*$/, (x) => arruma(acentos(x)));
}

/** Carga das bases da família (navegador ou motor de sinais em Node). */
export async function loadLonoraRaw(area: Area, fam: Family, onCore?: (core: LoRaw) => void, onStep?: (base: string, n: number) => void): Promise<LoRaw> {
  const ids = famIds(fam), multi = ids.length > 1;
  const f = (q: any) => (multi ? q.in("family", ids) /* AUDIT-OK: até 15 linhas da área */ : q.eq("family", fam.id));
  const cbos = Object.keys(AREA_CBO[area] || {});
  const since = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  const memP = multi ? Promise.resolve([[] as SignalRow[], [] as Digest[], [] as PulseRow[]] as const) : Promise.all([
    readAll<SignalRow>("lo_signals", "id,sig,tone,k,k_prev,kl,title,body,chips,go,uf,cnes,w,status,first_seen,last_seen", (q: any) => q.eq("family", fam.id).eq("status", "ativo")).catch(() => [] as SignalRow[]),
    readAll<Digest>("lo_digests", "id,edition,week_start,stats,items,created_at", (q: any) => q.eq("family", fam.id).order("week_start", { ascending: false })).catch(() => [] as Digest[]),
    readAll<PulseRow>("lo_pulse", "day,stats", (q: any) => q.eq("family", fam.id).gte("day", since).order("day")).catch(() => [] as PulseRow[]),
  ]);
  // bases secundárias: tentam 3 vezes; se ainda assim falharem, o nome da base vai para `miss` e a tela diz que ela não
  // respondeu — base sem resposta NUNCA vira "zero"
  const miss: string[] = [];
  const soft = async <T,>(p: () => PromiseLike<T[]>, name = ""): Promise<T[]> => {
    for (let i = 0; i < 3; i++) {
      try { const r = await p(); if (name) onStep?.(name, r.length); return r; }
      catch { if (i < 2) await new Promise((r) => setTimeout(r, 900 * (i + 1))); }
    }
    if (name) { miss.push(name); onStep?.(name, -1); }
    return [];
  };
  const step = <T,>(name: string, p: Promise<T[]>) => p.then((r) => { onStep?.(name, r.length); return r; });
  const redeP = Promise.all([
    cbos.length ? soft(() => readAll<StaffLink>("lo_staff", "cnes,person_id,name,cbo_name", (q: any) => q.in("cbo", cbos).not("person_id", "is", null).eq("opt_out", false)), "Vínculos") /* AUDIT-OK: até 4 CBOs */ : Promise.resolve([] as StaffLink[]),
    soft(() => readAll<Est>("lo_r_est_linked", "cnes,name,legal_name,cnpj,owner_cnpj,uf,city,kind,management,raw", (q: any) => q.eq("area", area))),
    // leituras dos motores; a lista de arquivos (pesada) só interessa na última leitura da produção do SUS, que diz quais meses estão completos
    // leituras dos motores em dois pedidos: a tabela é pequena (centenas de linhas), então vem inteira sem as notas, e as notas só da produção do SUS.
    // Das linhas, ficam as 80 mais recentes e as 4 últimas de cada base (auditoria 28/12: a produção do SUS estava na posição 155). Antes eram 9 pedidos por acesso.
    soft(() => Promise.all([
      readAll<MotorRun>("lo_motor_runs", "id,motor,started_at,finished_at,status,accepted,rejected"),
      supa().from("lo_motor_runs").select("id,notes").like("motor", "M02 %").order("id", { ascending: false }).limit(6),
    ]).then(([todas, n]) => { if (n.error) throw n.error; const nt = new Map(((n.data as any[]) || []).map((y) => [y.id, y.notes]));
      const ord = [...todas].sort((a, b) => b.id - a.id), fica = new Set(ord.slice(0, 80).map((y) => y.id));
      for (const m of ["M02 ", "M04 ", "M05 ", "M06 ", "M09 ", "M10 ", "M16 "]) ord.filter((y) => (y.motor || "").startsWith(m)).slice(0, 4).forEach((y) => fica.add(y.id));
      return ord.filter((y) => fica.has(y.id)).map((y) => ({ ...y, notes: nt.get(y.id) ?? null })); })),
  ]);
  // a segunda leva só sai depois do núcleo (31/12/2026: as duas juntas dobravam os pedidos por acesso e o banco parou de responder)
  const faseB = () => Promise.all([
    soft(() => readAll<Purchase>("lo_purchases", "id,orgao_cnpj,orgao_name,unit_name,uf,city,title,modality,status,value_est,published_at,opens_at,closes_at,url,items,prices,result_at,valid_until,updated_at", f), "Compras públicas"),
    // histórico dos editais: só os últimos 60 dias (o que uma visita precisa); sem nome, para não virar aviso de base fora do ar
    soft(() => readAll<PurchaseChange>("lo_purchase_changes", "id,purchase_id,kind,item_n,antes,depois,detected_at", (q: any) => f(q).gte("detected_at", new Date(Date.now() - 60 * 864e5).toISOString()))),
    soft(() => readAll<Work>("lo_works", "id,doi,pmid,title,year,venue,type,cited_by,url", f) /* autores e instituições (o mais pesado) só na tela que mostra: useObras */.then((l) => l.filter((w) => obraDaLinha(String(w.id).split(":")[0], w.title))), "Ciência"),
    soft(() => supa().from("lo_quarantine").select("id,motor,ref,reason,at").order("id", { ascending: false }).limit(300).then((x) => (x.data as Quar[]) || [])),
    soft(() => readAll<Capacity>("lo_r_capacity", "cnes,comp,habs,equip,beds"), "Capacidade"),
    cbos.length ? soft(() => readAll<StaffCount>("lo_r_staff_count", "cnes,cbo,n,n_sus,speakers", (q: any) => q.in("cbo", cbos))) /* AUDIT-OK: até 4 CBOs */ : Promise.resolve([] as StaffCount[]),
    soft(() => readAll<Trial>("lo_trials", "id,nct,title,phase,status,start_date,completion_date,conditions,sites,url", f), "Estudos clínicos"),
    // pessoas distintas (uma pessoa em 3 hospitais conta 1): Brasil, UF e hospital
    soft(() => readAll<StaffPeople>("lo_r_staff_people", "uf,n,n_sus,hosp", (q: any) => q.eq("area", area)), "Especialistas"),
    soft(() => readAll<StaffHosp>("lo_r_staff_hosp", "cnes,n,n_sus,speakers", (q: any) => q.eq("area", area))),
    // mercado privado (ANS · D-TISS): por estado e mês, e quais arquivos UF_mês já foram lidos (para só mostrar janela completa)
    multi ? Promise.resolve([] as AnsRow[]) : soft(() => readAll<AnsRow>("lo_r_ans_uf", "uf,comp,rule,events,value", f), "Planos de saúde"),
    soft(() => readAll<{ file: string }>("lo_ans_files", "file").then((r) => r.map((x) => x.file))),
  ]);
  const estT = (l: Est[]) => l.map((e: any) => ({ ...e, name: siglas(e.name) }));
  const [[signals, digests, pulse], [hosp, est, month, procs]] = await Promise.all([memP, Promise.all([
    step("Hospitais", readAll<HospRow>("lo_r_hospital", "cnes,uf,munic,q12,qprev,v12,endo12,open12,last_comp,ref_comp", f)),
    readAll<Est>("lo_r_est_prod", "cnes,name,legal_name,cnpj,owner_cnpj,uf,city,kind,management,raw"),
    step("Produção SUS", readAll<MonthRow>("lo_r_month", "comp,uf,rule,qty,value", f)),
    readAll<Proc>("lo_procedures", "code,name,include,rule,competence", f),
  ])]);
  const [links, estLinked, runs] = await redeP; // quem dá aula e onde atende: com isto a tela Congressos já abre completa
  const hospM = multi ? mergeHosp(hosp) : hosp, monthM = multi ? mergeMonth(month) : month;
  onCore?.({ ...EMPTY, signals: [...signals], digests: [...digests], pulse: [...pulse], ready: true, done: false, nucleo: true, hosp: hospM, est: estT([...est, ...estLinked]), month: monthM, procs, links, runs, miss: [...miss] });
  const [buys, chg, works, quar, cap, staff, trials, people, staffH, ans, ansFiles] = await faseB();

  const buysC = buys.map(cleanBuy).filter(Boolean) as Purchase[], buysU = multi ? mergeBuys(buysC) : buysC;
  return { signals: [...signals], digests: [...digests], pulse: [...pulse], ready: true, hosp: hospM, est: estT([...est, ...estLinked]), month: monthM, procs, buys: buysU.filter((b) => !isService(b)).map((b) => ({ ...b, orgao_name: niceName(b.orgao_name), unit_name: niceName(b.unit_name) })), chg,
    works: multi ? uniqBy(works, (w) => w.id.split(":").pop() || w.id) : works, runs, quar, cap, staff, people, staffH, links, trials: (multi ? uniqBy(trials, (t) => t.nct || t.id) : trials).map((t) => ({ ...t, title: semMarca(t.title) })),
    // planos de saúde: uma internação pode ter procedimentos de duas linhas e contaria duas vezes — só se mostra com UMA linha
    ans: multi ? [] : ans, ansFiles: multi ? [] : ansFiles, multi, done: true, nucleo: true, miss };
}
const uniqBy = <T,>(l: T[], k: (x: T) => string) => { const m = new Map<string, T>(); for (const x of l) if (!m.has(k(x))) m.set(k(x), x); return [...m.values()]; };
/** hospital em várias linhas = uma conta só (soma dos procedimentos; códigos não se repetem entre linhas) */
function mergeHosp(rows: HospRow[]): HospRow[] {
  const m = new Map<string, HospRow>();
  for (const r of rows) {
    const o = m.get(r.cnes);
    if (!o) { m.set(r.cnes, { ...r, q12: Number(r.q12) || 0, qprev: Number(r.qprev) || 0, v12: Number(r.v12) || 0, endo12: Number(r.endo12) || 0, open12: Number(r.open12) || 0 }); continue; }
    o.q12 += Number(r.q12) || 0; o.qprev += Number(r.qprev) || 0; o.v12 += Number(r.v12) || 0; o.endo12 += Number(r.endo12) || 0; o.open12 += Number(r.open12) || 0;
    if ((r.last_comp || "") > (o.last_comp || "")) o.last_comp = r.last_comp;
    if ((r.ref_comp || "") > (o.ref_comp || "")) o.ref_comp = r.ref_comp;
    o.uf = o.uf || r.uf; o.munic = o.munic || r.munic;
  }
  return [...m.values()];
}
function mergeMonth(rows: MonthRow[]): MonthRow[] {
  const m = new Map<string, MonthRow>();
  for (const r of rows) { const k = `${r.comp}|${r.uf}|${r.rule}`; const o = m.get(k); if (o) { o.qty += Number(r.qty) || 0; o.value += Number(r.value) || 0; } else m.set(k, { ...r, qty: Number(r.qty) || 0, value: Number(r.value) || 0 }); }
  return [...m.values()];
}

/** Mercado privado (ANS): janela de 12 meses FECHADOS (termina 3 meses antes do último mês publicado, porque os
 *  prestadores enviam dados atrasados) e só se todos os 27 estados de cada mês foram lidos. Sem isso, não aparece. */
export const ANS_LAG = 3;
export function ansSummary(rows: AnsRow[] = [], files: string[] = []) {
  const comps = [...new Set(files.map((f) => f.slice(3)))].sort();
  const last = comps[comps.length - 1];
  if (!last) return null;
  const shift = (c: string, k: number) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const to = shift(last, ANS_LAG), win = Array.from({ length: 12 }, (_, i) => shift(to, 11 - i));
  const have = new Set(files);
  const UFS = ["AC","AL","AM","AP","BA","CE","DF","ES","GO","MA","MG","MS","MT","PA","PB","PE","PI","PR","RJ","RN","RO","RR","RS","SC","SE","SP","TO"];
  const missing = win.reduce((a, c) => a + UFS.filter((u) => !have.has(`${u}_${c}`)).length, 0);
  const inWin = new Set(win);
  const byUf = new Map<string, { events: number; value: number }>();
  const byRule = new Map<string, number>();
  let events = 0, value = 0;
  for (const r of rows) if (inWin.has(r.comp)) {
    // "*" = internação contada uma vez na família (totais e estados); as linhas por tipo servem só ao detalhe
    if (r.rule !== "*") { byRule.set(r.rule, (byRule.get(r.rule) || 0) + (Number(r.events) || 0)); continue; }
    const v = byUf.get(r.uf) || { events: 0, value: 0 }; v.events += Number(r.events) || 0; v.value += Number(r.value) || 0; byUf.set(r.uf, v);
    events += Number(r.events) || 0; value += Number(r.value) || 0;
  }
  return { ready: missing === 0 && events > 0, missing, from: win[0], to, last, win, byUf, byRule, events, value };
}

/** Cruzamentos derivados das bases (puros: valem no navegador e no motor de sinais). */
export function deriveLonora(state: LoRaw, area: Area, fam: Family | undefined, fams: Family[]) {
  // comparação de 12 meses só vale com 24 meses de série carregada (o motor carrega do mais recente para trás)
  // calendário corrido do primeiro ao último mês: linha de baixo volume tem mês sem nenhum registro, e ele vale zero (não some da conta)
  const raw = [...new Set(state.month.map((m) => m.comp))].sort(), comps: string[] = [];
  const readF = new Set<string>(((state.runs.find((r) => /^M02 /.test(r.motor) && Array.isArray((r.notes as any)?.arquivos))?.notes as any)?.arquivos || []) as string[]);
  if (raw.length) {
    // a janela é a da BASE (ref_comp), não a do último mês em que a linha teve registro: senão uma linha rara soma 12 meses
    // diferentes nos hospitais e na série
    const back = (c: string, k: number) => { const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - k, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
    const ref = [state.hosp[0]?.ref_comp || "", raw[raw.length - 1]].sort().pop()!, m24 = back(ref, 23);
    const start = raw[0] > m24 && [...readF].some((x) => x.slice(4, 8) === m24.slice(2)) ? m24 : raw[0];
    for (let y = Number(start.slice(0, 4)), m = Number(start.slice(4)); ; m === 12 ? (y++, (m = 1)) : m++) { const c = `${y}${String(m).padStart(2, "0")}`; comps.push(c); if (c >= ref || comps.length > 60) break; }
  }
  const full = comps.length >= 24;
  // estado com mês que o DATASUS ainda não publicou (ou publicou quase vazio) nos últimos 24: lacuna nunca vira queda, então não se compara
  const gapUF = new Map<string, string[]>();
  const read = readF;
  const win = comps.slice(-24), byUM = new Map<string, number>();
  for (const m of state.month) if (m.uf) byUM.set(`${m.uf}|${m.comp}`, (byUM.get(`${m.uf}|${m.comp}`) || 0) + Number(m.qty || 0));
  for (const u of new Set(state.month.map((m) => m.uf).filter(Boolean) as string[])) {
    const vazio = new Set(mesesVazios(win.map((c) => byUM.get(`${u}|${c}`) || 0)));
    const miss = win.filter((c, i) => (read.size > 100 && !read.has(`RD${u}${c.slice(2)}.DBC`)) || vazio.has(i));
    if (miss.length) gapUF.set(u, miss);
  }
  const em = new Map(state.est.map((e) => [e.cnes, e]));
  const hospitals: Hospital[] = state.hosp.map((h) => {
    const e = em.get(h.cnes);
    return { ...h, est: e, name: e?.name || e?.legal_name || `Hospital de cadastro ${h.cnes} (nome ainda não localizado)`, city: e?.city || null, uf: e?.uf || h.uf, growth: full && h.qprev >= MIN_PREV && !gapUF.has(e?.uf || h.uf || "") ? variacao(h.q12, h.qprev, fam) : null };
  }).sort((a, b) => b.q12 - a.q12 || a.name.localeCompare(b.name, "pt-BR"));
  /** Brasil: só estados com os 24 meses completos entram na variação (mês que o DATASUS ainda não publicou não é queda) */
  const cmpH = hospitals.filter((h) => !gapUF.has(h.uf || "")), natQ = cmpH.reduce((a, h) => a + h.q12, 0), natP = cmpH.reduce((a, h) => a + h.qprev, 0);
  const natG = full ? variacao(natQ, natP, fam) : null;
  const all12 = hospitals.reduce((a, h) => a + h.q12, 0), gapShare = all12 ? 1 - natQ / all12 : 0;
  /** Compras públicas ligadas a um hospital pelo CNPJ (do próprio hospital ou da mantenedora). */
  const buysByCnpj = new Map<string, Purchase[]>();
  for (const b of state.buys) if (b.orgao_cnpj) { const l = buysByCnpj.get(b.orgao_cnpj) || []; l.push(b); buysByCnpj.set(b.orgao_cnpj, l); }
  // mantenedora só conta quando mantém UM hospital da base (uma Secretaria de Saúde compra para a rede inteira, não para cada hospital)
  const ownerN = new Map<string, number>(); for (const h of hospitals) if (h.est?.owner_cnpj) ownerN.set(h.est.owner_cnpj, (ownerN.get(h.est.owner_cnpj) || 0) + 1);
  const buyCnpjOf = (h: Hospital) => [h.est?.cnpj, h.est?.owner_cnpj && ownerN.get(h.est.owner_cnpj) === 1 ? h.est.owner_cnpj : null].filter(Boolean) as string[];
  // histórico por número de controle (o mesmo edital em duas linhas é um só)
  const chgBy = new Map<string, PurchaseChange[]>();
  for (const c of state.chg || []) { const k = c.purchase_id.split(":").slice(1).join(":") || c.purchase_id, l = chgBy.get(k) || []; l.push(c); chgBy.set(k, l); }
  const chgOf = (b: Purchase) => chgBy.get(b.id.split(":").slice(1).join(":") || b.id) || [];
  const buysOf = (h: Hospital) => [...new Set(buyCnpjOf(h).flatMap((c) => buysByCnpj.get(c) || []))];
  const capOf = new Map(state.cap.map((c) => [c.cnes, c]));
  const staffOf = new Map<string, StaffCount[]>(); for (const x of state.staff) staffOf.set(x.cnes, [...(staffOf.get(x.cnes) || []), x]);
  /** especialistas = PESSOAS distintas (não vínculos): por hospital, por UF e no Brasil */
  const peopleOf = new Map(state.staffH.map((x) => [x.cnes, x]));
  const peopleUF = new Map(state.people.map((x) => [x.uf, x]));
  const peopleBR = peopleUF.get("BR") || { uf: "BR", n: 0, n_sus: 0, hosp: 0 };
  /** palestrante ↔ hospitais (CNES) e hospital ↔ palestrantes — ligação estrita feita no motor M04 */
  const byCnes = new Map<string, StaffLink[]>(), byPerson = new Map<string, Set<string>>();
  for (const l of state.links) {
    if (!(byCnes.get(l.cnes) || []).some((x) => x.person_id === l.person_id)) byCnes.set(l.cnes, [...(byCnes.get(l.cnes) || []), l]);
    byPerson.set(l.person_id, (byPerson.get(l.person_id) || new Set()).add(l.cnes));
  }
  const linksBy = { byCnes, byPerson };
  /** centros brasileiros de estudos clínicos → hospital da base (mesma cidade + palavra distintiva do nome) */
  const trialsOf = new Map<string, Trial[]>();
  const STOP = new Set(["HOSPITAL", "DE", "DA", "DO", "DAS", "DOS", "E", "INSTITUTO", "CENTRO", "CLINICAS", "SAO", "SANTA", "UNIVERSIDADE", "FEDERAL", "ESTADUAL", "MEDICO", "SAUDE", "BRASIL", "DR", "FUNDACAO", "ASSOCIACAO", "GERAL", "PAULO", "RIO", "JANEIRO", "HC", "HOSP"]);
  const toks = (x: string) => new Set(normU(x).split(" ").filter((w) => w.length > 2 && !STOP.has(w)));
  const byCity = new Map<string, Hospital[]>();
  for (const h of hospitals) if (h.city) byCity.set(normU(h.city), [...(byCity.get(normU(h.city)) || []), h]);
  for (const t of state.trials) for (const site of t.sites || []) {
    const cand = byCity.get(normU(site.city || "")) || [];
    const ft = toks(site.facility || "");
    let best: Hospital | null = null, bs = 0;
    for (const h of cand) { const ht = toks(`${h.name} ${h.est?.legal_name || ""}`); let n = 0; for (const w of ft) if (ht.has(w)) n++; if (n > bs) { bs = n; best = h; } }
    // ligação centro ↔ hospital: precisa de 2 palavras distintivas em comum (ou todas, se o centro tiver só 1) e sem empate
    const need = Math.min(2, ft.size);
    const ties = best ? cand.filter((h) => { const ht = toks(`${h.name} ${h.est?.legal_name || ""}`); let n = 0; for (const w of ft) if (ht.has(w)) n++; return n === bs; }).length : 0;
    if (best && need && bs >= need && ties === 1 && !(trialsOf.get(best.cnes) || []).includes(t)) trialsOf.set(best.cnes, [...(trialsOf.get(best.cnes) || []), t]);
  }
  const ans = ansSummary(state.ans, state.ansFiles);
  /** linha sem código próprio na tabela do SUS (ex.: lipedema): a leitura é por congressos e ciência, nunca "0 hospitais" */
  /** linha que existe no SUS, mas só no ambulatório: nenhuma internação para contar */
  const soAmb = state.ready && !!fam && state.done && !state.hosp.length && state.procs.some((p) => p.include);
  const noSus = state.ready && !!fam && state.procs.length === 0 && !state.hosp.length && state.done;
  // os estudos já foram ligados pelo nome oficial; daqui em diante, o nome que aparece na tela
  for (const h of hospitals) h.name = nomeHosp(h.name, h.city);
  for (const [k, e] of em) em.set(k, { ...e, name: nomeHosp(e.name, (e as any).city) || e.name });
  return { fam, fams, ...state, ans, noSus, soAmb, gapUF, natG, gapShare, estOf: em, hospitals, buysOf, chgOf, comps, full, capOf, staffOf, peopleOf, peopleUF, peopleBR, linksBy, trialsOf, area };
}

// cache da sessão: voltar a uma área/família já aberta é instantâneo (e atualiza em segundo plano)
const CACHE = new Map<string, LoRaw>();
export function useLonora(area: Area, famSel?: string | string[], on = true) {
  const fams = FAMILIES[area] || [];
  const want = (Array.isArray(famSel) ? famSel : famSel ? [famSel] : []).filter((id) => fams.some((f) => f.id === id));
  const fam = combineFams(area, want.length ? fams.filter((f) => want.includes(f.id)) : fams.slice(0, 1));
  const ck = `${area}:${fam?.id || "-"}`;
  const [state, setState] = useState<LoRaw>(() => CACHE.get(ck) || EMPTY);
  const [steps, setSteps] = useState<Record<string, number>>({});
  useEffect(() => {
    if (!fam) { setState((s) => ({ ...s, ready: true })); return; }
    const hit = CACHE.get(ck);
    // telas de operação (sala de controle, clientes, logs) não usam estas bases: não disputam o banco com elas
    if (!on && !hit) return;
    setState(hit || EMPTY); setSteps({});
    let alive = true, posto = "", chegou = !!hit;
    const fil = famIds(fam).length > 1 ? `family=in.(${famIds(fam).join(",")})` : `family=eq.${fam.id}`;
    const doLo = (raw: LoRaw) => assina((k) => { const u = decodeURIComponent(k); return u.startsWith("lo_") && (!u.includes("family=") || u.includes(fil)) && (!u.includes("area=") || u.includes(`area=eq.${area}`)); }) + (raw.runs[0]?.id ?? "") + (raw.runs[0]?.status ?? "");
    const load = async (): Promise<void> => {
      // abre na hora com a última leitura guardada neste navegador; a nova chega por trás e só troca se algo mudou
      if (!hit) { const r = await doCofre<LoRaw>(`lo:${ck}`); if (!alive) return; if (r) { chegou = true; posto = r.sig; CACHE.set(ck, r.v); setState(r.v); } }
      // sem limite de tentativas: caiu o sinal, espera voltar e continua sozinha. Base que não respondeu é pedida de novo, por trás
      for (let i = 0, falta = 0; alive; i++) {
        try {
          const raw = await loadLonoraRaw(area, fam, (core) => { if (alive && !chegou) setState((s) => (s.done ? s : core)); }, (b, n) => { if (alive) setSteps((x) => ({ ...x, [b]: n })); });
          const sig = doLo(raw);
          if (raw.miss?.length && chegou) { if (falta++ >= 4) return; await respira(15000); continue; } // a leitura guardada está inteira: não troca por uma incompleta
          CACHE.set(ck, raw); if (!alive) return; chegou = true;
          if (sig !== posto) { posto = sig; setState(raw); }
          if (!raw.miss?.length) { noCofre(`lo:${ck}`, sig, raw); return; }
          chegou = false; if (falta++ >= 4) return; await respira(15000);
        } catch (e: any) { console.error("lonora", e); await respira(Math.min(12000, 1500 * (i + 1))); }
      }
    };
    load();
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fam?.id, on]);
  const lo = useMemo(() => deriveLonora(state, area, fam, fams), [state, area, fam?.id]);
  return useMemo(() => ({ ...lo, steps }), [lo, steps]);
}
/** bases que a carga ao vivo mostra chegando (mesmos nomes de loadLonoraRaw) */
export const LOAD_BASES = ["Hospitais", "Produção SUS", "Compras públicas", "Ciência", "Capacidade", "Especialistas", "Vínculos", "Estudos clínicos"];
export type LO = ReturnType<typeof deriveLonora> & { steps?: Record<string, number> };
/** autores e instituições das publicações: só a tela de Ciência e a do Radar usam, então só elas pedem (31/12/2026: era o maior arquivo da abertura) */
const OBRAS = new Map<string, Promise<Work[]>>();
export function useObras(lo: LO): Work[] {
  const ids = famIds(lo.fam), key = [...ids].sort().join("+");
  const [full, setFull] = useState<Work[] | null>(null);
  useEffect(() => {
    if (!key) return; let on = true; let p = OBRAS.get(key);
    if (!p) { p = readAll<Work>("lo_works", "id,institutions,authors", (q: any) => (ids.length > 1 ? q.in("family", ids) /* AUDIT-OK: até 15 linhas da área */ : q.eq("family", ids[0]))); OBRAS.set(key, p); p.catch(() => OBRAS.delete(key)); }
    p.then((l) => { if (on) setFull(l); }).catch(() => {});
    return () => { on = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return useMemo(() => { if (!full) return lo.works; const m = new Map(full.map((w) => [w.id, w])); return lo.works.map((w) => { const x = m.get(w.id); return x ? { ...w, institutions: x.institutions, authors: x.authors } : w; }); }, [lo.works, full]);
}

/** equipamento-chave do CNES por família (o que mede capacidade instalada para AQUELE procedimento) */
export const equipOf = (fam?: Family | null): { re: RegExp; label: string } => {
  const ids = famIds(fam), id = ids.length === 1 ? ids[0] : "";
  const ORTO = ["quadril", "joelho", "coluna", "trauma_orto", "ombro", "esporte", "pe"], URO = ["litiase", "prostata", "uroonco", "incontinencia", "andrologia", "reconstrucao"];
  if (ids.length && ids.every((x) => URO.includes(x))) return { re: /litotri|endosc|uretero|cistosc|laser/i, label: "litotripsia, endoscopia ou laser" };
  if (ids.length && ids.every((x) => ORTO.includes(x))) return { re: /arco cir|intensificador|v[ií]deo.?artrosc|artrosc/i, label: "arco cirúrgico ou artroscopia" };
  if (["litiase", "prostata"].includes(id)) return { re: /litotri|endosc|uretero|cistosc|laser/i, label: "litotripsia, endoscopia ou laser" };
  if (["quadril", "joelho", "coluna"].includes(id)) return { re: /arco cir|intensificador|v[ií]deo.?artrosc|artrosc/i, label: "arco cirúrgico ou artroscopia" };
  return { re: /hemodin|arco cir|angi/i, label: "hemodinâmica ou arco cirúrgico" };
};
/** base mínima para falar em crescimento (abaixo disso, uma variação de poucos casos vira +1.000%) */
export { MIN_PREV } from "@/lib/intel/firme";
export const normU = (s?: string | null) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z0-9 ]/g, " ").replace(/\s+/g, " ").trim();
/** Edital aberto = data de encerramento de hoje em diante (status "divulgada" sozinho não basta) e não cancelado. */
/** edital de SERVIÇO (credenciar hospital, contratar procedimento): não é mercado de dispositivo, mesmo listando materiais */
export const isService = (b: Purchase) => /presta[çc][ãa]o de servi|credenciamento de (unidade|pessoas|cl[íi]nica|hospita|prestador|estabelec|empresa|entidade)|servi[çc]os? (m[ée]dic|hospitalar|de sa[úu]de|de assist)|forma complementar ao sistema|contrata[çc][ãa]o de (empresa|pessoa|servi)|loca[çc][ãa]o|comodato/i.test(`${b.title || ""}`) || (/credenciamento/i.test(b.modality || "") && !/aquisi|opme|material|pr[óo]tese|[óo]rtese|insumo|fornecimento|endopr|stent|cateter/i.test(b.title || ""));
/** valor estimado só dos itens da família no edital (o valor total do edital mistura outros itens) */
export const itemsValue = (b: Purchase) => (b.items || []).reduce((a, it: any) => a + (Number(it.valor_total_est) > 0 ? Number(it.valor_total_est) : 0), 0);
/** Soma de vários editais: o mesmo órgão republica o edital com os mesmos itens; dentro de 90 dias o item conta uma vez só. */
export const sumItems = (l: Purchase[]) => {
  const seen = new Map<string, number>(); let tot = 0;
  for (const b of [...l].sort((x, y) => (x.published_at || "").localeCompare(y.published_at || ""))) for (const it of (b.items || []) as any[]) {
    const v = Number(it.valor_total_est) || 0; if (!(v > 0)) continue;
    const k = `${b.orgao_cnpj || b.orgao_name}|${Number(it.qtd) || 0}|${Math.round(v)}`, d = Date.parse(b.published_at || "") || 0, last = seen.get(k); // mesmo órgão, mesma quantidade e mesmo valor
    seen.set(k, d); if (last != null && d - last <= 90 * 864e5 && d > last) continue; tot += v;
  }
  return tot;
};
/** O mesmo edital publicado de novo (mesmo órgão, mesmos itens e mesmo objeto, até 90 dias): na lista aparece uma vez, o mais novo. Resultado de qualquer um deles é preservado. */
export const semRepub = (l: Purchase[]): Purchase[] => {
  const sig = (b: Purchase) => ((b.items || []).length ? `${b.orgao_cnpj || b.orgao_name}|${(b.items || []).map((i: any) => `${Number(i.qtd) || 0}x${Math.round(Number(i.valor_total_est) || 0)}`).sort().join(",")}` : ""), cai = new Set<string>(), visto = new Map<string, Purchase>();
  for (const b of [...l].sort((a, c) => (c.published_at || "").localeCompare(a.published_at || ""))) {
    const base = sig(b); if (!base || !(itemsValue(b) > 0)) continue; const k = (b.items || []).length >= 4 ? base : `${base}|${(b.title || "").toLowerCase().normalize("NFD").replace(/[^a-z]+/g, "")}`; // com poucos itens, só o mesmo objeto é o mesmo edital: compra por ordem judicial repete item e valor para pacientes diferentes
     const n = visto.get(k);
    if (n && Date.parse(n.published_at || "") - Date.parse(b.published_at || "") <= 90 * 864e5 && !(b.prices?.length && !n.prices?.length) && !isOpen(b)) cai.add(b.id); else visto.set(k, b);
  }
  return l.filter((b) => !cai.has(b.id));
};
/** credenciamento fica aberto por anos (janela contínua): o "prazo" não é de proposta */
export const isCred = (b: Purchase) => /credenciamento/i.test(b.modality || "");
export const isOpen = (b: Purchase) => !!b.closes_at && (/T12:00:00-03:00$/.test(b.closes_at) ? b.closes_at.slice(0, 10) >= todayBR() /* o portal deu só o dia: vale até o fim dele */ : Date.parse(b.closes_at) > Date.now()) && /* com hora no edital, fechou na hora: às 10h já não é "fecha hoje" */ !/encerr|revog|anul|suspen|desert|fracass|homolog/i.test(b.status || "") && !(b.prices && b.prices.length);
/** edital com prazo de proposta correndo: é o que toda contagem de "edital aberto" usa (credenciamento contínuo é contado à parte) */
export const isBid = (b: Purchase) => isOpen(b) && !isCred(b);
export const compLabel = (c?: string | null) => (c && c.length === 6 ? `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(c.slice(4)) - 1]}/${c.slice(2, 4)}` : "a próxima carga");
/** Período da conta de 12 meses do SUS, escrito por extenso para a tela e para o arquivo: "12 meses até out/26". */
export const janela12 = (lo: { hospitals: { ref_comp?: string | null }[] }) => { const c = lo.hospitals.reduce((m, h) => ((h.ref_comp || "") > m ? h.ref_comp || "" : m), ""); return c ? `12 meses até ${compLabel(c)}` : "12 meses"; };
export const brl = (v?: number | null) => (v == null || isNaN(Number(v)) ? "valor não informado" : Number(v).toLocaleString("pt-BR", { style: "currency", currency: "BRL", maximumFractionDigits: 0 }));
/** Fração em % com uma casa e vírgula: 0,054 → "5,4". */
/** "0,3% do Brasil"; parte pequena demais para arredondar nunca vira zero */
/** "pagos" ou "pagas": o nome da linha manda no gênero ("cirurgias de linfedema pagas"). */
export const pagos = (proc?: string | null) => (/^(cirurgias|artroplastias|interna|emboliza|angioplastias)/i.test(proc || "") ? "pagas" : "pagos");
/** "dos procedimentos" · "das artroplastias" */
export const dosP = (proc?: string | null) => (pagos(proc) === "pagas" ? "das" : "dos");

/** Troca de família (seletor no topo das telas Lonora). */
/** Dados Lonora da área/família aberta (para cruzar em telas fora do Lonora.tsx, ex.: perfis). */
export const LoCtx = createContext<LO | null>(null);
export const FamCtx = createContext<{ fams: Family[]; fam?: Family; pick: (id: string) => void; sel: string[]; setSel: (ids: string[]) => void }>({ fams: [], pick: () => {}, sel: [], setSel: () => {} });
export const useFam = () => useContext(FamCtx);
