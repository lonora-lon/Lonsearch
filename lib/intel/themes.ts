// Mapa de temas por dicionário (sem IA): cada palestra recebe os temas cujas palavras aparecem no título/sessão.
export type Theme = { id: string; label: string; color: string; re: RegExp };

/** paleta única da Lonora (água, piscina, roxinho, laranjinha): o tema se reconhece pelo nome; a cor só dá ritmo */
const TONES = ["#8B6CF0", "#1EA8E0", "#1FC8B0", "#F59A4A"]; let tone = 0;
const T = (id: string, label: string, _color: string, words: string) => ({ id, label, color: TONES[tone++ % TONES.length], re: new RegExp(words, "i") });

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
  cardiologia: [
    T("ic", "Insuficiência cardíaca", "#E5484D", "insufici[eê]ncia card|\\bic\\b|\\bicfe[rp]?\\b|fra[cç][aã]o de eje[cç][aã]o|sacubitril|sglt.?2|finerenona|congest[aã]o|descompensa|transplante card|assist[eê]ncia ventricular|\\bdav\\b"),
    T("coronaria", "Doença coronária e infarto", "#F76B15", "coron[aá]ri|infarto|\\biam\\b|\\bsca\\b|s[ií]ndrome coronariana|angina|isquemia mioc|doen[cç]a arterial coron|\\bdac\\b|supra.?st|troponina|isqu[eê]mic"),
    T("hemodinamica", "Hemodinâmica e intervenção", "#A16207", "hemodin[aâ]m|angioplastia|\\bstent|\\bicp\\b|cateterismo|interven[cç][aã]o (coron|percut|estrutural)|\\bffr\\b|\\bivus\\b|\\boct\\b|oclus[aã]o cr[oô]nica|\\bcto\\b|aurícula esquerda|apêndice atrial|oclusão do apêndice"),
    T("arritmia", "Arritmias e eletrofisiologia", "#8B5CF6", "arritm|fibrila[cç][aã]o atrial|\\bfa\\b|flutter|taquicard|bradicard|abla[cç][aã]o|eletrofisiol|marca.?passo|\\bcdi\\b|desfibrilador|ressincroniza|\\btrc\\b|sistema de condu[cç][aã]o|morte s[uú]bita|s[ií]ncope|canalopatia|brugada|qt longo"),
    T("valvar", "Valvopatias e TAVI", "#2F7CF6", "v[aá]lv|estenose a[oó]rtica|insufici[eê]ncia (mitral|a[oó]rtica|tric[uú]spide)|\\btavi\\b|\\btavr\\b|mitraclip|edge.?to.?edge|pr[oó]tese valvar|endocardite|febre reum[aá]tica"),
    T("hipertensao", "Hipertensão arterial", "#0EA5E9", "hipertens|press[aã]o arterial|\\bhas\\b|\\bmapa\\b|\\bmrpa\\b|denerva[cç][aã]o renal|anti.?hipertens|\\bvop\\b|press[aã]o central|rigidez arterial"),
    T("dislipidemia", "Dislipidemia e prevenção", "#3E63DD", "dislipid|lip[ií]d|colesterol|\\bldl|lipoprote[ií]na|\\blp\\(a\\)|estatina|pcsk9|inclisiran|triglicer|preven[cç][aã]o (cardio|prim|secund)|risco cardiovascular|tabagismo|aterosclerose"),
    T("cardiometabolico", "Diabetes, obesidade e cardiometabólico", "#12A594", "diabet|obesidade|metab[oó]lic|\\bglp.?1|semaglutida|tirzepatida|s[ií]ndrome metab|cardiometab|cardiorren|renal cr[oô]nica"),
    T("imagem", "Imagem cardiovascular", "#0891B2", "ecocardiog|\\beco\\b|ecocardio|strain|resson[aâ]ncia (card|magn)|angiotomog|tomografia (card|coron)|escore de c[aá]lcio|tomograf|n[aã]o invasiv|cintilog|medicina nuclear|\\bpet\\b|imagem"),
    T("cardiomiopatias", "Cardiomiopatias, miocardites e Chagas", "#EC4899", "cardiomiopatia|miocardiopatia|hipertr[oó]fica|amiloidose|miocardite|peric[aá]rd|derrame peric|chagas|sarcoidose|n[aã]o compacta"),
    T("congenitas", "Cardiopatias congênitas e cardiopediatria", "#D946EF", "cong[eê]nit|pedi[aá]tric|cardiopediatr|crian[cç]a|fetal|neonat|adolescent|\\bcca\\b"),
    T("cirurgia", "Cirurgia cardíaca", "#7C3AED", "cirurgia card|revasculariza[cç][aã]o mioc|ponte de safena|\\bcrm\\b|circula[cç][aã]o extracorp|\\bcec\\b|\\becmo\\b|cirurgia valvar|minimamente invasiva|cirurgi[aã]o card"),
    T("emergencia", "Emergência e terapia intensiva", "#6B7280", "emerg[eê]ncia|parada card|\\bpcr\\b|\\brcp\\b|ressuscita|choque card|\\buti\\b|terapia intensiva|unidade coronariana|sala de emerg|dor tor[aá]cica"),
    T("tromboembolismo", "Anticoagulação e tromboembolismo", "#0D9488", "anticoag|tromboembol|\\btep\\b|\\btev\\b|embolia pulmonar|\\bdoac|varfarina|antiplaquet|antiagreg|antitromb|sangramento|hipertens[aã]o pulmonar"),
    T("mulher", "Mulher, gestação e cardiogeriatria", "#F59E0B", "mulher|gesta[cç]|gravidez|gestante|menopausa|feminin|idos|geri[aá]tr|fragilidade|cardiogeriatr|octogen"),
    T("esporte", "Esporte, exercício e reabilitação", "#4D9F0C", "esporte|atleta|exerc[ií]cio|reabilita|ergom|ergoespirom|cardiopulmonar|atividade f[ií]sica|treinamento f[ií]sico|testosterona|anabolizant"),
    T("cardioonco", "Cardio-oncologia", "#BE185D", "cardio.?onco|cardiotox|quimioter|c[aâ]ncer|oncol[oó]gic|radioterap"),
    T("inovacao", "Inovação, IA e tecnologia", "#22C55E", "intelig[eê]ncia artificial|\\bia\\b|\\bai\\b|rob[oó]t|inova[cç]|nova[s]? tecnologia|machine learning|digital|wearable|telemedic|telemonitor|startup|healthtech|aplicativo|tecnologia|3d|realidade"),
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
