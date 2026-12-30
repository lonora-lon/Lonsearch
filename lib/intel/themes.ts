// Mapa de temas por dicionário (sem IA): cada palestra recebe os temas cujas palavras aparecem no título/sessão.
export type Theme = { id: string; label: string; color: string; re: RegExp };

/** paleta única da Lonora (água, piscina, roxinho, laranjinha): o tema se reconhece pelo nome; a cor só dá ritmo */
const TONES = ["#8B6CF0", "#1EA8E0", "#1FC8B0"]; /* sem laranja: laranja é só edição passada (a cor do tempo) */ let tone = 0;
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
    T("linfedema", "Linfedema e sistema linfático", "", "linfedema|linf[aá]tic|linfologia"),
    T("lipedema", "Lipedema", "#EC4899", "lipedema|lipoedema"),
    T("malformacao", "Malformações e angiomas", "#D946EF", "malforma[cç]|angioma|hemangioma|vascular anomal|anomalias vasculares"),
    T("embolizacao", "Embolização", "#7C3AED", "emboliza"),
    T("visceral", "Vasos viscerais e renais", "", "visceral|renal|mesent[eé]ric|espl[eê]nic"),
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
    T("pediatrica", "Cardiologia pediátrica", "", "crian[cç]|pedi[aá]tr|fetal|neonat|adolescent"),
    T("congenitas", "Cardiopatias congênitas", "#D946EF", "cong[eê]nit|pedi[aá]tric|cardiopediatr|crian[cç]a|fetal|neonat|adolescent|\\bcca\\b"),
    T("cirurgia", "Cirurgia cardíaca", "#7C3AED", "cirurgia card|revasculariza[cç][aã]o mioc|ponte de safena|\\bcrm\\b|circula[cç][aã]o extracorp|\\bcec\\b|\\becmo\\b|cirurgia valvar|minimamente invasiva|cirurgi[aã]o card"),
    T("emergencia", "Emergência e terapia intensiva", "#6B7280", "emerg[eê]ncia|parada card|\\bpcr\\b|\\brcp\\b|ressuscita|choque card|\\buti\\b|terapia intensiva|unidade coronariana|sala de emerg|dor tor[aá]cica"),
    T("tromboembolismo", "Anticoagulação e tromboembolismo", "#0D9488", "anticoag|tromboembol|\\btep\\b|\\btev\\b|embolia pulmonar|\\bdoac|varfarina|antiplaquet|antiagreg|antitromb|sangramento|hipertens[aã]o pulmonar"),
    T("mulher", "Mulher, gestação e cardiogeriatria", "#F59E0B", "mulher|gesta[cç]|gravidez|gestante|menopausa|feminin|idos|geri[aá]tr|fragilidade|cardiogeriatr|octogen"),
    T("esporte", "Esporte, exercício e reabilitação", "#4D9F0C", "esporte|atleta|exerc[ií]cio|reabilita|ergom|ergoespirom|cardiopulmonar|atividade f[ií]sica|treinamento f[ií]sico|testosterona|anabolizant"),
    T("cardioonco", "Cardio-oncologia", "#BE185D", "cardio.?onco|cardiotox|quimioter|c[aâ]ncer|oncol[oó]gic|radioterap"),
    T("inovacao", "Inovação, IA e tecnologia", "#22C55E", "intelig[eê]ncia artificial|\\bia\\b|\\bai\\b|rob[oó]t|inova[cç]|nova[s]? tecnologia|machine learning|digital|wearable|telemedic|telemonitor|startup|healthtech|aplicativo|tecnologia|3d|realidade"),
  ],
  urologia: [
    T("prostata-ca", "Câncer de próstata", "", "c[aâ]ncer de pr[oó]stat|\\bc[aá]\\b.{0,6}pr[oó]stat|tumor.{0,12}pr[oó]stat|neoplasia.{0,14}pr[oó]stat|prostatectomia radical|\\bpsa\\b|psma|pi.?rads|bi[oó]psia (transperineal|transretal|prost|de pr[oó]st)|vigil[aâ]ncia ativa|castra[cç][aã]o|\\bcprc|\\bparp\\b|terapia focal|gleason|braquiterapia"),
    T("hpb", "Próstata aumentada (HPB)", "", "\\bhpb\\b|hiperplasia prost|holep|thulep|enuclea|\\brtu.?p?\\b|adenomectomia|rez[uū]m|urolift|\\bmists?\\b|greenlight|ressec[cç][aã]o (transuretral|endosc[oó]pica) d[ae] pr[oó]st|alfa.?bloqueador|\\bluts\\b"),
    T("rim", "Câncer de rim e suprarrenal", "", "c[aâ]ncer (de )?re?n?i?(m|nal)|tumor(es)? (de rim|renal|renais)|massa renal|nefrectomia|carcinoma (de c[eé]lulas )?renal|adrenal|suprarrenal|trombo de cava|angiomiolipoma"),
    T("bexiga", "Câncer de bexiga e trato urinário alto", "", "c[aâ]ncer de bexiga|tumor(es)? (de bexiga|vesica)|\\bbcg\\b|cistectomia|urotelial|m[uú]sculo.?invasiv|\\bcbnmi\\b|\\bnmibc\\b|deriva[cç][aã]o urin[aá]ria|neobexiga|rtu.?b|trato urin[aá]rio (alto|superior)"),
    T("testiculo-penis", "Câncer de testículo e pênis", "", "c[aâ]ncer (de )?(test[ií]c|p[eê]nis|peniano)|tumor(es)? (de test[ií]c|germinativ|testicular)|linfadenectomia (retro|inguinal)|orquiectomia"),
    T("litiase", "Cálculo urinário e endourologia", "", "lit[ií]ase|c[aá]lculo|litotri|ureteroscop|nefrolito|endourolog|percut[aâ]nea|duplo.?j|\\bleco\\b|\\bflexí?i?vel\\b|suc[cç][aã]o e novos lasers|c[oó]lica ren"),
    T("incontinencia", "Incontinência, bexiga e assoalho pélvico", "", "incontin[eê]nc|bexiga hiperativa|bexiga neurog|urodin[aâ]m|sling|esf[ií]ncter|neuromodula|interstim|toxina botul|assoalho p[eé]lvico|prolapso|mic[cç]|miccion|dissin[eé]rg|enurese|n[oó]ct[uú]ria|cistite intersticial|dor p[eé]lvica"),
    T("sexual", "Saúde sexual e prótese peniana", "", "disfun[cç][aã]o er[eé]til|pr[oó]tese peniana|peyronie|ejacula|pde.?5|priapismo|engrossamento peniano|p[eê]nis embutido|sexual|libido"),
    T("hormonal", "Testosterona e saúde do homem", "", "testosterona|hipogonad|\\btrt\\b|reposi[cç][aã]o hormonal|androg[eê]n|anabolizant|sa[uú]de do homem"),
    T("fertilidade", "Fertilidade e vasectomia", "", "infertil|fertilidade|varicocele|vasectomia|esperm|azoosperm|micro.?tese|reprodu[cç][aã]o assistida"),
    T("reconstrucao", "Uretra e reconstrução", "", "uretroplast|uretra|estenose|pieloplast|f[ií]stula|reconstru|reimplante|hiposp[aá]dia|jup\\b|enxerto"),
    T("infeccao", "Infecções e ISTs", "", "infec[cç]|\\bitu\\b|antibi[oó]tic|uretrite|\\bhpv\\b|\\bists?\\b|s[ií]filis|prostatite|sepse|profilaxia antimicro"),
    T("pediatrica", "Urologia pediátrica", "", "pedi[aá]tric|uropediatr|inf[aâ]ncia|crian[cç]a|criptorquid|refluxo vesic|v[aá]lvula de uretra posterior|fimose"),
    T("transplante", "Transplante renal", "", "transplante|doador|enxerto renal"),
    T("robotica", "Cirurgia robótica e minimamente invasiva", "", "rob[oôó]|laparosc|minimamente invasiva|telecirurgia|retzius|single.?port"),
    T("inovacao", "Inovação, IA e tecnologia", "", "intelig[eê]ncia artificial|\\bia\\b|inova[cç]|nova[s]? tecnolog|digital|telemedic|realidade (virtual|aumentada)|3d\\b"),
    T("sistemico", "Tratamento sistêmico em uro-oncologia", "", "imunoterap|adjuv[aâ]n|tratamento sist[eê]mico|quimioter|inibidor|metast[aá]tic|oligo.?met|radioligante|lut[eé]cio|pembroliz|enfortumab"),
  ],
  ortopedia: [
    T("joelho", "Joelho", "", "\\batj\\b|\\btka\\b|artroplastia.{0,24}joelho|pr[oó]tese.{0,12}joelho|unicompartimental|gonartrose|patelar"),
    T("quadril", "Quadril e prótese de quadril", "", "quadril|\\batq\\b|acet[aá]bul|femoroacetabular|\\bhip\\b"),
    T("cotovelo", "Cotovelo", "", "cotovelo|epicondil|b[ií]ceps distal|\\belbow"),
    T("ombro", "Ombro", "", "ombro|manguito|glen[oó]i|glenoumeral|escapul|cotovelo|elbow|shoulder|b[ií]ceps distal|acromio|latarjet|epicondil"),
    T("coluna", "Coluna", "", "coluna|lombar|cervical|artrodese|discect|vertebr|escoliose|cifose|espondil|estenose do canal|\\bspine\\b"),
    T("ligamento", "Ligamentos do joelho", "", "ligament|\\blca\\b|\\blcp\\b|\\bacl\\b|\\bmcl\\b|reto femoral|t[uú]ne(l|is)|instabilidade rotacional|multiligament"),
    T("menisco", "Menisco e cartilagem", "", "menisc|cartilag|condral|osteocondr|raiz (medial|lateral)|al[cç]a de balde"),
    T("trauma", "Trauma e fraturas", "", "fratura|trauma|osteoss[ií]ntese|pseudartrose|politrauma|fixador|placa bloqueada|haste intramedular|masquelet|consolida[cç]"),
    T("infeccao", "Infecção óssea e articular", "", "infec[cç]|\\bfri\\b|\\bpji\\b|osteomielite|antibi[oó]tic|press[aã]o negativa|desbridamento"),
    T("mao", "Mão, punho e microcirurgia", "", "\\bm[aã]o\\b|punho|polegar|\\bdedo|dupuytren|escafoide|t[uú]nel do carpo|r[aá]dio.?(ulnar|distal)|nervo (radial|mediano|ulnar)|micro.?cirurgia|tend[aã]o flexor|neuroma|rizartrose"),
    T("pe", "Pé e tornozelo", "", "\\bp[eé]\\b (torto|plano|cavo|diab|e tornozelo)|tornozelo|h[aá]l[uú]x|joanete|calc[aâ]neo|antep[eé]|aquiles|charcot|t[aá]lus"),
    T("esporte", "Esporte e retorno ao jogo", "", "esport|atleta|retorno ao|les[oõ]es? muscular|corredor|futebol|gestos? esportiv"),
    T("pediatrica", "Ortopedia pediátrica", "", "pedi[aá]tric|crian[cç]a|inf[aâ]ncia|adolesc|hemiepifisiodese|displasia do desenv|\\bddq\\b|legg|children|kids|crescimento"),
    T("osteoporose", "Osteoporose e saúde óssea", "", "osteopor|fragilidade|densitom|romosozumab|denosumab|sarcopenia|osteomet"),
    T("tumor", "Tumores ósseos e de partes moles", "", "tumor|sarcoma|oncol[oó]gic|met[aá]stase|osteossarcoma"),
    T("dor", "Dor e tratamentos não cirúrgicos", "", "\\bdor\\b|denerva|ondas de choque|infiltra|viscossuple|gabapentin|opioid|bloqueio|analges"),
    T("ortobiologicos", "Ortobiológicos", "", "ortobiol|\\bprp\\b|plasma rico|c[eé]lulas.?tronco|aspirado de medula|\\bbmac?\\b|[aá]cido hialur|enxerto [oó]sseo"),
    T("robotica", "Robótica, navegação e planejamento", "", "rob[oôó]|navega[cç]|alinhamento (funcional|cinem|mec)|functional align|impress[aã]o 3d|planejamento (digital|3d)|personalizad"),
    T("artrose", "Artrose", "", "artrose|osteoartr|condropatia"),
    T("inovacao", "Inovação, IA e carreira", "", "intelig[eê]ncia artificial|\\bia\\b|prompt|inova[cç]|nova[s]? tecnolog|m[ií]dias sociais|marketing|digital|telemedic|carreira|defesa profissional"),
  ],
  oncologia: [
    T("mama", "Câncer de mama", "", "mama|mastect|axila|her.?2|triplo.?neg|luminal|sentinela|cdk.?4|ciclina|t.?dxd"),
    T("pulmao", "Câncer de pulmão e tórax", "", "pulm[aã]o|\\begfr\\b|\\balk\\b|\\bkras\\b|mesotelioma|t[oó]rax|\\bcpnpc\\b"),
    T("gastro", "Aparelho digestivo", "", "colorret|c[oó]lon|\\breto\\b|g[aá]stric|est[oô]mago|es[oô]fago|p[aâ]ncreas|hepatocarc|f[ií]gado|vias biliares|colangio|\\bgist\\b|peritone"),
    T("uro", "Tumores urológicos", "", "pr[oó]stat|bexiga|\\brim\\b|renal|test[ií]cul|urotelial|psma"),
    T("gineco", "Tumores ginecológicos", "", "ov[aá]rio|endom[eé]trio|colo do [uú]tero|cervical|ginecol|\\bparp\\b|\\bhpv\\b"),
    T("snc", "Sistema nervoso central", "", "gliom|glioblast|cerebral|sistema nervoso|\\bidh|cefaleia|meduloblast|encef[aá]l"),
    T("pele", "Melanoma e pele", "", "melanom|\\bpele\\b|merkel|espinocelular|basocelular"),
    T("cabeca", "Cabeça e pescoço", "", "cabe[cç]a e pesco[cç]o|laring|orofaring|tireoid|cavidade oral|boca"),
    T("sarcoma", "Sarcomas e ossos", "", "sarcoma|partes moles|tumor(es)? [oó]sse"),
    T("hemato", "Tumores do sangue", "", "linfom|leucem|mielom|car.?t\\b|transplante de medula"),
    T("pediatrica", "Oncologia pediátrica", "", "pedi[aá]tr|crian[cç]a|inf[aâ]nc|lactente|adolescente|neuroblast|wilms"),
    T("radioterapia", "Radioterapia", "", "radioterap|\\bsbrt\\b|\\bimrt\\b|braquiter|fracionamento|radiocir|pr[oó]tons|irradia"),
    T("sistemico", "Imunoterapia e terapias-alvo", "", "imunoterap|checkpoint|anticorpo.?droga|\\badcs?\\b|terapia.?alvo|pembroliz|nivolum|biespec[ií]fic|quimioterap"),
    T("precisao", "Medicina de precisão e genética", "", "precis[aã]o|gen[oô]m|gen[eé]tic|muta[cç]|brca|\\bngs\\b|bi[oó]psia l[ií]quida|biomarcad|heredit[aá]ri|molecular"),
    T("cirurgia", "Cirurgia oncológica", "", "cirurgi|ressec[cç]|linfadenect|rob[oôó]t|laparosc|reconstru|\\bhipec\\b"),
    T("paliativos", "Cuidados paliativos e suporte", "", "paliativ|\\bdor\\b|suporte|n[aá]usea|nutri|fadiga|qualidade de vida|seda|reabilita|psico"),
    T("infeccao", "Infecção no paciente oncológico", "", "infec[cç]|candid[ií]ase|fung|neutropenia|sepse|tuberculose|hepatite|isolamento|vacina"),
    T("prevencao", "Prevenção, rastreamento e acesso", "", "preven[cç]|rastre|diagn[oó]stico precoce|epidemiol|desigualdade|acesso|\\bsus\\b|60 dias|navega[cç][aã]o de pacientes|pol[ií]tica"),
    T("inovacao", "Inovação, IA e pesquisa clínica", "", "intelig[eê]ncia artificial|\\bia\\b|inova[cç]|digital|telemedic|pesquisa cl[ií]nica|estudos? cl[ií]nic"),
  ],
  endocrinologia: [
    T("dm2", "Diabetes tipo 2", "", "\\bdm.?2\\b|diabetes (mellitus )?(do )?tipo 2|\\bsglt|metformina|controle glic[eê]mico|remiss[aã]o do diabetes"),
    T("dm1", "Diabetes tipo 1 e insulina", "", "\\bdm.?t?1\\b|tipo 1|insulin|cetoacidose|bomba de|pancreas artificial"),
    T("diabetes", "Diabetes: complicações e cuidado", "", "diabet|\\bd\\.m\\.|\\bdm\\b|p[eé] diab|neuropat|retinopat|doen[cç]a renal do|hipoglicem|glic[eê]m"),
    T("sensores", "Sensores e tecnologia em diabetes", "", "sensor|monitor(iza[cç][aã]o|amento) cont[ií]nu|\\bcgm\\b|tempo no alvo|avan[cç]os tecnol[oó]gicos|automated insulin"),
    T("obesidade", "Obesidade", "", "obes|perda de peso|recupera[cç][aã]o de peso|peso perdido|manejo do peso|bari[aá]tric|efeito sanfona|naltrexona|adip[oó]"),
    T("incretinas", "Incretinas (GLP-1 e GIP)", "", "glp.?1|incretin|semaglut|tirzepat|liraglut|\\bgip\\b|retatrut"),
    T("tireoide", "Tireoide", "", "tire[oó]id|tireoidian|\\bcdt\\b|graves|hashimoto|\\btsh\\b|bethesda|radioiodo|orbitopatia"),
    T("osso", "Osso e metabolismo mineral", "", "osteopor|metabolismo [oó]sseo|[oó]sse[ao]|paratire|hiperparat|c[aá]lcio|hipercalc|hipocalc|vitamina d\\b|densitom|hipofosfat|fratura"),
    T("adrenal", "Adrenal", "", "adrenal|cushing|cortisol|feocromo|aldosteron|21.?hidroxilase|incidentaloma"),
    T("hipofise", "Hipófise e neuroendócrino", "", "hip[oó]fis|hipofis|acromeg|prolactin|neuroendocr|hipopituit|hipopituitar|diabetes ins[ií]pid|\\bgh\\b"),
    T("gonadas", "Testosterona e hipogonadismo", "", "testosterona|hipogonad|\\btrt\\b|androg[eê]n|anaboliz"),
    T("feminina", "Endocrinologia feminina e transgênero", "", "menopaus|\\bpcos\\b|\\bsop\\b|ov[aá]rios? polic|gesta|estrog[eê]n|terapia hormonal|\\bthag\\b|transg[eê]n|mulher|hiperandrog"),
    T("pediatrica", "Endocrinologia pediátrica e crescimento", "", "pedi[aá]tr|inf[aâ]ncia|crian[cç]a|puberdade|crescimento|baixa estatura|adolesc"),
    T("cardiomet", "Lipídios e risco cardiometabólico", "", "dislipid|lip[ií]d|colesterol|estatina|cardiovasc|cardiometab|ateroscler|triglic|hipertens"),
    T("figado", "Fígado e metabolismo", "", "hep[aá]t|esteat|\\bmash|\\bmasld|fibrose|cirrose|disfun[cç][aã]o metab"),
    T("genetica", "Genética e diagnóstico laboratorial", "", "gen[eé]tic|molecular|laborator|marcador|biologia molecular|doen[cç]as? rara"),
    T("nutricao", "Nutrição, exercício e comportamento", "", "nutri|diet|exerc[ií]cio|esporte|microbiota|sarcop|massa muscular|comportament|psicol"),
    T("inovacao", "Inovação, IA e carreira", "", "intelig[eê]ncia artificial|\\bia\\b|inova[cç]|digital|telemedic|carreira|m[ií]dias"),
  ],
  hematologia: [
    T("linfoma-b", "Linfomas de células B", "", "\\bldgcb\\b|dlbcl|linfoma (difuso|de grandes|agressiv|de burkitt)|linfomas agressiv|\\bsnc\\b|\\blcpbm\\b|chop"),
    T("indolentes", "Linfomas indolentes e do manto", "", "folicular|c[eé]lulas do manto|zona marginal|waldenstr|indolent"),
    T("hodgkin", "Linfoma de Hodgkin", "", "hodgkin|\\blhc?\\b"),
    T("celt", "Linfomas de células T", "", "c[eé]lulas t|\\blctp?\\b|cut[aâ]neo de"),
    T("llc", "Leucemia linfocítica crônica", "", "\\bllc\\b|linfoc[ií]tica cr[oô]nica|btki?|bcl.?2"),
    T("leucemias", "Leucemias agudas e LMC", "", "leucemia (mieloide|aguda|linfobl)|\\blma\\b|\\blla\\b|\\blmc\\b|mieloide"),
    T("mieloma", "Mieloma e doenças plasmocitárias", "", "mielom|amiloid|plasmocit|gamopat"),
    T("mds", "Mielodisplasia e mieloproliferativas", "", "mielodispl|\\bsmd\\b|mieloproliferat|mielofibros|policitemia|trombocitemia|jak.?2"),
    T("transplante", "Transplante e terapia celular", "", "transplante|car.?t\\b|terapia celular|\\bdech\\b|\\btmo\\b"),
    T("trombose", "Trombose e anticoagulação", "", "trombo|\\btev\\b|anticoag|antiplaq|heparina|\\bdoac|profilaxia (farmac|e trat)|\\bavc\\b|artesia"),
    T("hemostasia", "Hemofilia e sangramento", "", "hemofil|hemorr|sangramento|von willebrand|hemostasia|fator (viii|ix)|plaquetop"),
    T("anemias", "Anemias, falciforme e ferro", "", "anemia|falcifor|talassem|ferro|\\bhpn\\b|hemoglobin|apl[aá]sica|\\bpbm\\b"),
    T("hemoterapia", "Hemoterapia e transfusão", "", "transfus|hemoterap|banco de sangue|doador|hemocompon"),
    T("imunoterapia", "Imunoterapia e novas terapias", "", "imunoterap|biespec|anticorpo|novas terapias|inibidor"),
    T("diagnostico", "Diagnóstico, imagem e doença residual", "", "pet.?ct|radi[oô]mica|\\bdrm\\b|dna tumoral|citogen|imunofeno|laborat|molecular|classifica|microambiente"),
    T("infeccao", "Infecção e suporte", "", "infec|covid|vacina|neutropen|suporte|radioterap"),
    T("idoso", "Idosos e pacientes frágeis", "", "idos|fr[aá]gil|fr[aá]geis|geri[aá]tr"),
    T("acesso", "Acesso, gestão e pesquisa", "", "acesso|\\bsus\\b|registro|implementa|pesquisa|diretriz|consenso"),
    T("inovacao", "Inovação e IA", "", "intelig[eê]ncia artificial|\\bia\\b|inova[cç]|digital"),
  ],
};

