/** Sala de controle: as peças do sistema em linguagem simples (sem código interno na tela) e como ler o estado real de cada uma. */
import { ATIVAS } from "@/lib/intel/ativas";
import { AREA_META } from "../pages/Home";
import type { Area } from "../store";
import { NF } from "../../lib/intel/nf";

export type Status = {
  at: string;
  tables: { t: string; n: number }[] | null;
  motors: { motor: string; family?: string; started_at: string; finished_at: string | null; status: string | null; accepted: number | null; rejected: number | null; notes: any }[] | null;
  runs: { area: string; status: string; trigger: string; started_at: string; finished_at: string | null; sources_ok: number; sources_error: number; accepted: number; new_count: number; programs_found: number; requests: number }[] | null;
  crons: { name: string; schedule: string; active: boolean; last: { status: string; start: string; end: string; msg: string } | null }[] | null;
  quarantine: { motor: string; reason: string; n: number }[] | null;
  signals: { family: string; n: number; last: string }[] | null;
  fresh: Record<string, any>;
  motor_hist?: { motor: string; s: string; f: string | null; st: string | null; a: number | null; r: number | null }[] | null;
  run_hist?: { area: string; s: string; st: string; t: string; n: number; p: number; ms: number; req: number }[] | null;
  sources?: { id: string; name: string; url: string; area: string; kind: string; layer: string | null; region: string | null; on: boolean; st: string | null; err: string | null; found: number | null; ms: number | null; at: string | null }[] | null;
  pulse24?: { h: string; n: number }[] | null;
  leads?: { n: number; week: number; last: string | null } | null;
  files?: { n: number; ok: number; review: number; week: number; last: string | null } | null;
  pairs?: number | null; db_mb?: number | null;
};
export type State = "ok" | "warn" | "err" | "idle" | "run" | "plan";
export type Live = { state: State; lines: string[] };
export type Node = { id: string; col: number; label: string; sub: string; what: string; from: string; to: string; rule?: string; when?: string; live?: (s: Status, now: number) => Live };

const QUAIS = (x: string) => `${ATIVAS.length === 1 ? `Área ${ATIVAS[0]}` : `${ATIVAS.length} áreas`}, ${x}`;
export const H = 3600e3;
export const ago = (iso?: string | null, now = Date.now()) => {
  if (!iso) return "aguardando";
  const m = Math.round((now - Date.parse(iso)) / 60000);
  if (m < 1) return "agora"; if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60); if (h < 48) return `há ${h} h`;
  { const d = Math.round(h / 24); return `há ${d} dia${d === 1 ? "" : "s"}`; }
};
export const n = (x?: number | null) => (x == null ? "" : NF.format(Math.round(x)));
export const brt = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Próxima execução de uma expressão cron (5 campos, UTC): números, *, listas, intervalos e passos. */
export function nextCron(expr: string, from = new Date()): Date | null {
  const f = expr.trim().split(/\s+/); if (f.length !== 5) return null;
  const parse = (s: string, lo: number, hi: number) => {
    const set = new Set<number>();
    for (const part of s.split(",")) {
      const [range, stepS] = part.split("/"); const step = Number(stepS || 1);
      const [a, b] = range === "*" ? [lo, hi] : range.includes("-") ? range.split("-").map(Number) : [Number(range), stepS ? hi : Number(range)];
      for (let v = a; v <= b; v += step) set.add(v);
    }
    return set;
  };
  const [mi, ho, dm, mo, dw] = [parse(f[0], 0, 59), parse(f[1], 0, 23), parse(f[2], 1, 31), parse(f[3], 1, 12), parse(f[4], 0, 6)];
  const d = new Date(from.getTime()); d.setUTCSeconds(0, 0); d.setUTCMinutes(d.getUTCMinutes() + 1);
  for (let i = 0; i < 60 * 24 * 40; i++) {
    const domOk = f[2] === "*" ? true : dm.has(d.getUTCDate()), dowOk = f[4] === "*" ? true : dw.has(d.getUTCDay());
    const dayOk = f[2] !== "*" && f[4] !== "*" ? domOk || dowOk : domOk && dowOk;
    if (mi.has(d.getUTCMinutes()) && ho.has(d.getUTCHours()) && mo.has(d.getUTCMonth() + 1) && dayOk) return d;
    d.setUTCMinutes(d.getUTCMinutes() + 1);
  }
  return null;
}
export const GHA = [
  { k: "semanal", cron: "0 6 * * 1", l: "Todos os motores · segunda 03:00" },
  { k: "diario", cron: "30 11 * * *", l: "Compras públicas · todo dia 08:30" },
  { k: "ans", cron: "0 7 6 * *", l: "Mercado privado ANS · dia 6, 04:00" },
  { k: "nav", cron: "30 10 * * *", l: "Robô de navegador · todo dia 07:30" },
  { k: "guarda", cron: "30 16 * * *", l: "Guardião e Vigia · todo dia 13:30" },
  { k: "ter", cron: "0 6 * * 2", l: "Ambulatório, particular, Anvisa e Comex · terça 03:00" },
  { k: "qua", cron: "0 6 * * 3", l: "CIHA, contratos, PubMed, beneficiários e mantenedoras · quarta 03:00" },
];

/** Quando cada motor roda (chave da agenda em GHA). */
export const WHEN: Record<string, string> = { "M05 ": "diario", "M06 ": "ans", "M16 ": "ter", "M22 ": "ter", "M15 ": "ter", "M17 ": "ter", "M22b ": "qua", "M05c ": "qua", "M09b ": "qua", "M06b ": "qua", "M03b ": "qua", "M05b ": "demanda" };
export const nextOf = (pre: string) => { const g = GHA.find((x) => x.k === (WHEN[pre] || "semanal")); return g ? nextCron(g.cron) : null; };
/** Último registro de um motor pelo prefixo do nome gravado em lo_motor_runs. */
export const lastRun = (s: Status, pre: string) => (s.motors || []).filter((x) => x.motor.startsWith(pre)).sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
/** Estado de um motor: "parcial" = leu uma parte e continua de onde parou no próximo ciclo. */
export const motor = (pre: string, maxAgeH: number) => (s: Status, now: number): Live => {
  const m = lastRun(s, pre), nx = nextOf(pre);
  if (!m) return { state: "idle", lines: [`primeira leitura ${nx ? brt(nx) : "no próximo ciclo"}`] };
  const running = !m.finished_at && now - Date.parse(m.started_at) < 6 * H;
  const age = now - Date.parse(m.finished_at || m.started_at);
  const cut = m.status === "interrompido" || (!m.finished_at && !running);
  const part = m.status === "parcial" || !!m.notes?.faltam; // arquivos que ainda faltam = leitura parcial, mesmo quando o motor antigo gravou "ok"
  const state: State = running ? "run" : m.status === "erro" ? "err" : cut || part || age > maxAgeH * H ? "warn" : "ok";
  const what = running ? `lendo agora, começou ${ago(m.started_at, now)}` : `${m.status === "erro" ? "a fonte não respondeu" : cut ? "parou no prazo e retoma" : part ? "leu uma parte e continua no próximo ciclo; última leitura" : "leitura completa"} ${ago(m.finished_at || m.started_at, now)}`;
  return { state, lines: [what, [m.accepted ? `${n(m.accepted)} registros lidos` : m.finished_at && m.status === "ok" ? "nada novo na fonte" : "", m.rejected ? `${n(m.rejected)} retidos na conferência` : ""].filter(Boolean).join(" · ")].filter(Boolean) };
};
/** Proposta da Sala v03 ainda sem coleta (depende de parecer jurídico, contrato ou chave): lilás, "planejado". */
export const plan = (why: string) => (): Live => ({ state: "plan", lines: [why] });
export const table = (names: string[], label = "registros") => (s: Status): Live => {
  const tot = names.reduce((a, t) => a + ((s.tables || []).find((x) => x.t === t)?.n || 0), 0);
  return { state: tot > 0 ? "ok" : "idle", lines: [tot > 0 ? `≈ ${n(tot)} ${label}` : "pronto para o primeiro registro"] };
};

