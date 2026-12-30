/**
 * O QUE A LONORA JÁ APRENDEU (26/12/2026, ordem do Thiago): todo erro achado vira uma linha aqui, com a trava que impede de repetir.
 * `trava` = trecho que TEM de existir no arquivo da conferência. Lição sem trava viva não deixa publicar (regras.ts).
 * Escrever em português simples; nunca nome de pessoa, de empresa ou de ferramenta.
 */
export type Licao = { em: string; erro: string; hoje: string; trava: [arquivo: string, trecho: string] };
const A = "scripts/auditoria.ts", R = "scripts/guardiao/regras.ts";
export const LICOES: Licao[] = [
  { em: "2026-12-29", erro: "A tela e a planilha do ambulatório deixavam de fora as unidades sem nome no cadastro (483 de 868), e um estado sem produção mostrava o Brasil sem avisar", hoje: "Unidade sem nome entra pelo CNES, na lista, na planilha e no total; estado sem produção diz isso e oferece o Brasil.", trava: [R, "ambulatório: unidades sem nome entram na lista e na planilha"] },
  { em: "2026-12-29", erro: "A ficha do congresso mostrava “O mercado na Bahia” com o Brasil escolhido, sem dizer que era o estado da sede", hoje: "O mercado da ficha segue o que a pessoa escolheu ver; o estado da sede só aparece dito como sede.", trava: [R, "congresso: o mercado segue o que a pessoa escolheu"] },
  { em: "2026-12-29", erro: "Publicações de valva aórtica (TAVI) e de anatomia de animal entravam na linha aorta", hoje: "Valva aórtica é cardiologia e estudo em animal fica fora da tela.", trava: [R, "publicação: valva aórtica não é aorta"] },
  { em: "2026-12-29", erro: "O painel lia só as 80 últimas leituras dos motores e escondia base sem leitura ou lida em parte", hoje: "Cada base tem a sua última leitura buscada; parcial e sem registro aparecem em laranja.", trava: [R, "estado das bases: nenhuma base some"] },
  { em: "2026-12-29", erro: "Programações apareciam como “não encontrada”, palavra que não diz o que está acontecendo", hoje: "Buscando programação, Em verificação ou Programação ainda sem confirmação, sempre com a próxima ação quando existe.", trava: [R, "tela sem palavra negativa sem saída"] },
  { em: "2026-12-29", erro: "O ano 2027 não aparecia no filtro de Programações porque os anos vinham só da aba aberta", hoje: "Os anos vêm de todos os congressos; o ano diz quantos estão cadastrados e quantos têm programação.", trava: [R, "programações: os anos vêm de todos os congressos (2027 aparece)"] },
  { em: "2026-12-29", erro: "Evento conjunto (“23ª Jornada + 8º Simpósio”) seria barrado por ter duas edições no nome", hoje: "Todas as edições escritas no nome do congresso valem.", trava: [R, "evento conjunto: as duas edições do nome valem"] },
  { em: "2026-12-29", erro: "Uma lista da Personal mostrava um resultado por vez, rodando sozinho", hoje: "Toda lista mostra tudo à vista ou abre por inteiro com um toque.", trava: [R, "nada roda sozinho escondendo o resto"] },
  { em: "2026-12-29", erro: "Um PDF do 28º Congresso de Enfermagem ficou ligado ao I Simpósio Vascular Entre Nós: o site oficial estava cadastrado errado, e “São Paulo” e “Santa Casa” bastaram para o robô", hoje: "Só sigla, edição ou o nome do próprio evento provam o documento; cidade, instituição, tema ou ano não bastam, nem no site oficial. Arquivo que anuncia outro evento não fica em congresso nenhum.", trava: [R, "arquivo de outro congresso"] },
  { em: "2026-12-27", erro: "Em quatro sessões especiais do congresso brasileiro de vascular, cada médico aparecia com o título da sessão, e não com a própria aula", hoje: "A programação foi relida inteira na fonte, aula por aula, com quem presidiu, moderou e debateu.", trava: [R, "título de sessão administrativa não é aula"] },
  { em: "2026-12-27", erro: "Fichas de médico já retiradas continuavam ligadas a hospitais", hoje: "A ligação com o hospital acompanha a ficha, todo dia.", trava: [R, "ficha retirada leva o vínculo de hospital junto"] },
  { em: "2026-12-26", erro: "Aula ligada ao médico errado, por nome parecido", hoje: "O nome inteiro é comparado com o que está escrito na fonte. Se não bate, a aula some da tela.", trava: [A, "D26 aula na ficha de outra pessoa"] },
  { em: "2026-12-26", erro: "Programação de um ano em congresso de outro", hoje: "Só entra a programação que prova ser daquela edição.", trava: [A, "D19 programação sem prova"] },
  { em: "2026-12-26", erro: "A mesma programação em dois congressos", hoje: "Uma programação pertence a um congresso só.", trava: [A, "D13 mesma programação em dois congressos"] },
  { em: "2026-12-26", erro: "Programação já lida aparecia como não publicada", hoje: "A situação vem das aulas gravadas, e nenhuma tela afirma que um congresso não publicou.", trava: [A, "D22 programação lida com situação errada"] },
  { em: "2026-12-26", erro: "Nome cortado, ou título de aula que era o nome de uma pessoa", hoje: "Leitura com defeito não entra na base.", trava: [A, "D24 linha com defeito de leitura"] },
  { em: "2026-12-26", erro: "Texto de exemplo de site lido como palestrante", hoje: "Texto de modelo é reconhecido e recusado.", trava: [A, "D25 programação mal lida"] },
  { em: "2026-12-26", erro: "Duas pessoas na mesma ficha", hoje: "Ficha com dois nomes é apontada no mesmo dia.", trava: [A, "D17 duas pessoas numa ficha"] },
  { em: "2026-12-26", erro: "Notícia cadastrada como congresso", hoje: "Nome com jeito de notícia não vira congresso.", trava: [A, "D29 nome que não é de congresso"] },
  { em: "2026-12-26", erro: "Médico perdia o hospital quando duas fichas eram unidas", hoje: "A ligação com o hospital acompanha a ficha que ficou.", trava: [A, "D27 hospital ligado a ficha antiga"] },
  { em: "2026-12-26", erro: "Aula sem o link de onde veio", hoje: "Toda aula leva o link de quem publicou.", trava: [A, "D31 aula sem o nome da fonte ou sem link"] },
  { em: "2026-12-26", erro: "Um congresso só falava por um estado inteiro", hoje: "Estado só entra em comparação com 3 ou mais programações lidas.", trava: [R, "um congresso não é um estado"] },
  { em: "2026-12-26", erro: "Busca não achava o médico com um erro de grafia", hoje: "A busca aceita grafia parecida, e a pergunta escrita também.", trava: [R, "júlio peclati"] },
  { em: "2026-12-26", erro: "“Quais congressos vêm aí?” era lido como pergunta sobre inteligência artificial (IA, AI)", hoje: "A pergunta é entendida pelo sentido, e palavra comum sozinha nunca vira tema.", trava: [R, "não é inteligência artificial"] },
  { em: "2026-12-26", erro: "O site mostrava congresso de 2027 com o número de aulas de 2026", hoje: "No site, cada edição só mostra o que é dela, e o mesmo número tem um valor só na página.", trava: [R, "site: congresso futuro sem aula de outro ano"] },
  { em: "2026-12-26", erro: "Ao corrigir a grafia de um médico, a forma escrita na fonte se perdia e a aula sumia da tela", hoje: "A forma da fonte fica guardada na ficha, ao lado do nome corrigido.", trava: [R, "corrigir a grafia guarda o nome da fonte"] },
  { em: "2026-12-26", erro: "Duas marcas internas do site guardavam o número antigo, sem aparecer na tela", hoje: "A marca interna é comparada com o número escrito, antes de publicar.", trava: [R, "site: número que conta"] },
  { em: "2026-12-26", erro: "Show e coquetel contavam como aula", hoje: "Atração, festa e intervalo aparecem na programação, mas não entram na conta.", trava: [R, "show não é aula"] },
  { em: "2026-12-24", erro: "O mesmo número com valores diferentes em duas telas", hoje: "As telas são abertas e lidas todo dia, e os números precisam ser iguais.", trava: ["scripts/guardiao/telas.ts", "está escrito igual em todas as telas"] },
  { em: "2026-12-23", erro: "Texto por cima de texto ou cortado no celular", hoje: "O desenho é medido em 10 larguras antes de publicar.", trava: ["scripts/guardiao/desenho.ts", "larguras"] },
];