/**
 * O mesmo assunto tem UMA regra (Guardião, 23/12/2026). Tema que é também uma linha de produto usa a regra da linha: antes, "aorta" era 11,5% das aulas na
 * tela de sinais e 15% na de temas, porque cada uma tinha o próprio dicionário. Quem classifica é temasDe (components/livro.ts); o texto aqui só vale para
 * tema que não é linha (ex.: diretrizes, inovação).
 */
export const TEMA_LINHA: Record<string, Record<string, string>> = {
  vascular: { aorta: "aorta", dap: "dap", pe: "feridas", carotida: "carotidas", venoso: "varizes", trombose: "trombose", "venoso-profundo": "venoso", acesso: "acesso", linfedema: "linfedema", lipedema: "lipedema", malformacao: "malformacoes", embolizacao: "embolizacao", visceral: "visceral", imagem: "diag_vasc", trauma: "trauma_vasc" },
  cardiologia: { ic: "ic", coronaria: "coronaria", arritmia: "ritmo", valvar: "valvas", congenitas: "congenitas", imagem: "diag_cardio" },
  urologia: { litiase: "litiase", incontinencia: "incontinencia", reconstrucao: "reconstrucao" },
  ortopedia: { joelho: "joelho", quadril: "quadril", ombro: "ombro", coluna: "coluna", trauma: "trauma_orto", pe: "pe" },
};
/** tema que corresponde à linha da pessoa: Palestrantes e Temas já abrem nele. Várias linhas: vazio (vale a área inteira) */
export const temaDaLinha = (area: string, fam?: { id: string; label: string; short: string; members?: unknown } | null): string => {
  if (!THEMES[area] || !fam || fam.members) return "";
  return Object.entries(TEMA_LINHA[area] || {}).find(([, l]) => l === fam.id)?.[0] || `linha:${fam.id}`;
};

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
/** "no Rio de Janeiro", "na Bahia", "em São Paulo" · e com "de": "do Rio de Janeiro", "da Bahia", "de São Paulo" */
const UF_O = new Set(["AC", "AM", "AP", "CE", "DF", "ES", "MA", "MS", "MT", "PA", "PR", "PI", "RJ", "RN", "RS", "TO"]), UF_A = new Set(["BA", "PB"]);
/** com artigo, como sujeito: "a Bahia", "o Paraná", "São Paulo" */
export const oUF = (u?: string | null) => (u && UF_NAMES[u] ? `${UF_O.has(u) ? "o " : UF_A.has(u) ? "a " : ""}${UF_NAMES[u]}` : "o estado");
export const OUF = (u?: string | null) => { const t = oUF(u); return t.charAt(0).toUpperCase() + t.slice(1); };
/** "Inovação, IA e tecnologia" no meio da frase: minúsculas, mas sigla continua sigla */
export const minus = (t: string) => t.replace(/\S+/g, (w) => (/^[A-ZÀ-Ý]{2,}[,;.]?$/.test(w) ? w : w.toLowerCase()));
export const emUF = (u?: string | null) => (u && UF_NAMES[u] ? `${UF_O.has(u) ? "no" : UF_A.has(u) ? "na" : "em"} ${UF_NAMES[u]}` : "no estado");
export const deUF = (u?: string | null) => (u && UF_NAMES[u] ? `${UF_O.has(u) ? "do" : UF_A.has(u) ? "da" : "de"} ${UF_NAMES[u]}` : "do estado");

const juntar = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
/** o lugar dito como gente fala: "em São Paulo e no Paraná" · "nos seus 5 estados" · "no Brasil" (nunca "no seu recorte") */
export const noLugar = (ufs: string[]) => (!ufs.length ? "no Brasil" : ufs.length <= 3 ? juntar(ufs.map(emUF)) : `nos seus ${ufs.length} estados`);
export const doLugar = (ufs: string[]) => (!ufs.length ? "do Brasil" : ufs.length <= 3 ? juntar(ufs.map(deUF)) : `dos seus ${ufs.length} estados`);
/** Nome do lugar para arquivo e rótulo: [] = "Brasil inteiro"; ["BA"] = "Bahia"; 4+ estados = siglas. */
export const nomeLugar = (ufs: string[]) => (!ufs.length ? "Brasil inteiro" : ufs.length <= 3 ? juntar(ufs.map((u) => UF_NAMES[u] || u)) : ufs.join(", "));
/** Estados de um filtro de tela (useUfScope): "__br" = Brasil inteiro; vazio = os estados da pessoa. */
export const ufsDe = (sc: { uf: string; mine: string[] }) => (sc.uf === "__br" ? [] : sc.uf ? [sc.uf] : sc.mine);
export const maiu = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