/** estado de uma porta do Guardião (ou do Vigia): a última execução e o que ela achou */
const guarda = (nome: string, max: number) => (s: Status, now: number): Live => {
  const m = (s.motors || []).find((x) => x.motor === nome); if (!m) return { state: "idle", lines: ["primeira conferência ainda não rodou"] };
  const fim = m.finished_at || m.started_at, velho = now - Date.parse(fim) > max * H, ruim = m.rejected || 0, vig = nome.startsWith("Vigia"), N = m.notes || {};
  return { state: m.status === "erro" ? "err" : ruim ? "err" : velho ? "warn" : "ok", lines: vig ? [N.vigiadas ? `${n(N.vigiadas)} ${N.vigiadas === 1 ? "programação vigiada" : "programações vigiadas"}, ${ago(fim, now)}` : `sem programação da equipe para vigiar, ${ago(fim, now)}`, N.mudaram ? `${n(N.mudaram)} ${N.mudaram === 1 ? "mudou" : "mudaram"}` : "", N.sem_leitura ? `${n(N.sem_leitura)} que não consigo vigiar` : ""].filter(Boolean)
    : [m.accepted ? `${n(m.accepted)} conferências certas, ${ago(fim, now)}` : `última conferência ${ago(fim, now)}`, ruim ? `${n(ruim)} ${nome.endsWith("entrega") ? (ruim === 1 ? "base retida" : "bases retidas") : ruim === 1 ? "não bateu" : "não bateram"}` : "", m.status === "erro" ? "a conferência não terminou" : ""].filter(Boolean) };
};

