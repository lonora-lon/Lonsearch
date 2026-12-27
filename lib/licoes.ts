/**
 * O QUE A LONORA JÁ APRENDEU (26/12/2026, ordem do Thiago): todo erro achado vira uma linha aqui, com a trava que impede de repetir.
 * `trava` = trecho que TEM de existir no arquivo da conferência. Lição sem trava viva não deixa publicar (regras.ts).
 * Escrever em português simples; nunca nome de pessoa, de empresa ou de ferramenta.
 */
export type Licao = { em: string; erro: string; hoje: string; trava: [arquivo: string, trecho: string] };
const A = "scripts/auditoria.ts", R = "scripts/guardiao/regras.ts";
export const LICOES: Licao[] = [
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
