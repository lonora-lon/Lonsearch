import LG from "./ligacao.json";
const pc1 = (v: number) => `${(Math.round(v * 1000) / 10).toLocaleString("pt-BR")}%`; // GUARDIAO-OK: sem ciclo com conta.ts
/** quanto a ligação médico e hospital acerta, medido por fonte independente (scripts/guardiao/ligacao.ts) */
export const ACERTO = `Medimos o acerto por uma fonte que não participa da ligação: em ${LG.n} médicos com artigo publicado, o estado do hospital foi o mesmo da instituição declarada no artigo em ${pc1(LG.bate)} dos casos. Descontada a coincidência por sorte, pelo menos ${Math.floor(LG.piso * 10)} em cada 10 ligações por nome idêntico estão certas.`;
/**
 * Prova do número (23/12/2026): para cada número de destaque, de onde ele vem, de que período, quando a Lonora leu, como foi contado e o que ele não mostra.
 * Um lugar só: a mesma prova aparece na tela, no PowerPoint e na planilha. Texto fixo, escrito por gente; a data e o período saem da própria base.
 * Número sem entrada aqui não ganha prova (melhor não mostrar do que explicar errado).
 */
export type BaseK = "SUS" | "SIA" | "CNES" | "PNCP" | "CONG" | "CIENCIA" | "ESTUDOS" | "ANS" | "ANVISA" | "TECNO" | "COMEX" | "CIHA" | "CONITEC";
type Run = { motor: string; finished_at: string | null; status: string };
type LoMin = { comps: string[]; full: boolean; runs: Run[]; hospitals: { ref_comp: string }[]; gapUF: Map<string, string[]>; ans?: { ready: boolean; from: string; to: string } | null };
const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
const mm = (c?: string) => (c && c.length === 6 ? `${MES[Number(c.slice(4)) - 1]}/${c.slice(0, 4)}` : "");
export const BASES: Record<BaseK, { n: string; o: string; u: string; m: string; a: string }> = {
  SUS: { n: "Produção hospitalar do SUS (SIH)", o: "Ministério da Saúde, DATASUS", u: "https://datasus.saude.gov.br/", m: "M02 ", a: "sai com 2 a 3 meses de atraso" },
  SIA: { n: "Produção ambulatorial do SUS (SIA)", o: "Ministério da Saúde, DATASUS", u: "https://datasus.saude.gov.br/", m: "M16 ", a: "sai com 2 a 3 meses de atraso" },
  CNES: { n: "Cadastro Nacional de Estabelecimentos de Saúde (CNES)", o: "Ministério da Saúde", u: "https://cnes.datasus.gov.br/", m: "M04 ", a: "é atualizado todo mês pelos próprios hospitais" },
  PNCP: { n: "Portal Nacional de Contratações Públicas (PNCP)", o: "Governo federal", u: "https://pncp.gov.br/", m: "M05 ", a: "é publicado todo dia pelos órgãos" },
  CONG: { n: "Programações públicas de congressos", o: "Sites de congressos e sociedades médicas", u: "", m: "", a: "a Lonora procura novas programações todo dia" },
  CIENCIA: { n: "Publicações científicas (OpenAlex e PubMed)", o: "OpenAlex e National Library of Medicine", u: "https://openalex.org/", m: "M09 ", a: "é atualizado toda semana" },
  ESTUDOS: { n: "Registro de estudos clínicos (ClinicalTrials.gov)", o: "National Library of Medicine", u: "https://clinicaltrials.gov/", m: "M10 ", a: "é atualizado pelos responsáveis de cada estudo" },
  ANS: { n: "Internações pagas por planos de saúde (D-TISS)", o: "Agência Nacional de Saúde Suplementar (ANS)", u: "https://www.gov.br/ans/", m: "M06 ", a: "só entram 12 meses fechados" },
  ANVISA: { n: "Registro de dispositivos médicos", o: "Agência Nacional de Vigilância Sanitária (Anvisa)", u: "https://consultas.anvisa.gov.br/", m: "M15 ", a: "é atualizado toda semana" },
  TECNO: { n: "Notificações de tecnovigilância", o: "Agência Nacional de Vigilância Sanitária (Anvisa)", u: "https://www.gov.br/anvisa/", m: "M15 ", a: "é atualizado pela Anvisa" },
  COMEX: { n: "Comércio exterior (Comex Stat)", o: "Ministério do Desenvolvimento, Indústria, Comércio e Serviços", u: "https://comexstat.mdic.gov.br/", m: "M17 ", a: "sai todo mês" },
  CIHA: { n: "Comunicação de internação (CIHA)", o: "Ministério da Saúde, DATASUS", u: "https://datasus.saude.gov.br/", m: "M22b ", a: "depende do que cada hospital informa" },
  CONITEC: { n: "Decisões da Conitec", o: "Ministério da Saúde", u: "https://www.gov.br/conitec/", m: "M15 ", a: "sai a cada decisão" },
};
const L = {
  sus: "Só o que o SUS pagou. Plano de saúde e particular ficam de fora.",
  liga: "O médico só é ligado ao hospital quando o nome bate e há um único candidato no cadastro. Na dúvida, não liga; por isso o número real pode ser maior, e pode haver homônimo. " + ACERTO,
  prog: "Depende das programações que já foram lidas. Congresso sem programação publicada ou lida não entra na conta.",
  edital: "Só os editais publicados no portal nacional. Órgão que publica em outro lugar não aparece.",
};
type R = { b: BaseK[]; c: string; l: string; p?: "ant" | "hoje" | "livre"; n?: "Fato" | "Estimativa"; t?: string };
/** a chave é o nome do número como aparece na tela */
export const PR: Record<string, R> = {
  "Volume no SUS": { b: ["SUS"], c: "Soma dos procedimentos aprovados pelo SUS com os códigos da linha, em todos os hospitais do lugar escolhido.", l: L.sus },
  "O peso no Brasil": { b: ["SUS"], c: "Procedimentos do lugar escolhido divididos pelos do Brasil, no mesmo período e com os mesmos códigos.", l: L.sus },
  "Quantos hospitais fazem": { b: ["SUS"], c: "Hospitais com pelo menos um procedimento da linha no período. Cada hospital conta uma vez.", l: L.sus },
  "Metade do volume": { b: ["SUS"], c: "Hospitais em ordem de volume, somados do maior para o menor até chegar à metade do total do lugar.", l: L.sus },
  "Variação em um ano": { b: ["SUS"], c: "Os 12 meses mais recentes contra os 12 anteriores, só com estados que têm os 24 meses completos e pelo menos 30 procedimentos antes. Só vira alta ou queda quando passa da oscilação normal dos hospitais, com 95% de confiança; dentro dela, a Lonora diz estável.", l: "Mostra o que mudou, não o motivo. Estado com mês ainda não publicado fica fora da comparação." },
  "Com médico no palco": { b: ["CONG", "CNES", "SUS"], c: "Hospitais com volume da linha onde atende pelo menos um médico que deu ou vai dar aula sobre ela, nos congressos dos últimos 24 meses e nos próximos.", l: L.liga, p: "livre", t: "Últimos 24 meses e próximos congressos" },
  "O tema nas aulas": { b: ["CONG"], c: "Aulas sobre a linha divididas por todas as aulas das programações lidas no ano. Mesa, abertura e intervalo não contam. Só entram anos com 100 aulas ou mais.", l: "Os congressos lidos mudam de um ano para o outro, então a comparação entre anos é uma referência. " + L.prog, p: "livre", t: "Por ano do congresso" },
  "Publicações por ano": { b: ["CIENCIA"], c: "Artigos sobre a linha com pelo menos um autor de instituição no Brasil, contados uma vez pelo ano da publicação.", l: "Afiliação brasileira não comprova especialidade. Artigo recente pode demorar a aparecer.", p: "livre", t: "Por ano da publicação" },
  // capas das outras telas
  "O que faz": { b: ["SUS"], c: "Procedimentos da linha aprovados pelo SUS neste hospital.", l: L.sus },
  "O que fez": { b: ["SUS"], c: "Procedimentos da linha aprovados pelo SUS neste hospital, no período anterior.", l: L.sus, p: "ant" },
  "A equipe": { b: ["CNES"], c: "Especialistas da área no cadastro do hospital. Cada pessoa conta uma vez.", l: "É o que o hospital declarou. Cadastro atrasado pode ter gente a mais ou a menos.", p: "hoje" },
  "Com que estrutura": { b: ["CNES"], c: "Habilitações e equipamentos da linha no cadastro do hospital.", l: "Ter o equipamento no cadastro não garante que ele esteja em uso.", p: "hoje" },
  "Que lugar ocupa": { b: ["SUS"], c: "Hospitais com a linha, do maior para o menor número de procedimentos aprovados pelo SUS. Empate divide o mesmo lugar.", l: "Mostra só volume pago pelo SUS. Não fala da qualidade do atendimento." },
  "Congressos por perto": { b: ["CONG"], c: "Congressos da área com data anunciada no estado do hospital, nos próximos 12 meses.", l: "Congresso que ainda não divulgou a data fica fora.", p: "livre", t: "Próximos 12 meses" },
  "Hospital que mais faz": { b: ["SUS"], c: "O hospital do lugar escolhido com mais procedimentos da linha aprovados pelo SUS em 12 meses. Toda lista de hospitais da Lonora segue essa ordem.", l: "Mostra só volume pago pelo SUS. Não avalia médico nem qualidade do atendimento." },
  "Pagos pelo SUS": { b: ["SUS"], c: "Soma do valor aprovado das internações com procedimento da linha.", l: "É reembolso ao hospital, não faturamento nem preço de produto." },
  "Pagos por planos": { b: ["ANS"], c: "Soma do valor das internações com procedimento da linha pagas por planos de saúde.", l: "Não inclui o particular pago do próprio bolso. Nunca é somado ao SUS." },
  "Publicados em um ano": { b: ["PNCP"], c: "Editais publicados nos últimos 12 meses com pelo menos um item da linha. Edital de serviço fica fora.", l: L.edital, p: "livre", t: "Últimos 12 meses" },
  "Preço típico": { b: ["PNCP"], c: "Mediana dos preços homologados por unidade: metade saiu por mais, metade por menos. Um voto por edital. Caixa com 10 é dividida por 10.", l: "Só compra pública com resultado publicado. Mostra o que foi pago, não quanto deveria custar.", p: "livre", t: "Editais com resultado publicado" },
  "Valor estimado": { b: ["PNCP"], c: "Soma do valor estimado pelos órgãos, só nos itens da linha. Edital republicado em até 90 dias conta uma vez.", l: "É estimativa do órgão antes da disputa, não preço contratado.", p: "livre", t: "Editais do período mostrado na tela", n: "Estimativa" },
  "Editais públicos": { b: ["PNCP"], c: "Editais com pelo menos um item da linha na base, abertos e encerrados.", l: L.edital, p: "livre", t: "Tudo o que está na base" },
  "Estudos clínicos": { b: ["ESTUDOS"], c: "Estudos da linha com pelo menos um centro no Brasil, contados pelo número de registro.", l: "Depende do que o responsável pelo estudo mantém atualizado.", p: "livre", t: "Registros desde 2015" },
  "Na ciência": { b: ["CIENCIA"], c: "Artigos sobre a linha com pelo menos um autor de instituição no Brasil.", l: "Afiliação brasileira não comprova especialidade.", p: "livre", t: "Desde 2021" },
  "Liberados pela Anvisa": { b: ["ANVISA"], c: "Registros válidos hoje, encontrados pelo nome técnico do produto.", l: "Nome técnico ambíguo fica fora. Um registro pode cobrir vários modelos.", p: "hoje" },
  "Problemas notificados": { b: ["TECNO"], c: "Notificações recebidas pela Anvisa na categoria do produto.", l: "Notificação não prova defeito nem culpa de ninguém.", p: "livre", t: "Ano mostrado no número" },
  "Importação": { b: ["COMEX"], c: "Valor importado, em dólar, na categoria fiscal do produto.", l: "A categoria fiscal pode reunir mais de um tipo de produto.", p: "livre", t: "12 meses", n: "Estimativa" },
  "Última decisão no SUS": { b: ["CONITEC"], c: "Decisão mais recente da Conitec com o nome da linha.", l: "Vale o texto oficial da decisão.", p: "livre", t: "Ano mostrado no número" },
  "No palco": { b: ["CONG"], c: "Aulas distintas da programação. A mesma aula com três palestrantes conta uma vez.", l: L.prog, p: "livre", t: "Edição indicada na tela" },
  "Do seu tema": { b: ["CONG"], c: "Aulas cujo título fala da linha. Quando o título é genérico, vale o nome da sessão.", l: "Título que não cita o assunto pode ficar de fora.", p: "livre", t: "Edição indicada na tela" },
  "Onde eles atendem": { b: ["CONG", "CNES", "SUS"], c: "Hospitais com volume da linha onde os palestrantes atendem, segundo o cadastro público. Cada hospital conta uma vez.", l: L.liga },
  "O peso no mercado": { b: ["CONG", "CNES", "SUS"], c: "Procedimentos da linha feitos nesses hospitais divididos pelos do Brasil.", l: L.liga + " O número fala dos hospitais, não do que cada médico fez." },
  "Quem sobe ao palco": { b: ["CONG", "CNES"], c: "Médicos desses hospitais que deram ou vão dar aula. Cada pessoa conta uma vez.", l: L.liga, p: "livre", t: "Congressos lidos na base" },
  "Congressos no calendário": { b: ["CONG"], c: "Congressos da área com data de hoje em diante.", l: "Congresso ainda não anunciado não aparece.", p: "hoje" },
  "Congressos lidos": { b: ["CONG"], c: "Congressos com programação na base.", l: L.prog, p: "livre", t: "Desde 2021" },
};
export type Prova = { k: string; v: string; nat: string; fontes: { n: string; o: string; u: string; a: string; lido: string }[]; periodo: string; como: string; limite: string };
const dia = (s?: string | null) => (s ? new Date(s).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "");
export function provaDe(lo: LoMin | null | undefined, k: string, v: string): Prova | null {
  const r = PR[k]; if (!r) return null; const ref = lo?.hospitals[0]?.ref_comp || lo?.comps[lo.comps.length - 1] || "";
  const back = (c: string, n: number) => { if (c.length !== 6) return ""; const d = new Date(Date.UTC(Number(c.slice(0, 4)), Number(c.slice(4)) - 1 - n, 1)); return `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, "0")}`; };
  const lido = (b: BaseK) => { const m = BASES[b].m; if (!m) return ""; const x = (lo?.runs || []).filter((q) => q.motor.startsWith(m) && q.finished_at && /^(ok|parcial)$/.test(q.status)).sort((a, z) => (z.finished_at || "").localeCompare(a.finished_at || ""))[0]; return dia(x?.finished_at); };
  const ans = lo?.ans?.ready ? `${mm(lo.ans.from)} a ${mm(lo.ans.to)}` : "";
  const periodo = r.t || (r.p === "hoje" ? "Situação de hoje" : r.b[0] === "ANS" ? ans : r.p === "ant" ? `${mm(back(ref, 23))} a ${mm(back(ref, 12))}` : ref ? `${mm(back(ref, 11))} a ${mm(ref)}` : "");
  return { k, v, nat: r.n || "Fato", periodo, como: r.c, limite: r.l, fontes: r.b.map((b) => ({ n: BASES[b].n, o: BASES[b].o, u: BASES[b].u, a: BASES[b].a, lido: lido(b) })) };
}
/** uma linha por prova, para planilha e cópia */
export const PROVA_CAB = ["Número", "Valor", "Tipo", "Período", "Fonte", "Endereço oficial", "Lido pela Lonora em", "Como foi contado", "O que não mostra"];
export const provaLinha = (p: Prova) => [p.k, p.v, p.nat, p.periodo, p.fontes.map((f) => `${f.n}, ${f.o}`).join("; "), p.fontes.map((f) => f.u).filter(Boolean).join(" "), p.fontes.map((f) => f.lido).filter(Boolean).join("; ") || "Todo dia", p.como, p.limite];

/** quem responde pelo quê (pedido do Thiago, 23/12): o mesmo texto na tela, no PowerPoint e na planilha */
export const RESP = [
  "O dado é de quem o publicou. Cada número traz a fonte, o período e, quando a fonte é uma base oficial, o dia em que foi lida.",
  "A Lonora reúne, cruza e calcula. Não cria nem altera o dado de origem, e não fala em nome dos órgãos, dos hospitais nem dos congressos.",
  "Erro ou atraso na origem é corrigido por quem publicou. Erro de leitura ou de conta, a Lonora corrige: avise em Privacidade, no fim da página.",
  "Conteúdo informativo. Não é recomendação comercial, médica nem jurídica.",
];
/** as bases citadas nas provas, uma linha cada */
export const basesDe = (ps: Prova[]) => [...new Map(ps.flatMap((p) => p.fontes).map((f) => [f.n, f])).values()];