export const NODES: Node[] = [
  // 0 · fontes públicas
  { id: "s_datasus", col: 0, label: "DATASUS", sub: "SIGTAP · SIH · CNES (arquivos)", what: "Arquivos oficiais do Ministério da Saúde: tabela de procedimentos (SIGTAP), internações pagas pelo SUS (SIH/RD) e cadastro mensal de hospitais (CNES: habilitações, equipamentos, leitos e profissionais).", from: "FTP do DATASUS; se cair, o espelho público com os mesmos arquivos.", to: "Motores de procedimentos, produção do SUS e estrutura.", when: "Mensal (publicação do governo)." },
  { id: "s_cnes", col: 0, label: "CNES · API e IBGE", sub: "estabelecimentos e municípios", what: "Ficha pública de cada hospital (nome, CNPJ, mantenedora, cidade) e nomes de municípios do IBGE.", from: "apidadosabertos.saude.gov.br e serviço de localidades do IBGE.", to: "Motor que identifica hospitais." },
  { id: "s_pncp", col: 0, label: "PNCP", sub: "Portal Nacional de Contratações", what: "Editais públicos de compra e o resultado homologado de cada item (valor unitário, quantidade, data).", from: "API pública do PNCP.", to: "Motores de editais públicos e de participação.", rule: "O nome do fornecedor nunca aparece na tela. Só o CNPJ da empresa fornecedora é guardado, em tabela privada, para mostrar a cada cliente apenas a participação dele (com base mínima de 3 outras empresas)." },
  { id: "s_ans", col: 0, label: "ANS · TISS", sub: "planos de saúde (D-TISS)", what: "Internações pagas pelos planos de saúde: procedimento (TUSS), município do prestador, quantidade e valor pago.", from: "dadosabertos.ans.gov.br (arquivos mensais por UF).", to: "Motor que lê os planos de saúde.", rule: "Sem dado de paciente: a Lonora guarda só o total por município, mês e família." },
  { id: "s_sci", col: 0, label: "OpenAlex · PubMed · ClinicalTrials", sub: "ciência e estudos", what: "Publicações científicas com autoria brasileira (OpenAlex e PubMed, deduplicadas por DOI e PMID) e estudos clínicos registrados com centro no Brasil.", from: "APIs públicas OpenAlex, NCBI PubMed e ClinicalTrials.gov.", to: "Motores de publicações, PubMed e estudos clínicos.", rule: "Patrocinador de estudo nunca é pedido à fonte. ReBEC bloqueia acesso automático: não é contornado." },
  { id: "s_sia", col: 0, label: "SIA · CIHA · CNES ST", sub: "ambulatório e fora do SUS", what: "Produção ambulatorial do SUS (SIA, arquivos PA), comunicação de internações por fonte de remuneração (CIHA) e o cadastro de quem atende SUS, plano e particular (CNES ST).", from: "FTP do DATASUS; SIA e CNES também pelo espelho público.", to: "Motores do ambulatório e de quem atende particular." },
  { id: "s_anvisa", col: 0, label: "Anvisa · Conitec", sub: "registros e segurança", what: "Produtos para saúde regularizados, notificações de tecnovigilância e recomendações de incorporação ao SUS.", from: "dados.anvisa.gov.br e planilha oficial da Conitec.", to: "Motor que lê registros da Anvisa.", rule: "Cada cliente vê só os registros do próprio CNPJ; o resto, só agregado por categoria." },
  { id: "s_comex", col: 0, label: "Comex Stat", sub: "importação e exportação", what: "Valor FOB e quantidade por classificação fiscal (NCM) e mês.", from: "API pública do MDIC.", to: "Motor que lê importação e exportação.", rule: "Só categoria; sem empresa." },
  { id: "s_receita", col: 0, label: "Receita · ANS beneficiários", sub: "contexto", what: "CNAE, porte e situação das mantenedoras já na base, e beneficiários de planos por estado.", from: "BrasilAPI (base pública da Receita) e dados abertos da ANS.", to: "Motor de mantenedoras e beneficiários.", rule: "Quadro de sócios vem na resposta e é descartado na leitura: nunca é gravado." },
  { id: "s_web", col: 0, label: "Sites de congressos", sub: "agendas, sociedades, Sympla, AMB", what: "Agendas públicas de sociedades médicas, plataformas de evento e diretórios (Sympla, AMB, DIREVE, calendário bip, notícias).", from: "Páginas públicas, sem passar por login ou CAPTCHA.", to: "Robô de congressos, investigador de programações e robô de navegador." },
  { id: "s_arch", col: 0, label: "Internet Archive", sub: "e Common Crawl", what: "Versões antigas de páginas, para achar a programação de edições passadas que já saíram do ar.", from: "archive.org e Common Crawl.", to: "Investigador de programações." },

  // 1 · orquestração
  { id: "o_gha", col: 1, label: "Relógio dos motores", sub: "GitHub Actions", what: "Roda os motores no horário certo, com credencial temporária (OIDC) trocada no gateway. Nenhum segredo fica no repositório.", from: "Arquivos motores.yml e robos.yml.", to: "Todos os motores de dados, o robô de navegador e o motor de sinais.", when: GHA.map((g) => g.l).join(" · ") },
  { id: "o_cron", col: 1, label: "Relógio do banco", sub: "agenda dentro do Supabase", what: "Dispara a busca diária de congressos e de programações de cada área e recalcula os agregados toda hora.", from: "Tarefas agendadas dentro do banco (assinadas, sem senha exposta).", to: "Robô de congressos e agregados.", live: (s, now) => { const c = s.crons || []; const bad = c.filter((x) => x.last && x.last.status !== "succeeded"); const act = c.filter((x) => x.active).length; return { state: bad.length ? "warn" : act ? "ok" : "idle", lines: [`${act} tarefas ativas`, bad.length ? `${bad.length} com falha na última vez` : "última rodada sem falha"] }; } },
  { id: "o_gw", col: 1, label: "Porta única", sub: "gateway: entrada e leitura", what: "Única porta com permissão de gravar. Faz o login, entrega a chave de leitura do dia, separa dono, cliente e robô, devolve a participação do cliente e alimenta esta sala.", from: "Telas (login), motores e robôs.", to: "Banco de dados.", rule: "Cliente nunca grava nas bases; cada empresa só enxerga os próprios itens salvos.", live: (s) => ({ state: s.at ? "ok" : "err", lines: ["respondendo: esta sala depende dele"] }) },

  // 2 · motores e robôs
  { id: "m01", col: 2, label: "Motor que classifica procedimentos", sub: "SIGTAP", what: "Classifica cada procedimento do SUS numa família de produto (aorta, coronária, joelho…) e no tipo (endovascular, cirurgia aberta…).", from: "DATASUS SIGTAP.", to: "Tabela de procedimentos.", rule: "Regras fixas por família, sem IA. Um código pertence a uma família só.", live: motor("M01 ", 8 * 24) },
  { id: "m02", col: 2, label: "Motor que lê a produção do SUS", sub: "SIH/RD", what: "Soma, por hospital e mês, os procedimentos de cada família pagos pelo SUS.", from: "DATASUS SIH.", to: "Produção SUS e agregados.", live: motor("M02 ", 8 * 24) },
  { id: "m03", col: 2, label: "Motor que identifica hospitais", sub: "CNES", what: "Atualiza a ficha pública dos hospitais que aparecem na produção e nos vínculos.", from: "CNES API e IBGE.", to: "Estabelecimentos.", live: motor("M03 ", 8 * 24) },
  { id: "m04", col: 2, label: "Motor que lê estrutura e especialistas", sub: "CNES mensal", what: "Habilitações, equipamentos, leitos e profissionais por hospital; liga palestrante ao hospital onde atua, só com nome idêntico e candidato único.", from: "DATASUS CNES (HB, EQ, LT, PF).", to: "Capacidade e especialistas.", rule: "Do profissional só nome, ocupação e hospital (o que o CNES já mostra em público). Nunca CPF, CNS ou CRM.", live: motor("M04 ", 8 * 24) },
  { id: "m05", col: 2, label: "Motor que lê editais públicos", sub: "PNCP", what: "Editais com item de cada família, prazos e preço homologado.", from: "PNCP.", to: "Editais e resultados privados.", rule: "Serviço e credenciamento ficam fora; aberto = prazo de hoje em diante e sem resultado.", live: motor("M05 ", 30) },
  { id: "m05c", col: 2, label: "Motor que lê contratos e atas", sub: "PNCP ampliado", what: "Contratos, atas de registro de preço e planos anuais de contratação com item da família: órgão, objeto, valor e vigência.", from: "PNCP.", to: "Compras ampliadas.", rule: "Sem fornecedor. Preço estimado, homologado e contratado ficam separados; nunca somados.", live: motor("M05c ", 24 * 9) },
  { id: "m05b", col: 2, label: "Motor que apoia a participação do cliente", sub: "privado, só do próprio cliente", what: "Completa o CNPJ do fornecedor dos resultados já lidos, para a participação de mercado de cada cliente.", from: "PNCP (resultados).", to: "Resultados privados (sem leitura pública).", live: motor("M05b ", 24 * 40) },
  { id: "m06", col: 2, label: "Motor que lê os planos de saúde", sub: "ANS D-TISS", what: "Internações pagas pelos planos de saúde nas famílias, por município do prestador.", from: "ANS (D-TISS hospitalar).", to: "Mercado privado.", rule: "Lista TUSS curada à mão, espelhando o escopo do SUS. Só agregado.", live: motor("M06 ", 24 * 40) },
  { id: "m09", col: 2, label: "Motor que lê publicações científicas", sub: "OpenAlex", what: "Publicações por família com autoria brasileira.", from: "OpenAlex.", to: "Ciência.", live: motor("M09 ", 8 * 24) },
  { id: "m09b", col: 2, label: "Motor que completa a ciência", sub: "PubMed, sem repetir obra", what: "Completa a ciência com o PubMed, sem repetir o que já veio do OpenAlex.", from: "NCBI PubMed.", to: "Ciência.", live: motor("M09b ", 8 * 24) },
  { id: "m10", col: 2, label: "Motor que lê estudos clínicos", sub: "ClinicalTrials.gov", what: "Estudos com centro no Brasil desde 2015.", from: "ClinicalTrials.gov.", to: "Estudos.", live: motor("M10 ", 8 * 24) },
  { id: "m15", col: 2, label: "Motor que lê registros da Anvisa", sub: "Anvisa · Conitec", what: "Registros de produtos por família (pelo nome técnico oficial), tecnovigilância por categoria e decisões da Conitec.", from: "Anvisa e Conitec.", to: "Regulação e comércio.", rule: "Nome técnico ambíguo fica de fora. Alerta de segurança só com modelo e lote confirmados (o arquivo aberto não traz: nenhum alerta é emitido).", live: motor("M15 ", 8 * 24) },
  { id: "m16", col: 2, label: "Motor que lê o ambulatório do SUS", sub: "SIA/PA", what: "Produção ambulatorial aprovada por estabelecimento, mês e procedimento das famílias (sem OPM).", from: "DATASUS SIA.", to: "Ambulatório e fora do SUS.", rule: "Tabela própria, nunca somada ao SIH. Mês sem arquivo é lacuna, não zero.", live: motor("M16 ", 8 * 24) },
  { id: "m17", col: 2, label: "Motor que lê importação e exportação", sub: "Comex Stat", what: "Importação e exportação mensal das NCMs das famílias.", from: "Comex Stat.", to: "Regulação e comércio.", rule: "NCM que junta duas famílias aparece nas duas com selo de estimativa.", live: motor("M17 ", 8 * 24) },
  { id: "m22", col: 2, label: "Motor que mostra quem atende particular", sub: "CNES ST + CIHA", what: "Quem atende SUS, plano e particular (cadastro) e a produção informada à CIHA por fonte de remuneração.", from: "DATASUS CNES ST e CIHA.", to: "Ambulatório e fora do SUS.", rule: "SUS, plano e particular separados. CIHA é piso observado e nunca é somada à ANS.", live: (s, now) => { const a = motor("M22 ", 8 * 24)(s, now), b = motor("M22b ", 8 * 24)(s, now); return { state: a.state === "err" || b.state === "err" ? "err" : a.state === "idle" ? b.state : a.state, lines: [`cadastro: ${a.lines[0]}`, `CIHA: ${b.lines[0]}`] }; } },
  { id: "m03b", col: 2, label: "Motor que lê mantenedoras e beneficiários", sub: "mantenedoras e beneficiários", what: "CNAE, porte e situação das mantenedoras da base; beneficiários de planos por estado.", from: "Receita (BrasilAPI) e ANS.", to: "Hospitais e território.", live: (s, now) => { const a = motor("M03b ", 24 * 9)(s, now), b = motor("M06b ", 24 * 9)(s, now); return { state: a.state === "err" || b.state === "err" ? "err" : a.state === "idle" ? b.state : a.state, lines: [`mantenedoras: ${a.lines[0]}`, `beneficiários: ${b.lines[0]}`] }; } },
  { id: "m14", col: 2, label: "Motor que cruza carteira e portfólio", sub: "guardado, sem uso", what: "Desligado para o cliente em 23/12/2026: a Lonora não guarda dado comercial de cliente. Fazia: carteira de hospitais e portfólio de produtos de cada empresa cliente, cruzados com o mercado (lacunas de cobertura, contagem única por hospital).", from: "A própria empresa, pelo login dela.", to: "Portfólio e carteira.", rule: "Nunca entra na base comum; uma empresa não vê a outra.", live: table(["lo_accounts", "lo_portfolio"], "itens privados") },
  { id: "m20", col: 2, label: "Motor que liga palestra a produto", sub: "aula × produto, sem IA", what: "Cada empresa cadastra as linhas que vende (termos da tecnologia, aplicações, exclusões). Cada aula das programações recebe uma classe: menção direta, aplicação relacionada, em revisão ou fora. A tela da empresa é montada pelas linhas dela.", from: "Programações + dicionário da empresa.", to: "Minhas linhas, Briefing e famílias visíveis.", rule: "Aula única (conta 1 vez mesmo servindo a 2 linhas). Revisão só conta se a empresa confirmar; cada decisão guarda a versão do critério. Não indica preferência nem uso de marca.", live: table(["lo_lines", "lo_line_decisions"], "linhas e decisões") },
  { id: "m18", col: 2, label: "Motor que organiza o acervo", sub: "envio, prévia, revisão", what: "Arquivos enviados pela equipe: prévia privada, revisão humana e publicação, sem duplicar (impressão digital SHA-256).", from: "Central de acervo (só você).", to: "Programações e fichas.", rule: "IA só para foto ou PDF difícil e sempre com revisão humana; o robô diário segue sem IA. Leitura por IA aguardando a chave do serviço.", live: table(["lo_acervo"], "arquivos no acervo") },
  { id: "p_c", col: 2, label: "Próximas leituras", sub: "aguardando parecer jurídico", what: "Médicos fora do SUS, redes e sites, CFM, perfis de agendamento, diretórios de sociedades, SIH-SP, OPME do cliente, autoconfirmação, RNI, VISA, CMD e benchmark.", from: "Fontes ainda não ligadas.", to: "Nada é coletado hoje.", rule: "Só desenho: nenhuma coleta até parecer jurídico (LGPD/CFM) ou contrato.", live: plan("planejado · aguardando parecer jurídico") },
  { id: "r_cong", col: 2, label: "Robô que encontra congressos", sub: QUAIS("todo dia"), what: "Descobre congressos, confere se são reais (13 evidências), corrige local e lê a programação. Uma área por vez.", from: "Sites de congressos.", to: "Congressos, programações e palestrantes.", rule: "Só Brasil, só a área, só congresso (curso, live e liga ficam fora). Sem IA.", live: (s, now) => { const r = s.runs || []; const err = r.filter((x) => x.status === "error"); const run = r.filter((x) => x.status === "running"); const recent = r.filter((x) => now - Date.parse(x.started_at) < 30 * H).length; return { state: run.length ? "run" : err.length ? "warn" : recent ? "ok" : "warn", lines: [run.length ? `buscando agora: ${run.map((x) => areaL(x.area)).join(", ")}` : `${recent} de ${r.length} áreas rodaram nas últimas 30 h`, err.length ? `erro na última de: ${err.map((x) => areaL(x.area)).join(", ")}` : "sem erro na última busca"] }; } },
  { id: "r_inv", col: 2, label: "Robô que caça programações", sub: "sem IA", what: "Caça o arquivo original da programação (site, PDF, versões antigas) e dá nota 0–100 de que é a programação certa da edição certa.", from: "Sites, Internet Archive e Common Crawl.", to: "Arquivos de programação.", rule: "70+ aprovado, 45–69 a conferir, abaixo disso descartado com motivo.", live: (s, now) => ({ state: s.files?.last && now - Date.parse(s.files.last) < 7 * 24 * H ? "ok" : "warn", lines: [`${n(s.files?.n)} arquivos encontrados`, `último ${ago(s.files?.last, now)}`] }) },
  { id: "r_nav", col: 2, label: "Robô que abre páginas difíceis", sub: "páginas que montam no navegador", what: "Abre páginas que só mostram a programação com clique, guarda o PDF ou monta um PDF da página.", from: "Sites de congressos.", to: "Arquivos de programação.", rule: "Não contorna CAPTCHA nem login." },
  { id: "r_vig", col: 2, label: "Robô que vigia as programações", sub: "todo dia, até o congresso acabar", what: "Abre o link das programações conferidas pela equipe e compara com a versão guardada: quem saiu, quem entrou, que horário mudou. Avisa e guarda as duas versões.", from: "Sites de congressos.", to: "Você, na Sala de controle.", rule: "Nunca troca nada sozinho. Site que bloqueia robô aparece como “não consigo vigiar”.", live: guarda("Vigia de programações", 48) },
  { id: "m_sig", col: 2, label: "Motor que gera os sinais", sub: "depois dos motores", what: "Recalcula os sinais com as mesmas regras das telas e guarda a memória: quando cada sinal nasceu e acabou, a foto do dia e o Boletim da semana.", from: "Todas as bases.", to: "Sinais, pulso e boletim.", live: (s, now) => { const t = (s.signals || []).map((x) => x.last).sort().pop(); return { state: !t ? "idle" : now - Date.parse(t) > 30 * H ? "warn" : "ok", lines: [`${n((s.signals || []).reduce((a, x) => a + x.n, 0))} sinais ativos`, `última foto ${ago(t, now)}`] }; } },

  // 3 · banco
  { id: "b_sus", col: 3, label: "Produção SUS", sub: "hospital × mês × procedimento", what: "Base do volume, do crescimento e das projeções.", from: "Motor que lê a produção do SUS.", to: "Agregados, contas, território, pulso.", live: (s) => ({ ...table(["lo_sus_production"])(s), lines: [table(["lo_sus_production"])(s).lines[0], `dados até ${s.fresh?.sus ? `${String(s.fresh.sus).slice(4)}/${String(s.fresh.sus).slice(0, 4)}` : "a próxima carga"}`] }) },
  { id: "b_ans", col: 3, label: "Mercado privado", sub: "planos de saúde", what: "Internações das famílias pagas por planos de saúde, por município e mês.", from: "Motor que lê os planos de saúde.", to: "Território e briefing.", live: (s) => ({ ...table(["lo_ans_production"])(s), lines: [table(["lo_ans_production"])(s).lines[0], `dados até ${s.fresh?.ans ? `${String(s.fresh.ans).slice(4)}/${String(s.fresh.ans).slice(0, 4)}` : "a próxima carga"}`] }) },
  { id: "b_hosp", col: 3, label: "Hospitais e especialistas", sub: "CNES", what: "Ficha, capacidade instalada e profissionais por hospital; ligação palestrante ↔ hospital.", from: "Motores de hospitais e de estrutura.", to: "Hospitais, congressos (rede), território.", live: (s) => ({ state: "ok", lines: [table(["lo_establishments"], "hospitais")(s).lines[0], `${n(s.fresh?.links)} palestrantes ligados a hospital`] }) },
  { id: "b_buy", col: 3, label: "Editais públicos", sub: "e resultados", what: "Editais, prazos e preços homologados. Os resultados com fornecedor ficam numa tabela sem leitura pública.", from: "Motores de editais e de participação.", to: "Compras públicas, contas, participação do cliente.", live: (s) => ({ state: "ok", lines: [table(["lo_purchases"], "editais")(s).lines[0], `${table(["lo_purchase_results"], "resultados privados")(s).lines[0].replace("≈ ", "")}`] }) },
  { id: "b_sci", col: 3, label: "Ciência e estudos", sub: "publicações e ensaios", what: "Publicações e estudos clínicos por família.", from: "Motores de publicações e de estudos.", to: "Ciência e contas.", live: table(["lo_works", "lo_trials"]) },
  { id: "b_cong", col: 3, label: "Congressos e programações", sub: QUAIS("desde 2021"), what: "Edições, arquivos originais de programação, palestras e palestrantes.", from: "Robôs de congressos.", to: "Congressos, agenda, rede de hospitais, temas.", live: (s) => ({ state: "ok", lines: [table(["ls_congresses"], "edições")(s).lines[0], `${n(s.fresh?.people)} palestrantes · programação nova ${ago(s.fresh?.programs)}`] }) },
  { id: "b_amb", col: 3, label: "Ambulatório e fora do SUS", sub: "SIA · CIHA · quem atende", what: "Produção ambulatorial SUS, produção informada à CIHA por fonte de remuneração e o cadastro de quem atende SUS, plano e particular.", from: "Motores do ambulatório e do particular.", to: "Hospitais.", live: (s) => ({ state: table(["lo_amb_production", "lo_ciha_production", "lo_payer_flags"])(s).state, lines: [table(["lo_amb_production", "lo_ciha_production", "lo_payer_flags"])(s).lines[0], `ambulatório até ${s.fresh?.amb ? `${String(s.fresh.amb).slice(4)}/${String(s.fresh.amb).slice(0, 4)}` : "a próxima carga"}`] }) },
  { id: "b_reg", col: 3, label: "Regulação e comércio", sub: "Anvisa · Conitec · Comex", what: "Registros (privados por empresa), contagens por categoria, tecnovigilância, Conitec e comércio exterior.", from: "Motores da Anvisa e do comércio exterior.", to: "Regulação e comércio.", live: table(["lo_devices", "lo_techvig", "lo_conitec", "lo_comex"]) },
  { id: "b_priv", col: 3, label: "Área privada", sub: "carteira · portfólio · acervo", what: "Dados de cada empresa e o acervo da equipe. Sem leitura pública; só o gateway lê, filtrando pela empresa do login.", from: "Motores de carteira, linhas e acervo.", to: "Portfólio e carteira, Central de acervo.", live: table(["lo_accounts", "lo_portfolio", "lo_acervo", "lo_saved", "lo_lines"]) },
  { id: "b_sig", col: 3, label: "Sinais e boletim", sub: "memória do sistema", what: "Sinais ativos e encerrados, foto diária e edições do boletim.", from: "Motor de sinais.", to: "Briefing, sinais, boletim, alertas.", live: table(["lo_signals", "lo_digests"]) },
  { id: "b_q", col: 3, label: "Quarentena", sub: "o que foi barrado e por quê", what: "Tudo que um motor recusou, com o motivo (fora da família, serviço, arquivo indisponível…).", from: "Todos os motores.", to: "Esta sala.", live: (s) => { const q = (s.quarantine || []).reduce((a, x) => a + x.n, 0); return { state: "ok", lines: [`${n(q)} retidos em 30 dias`] }; } },

  // 4 · regras
  { id: "g_tax", col: 4, label: "Famílias de produto", sub: "SIGTAP e TUSS", what: "Cada procedimento entra numa família só, com tipo (ex.: angioplastia × cirurgia). Mesmo escopo no SUS e nos planos.", from: "Motor de procedimentos e lista TUSS conferida à mão.", to: "Todas as telas de mercado." },
  { id: "g_time", col: 4, label: "Tempo e edição", sub: "passado, presente, previsto", what: "Mesma marca de verdade; programação de 20+ palestras; edição realizada só com a própria programação; previsão só se a data ainda não passou.", from: "Congressos.", to: "Congressos, agenda, boletim." },
  { id: "g_buy", col: 4, label: "Editais e preço", sub: "sem serviço, sem nome de fornecedor", what: "Edital aberto só com prazo válido; serviço fora; mantenedora só com um hospital; preço = um voto por edital, item fora do grupo não entra.", from: "Editais.", to: "Compras, contas, sinais." },
  { id: "g_growth", col: 4, label: "Crescimento e projeção", sub: "base mínima e método", what: "Crescimento só com 30+ casos antes; 'acima do mercado' comparado ao Brasil; projeção sempre rotulada, com faixa de 95%.", from: "Produção SUS.", to: "Contas, território, pulso." },
  { id: "g_people", col: 4, label: "Pessoas (LGPD e CFM)", sub: "fatos, A–Z, sem nota", what: "Nenhuma nota, posição ou 'top' de médico. Rótulo ou título lido como nome sai da base. Pedido de exclusão some de tudo.", from: "Palestrantes e CNES.", to: "Todas as telas com pessoas." },
  { id: "g_cong", col: 4, label: "Congressos neutros", sub: "descrever, nunca indicar", what: "Sem nota de congresso, ordem por data, só fatos da programação e aviso fixo de que a Lonora não avalia nem recomenda.", from: "Congressos.", to: "Congressos, briefing, sinais, boletim." },
  { id: "g_nat", col: 4, label: "Fato · Projeção · Estimativa", sub: "selo em todo número", what: "Fato = dado oficial com fonte e data. Projeção = tendência com faixa provável de 95%. Estimativa = piso observado ou categoria aproximada. Fontes diferentes nunca são somadas.", from: "Todas as bases.", to: "Todas as telas, termos e rodapé." },
  { id: "g_priv", col: 4, label: "Privado por empresa", sub: "um concorrente não vê o outro", what: "Registros Anvisa, participação, carteira e portfólio só da empresa do login. Nada de nome de concorrente ou fornecedor na tela.", from: "Gateway.", to: "Regulação, compras, portfólio." },
  { id: "g_read", col: 4, label: "Acesso e leitura", sub: "chave do dia, ordem fixa", what: "O banco só entrega dados com a chave do dia (login). Leitura em páginas com ordem fixa para nenhum número mudar entre cargas.", from: "Gateway.", to: "Todas as telas." },

  // 5 · guardião
  { id: "gd_regras", col: 5, label: "Testa as contas antes de publicar", sub: "a cada versão nova", what: "Casos com resposta conhecida, 20 mil variações sorteadas e a leitura do próprio código: ninguém refaz uma conta fora do lugar. Uma falha e a versão nova não vai ao ar.", from: "Livro dos números.", to: "Telas.", live: guarda("Guardião · regras", 24 * 40) },
  { id: "gd_entrega", col: 5, label: "Segura o dado estranho", sub: "a cada leitura dos motores", what: "Recalcula os totais e confere antes de valer. Se o volume der um salto, se faltar hospital ou se a soma não fechar, desfaz sozinho e o cliente segue vendo a última versão boa.", from: "Produção do SUS, especialistas, estrutura e planos.", to: "Telas.", rule: "Editais, ciência e congressos não passam por esta porta: são conferidos depois, pelas contas do dia.", live: guarda("Guardião · entrega", 24 * 9) },
  { id: "gd_contas", col: 5, label: "Refaz as contas por outro caminho", sub: "todo dia", what: "Cada linha, cada estado e cada congresso recalculados direto do banco, sem usar o código das telas, e comparados.", from: "Todas as bases.", to: "Telas.", live: guarda("Guardião · contas", 48) },
  { id: "gd_telas", col: 5, label: "Abre as telas e compara", sub: "todo dia e a cada publicação", what: "Entra como cliente, lê os números escritos em 12 telas, procura a mesma frase com valor diferente e texto por cima de texto, no computador e no celular, e vê se o mesmo assunto está igual em todas e igual à conta.", from: "Telas prontas.", to: "Você, se algo não bater.", rule: "Confere por amostra: seis combinações de especialidade, linha e estado.", live: guarda("Guardião · telas", 48) },

  // 6 · telas
  { id: "t_brief", col: 6, label: "Briefing executivo", sub: "porta de entrada do cliente", what: "Três conclusões com base: congressos dos próximos 12 meses, hospitais e território.", from: "Todas as regras.", to: "Cliente." },
  { id: "t_sig", col: 6, label: "Sinais e alertas", sub: "o que mudou", what: "Sinais com número-chave, uma frase e fontes; o que nasceu e acabou desde a última visita.", from: "Sinais.", to: "Cliente." },
  { id: "t_terr", col: 6, label: "Território", sub: "mapa e estados", what: "Volume, crescimento, especialistas, editais, congressos, estudos e mercado privado por estado.", from: "Produção, ANS, CNES, editais, congressos.", to: "Cliente." },
  { id: "t_contas", col: 6, label: "Hospitais", sub: "hospital por hospital", what: "Tese em uma linha, volume, capacidade, especialistas, editais, quem sobe ao palco e ficha do hospital.", from: "Produção, CNES, editais, congressos.", to: "Cliente." },
  { id: "t_buy", col: 6, label: "Compras públicas", sub: "editais e preço", what: "Editais abertos, atas vencendo, preço homologado e a participação do próprio cliente.", from: "Editais.", to: "Cliente." },
  { id: "t_cong", col: 6, label: "Congressos", sub: "agenda e fatos", what: "Agenda, fatos das programações, plano de sessões e comparação lado a lado, sem nota.", from: "Congressos e rede.", to: "Cliente." },
  { id: "t_reg", col: 6, label: "Regulação e comércio", sub: "Anvisa, Conitec, Comex", what: "Registros vigentes por classe, seus registros, tecnovigilância, Conitec e importação/exportação.", from: "Regulação e comércio.", to: "Cliente." },
  { id: "t_port", col: 6, label: "Portfólio e carteira", sub: "guardado, sem uso", what: "Fora da tela do cliente. Mostrava portfólio, carteira de hospitais e estados com mercado sem conta.", from: "Área privada + produção SUS.", to: "Cliente." },
  { id: "t_owner", col: 6, label: "Sala, clientes e acervo", sub: "só você", what: "Esta tela, a gestão de empresas e acessos e a Central de acervo.", from: "Gateway.", to: "Dono." },
];
export const EDGES: [string, string][] = [
  ["s_datasus", "m01"], ["s_datasus", "m02"], ["s_datasus", "m04"], ["s_cnes", "m03"], ["s_pncp", "m05"], ["s_pncp", "m05b"], ["s_ans", "m06"], ["s_sci", "m09"], ["s_sci", "m10"], ["s_web", "r_cong"],
  ["s_web", "r_inv"], ["s_web", "r_nav"], ["s_arch", "r_inv"], ["o_gha", "m01"], ["o_gha", "m02"], ["o_gha", "m04"], ["o_gha", "m05"], ["o_gha", "m06"], ["o_gha", "r_nav"], ["o_gha", "m_sig"],
  ["o_cron", "r_cong"], ["o_cron", "r_inv"], ["m01", "b_sus"], ["m02", "b_sus"], ["m03", "b_hosp"], ["m04", "b_hosp"], ["m05", "b_buy"], ["m05b", "b_buy"], ["m06", "b_ans"], ["m09", "b_sci"],
  ["m10", "b_sci"], ["r_cong", "b_cong"], ["r_inv", "b_cong"], ["r_nav", "b_cong"], ["m_sig", "b_sig"], ["m05", "b_q"], ["m06", "b_q"], ["m04", "b_q"], ["o_gw", "b_sus"], ["o_gw", "b_cong"],
  ["o_gw", "b_priv"], ["s_sia", "m16"], ["s_sia", "m22"], ["s_anvisa", "m15"], ["s_comex", "m17"], ["s_receita", "m03b"], ["s_pncp", "m05c"], ["s_sci", "m09b"], ["o_gha", "m16"], ["o_gha", "m22"],
  ["o_gha", "m15"], ["o_gha", "m17"], ["m16", "b_amb"], ["m22", "b_amb"], ["m15", "b_reg"], ["m17", "b_reg"], ["m05c", "b_buy"], ["m09b", "b_sci"], ["m03b", "b_hosp"], ["m14", "b_priv"],
  ["m20", "b_priv"], ["m18", "b_priv"], ["b_amb", "g_nat"], ["b_reg", "g_nat"], ["b_reg", "g_priv"], ["b_priv", "g_priv"], ["b_ans", "g_nat"], ["g_nat", "gd_contas"], ["gd_contas", "t_contas"], ["gd_contas", "t_reg"],
  ["g_priv", "gd_telas"], ["gd_telas", "t_reg"], ["gd_telas", "t_port"], ["gd_telas", "t_buy"], ["g_read", "gd_telas"], ["b_sus", "g_tax"], ["b_ans", "g_tax"], ["b_sus", "g_growth"], ["b_cong", "g_time"], ["b_cong", "g_people"],
  ["b_cong", "g_cong"], ["b_hosp", "g_people"], ["b_buy", "g_buy"], ["b_sig", "g_read"], ["b_sci", "g_read"], ["g_tax", "gd_contas"], ["gd_contas", "t_terr"], ["g_growth", "gd_contas"], ["gd_contas", "t_brief"], ["g_time", "gd_telas"],
  ["gd_telas", "t_cong"], ["g_cong", "gd_telas"], ["gd_telas", "t_brief"], ["g_people", "gd_telas"], ["g_buy", "gd_contas"], ["gd_contas", "t_buy"], ["gd_telas", "t_sig"], ["gd_telas", "t_owner"], ["b_sus", "gd_entrega"], ["b_hosp", "gd_entrega"],
  ["b_ans", "gd_entrega"], ["gd_entrega", "t_contas"], ["gd_entrega", "t_terr"], ["gd_entrega", "t_brief"], ["g_growth", "gd_regras"], ["g_tax", "gd_regras"], ["gd_regras", "t_brief"], ["gd_regras", "t_contas"], ["gd_regras", "t_sig"], ["s_web", "r_vig"],
  ["o_gha", "r_vig"], ["r_vig", "b_cong"],
];
export const areaL = (a: string) => AREA_META[a as Area]?.label || a;
export const STATE_L: Record<State, string> = { ok: "funcionando", run: "rodando agora", warn: "atrasado ou parcial", err: "erro", idle: "sem dado ainda", plan: "planejado" };


