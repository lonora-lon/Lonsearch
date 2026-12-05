// Mapa de temas por dicionário (sem IA): cada palestra recebe os temas cujas palavras aparecem no título/sessão.
export type Theme = { id: string; label: string; color: string; re: RegExp };

const T = (id: string, label: string, color: string, words: string) => ({ id, label, color, re: new RegExp(words, "i") });

export const THEMES: Record<string, Theme[]> = {
  vascular: [
    T("aorta", "Aorta e aneurismas", "#E5484D", "aort|aneurism|\\bevar\\b|\\bfevar\\b|\\bbevar\\b|\\btevar\\b|endopr[oó]tese|disseca[cç]|endoleak|hematoma intramural|\\baaa\\b|\\baata\\b|arco a[oó]rtico|toracoabdominal"),
    T("dap", "Doença arterial periférica", "#F76B15", "arterial perif|\\bdap\\b|\\bdaop\\b|claudica|isquemia cr[ií]tica|\\bclti\\b|infra.?patelar|infrapopl|femoropopl|femoral superficial|revasculariza|ateréctomia|aterectomia|\\bdcb\\b|bal[aã]o farmacol|angiossoma|arterializa[cç][aã]o|by.?pass|ponte"),
    T("pe", "Pé diabético e feridas", "#A16207", "p[eé] diab|amputa|[uú]lcera|ferida|curativo|osteomielite|salvamento de membro|hiperb[aá]ric"),
    T("carotida", "Carótida e AVC", "#8B5CF6", "car[oó]tid|endarterectomia|\\bavc\\b|acidente vascular|vertebral|supra.?a[oó]rtic"),
    T("venoso", "Doença venosa crônica e varizes", "#2F7CF6", "varizes|safena|termoabla|radiofrequ[eê]ncia|laser endovenoso|endolaser|espuma|escleroter|\\bivc\\b|\\bdvc\\b|insufici[eê]ncia venosa|perfurante|cianoacrilato|refluxo|telangiect|microvaso|venosa cr[oô]nica|\\bceap\\b"),
    T("trombose", "Trombose e TEV", "#0EA5E9", "trombos|\\btvp\\b|\\btep\\b|\\btev\\b|embolia pulmonar|anticoagul|tromb[oó]lise|trombect|filtro de veia cava|doac|heparina"),
    T("venoso-profundo", "Obstrução venosa e stent venoso", "#3E63DD", "veia il[ií]aca|il[ií]aco.?cava|may.?thurner|stent venoso|obstru[cç][aã]o venosa|p[oó]s.?tromb[oó]tica|compress[aã]o venosa|veia cava|cava inferior"),
    T("acesso", "Acesso para hemodiálise", "#12A594", "f[ií]stula|\\bfav\\b|acesso vascular|hemodi[aá]lise|cateter|\\bpicc\\b|matura[cç][aã]o"),
    T("linfatico", "Linfedema e lipedema", "#EC4899", "linfedema|lipedema|linf[aá]tic|lipoedema"),
    T("malformacao", "Malformações e angiomas", "#D946EF", "malforma[cç]|angioma|hemangioma|vascular anomal|anomalias vasculares"),
    T("embolizacao", "Embolização e intervenção", "#7C3AED", "emboliza|mioma|varicocele|congest[aã]o p[eé]lvica|visceral|esplênic|renal|mesent[eé]ric|hemorragia"),
    T("imagem", "Ecografia e imagem vascular", "#0891B2", "ecografia|eco.?doppler|doppler|ultrass|duplex|angiotomogra|angiorresson|\\bivus\\b|imagem"),
    T("estetica", "Estética vascular", "#F59E0B", "est[eé]tic|vasinhos|laser transd[eé]rmico|\\bpeel|harmoniza"),
    T("trauma", "Trauma vascular", "#6B7280", "trauma|les[aã]o vascular traum|ferimento"),
    T("inovacao", "Inovação, IA e tecnologia", "#4D9F0C", "intelig[eê]ncia artificial|\\bia\\b|\\bai\\b|rob[oó]t|inova[cç]|nova[s]? tecnologia|machine learning|digital|3d|realidade"),
    T("clinico", "Tratamento clínico e diretrizes", "#64748B", "diretriz|guideline|tratamento cl[ií]nico|farmacol|estatina|antiagreg|medicament|risco cardiovascular"),
  ],
};

export const themesOf = (area: string, text: string): string[] => {
  const list = THEMES[area];
  if (!list || !text) return [];
  return list.filter((t) => t.re.test(text)).map((t) => t.id);
};
export const themeById = (area: string) => new Map((THEMES[area] || []).map((t) => [t.id, t]));

// Brasil em mosaico (coluna, linha) — mapa leve, sem desenhar fronteiras
export const UF_TILES: Record<string, [number, number]> = {
  RR: [2, 0], AP: [3, 0],
  AM: [1, 1], PA: [2, 1], MA: [3, 1], CE: [4, 1], RN: [5, 1],
  AC: [0, 2], RO: [1, 2], MT: [2, 2], TO: [3, 2], PI: [4, 2], PB: [5, 2],
  MS: [2, 3], GO: [3, 3], BA: [4, 3], PE: [5, 3],
  SP: [2, 4], DF: [3, 4], MG: [4, 4], AL: [5, 4],
  PR: [2, 5], RJ: [3, 5], ES: [4, 5], SE: [5, 5],
  SC: [2, 6], RS: [2, 7],
};
export const UF_NAMES: Record<string, string> = {
  AC: "Acre", AL: "Alagoas", AP: "Amapá", AM: "Amazonas", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MT: "Mato Grosso", MS: "Mato Grosso do Sul", MG: "Minas Gerais", PA: "Pará", PB: "Paraíba", PR: "Paraná", PE: "Pernambuco", PI: "Piauí", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RS: "Rio Grande do Sul", RO: "Rondônia", RR: "Roraima", SC: "Santa Catarina", SP: "São Paulo", SE: "Sergipe", TO: "Tocantins",
};
