"use client";
/**
 * Sala de Controle (só o dono): o sistema inteiro num fluxograma vivo.
 * Fontes → orquestração → motores e robôs → banco → regras → telas. Cada ponto mostra o estado real
 * (última execução, registros, barrados, próximo horário) e, ao clicar, explica o que faz em português.
 */
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { supa } from "@/lib/supa";
import { Gem } from "../Gem";
import { AREA_META } from "./Home";
import type { Area } from "../store";

type Status = {
  at: string;
  tables: { t: string; n: number }[] | null;
  motors: { motor: string; family?: string; started_at: string; finished_at: string | null; status: string | null; accepted: number | null; rejected: number | null; notes: any }[] | null;
  runs: { area: string; status: string; trigger: string; started_at: string; finished_at: string | null; sources_ok: number; sources_error: number; accepted: number; new_count: number; programs_found: number; requests: number }[] | null;
  crons: { name: string; schedule: string; active: boolean; last: { status: string; start: string; end: string; msg: string } | null }[] | null;
  quarantine: { motor: string; reason: string; n: number }[] | null;
  signals: { family: string; n: number; last: string }[] | null;
  fresh: Record<string, any>;
};
type State = "ok" | "warn" | "err" | "idle" | "run";
type Live = { state: State; lines: string[] };
type Node = { id: string; col: number; label: string; sub: string; what: string; from: string; to: string; rule?: string; when?: string; live?: (s: Status, now: number) => Live };

const H = 3600e3;
const ago = (iso?: string | null, now = Date.now()) => {
  if (!iso) return "nunca";
  const m = Math.round((now - Date.parse(iso)) / 60000);
  if (m < 1) return "agora"; if (m < 60) return `há ${m} min`;
  const h = Math.round(m / 60); if (h < 48) return `há ${h} h`;
  return `há ${Math.round(h / 24)} dias`;
};
const n = (x?: number | null) => (x == null ? "—" : Math.round(x).toLocaleString("pt-BR"));
const brt = (d: Date) => d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", weekday: "short", day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });

/** Próxima execução de uma expressão cron (5 campos, UTC): números, *, listas, intervalos e passos. */
function nextCron(expr: string, from = new Date()): Date | null {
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
const GHA = [
  { k: "semanal", cron: "0 6 * * 1", l: "Todos os motores · segunda 03:00" },
  { k: "diario", cron: "30 11 * * *", l: "Compras públicas · todo dia 08:30" },
  { k: "ans", cron: "0 7 6 * *", l: "Mercado privado ANS · dia 6, 04:00" },
  { k: "nav", cron: "30 10 * * *", l: "Robô de navegador · todo dia 07:30" },
];

/** Estado de um motor pelo prefixo do nome gravado em lo_motor_runs. */
const motor = (pre: string, maxAgeH: number) => (s: Status, now: number): Live => {
  const m = (s.motors || []).filter((x) => x.motor.startsWith(pre)).sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  if (!m) return { state: "idle", lines: ["ainda não rodou"] };
  const running = !m.finished_at && now - Date.parse(m.started_at) < 4 * H;
  const age = now - Date.parse(m.finished_at || m.started_at);
  const state: State = running ? "run" : m.status === "erro" ? "err" : !m.finished_at ? "warn" : age > maxAgeH * H ? "warn" : "ok";
  return { state, lines: [running ? `rodando desde ${ago(m.started_at, now)}` : `${m.status === "erro" ? "erro" : "terminou"} ${ago(m.finished_at || m.started_at, now)}`, `${n(m.accepted)} aceitos · ${n(m.rejected)} barrados`] };
};
const table = (names: string[], label = "registros") => (s: Status): Live => {
  const tot = names.reduce((a, t) => a + ((s.tables || []).find((x) => x.t === t)?.n || 0), 0);
  return { state: tot > 0 ? "ok" : "idle", lines: [`≈ ${n(tot)} ${label}`] };
};

const NODES: Node[] = [
  // 0 · fontes públicas
  { id: "s_datasus", col: 0, label: "DATASUS", sub: "SIGTAP · SIH · CNES (arquivos)", what: "Arquivos oficiais do Ministério da Saúde: tabela de procedimentos (SIGTAP), internações pagas pelo SUS (SIH/RD) e cadastro mensal de hospitais (CNES: habilitações, equipamentos, leitos e profissionais).", from: "FTP do DATASUS; se cair, o espelho público com os mesmos arquivos.", to: "Motores M01, M02 e M04.", when: "Mensal (publicação do governo)." },
  { id: "s_cnes", col: 0, label: "CNES · API e IBGE", sub: "estabelecimentos e municípios", what: "Ficha pública de cada hospital (nome, CNPJ, mantenedora, cidade) e nomes de municípios do IBGE.", from: "apidadosabertos.saude.gov.br e serviço de localidades do IBGE.", to: "Motor M03." },
  { id: "s_pncp", col: 0, label: "PNCP", sub: "Portal Nacional de Contratações", what: "Editais públicos de compra e o resultado homologado de cada item (valor unitário, quantidade, data).", from: "API pública do PNCP.", to: "Motores M05 e M05b.", rule: "O nome do fornecedor nunca aparece na tela. Só o CNPJ da empresa fornecedora é guardado, em tabela privada, para mostrar a cada cliente apenas a participação dele (com base mínima de 3 outras empresas)." },
  { id: "s_ans", col: 0, label: "ANS · TISS", sub: "planos de saúde (D-TISS)", what: "Internações pagas pelos planos de saúde: procedimento (TUSS), município do prestador, quantidade e valor pago.", from: "dadosabertos.ans.gov.br (arquivos mensais por UF).", to: "Motor M06.", rule: "Sem dado de paciente: a Lonora guarda só o total por município, mês e família." },
  { id: "s_sci", col: 0, label: "OpenAlex · ClinicalTrials", sub: "ciência e estudos", what: "Publicações científicas com autoria brasileira e estudos clínicos registrados com centro no Brasil.", from: "APIs públicas OpenAlex e ClinicalTrials.gov.", to: "Motores M09 e M10.", rule: "Patrocinador de estudo nunca é pedido à fonte." },
  { id: "s_web", col: 0, label: "Sites de congressos", sub: "agendas, sociedades, Sympla, AMB", what: "Agendas públicas de sociedades médicas, plataformas de evento e diretórios (Sympla, AMB, DIREVE, calendário bip, notícias).", from: "Páginas públicas, respeitando robots.txt e sem passar por login ou CAPTCHA.", to: "Robô de congressos, investigador de programações e robô de navegador." },
  { id: "s_arch", col: 0, label: "Internet Archive", sub: "e Common Crawl", what: "Versões antigas de páginas, para achar a programação de edições passadas que já saíram do ar.", from: "archive.org e Common Crawl.", to: "Investigador de programações." },

  // 1 · orquestração
  { id: "o_gha", col: 1, label: "GitHub Actions", sub: "agenda dos motores", what: "Roda os motores no horário certo, com credencial temporária (OIDC) trocada no gateway. Nenhum segredo fica no repositório.", from: "Arquivos motores.yml e robos.yml.", to: "Motores M01–M10, robô de navegador e motor de sinais.", when: GHA.map((g) => g.l).join(" · ") },
  { id: "o_cron", col: 1, label: "Agendador do banco", sub: "pg_cron no Supabase", what: "Dispara a busca diária de congressos e de programações de cada área e recalcula os agregados toda hora.", from: "Tarefas agendadas dentro do banco (assinadas, sem senha exposta).", to: "Robô de congressos e agregados.", live: (s, now) => { const c = s.crons || []; const bad = c.filter((x) => x.last && x.last.status !== "succeeded"); const act = c.filter((x) => x.active).length; return { state: bad.length ? "warn" : act ? "ok" : "idle", lines: [`${act} tarefas ativas`, bad.length ? `${bad.length} com falha na última vez` : "última rodada sem falha"] }; } },
  { id: "o_gw", col: 1, label: "Gateway", sub: "única porta de escrita", what: "Única porta com permissão de gravar. Faz o login, entrega a chave de leitura do dia, separa dono, cliente e robô, devolve a participação do cliente e alimenta esta sala.", from: "Telas (login), motores e robôs.", to: "Banco de dados.", rule: "Cliente nunca grava nas bases; cada empresa só enxerga os próprios itens salvos.", live: (s) => ({ state: s.at ? "ok" : "err", lines: ["respondendo: esta sala depende dele"] }) },

  // 2 · motores e robôs
  { id: "m01", col: 2, label: "M01 · Procedimentos", sub: "SIGTAP", what: "Classifica cada procedimento do SUS numa família de produto (aorta, coronária, joelho…) e no tipo (endovascular, cirurgia aberta…).", from: "DATASUS SIGTAP.", to: "Tabela de procedimentos.", rule: "Regras fixas por família, sem IA. Um código pertence a uma família só.", live: motor("M01 ", 8 * 24) },
  { id: "m02", col: 2, label: "M02 · Produção SUS", sub: "SIH/RD", what: "Soma, por hospital e mês, os procedimentos de cada família pagos pelo SUS.", from: "DATASUS SIH.", to: "Produção SUS e agregados.", live: motor("M02 ", 8 * 24) },
  { id: "m03", col: 2, label: "M03 · Hospitais", sub: "CNES", what: "Atualiza a ficha pública dos hospitais que aparecem na produção e nos vínculos.", from: "CNES API e IBGE.", to: "Estabelecimentos.", live: motor("M03 ", 8 * 24) },
  { id: "m04", col: 2, label: "M04 · Capacidade e especialistas", sub: "CNES mensal", what: "Habilitações, equipamentos, leitos e profissionais por hospital; liga palestrante ao hospital onde atua, só com nome idêntico e candidato único.", from: "DATASUS CNES (HB, EQ, LT, PF).", to: "Capacidade e especialistas.", rule: "Do profissional só nome, ocupação e hospital (o que o CNES já mostra em público). Nunca CPF, CNS ou CRM.", live: motor("M04 ", 8 * 24) },
  { id: "m05", col: 2, label: "M05 · Editais públicos", sub: "PNCP", what: "Editais com item de cada família, prazos e preço homologado.", from: "PNCP.", to: "Editais e resultados privados.", rule: "Serviço e credenciamento ficam fora; aberto = prazo de hoje em diante e sem resultado.", live: motor("M05 ", 30) },
  { id: "m05b", col: 2, label: "M05b · Fornecedores", sub: "privado", what: "Completa o CNPJ do fornecedor dos resultados já lidos, para a participação de mercado de cada cliente.", from: "PNCP (resultados).", to: "Resultados privados (sem leitura pública).", live: motor("M05b ", 24 * 40) },
  { id: "m06", col: 2, label: "M06 · Mercado privado", sub: "ANS D-TISS", what: "Internações pagas pelos planos de saúde nas famílias, por município do prestador.", from: "ANS (D-TISS hospitalar).", to: "Mercado privado.", rule: "Lista TUSS curada à mão, espelhando o escopo do SUS. Só agregado.", live: motor("M06 ", 24 * 40) },
  { id: "m09", col: 2, label: "M09 · Ciência", sub: "OpenAlex", what: "Publicações por família com autoria brasileira.", from: "OpenAlex.", to: "Ciência.", live: motor("M09 ", 8 * 24) },
  { id: "m10", col: 2, label: "M10 · Estudos clínicos", sub: "ClinicalTrials.gov", what: "Estudos com centro no Brasil desde 2015.", from: "ClinicalTrials.gov.", to: "Estudos.", live: motor("M10 ", 8 * 24) },
  { id: "r_cong", col: 2, label: "Robô de congressos", sub: "7 áreas, todo dia", what: "Descobre congressos, confere se são reais (13 evidências), corrige local e lê a programação. Uma área por vez.", from: "Sites de congressos.", to: "Congressos, programações e palestrantes.", rule: "Só Brasil, só a área, só congresso (curso, live e liga ficam fora). Sem IA.", live: (s, now) => { const r = s.runs || []; const err = r.filter((x) => x.status === "error"); const run = r.filter((x) => x.status === "running"); const recent = r.filter((x) => now - Date.parse(x.started_at) < 30 * H).length; return { state: run.length ? "run" : err.length ? "warn" : recent ? "ok" : "warn", lines: [run.length ? `buscando agora: ${run.map((x) => areaL(x.area)).join(", ")}` : `${recent} de ${r.length} áreas rodaram nas últimas 30 h`, err.length ? `erro na última de: ${err.map((x) => areaL(x.area)).join(", ")}` : "sem erro na última busca"] }; } },
  { id: "r_inv", col: 2, label: "Investigador de programações", sub: "sem IA", what: "Caça o arquivo original da programação (site, PDF, versões antigas) e dá nota 0–100 de que é a programação certa da edição certa.", from: "Sites, Internet Archive e Common Crawl.", to: "Arquivos de programação.", rule: "70+ aprovado, 45–69 a conferir, abaixo disso descartado com motivo." },
  { id: "r_nav", col: 2, label: "Robô de navegador", sub: "páginas que montam no navegador", what: "Abre páginas que só mostram a programação com clique, guarda o PDF ou monta um PDF da página.", from: "Sites de congressos.", to: "Arquivos de programação.", rule: "Não contorna CAPTCHA nem login." },
  { id: "m_sig", col: 2, label: "Motor de sinais", sub: "depois dos motores", what: "Recalcula os sinais com as mesmas regras das telas e guarda a memória: quando cada sinal nasceu e acabou, a foto do dia e o Boletim da semana.", from: "Todas as bases.", to: "Sinais, pulso e boletim.", live: (s, now) => { const t = (s.signals || []).map((x) => x.last).sort().pop(); return { state: !t ? "idle" : now - Date.parse(t) > 30 * H ? "warn" : "ok", lines: [`${n((s.signals || []).reduce((a, x) => a + x.n, 0))} sinais ativos`, `última foto ${ago(t, now)}`] }; } },

  // 3 · banco
  { id: "b_sus", col: 3, label: "Produção SUS", sub: "hospital × mês × procedimento", what: "Base do volume, do crescimento e das projeções.", from: "M02.", to: "Agregados, contas, território, pulso.", live: (s) => ({ ...table(["lo_sus_production"])(s), lines: [table(["lo_sus_production"])(s).lines[0], `dados até ${s.fresh?.sus ? `${String(s.fresh.sus).slice(4)}/${String(s.fresh.sus).slice(0, 4)}` : "—"}`] }) },
  { id: "b_ans", col: 3, label: "Mercado privado", sub: "planos de saúde", what: "Internações das famílias pagas por planos de saúde, por município e mês.", from: "M06.", to: "Território e briefing.", live: (s) => ({ ...table(["lo_ans_production"])(s), lines: [table(["lo_ans_production"])(s).lines[0], `dados até ${s.fresh?.ans ? `${String(s.fresh.ans).slice(4)}/${String(s.fresh.ans).slice(0, 4)}` : "—"}`] }) },
  { id: "b_hosp", col: 3, label: "Hospitais e especialistas", sub: "CNES", what: "Ficha, capacidade instalada e profissionais por hospital; ligação palestrante ↔ hospital.", from: "M03 e M04.", to: "Contas-chave, congressos (rede), território.", live: (s) => ({ state: "ok", lines: [table(["lo_establishments"], "hospitais")(s).lines[0], `${n(s.fresh?.links)} palestrantes ligados a hospital`] }) },
  { id: "b_buy", col: 3, label: "Editais públicos", sub: "e resultados", what: "Editais, prazos e preços homologados. Os resultados com fornecedor ficam numa tabela sem leitura pública.", from: "M05 e M05b.", to: "Compras públicas, contas, participação do cliente.", live: (s) => ({ state: "ok", lines: [table(["lo_purchases"], "editais")(s).lines[0], `${table(["lo_purchase_results"], "resultados privados")(s).lines[0].replace("≈ ", "")}`] }) },
  { id: "b_sci", col: 3, label: "Ciência e estudos", sub: "publicações e ensaios", what: "Publicações e estudos clínicos por família.", from: "M09 e M10.", to: "Ciência e contas.", live: table(["lo_works", "lo_trials"]) },
  { id: "b_cong", col: 3, label: "Congressos e programações", sub: "7 áreas, desde 2021", what: "Edições, arquivos originais de programação, palestras e palestrantes.", from: "Robôs de congressos.", to: "Congressos, agenda, rede de hospitais, temas.", live: (s) => ({ state: "ok", lines: [table(["ls_congresses"], "edições")(s).lines[0], `${n(s.fresh?.people)} palestrantes · programação nova ${ago(s.fresh?.programs)}`] }) },
  { id: "b_sig", col: 3, label: "Sinais e boletim", sub: "memória do sistema", what: "Sinais ativos e encerrados, foto diária e edições do boletim.", from: "Motor de sinais.", to: "Briefing, sinais, boletim, alertas.", live: table(["lo_signals", "lo_digests"]) },
  { id: "b_q", col: 3, label: "Quarentena", sub: "o que foi barrado e por quê", what: "Tudo que um motor recusou, com o motivo (fora da família, serviço, arquivo indisponível…).", from: "Todos os motores.", to: "Esta sala.", live: (s) => { const q = (s.quarantine || []).reduce((a, x) => a + x.n, 0); return { state: "ok", lines: [`${n(q)} barrados em 30 dias`] }; } },

  // 4 · regras
  { id: "g_tax", col: 4, label: "Famílias de produto", sub: "SIGTAP e TUSS", what: "Cada procedimento entra numa família só, com tipo (ex.: angioplastia × cirurgia). Mesmo escopo no SUS e nos planos.", from: "M01 e lista TUSS curada.", to: "Todas as telas de mercado." },
  { id: "g_time", col: 4, label: "Tempo e edição", sub: "passado, presente, previsto", what: "Mesma marca de verdade; programação de 20+ palestras; edição realizada só com a própria programação; previsão só se a data ainda não passou.", from: "Congressos.", to: "Congressos, agenda, boletim." },
  { id: "g_buy", col: 4, label: "Editais e preço", sub: "sem serviço, sem nome de fornecedor", what: "Edital aberto só com prazo válido; serviço fora; mantenedora só com um hospital; preço = um voto por edital, item fora do grupo não entra.", from: "Editais.", to: "Compras, contas, sinais." },
  { id: "g_growth", col: 4, label: "Crescimento e projeção", sub: "base mínima e método", what: "Crescimento só com 30+ casos antes; 'acima do mercado' comparado ao Brasil; projeção sempre rotulada, com faixa de 95%.", from: "Produção SUS.", to: "Contas, território, pulso." },
  { id: "g_people", col: 4, label: "Pessoas (LGPD e CFM)", sub: "fatos, A–Z, sem nota", what: "Nenhuma nota, posição ou 'top' de médico. Rótulo ou título lido como nome sai da base. Pedido de exclusão some de tudo.", from: "Palestrantes e CNES.", to: "Todas as telas com pessoas." },
  { id: "g_cong", col: 4, label: "Congressos neutros", sub: "descrever, nunca indicar", what: "Sem nota de congresso, ordem por data, só fatos da programação e aviso fixo de que a Lonora não avalia nem recomenda.", from: "Congressos.", to: "Congressos, briefing, sinais, boletim." },
  { id: "g_read", col: 4, label: "Acesso e leitura", sub: "chave do dia, ordem fixa", what: "O banco só entrega dados com a chave do dia (login). Leitura em páginas com ordem fixa para nenhum número mudar entre cargas.", from: "Gateway.", to: "Todas as telas." },

  // 5 · telas
  { id: "t_brief", col: 5, label: "Briefing executivo", sub: "porta de entrada do cliente", what: "Três conclusões com base: congressos dos próximos 12 meses, contas-chave e território.", from: "Todas as regras.", to: "Cliente." },
  { id: "t_sig", col: 5, label: "Sinais e alertas", sub: "o que mudou", what: "Sinais com número-chave, uma frase e fontes; o que nasceu e acabou desde a última visita.", from: "Sinais.", to: "Cliente." },
  { id: "t_terr", col: 5, label: "Território", sub: "mapa e estados", what: "Volume, crescimento, especialistas, editais, congressos, estudos e mercado privado por estado.", from: "Produção, ANS, CNES, editais, congressos.", to: "Cliente." },
  { id: "t_contas", col: 5, label: "Contas-chave", sub: "hospital por hospital", what: "Tese em uma linha, volume, capacidade, especialistas, editais e ficha de visita.", from: "Produção, CNES, editais, congressos.", to: "Cliente." },
  { id: "t_buy", col: 5, label: "Compras públicas", sub: "editais e preço", what: "Editais abertos, atas vencendo, preço homologado e a participação do próprio cliente.", from: "Editais.", to: "Cliente." },
  { id: "t_cong", col: 5, label: "Congressos", sub: "agenda e fatos", what: "Agenda, fatos das programações, plano de sessões e comparação lado a lado, sem nota.", from: "Congressos e rede.", to: "Cliente." },
  { id: "t_owner", col: 5, label: "Sala de controle e clientes", sub: "só você", what: "Esta tela e a gestão de empresas e acessos.", from: "Gateway.", to: "Dono." },
];
const EDGES: [string, string][] = [
  ["s_datasus", "m01"], ["s_datasus", "m02"], ["s_datasus", "m04"], ["s_cnes", "m03"], ["s_pncp", "m05"], ["s_pncp", "m05b"], ["s_ans", "m06"], ["s_sci", "m09"], ["s_sci", "m10"],
  ["s_web", "r_cong"], ["s_web", "r_inv"], ["s_web", "r_nav"], ["s_arch", "r_inv"],
  ["o_gha", "m01"], ["o_gha", "m02"], ["o_gha", "m04"], ["o_gha", "m05"], ["o_gha", "m06"], ["o_gha", "r_nav"], ["o_gha", "m_sig"], ["o_cron", "r_cong"], ["o_cron", "r_inv"],
  ["m01", "b_sus"], ["m02", "b_sus"], ["m03", "b_hosp"], ["m04", "b_hosp"], ["m05", "b_buy"], ["m05b", "b_buy"], ["m06", "b_ans"], ["m09", "b_sci"], ["m10", "b_sci"],
  ["r_cong", "b_cong"], ["r_inv", "b_cong"], ["r_nav", "b_cong"], ["m_sig", "b_sig"], ["m05", "b_q"], ["m06", "b_q"], ["m04", "b_q"],
  ["o_gw", "b_sus"], ["o_gw", "b_cong"],
  ["b_sus", "g_tax"], ["b_ans", "g_tax"], ["b_sus", "g_growth"], ["b_cong", "g_time"], ["b_cong", "g_people"], ["b_cong", "g_cong"], ["b_hosp", "g_people"], ["b_buy", "g_buy"], ["b_sig", "g_read"], ["b_sci", "g_read"],
  ["g_tax", "t_terr"], ["g_tax", "t_contas"], ["g_growth", "t_brief"], ["g_growth", "t_contas"], ["g_growth", "t_terr"], ["g_time", "t_cong"], ["g_cong", "t_cong"], ["g_cong", "t_brief"], ["g_people", "t_cong"],
  ["g_buy", "t_buy"], ["g_buy", "t_contas"], ["g_read", "t_sig"], ["g_read", "t_brief"], ["g_read", "t_owner"],
];
const COLS = ["Fontes públicas", "Orquestração", "Motores e robôs", "Banco de dados", "Regras (sem IA)", "Telas"];
const areaL = (a: string) => AREA_META[a as Area]?.label || a;
const RUN_PT: Record<string, string> = { success: "concluída", ok: "concluída", error: "com erro", erro: "com erro", running: "rodando", succeeded: "concluída", failed: "falhou", starting: "começando" };
const TRIG_PT: Record<string, string> = { cron: "busca diária", cron_prog: "programações", manual: "manual", local: "local", bench: "teste" };
const STATE_L: Record<State, string> = { ok: "funcionando", run: "rodando agora", warn: "atrasado ou parcial", err: "erro", idle: "sem dado ainda" };

export default function SystemRoom() {
  const [s, setS] = useState<Status | null>(null), [err, setErr] = useState(""), [sel, setSel] = useState<string>("m02"), [now, setNow] = useState(Date.now());
  const [logs, setLogs] = useState<{ at: string; level: string; stage: string; message: string }[]>([]);
  const [hot, setHot] = useState<Record<string, number>>({});
  const [dayLogs, setDayLogs] = useState<{ at: string; level: string; stage: string; message: string }[]>([]);
  useEffect(() => {
    let alive = true;
    const load = () => fetch("/api/admin/system", { cache: "no-store" }).then((r) => r.json()).then((j) => { if (!alive) return; if (j.error) setErr(/timeout|statement/i.test(j.error) ? "o banco demorou a responder, nova leitura em 20 s" : j.error === "sem permissão" ? "sem permissão" : "falha na leitura, nova tentativa em 20 s"); else { setS(j); setErr(""); } }).catch(() => alive && setErr("sem conexão"));
    // o que já aconteceu hoje (horário de Brasília): marcos dos robôs, não cada linha
    const d0 = new Date(Date.now() - 3 * H).toISOString().slice(0, 10) + "T03:00:00Z";
    const loadDay = () => supa().from("ls_logs").select("at,level,stage,message").gte("at", d0).or("level.in.(success,warn,error),stage.in.(início,gravação,radar,sentinela)").order("at", { ascending: false }).limit(40)
      .then(({ data }) => { if (alive && data) setDayLogs(data as any); });
    loadDay(); const tl = setInterval(loadDay, 60000);
    load(); const t = setInterval(load, 20000), c = setInterval(() => setNow(Date.now()), 5000);
    // ao vivo: cada linha de log dos robôs acende o robô e a base correspondente
    const ch = supa().channel("lonora-sala").on("postgres_changes", { event: "INSERT", schema: "public", table: "ls_logs" }, (e: any) => {
      const r = e.new; setLogs((l) => [{ at: r.at, level: r.level, stage: r.stage, message: r.message }, ...l].slice(0, 14));
      setHot((h) => ({ ...h, r_cong: Date.now(), b_cong: Date.now(), s_web: Date.now() }));
    }).subscribe();
    return () => { alive = false; clearInterval(tl); clearInterval(t); clearInterval(c); supa().removeChannel(ch); };
  }, []);
  const live = useMemo(() => { const m = new Map<string, Live>(); if (s) for (const nd of NODES) if (nd.live) m.set(nd.id, nd.live(s, now)); return m; }, [s, now]);
  // hoje = linhas ao vivo + marcos do dia dos robôs + motores de dados que rodaram hoje
  const feed = useMemo(() => {
    const d0 = Date.parse(new Date(now - 3 * H).toISOString().slice(0, 10) + "T03:00:00Z");
    const mot = (s?.motors || []).filter((m) => Date.parse(m.finished_at || m.started_at) >= d0).map((m) => ({
      at: m.finished_at || m.started_at, level: m.status === "erro" ? "error" : m.finished_at ? "success" : "info", m: true,
      stage: m.motor.split(" ")[0], message: `${m.motor.replace(/^M\d+b?\s*/, "")}${m.family ? ` · ${m.family}` : ""} — ${!m.finished_at ? "rodando" : m.status === "erro" ? "com erro" : `${n(m.accepted)} aceitos${m.rejected ? ` · ${n(m.rejected)} barrados` : ""}`}`,
    }));
    const seen = new Set<string>(), out: { at: string; level: string; stage: string; message: string; m?: boolean }[] = [];
    for (const l of [...logs, ...dayLogs, ...mot].sort((a, b) => b.at.localeCompare(a.at))) { const k = l.at + l.message; if (seen.has(k)) continue; seen.add(k); out.push(l); }
    return out.slice(0, 40);
  }, [logs, dayLogs, s, now]);
  const stateOf = (id: string): State => (hot[id] && now - hot[id] < 15000 ? "run" : live.get(id)?.state || "idle");

  // posições reais dos cartões → curvas do fluxograma
  const box = useRef<HTMLDivElement>(null);
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});
  const [paths, setPaths] = useState<{ k: string; d: string; st: State; on: boolean }[]>([]);
  useLayoutEffect(() => {
    const calc = () => {
      const b = box.current?.getBoundingClientRect(); if (!b) return;
      const out: { k: string; d: string; st: State; on: boolean }[] = [];
      for (const [a, z] of EDGES) {
        const A = refs.current[a]?.getBoundingClientRect(), Z = refs.current[z]?.getBoundingClientRect(); if (!A || !Z) continue;
        const x1 = A.right - b.left, y1 = A.top + A.height / 2 - b.top, x2 = Z.left - b.left, y2 = Z.top + Z.height / 2 - b.top, dx = Math.max(30, (x2 - x1) / 2);
        const st = stateOf(a); out.push({ k: `${a}>${z}`, d: `M${x1},${y1} C${x1 + dx},${y1} ${x2 - dx},${y2} ${x2},${y2}`, st, on: sel === a || sel === z });
      }
      setPaths(out);
    };
    calc(); const ro = new ResizeObserver(calc); if (box.current) ro.observe(box.current);
    window.addEventListener("resize", calc); return () => { ro.disconnect(); window.removeEventListener("resize", calc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [s, sel, hot, now]);

  const node = NODES.find((x) => x.id === sel)!;
  const nl = live.get(sel);
  const motorsAll = NODES.filter((x) => x.col === 2 && x.live).map((x) => stateOf(x.id));
  const okN = motorsAll.filter((x) => x === "ok" || x === "run").length;
  const totalRows = (s?.tables || []).reduce((a, t) => a + t.n, 0);
  const lastErr = (s?.motors || []).filter((m) => m.status === "erro").sort((a, b) => b.started_at.localeCompare(a.started_at))[0];
  const nextG = GHA.map((g) => ({ ...g, at: nextCron(g.cron) })).sort((a, b) => (a.at?.getTime() || 0) - (b.at?.getTime() || 0));

  return (
    <div className="page fade-in sys">
      <div className="sys-head">
        <div>
          <span className="lx-eyebrow"><Gem />Só você vê esta tela</span>
          <h1>Sala de controle</h1>
          <p>O sistema inteiro, ao vivo: de onde vem cada dado, quem o busca, onde fica guardado, qual regra se aplica e em que tela aparece. Clique em qualquer ponto para entender o que ele faz.</p>
        </div>
        <span className={`sys-beat ${err ? "err" : s ? "ok" : ""}`}><i />{err ? (s ? `Mostrando a leitura de ${ago(s.at, now)} · ${err}` : `Sem leitura: ${err}`) : s ? `Atualizado ${ago(s.at, now)} · a cada 20 s` : "Lendo o sistema…"}</span>
      </div>
      <div className="sys-kpis">
        <span><b>{s ? <>{okN}<small>/{motorsAll.length}</small></> : "—"}</b>motores e robôs funcionando</span>
        <span><b>{s ? (s.crons || []).filter((c) => c.active).length : "—"}</b>tarefas agendadas no banco</span>
        <span><b>{s ? n(totalRows) : "—"}</b>registros nas bases</span>
        <span><b>{nextG[0]?.at ? brt(nextG[0].at) : "—"}</b>próxima: {nextG[0]?.l.split(" · ")[0]}</span>
        <span className={lastErr ? "bad" : ""}><b>{!s ? "—" : lastErr ? ago(lastErr.started_at, now) : "nenhum"}</b>{lastErr ? `último erro: ${lastErr.motor.split(" · ")[0]}` : "erro nos motores"}</span>
      </div>
      <div className="sys-legend">{(["ok", "run", "warn", "err", "idle"] as State[]).map((k) => <span key={k}><i className={k} />{STATE_L[k]}</span>)}<em>As linhas mostram o caminho do dado; correm quando a origem está funcionando.</em></div>

      <div className="sys-board">
        <aside className="sys-side">
          <div className="sys-side-l">
            <span className={`sys-st ${stateOf(sel)}`}><i />{STATE_L[stateOf(sel)]}</span>
            <h2>{node.label}</h2>
            <p className="sys-sub">{node.sub}</p>
            {nl ? <div className="sys-now">{nl.lines.map((l, i) => <span key={i}>{l}</span>)}</div> : null}
          </div>
          <dl>
            <div><dt>O que faz</dt><dd>{node.what}</dd></div>
            <div><dt>De onde vem → para onde vai</dt><dd>{node.from}<br />→ {node.to}</dd></div>
            {node.rule || node.when ? <div>{node.rule ? <><dt>Regra</dt><dd>{node.rule}</dd></> : null}{node.when ? <><dt>Quando roda</dt><dd>{node.when}</dd></> : null}</div> : null}
          </dl>
          <div className="sys-links">
            <span>Liga-se a</span>
            {EDGES.filter(([a, z]) => a === sel || z === sel).map(([a, z]) => { const o = a === sel ? z : a; return <button key={a + z} onClick={() => setSel(o)}>{a === sel ? "→" : "←"} {NODES.find((x) => x.id === o)?.label}</button>; })}
          </div>
        </aside>
        <div className="sys-map" ref={box}>
          <svg className="sys-wires" aria-hidden="true">{paths.map((p) => <path key={p.k} d={p.d} className={`w ${p.st} ${p.on ? "on" : ""}`} />)}</svg>
          {COLS.map((c, ci) => (
            <div key={c} className="sys-col">
              <div className="sys-col-h">{ci + 1} · {c}</div>
              {NODES.filter((x) => x.col === ci).map((x) => {
                const st = stateOf(x.id), lv = live.get(x.id);
                return (
                  <button key={x.id} ref={(el) => { refs.current[x.id] = el; }} className={`sys-n ${st} ${sel === x.id ? "sel" : ""}`} onClick={() => setSel(x.id)}>
                    <span className="sys-n-top"><i className={`dot ${st}`} /><b>{x.label}</b></span>
                    <small>{x.sub}</small>
                    {lv ? <em>{lv.lines[0]}</em> : null}
                  </button>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      <div className="sys-grid3">
        <section className="sys-box">
          <h3><Gem />Ao vivo · atualizações de hoje<small className="sys-cnt">{feed.length ? `${feed.length} registros desde 00:00` : ""}</small></h3>
          {feed.length ? <div className="sys-feed">{feed.map((l, i) => <div key={i} className={`sys-log ${l.level}${l.m ? " mot" : ""}${i < logs.length ? " new" : ""}`}><span>{new Date(l.at).toLocaleTimeString("pt-BR", { timeZone: "America/Sao_Paulo", hour: "2-digit", minute: "2-digit" })}</span><b>{l.stage}</b><em title={l.message}>{l.message}</em></div>)}</div> : <p className="sys-empty">Nenhuma atualização ainda hoje. As buscas rodam por área ao longo do dia.</p>}
        </section>
        <section className="sys-box">
          <h3><Gem />Agenda</h3>
          {nextG.map((g) => <div key={g.k} className="sys-row"><span>{g.l}</span><b>{g.at ? brt(g.at) : "—"}</b></div>)}
          {(s?.crons || []).map((c) => { const nx = nextCron(c.schedule); return <div key={c.name} className="sys-row"><span><i className={`dot ${!c.active ? "idle" : c.last && c.last.status !== "succeeded" ? "warn" : "ok"}`} />{(() => { const [, a, k] = c.name.match(/^lonora_([a-z]+)_(completa|programas)$/) || []; return a ? `${areaL(a)} · ${k === "completa" ? "busca diária" : "programações"}` : c.name === "lonora_agregados" ? "Agregados das telas" : c.name; })()}<small>{c.last ? `última ${ago(c.last.start, now)} · ${RUN_PT[c.last.status] || c.last.status}` : "ainda não rodou"}</small></span><b>{nx ? brt(nx) : c.schedule}</b></div>; })}
        </section>
        <section className="sys-box">
          <h3><Gem />Barrados (30 dias) · por quê</h3>
          {(s?.quarantine || []).slice(0, 12).map((q, i) => <div key={i} className="sys-row"><span>{q.reason}<small>{q.motor.split(" · ")[0]}</small></span><b>{n(q.n)}</b></div>)}
          {!(s?.quarantine || []).length ? <p className="sys-empty">Nada barrado nos últimos 30 dias.</p> : null}
        </section>
      </div>
      <div className="sys-grid2">
        <section className="sys-box">
          <h3><Gem />Motores · última execução</h3>
          {(s?.motors || []).map((m) => <div key={m.motor} className="sys-row"><span><i className={`dot ${m.status === "erro" ? "err" : !m.finished_at ? "run" : "ok"}`} />{m.motor}<small>{m.finished_at ? `terminou ${ago(m.finished_at, now)}` : `começou ${ago(m.started_at, now)}`} · {n(m.accepted)} aceitos · {n(m.rejected)} barrados</small></span><b>{RUN_PT[m.status || "running"] || m.status}</b></div>)}
        </section>
        <section className="sys-box">
          <h3><Gem />Robô de congressos · por área</h3>
          {(s?.runs || []).map((r) => <div key={r.area} className="sys-row"><span><i className={`dot ${r.status === "error" ? "err" : r.status === "running" ? "run" : "ok"}`} />{areaL(r.area)}<small>{ago(r.started_at, now)} · {TRIG_PT[r.trigger] || r.trigger} · {n(r.requests)} acessos · {n(r.accepted)} aceitos · {n(r.new_count)} novos</small></span><b>{RUN_PT[r.status] || r.status}</b></div>)}
        </section>
      </div>
      <p className="sys-foot">Leitura direta do banco pelo gateway (tabelas, execuções, agenda do banco e quarentena). Contagens de linhas são estimativas do próprio banco (≈). Horários em Brasília.</p>
    </div>
  );
}