/** As 10 estações da jornada do dado (mesma ordem do mapa de arquitetura). */
export type Station = { id: string; n: number; t: string; one: string; long: string; nodes: string[]; tone: "agua" | "piscina" | "roxo" | "laranja" };
export const STATIONS: Station[] = [
  { id: "fontes", n: 1, t: "Fontes públicas", one: "de onde tudo vem", long: "Bases oficiais do governo, bases científicas e os sites que anunciam congressos. Só página pública: a Lonora nunca passa por login, CAPTCHA ou bloqueio.", nodes: [], tone: "piscina" },
  { id: "motores", n: 2, t: "Motores de dados", one: "leem as bases oficiais", long: "Cada motor cuida de uma base: baixa o arquivo oficial, separa o que é da linha, confere e guarda com origem e data. Rodam sozinhos, no horário do relógio, sem IA.", nodes: ["m01", "m02", "m03", "m04", "m05", "m05c", "m05b", "m06", "m09", "m09b", "m10", "m15", "m16", "m17", "m22", "m03b"], tone: "piscina" },
  { id: "robos", n: 3, t: "Robôs de congressos", one: "acham evento e programação", long: "Quatro robôs trabalham todo dia: um encontra o congresso, outro caça o arquivo da programação, o terceiro abre páginas que só aparecem no navegador e o quarto vigia o que a equipe já conferiu. Palestra a palestra, com o link de origem.", nodes: ["r_cong", "r_vig", "r_inv", "r_nav"], tone: "roxo" },
  { id: "entrada", n: 4, t: "Conferência e entrada", one: "nada entra sem prova", long: "Tudo passa por uma porta só, com credencial que vence em minutos. O que não prova que é verdadeiro fica retido com o motivo, e o que é duvidoso espera uma decisão sua.", nodes: ["o_gw", "o_gha", "o_cron", "b_q"], tone: "laranja" },
  { id: "banco", n: 5, t: "Banco da Lonora", one: "guarda com origem e data", long: "Um banco em São Paulo guarda cada registro com a fonte e o mês do dado. Os arquivos originais das programações ficam guardados ao lado, para qualquer pessoa conferir.", nodes: ["b_cong", "b_sus", "b_hosp", "b_buy", "b_ans", "b_sci", "b_amb", "b_reg", "b_sig", "b_priv"], tone: "agua" },
  { id: "regras", n: 6, t: "Cruzamentos e sinais", one: "onde vira inteligência", long: "Congresso, palestrante, hospital, produção do SUS, planos, editais e ciência se encontram aqui, por regras fixas que qualquer auditor consegue refazer. É o que nenhuma fonte entrega sozinha.", nodes: ["m_sig", "g_cong", "g_time", "g_people", "g_tax", "g_growth", "g_buy", "g_nat", "m14", "m20", "m18"], tone: "roxo" },
  { id: "guardiao", n: 7, t: "Guardião", one: "nada passa sem bater", long: "O fiscal da saída. Testa as contas antes de cada publicação, segura o dado estranho, refaz tudo por outro caminho e abre as telas para ver se o mesmo número está igual em todas.", nodes: ["gd_telas", "gd_contas", "gd_entrega", "gd_regras"], tone: "agua" },
  { id: "site", n: 8, t: "Telas da Lonora", one: "o que o cliente vê", long: "Cada tela responde perguntas de quem vende para hospitais: onde estar, com quem falar, o que mudou. Todo número mostra a fonte e a data.", nodes: ["t_cong", "t_brief", "t_sig", "t_terr", "t_contas", "t_buy", "t_reg", "t_port", "t_owner"], tone: "piscina" },
  { id: "acesso", n: 9, t: "Porta de acesso", one: "cada um vê só o seu", long: "Na volta, a mesma porta confere quem está pedindo. O banco só responde com a chave do dia, e uma empresa nunca descobre que outra existe.", nodes: ["g_priv", "g_read"], tone: "agua" },
  { id: "clientes", n: 10, t: "Clientes", one: "indústria da saúde", long: "Empresas de dispositivos, farmacêuticas e distribuidores que investem em congressos. Quem pede o Raio-X na página pública cai aqui na hora.", nodes: [], tone: "roxo" },
];

/** Bases oficiais e científicas, uma a uma, com o motor que lê cada uma. */
export type Base = { n: string; org: string; gives: string; url: string; pre?: string; fresh?: (s: Status) => string | null };
const comp = (c?: any) => (c && /^\d{6}$/.test(String(c)) ? `${String(c).slice(4)}/${String(c).slice(0, 4)}` : null);
export const BASES: Base[] = [
  { n: "SIH/SUS", org: "DATASUS", gives: "internações e cirurgias pagas pelo SUS, por hospital e mês", url: "https://datasus.saude.gov.br/", pre: "M02 ", fresh: (s) => comp(s.fresh?.sus) },
  { n: "SIA/SUS", org: "DATASUS", gives: "procedimentos ambulatoriais aprovados pelo SUS", url: "https://datasus.saude.gov.br/", pre: "M16 ", fresh: (s) => comp(s.fresh?.amb) },
  { n: "SIGTAP", org: "Ministério da Saúde", gives: "tabela oficial de procedimentos, códigos e valores", url: "http://sigtap.datasus.gov.br/", pre: "M01 " },
  { n: "CNES · cadastro", org: "Ministério da Saúde", gives: "nome, CNPJ, mantenedora e cidade de cada hospital", url: "https://cnes.datasus.gov.br/", pre: "M03 " },
  { n: "CNES · estrutura", org: "DATASUS", gives: "habilitações, equipamentos, leitos e especialistas", url: "https://cnes.datasus.gov.br/", pre: "M04 ", fresh: (s) => comp(s.fresh?.cnes) },
  { n: "CNES · atendimento", org: "DATASUS", gives: "quem atende SUS, plano e particular", url: "https://cnes.datasus.gov.br/", pre: "M22 ", fresh: (s) => comp(s.fresh?.payer) },
  { n: "CIHA", org: "DATASUS", gives: "internações fora do SUS informadas pelos hospitais", url: "https://datasus.saude.gov.br/", pre: "M22b ", fresh: (s) => comp(s.fresh?.ciha) },
  { n: "IBGE", org: "IBGE", gives: "municípios, estados e contornos do mapa", url: "https://servicodados.ibge.gov.br/", pre: "M03 " },
  { n: "ANS · D-TISS", org: "ANS", gives: "internações pagas por planos de saúde", url: "https://dadosabertos.ans.gov.br/", pre: "M06 ", fresh: (s) => comp(s.fresh?.ans) },
  { n: "ANS · beneficiários", org: "ANS", gives: "pessoas com plano de saúde por estado", url: "https://dadosabertos.ans.gov.br/", pre: "M06b " },
  { n: "PNCP · editais", org: "Governo federal", gives: "editais públicos, prazos e preços homologados", url: "https://pncp.gov.br/", pre: "M05 " },
  { n: "PNCP · contratos", org: "Governo federal", gives: "contratos, atas e planos anuais de contratação", url: "https://pncp.gov.br/", pre: "M05c " },
  { n: "Anvisa", org: "Anvisa", gives: "registros de produtos e notificações de segurança", url: "https://dados.anvisa.gov.br/", pre: "M15 " },
  { n: "Conitec", org: "Ministério da Saúde", gives: "decisões de incorporação ao SUS", url: "https://www.gov.br/conitec/", pre: "M15 " },
  { n: "Comex Stat", org: "MDIC", gives: "importação e exportação por categoria", url: "https://comexstat.mdic.gov.br/", pre: "M17 " },
  { n: "Receita Federal", org: "via BrasilAPI", gives: "porte e atividade das mantenedoras", url: "https://brasilapi.com.br/", pre: "M03b " },
  { n: "OpenAlex", org: "OurResearch", gives: "publicações científicas com autoria brasileira", url: "https://openalex.org/", pre: "M09 " },
  { n: "PubMed", org: "NCBI", gives: "publicações médicas que completam a ciência", url: "https://pubmed.ncbi.nlm.nih.gov/", pre: "M09b " },
  { n: "ClinicalTrials.gov", org: "NIH", gives: "estudos clínicos com centro no Brasil", url: "https://clinicaltrials.gov/", pre: "M10 " },
  { n: "Internet Archive", org: "archive.org", gives: "programações antigas que saíram do ar", url: "https://web.archive.org/" },
  { n: "Common Crawl", org: "commoncrawl.org", gives: "cópias públicas de sites de congressos", url: "https://commoncrawl.org/" },
];
export const KIND_PT: Record<string, string> = { rss: "notícias", sympla: "plataforma de eventos", tribe: "agenda de sociedade", site: "agenda oficial", domain: "sentinela de sites novos", brave: "busca web", direve: "diretório BVS/OPAS" };
