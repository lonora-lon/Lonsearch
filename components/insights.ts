"use client";
/**
 * "Lonora detectou" — motor de descobertas por cruzamento de bases (sem IA, só regras).
 * Cada descoberta junta 2+ fontes (SUS, CNES, PNCP, congressos, ciência, estudos clínicos) e mostra o fato de cada uma.
 * Regras de produto: nota/peso só para INSTITUIÇÃO, TERRITÓRIO e EVENTO; nunca para pessoas. Sem fornecedor, sem concorrente.
 */
import type { LS } from "./store";
import type { LO, Hospital, Purchase, Trial } from "./lonora";
import { isBid, compLabel, brl, pct, talkOf, equipOf, itemsValue, doBR, parte, p1, moveu, cresceu } from "./lonora";
import { UF_NAMES } from "@/lib/intel/themes";
import { acentos } from "@/lib/intel/acentos";
import { edWhere, type CI } from "./congressIntel";
import { variaUF, temaPorAno, MIN_AULAS, MIN_CONG } from "./livro";
import type { Pessoa } from "./Quem";
import { NF } from "../lib/intel/nf";

/** Paleta única da Lonora (Thiago): água = alta, atual, positivo · piscina = dado, SUS, futuro · roxinho = destaque, projeção, previsto · laranjinha = edição anterior, queda, atenção, preço. */
export type Src = "SUS" | "CNES" | "PNCP" | "Congressos" | "Ciência" | "Estudos";
export const SRC_COLOR: Record<Src, string> = { SUS: "#1EA8E0", CNES: "#1FC8B0", PNCP: "#F59A4A", Congressos: "#8B6CF0", Ciência: "#B9A6F7", Estudos: "#7FE0D2" };
/** Nome em linguagem de negócio (a sigla fica no detalhe, para quem quiser conferir a fonte). */
export const SRC_LABEL: Record<Src, string> = { SUS: "Produção SUS", CNES: "Hospitais e especialistas", PNCP: "Compras públicas", Congressos: "Congressos", Ciência: "Ciência", Estudos: "Estudos clínicos" };
export const SRC_HINT: Record<Src, string> = {
  SUS: "Procedimentos pagos pelo SUS a cada hospital (SIH/DATASUS, Ministério da Saúde)",
  CNES: "Cadastro Nacional de Estabelecimentos de Saúde: habilitações, equipamentos, leitos e especialistas de cada hospital",
  PNCP: "Portal Nacional de Contratações Públicas: editais e preços homologados de órgãos públicos",
  Congressos: "Agenda e programações científicas lidas pela Lonora",
  Ciência: "Publicações científicas com autor no Brasil (OpenAlex)",
  Estudos: "Estudos clínicos com centro no Brasil (ClinicalTrials.gov)",
};
/** "em N dias" sem erro de plural nem número negativo. */
export function emDias(d: number | null | undefined, acontecendo?: boolean) {
  if (acontecendo || (d != null && d < 0)) return "acontecendo agora";
  if (d == null) return "data a confirmar";
  return d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`;
}
export type Tone = "agenda" | "janela" | "alta" | "conexao" | "alerta" | "preco";
export const TONE: Record<Tone, { l: string; c: string }> = {
  agenda: { l: "Agenda científica", c: "#8B6CF0" },
  janela: { l: "Edital público", c: "#1EA8E0" },
  alta: { l: "Movimento de mercado", c: "#1FC8B0" },
  conexao: { l: "Conexão estratégica", c: "#B9A6F7" },
  alerta: { l: "Território em aberto", c: "#F59A4A" },
  preco: { l: "Inteligência de preço", c: "#F8BE8A" },
};
export type Insight = { first_seen?: string; k_prev?: string | null; k: string; kl: string; id: string; tone: Tone; /** ano da edição passada de onde vêm os números: é histórico, nunca "novo" */ past?: string; /** preenchidos só na tela */ who?: Pessoa[]; buy?: Purchase; trials?: Trial[]; title: string; body: string; chips: { s: Src; t: string }[]; go: [string, string?]; w: number; /** dias até o prazo (edital ou ata): é o que manda na ordem */ due?: number; uf?: string | null; cnes?: string };

type Talk = { person_id: string; congress_id: string; talk: string; session?: string | null; c: any };
const fmt = (n: number) => NF.format(Math.round(n));
/** "arco cirúrgico" → "arcos cirúrgicos": só as palavras do equipamento, até a preposição */
const plural = (t: string, n: number) => (n === 1 ? t : t.replace(/^\S+(?: (?!para\b|de\b|com\b|com|p\/)\S+)*/, (x) => x.split(" ").map((w) => (/[aeiou]$/i.test(w) ? `${w}s` : w)).join(" ")));
const uf = (u?: string | null) => (u ? UF_NAMES[u] || u : "estado não informado");
const median = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
const days = (iso: string, from: string) => Math.round((Date.parse(iso.slice(0, 10)) - Date.parse(from)) / 864e5);

const q = (s: number[], p: number) => { if (!s.length) return 0; const i = (s.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i); return s[lo] + (s[hi] - s[lo]) * (i - lo); };
/** cabo, conector, aparelho e console não são o dispositivo (já fizeram "cateter de ablação R$ 29" e "fibra laser R$ 149.500") */
const NOT_THIS = /^.{0,70}\b(cabos?|conector(es)?|adaptador(es)?|aparelhos?|equipamentos?|consoles?|acess[oó]rios?)\b/i;
const NOT_UNIT = /contrata[çc][ãa]o|empresa especializada|presta[çc][ãa]o de servi|loca[çc][ãa]o|comodato|manuten[çc][ãa]o|procedimento cir[úu]rgico|\blote\b|\bkit\b|conjunto|pacote|desarticula|encaixe|canadense|restritor|evacuador|c[aâ]nula|monitor|\bdea\b|extern[oa]|tempor[aá]ri|^\W*(di[aá]ria|interna[çc][ãa]o|angioplastia|corre[çc][ãa]o|cirurgia|tratamento (cir[úu]rgico|endovascular))/i;
/**
 * Quantas peças vêm na embalagem que o edital precificou. 1 = preço já é por peça; null = embalagem sem quantidade clara (fora da comparação).
 * "CAIXA COM 10 UNIDADES" → 10 · "EMBALAGEM 1.0 UNIDADE" → 1 · "PAR" → 2 · "CX" sem número → null
 */
export function porEmbalagem(un?: string | null): number | null {
  const t = (un || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim();
  if (!t) return 1;
  if (/^PAR(ES)?\b/.test(t)) return 2;
  if (!/\b(CX|CAIXA|PCT|PACOTE|EMB|EMBALAGEM|BLISTER|CARTELA|ENVELOPE|ESTOJO|FARDO|JOGO|JG|CENTO|DUZIA|MILHEIRO|MIL)\b/.test(t)) return 1;
  if (/\bCENTO\b/.test(t)) return 100; if (/\bDUZIA\b/.test(t)) return 12;
  const n = t.match(/(\d+(?:[.,]\d+)?)\s*(?:UN|UND|UNID|UNIDADES?|PCS?|PECAS?)\b/) || t.match(/\b(?:C\/|COM)\s*(\d+(?:[.,]\d+)?)\b/); if (!n) return null;
  const v = Number(n[1].replace(/\.(?=\d{3}\b)/, "").replace(",", ".")); return v >= 1 && v <= 1000 && Number.isInteger(v) ? v : null;
}
/**
 * Preço homologado por grupo de dispositivo. Limpeza (sem IA, regra exposta):
 * 1) fora: serviço, locação, lote/kit/conjunto/pacote, item externo ou temporário (não é o dispositivo de 1 unidade);
 *    e item que não casa com nenhum grupo de dispositivo da família;
 * 1b) cada edital pesa 1 (vale a linha mais próxima da mediana do próprio edital);
 * 2) fora: valores fora da faixa robusta do grupo — em escala logarítmica, além de 1,5 × a distância entre o 1º e o 3º quartil.
 * Mostra mediana e faixa central (25%–75%), que não se deixa levar por um valor extremo.
 */
/** `noLugar`: só editais do lugar escolhido (estado da compra). Sem ele = Brasil inteiro, e a tela TEM de dizer isso (precoDoLugar em Lonora.tsx). */
export function priceGroups(lo: LO, since?: string, noLugar?: (uf?: string | null) => boolean) {
  const groups = new Map<string, { label: string; rows: { unit: number; at: string; b: Purchase; d: string }[]; out: number }>();
  for (const b of lo.buys) for (const p of b.prices || []) {
    if (noLugar && !noLugar(b.uf)) continue;
    if (!p.unit || p.unit <= 0) continue;
    { const est = Number((b.items || []).find((i) => i.n === p.n)?.valor_unit_est); if (est > 0 && (p.unit < est / 10 || p.unit > est * 10)) continue; } // homologado a mais de 10× do estimado do mesmo item = dado trocado no portal (30/12/2026)
    if (since && (p.at || "") < since) continue;
    if (NOT_THIS.test(p.descricao || "") || NOT_UNIT.test(p.descricao || "") || NOT_UNIT.test(p.unidade || "")) continue;
    const k = porEmbalagem(p.unidade); if (!k) continue; // caixa sem quantidade não se compara com peça
    // cada item usa os grupos da PRÓPRIA linha (com várias linhas juntas, "filtro" de veia cava já pegou equipo de soro com filtro)
    const own = lo.fams.find((f) => f.id === p.f) || lo.fam;
    const g = (own?.prices || []).find(([, re]) => re.test(p.descricao || ""));
    if (!g) continue; // item que não é do grupo de dispositivo da linha não entra no preço
    const label = g[0].length < 8 && own ? `${g[0]} · ${own.short}` : g[0];
    const v = groups.get(label) || { label, rows: [], out: 0 };
    v.rows.push({ unit: Number(p.unit) / k, at: p.at || b.result_at || b.published_at || "", b, d: p.descricao || "" });
    groups.set(label, v);
  }
  return [...groups.values()].map((g) => {
    // um edital = um voto: várias linhas do mesmo edital viram a mediana dele (um pregão grande não forma o quartil sozinho)
    const byB = new Map<string, typeof g.rows>(); for (const r of g.rows) byB.set(r.b.id, [...(byB.get(r.b.id) || []), r]);
    let rows = [...byB.values()].map((l) => { const u = l.map((r) => r.unit).sort((x, y) => x - y); const m = median(u); return l.reduce((a, r) => (Math.abs(r.unit - m) < Math.abs(a.unit - m) ? r : a), l[0]); });
    const all = rows.length;
    if (rows.length >= 4) {
      const L = rows.map((r) => Math.log10(r.unit)).sort((x, y) => x - y);
      const q1 = q(L, 0.25), q3 = q(L, 0.75), k = 1.5 * Math.max(q3 - q1, 0.15);
      rows = rows.filter((r) => { const l = Math.log10(r.unit); return l >= q1 - k && l <= q3 + k; });
    }
    const u = rows.map((r) => r.unit).sort((x, y) => x - y);
    // metade central de 2 mil a 37 mil = coisas diferentes com o mesmo nome (válvula cirúrgica × transcateter): sem preço de referência
    const wide = u.length >= 3 && q(u, 0.75) / Math.max(1, q(u, 0.25)) > 6;
    return { ...g, wide, rows, out: all - rows.length, n: u.length, med: median(u), p25: q(u, 0.25), p75: q(u, 0.75), min: u[0] || 0, max: u[u.length - 1] || 0, ufs: new Set(rows.map((r) => r.b.uf).filter(Boolean)).size, de: rows.map((r) => r.at.slice(0, 7)).filter(Boolean).sort()[0] || "", ate: rows.map((r) => r.at.slice(0, 7)).filter(Boolean).sort().pop() || "" };
  }).filter((g) => g.n).sort((a, b) => b.n - a.n);
}

/** Item de edital ABERTO × preço homologado do mesmo grupo: dois fatos lado a lado (nunca "caro" ou "barato"). Só item de 1 unidade e grupo com 8+ editais. */
export function bidVsMarket(lo: LO, b: Purchase, groups: ReturnType<typeof priceGroups>): { label: string; est: number; med: number; n: number } | null {
  const fam = lo.fams.find((f) => b.id.startsWith(`${f.id}:`)) || lo.fam;
  for (const it of b.items || []) {
    const emb = porEmbalagem(it.unidade), unit = Number(it.valor_unit_est) / (emb || NaN); if (!(unit > 0) || !it.descricao) continue;
    if (NOT_THIS.test(it.descricao) || NOT_UNIT.test(it.descricao) || NOT_UNIT.test(it.unidade || "")) continue;
    const g0 = (fam?.prices || []).find(([, re]) => re.test(it.descricao)); if (!g0) continue;
    const label = g0[0].length < 8 && fam ? `${g0[0]} · ${fam.short}` : g0[0];
    const g = groups.find((x) => x.label === label); if (!g || g.wide || g.n < 8 || unit > g.med * 4 || unit < g.med / 4) continue; // muito longe do meio = provavelmente outro produto com o mesmo nome
    return { label, est: unit, med: g.med, n: g.n };
  }
  return null;
}

/** Para vitrines: o melhor de cada tipo primeiro, depois o resto na ordem de peso. */
export function diversify(list: Insight[], n: number) {
  const seen = new Set<string>(), first: Insight[] = [];
  for (const x of list) if (!seen.has(x.tone)) { seen.add(x.tone); first.push(x); }
  return [...first, ...list.filter((x) => !first.includes(x))].slice(0, n);
}

export function buildInsights(ls: LS, lo: LO, talks: Talk[], today: string, ci: CI[] = []): Insight[] {
  const out: Insight[] = [];
  const fam = lo.fam;
  if (!fam) return out;
  // 0 · CONGRESSOS (o coração): estratégicos à frente, recém-anunciados e grades recém-publicadas
  const ago30 = new Date(Date.parse(today) - 30 * 864e5).toISOString();
  const fut = ci.filter((x) => x.future && x.daysTo != null && x.daysTo <= 365);
  // Próximos congressos com o tema na programação, por DATA (a Lonora não avalia nem classifica congressos: só fatos)
  for (const x of [...fut].filter((x) => !x.partial && x.famTalks >= 3).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || "")).slice(0, 4)) {
    
    out.push({ id: `cg:${x.c.id}`, tone: "agenda", uf: x.c.state, go: ["eventos", x.c.id], w: 800 - (x.daysTo || 0) / 2,
      k: `${x.famTalks}`, kl: `aulas sobre ${fam.short.toLowerCase()} ${edWhere(x)}`,
      title: `${x.c.name}${x.predicted ? " (edição prevista)" : ` · ${emDias(x.daysTo, x.status === "acontecendo")}`}`,
      body: `Programação desta edição: ${x.talks} aulas e ${x.speakers} palestrantes; ${x.famTalks} aulas sobre ${fam.short.toLowerCase()} (${p1(x.famShare)}% da programação). Os palestrantes atuam em ${x.reachHosp.length} hospitais com ${p1(x.reachShare)}% do volume SUS da linha. A Lonora não avalia nem recomenda congressos.`,
      chips: [{ s: "Congressos", t: `${x.famTalks} aulas do tema` }, ...(x.reachVol ? [{ s: "SUS" as Src, t: `${p1(x.reachShare)}% do volume SUS na rede dos palestrantes` }] : []), ...(x.inCnes ? [{ s: "CNES" as Src, t: `${x.inCnes} palestrantes com vínculo hospitalar` }] : [])] });
  }
  // "Novo" = anunciado de verdade: visto pelos robôs nos últimos 30 dias E depois da carga inicial da base
  // (a primeira semana de cada área é a importação do histórico — não é notícia)
  const firstAll = ls.congresses.map((c) => c.first_seen_at || "").filter(Boolean).sort()[0] || "";
  const bootEnd = firstAll ? new Date(Date.parse(firstAll) + 7 * 864e5).toISOString() : "";
  for (const x of fut.filter((x) => !x.predicted && (x.c.first_seen_at || "") >= ago30 && (x.c.first_seen_at || "") > bootEnd)) {
    out.push({ id: `novo:${x.c.id}`, tone: "agenda", uf: x.c.state, go: ["eventos", x.c.id], w: 760 - (x.daysTo || 0) / 10,
      k: "Novo", kl: `anunciado · ${emDias(x.daysTo, x.status === "acontecendo")}`, title: x.c.name,
      body: `Congresso anunciado, na agenda da Lonora desde ${new Date(x.c.first_seen_at).toLocaleDateString("pt-BR")}${x.c.city ? `, em ${x.c.city}/${x.c.state}` : ""}. ${x.ufFact}.`,
      chips: [{ s: "Congressos", t: "novo na agenda" }, ...(x.ufShare ? [{ s: "SUS" as Src, t: x.ufFact }] : [])] });
  }
  const filesNew = new Map<string, string>();
  for (const f of (ls as any).files || []) if (ls.gradeIds?.has(f.congress_id) && (f.captured_at || "") >= ago30 && !filesNew.has(f.congress_id)) filesNew.set(f.congress_id, f.captured_at);
  // grade nova só de congresso que AINDA VAI acontecer (programação de evento passado não é notícia)
  for (const x of ci.filter((x) => !x.predicted && x.future && filesNew.has(x.c.id) && x.base?.id === x.c.id && x.famTalks > 0)) {
    out.push({ id: `grade:${x.c.id}`, tone: "agenda", uf: x.c.state, go: ["eventos", x.c.id], w: 740 + x.famTalks,
      k: `${x.famTalks}`, kl: `aulas sobre ${fam.short.toLowerCase()} na programação`, title: `${x.c.name}: programação disponível`,
      body: `Programação lida pela Lonora em ${new Date(filesNew.get(x.c.id)!).toLocaleDateString("pt-BR")}, ${x.daysTo} dia${x.daysTo === 1 ? "" : "s"} antes do evento: ${x.talks} aulas, ${x.speakers} palestrantes. ${x.famTalks ? `${x.famTalks} ${x.famTalks === 1 ? "aula foi" : "aulas foram"} sobre o tema da linha` : "Nenhuma aula sobre o tema da linha"}.`,
      chips: [{ s: "Congressos", t: `${x.talks} aulas` }, ...(x.reachVol ? [{ s: "SUS" as Src, t: `${parte(x.reachShare)} do volume SUS onde os palestrantes atuam` }] : [])] });
  }
  const H = lo.hospitals.filter((h) => h.q12 > 0);
  const total = H.reduce((a, h) => a + h.q12, 0) || 1;
  const sorted = [...H].sort((a, b) => b.q12 - a.q12);
  const p75 = sorted[Math.floor(sorted.length * 0.25)]?.q12 || 0;
  const med = sorted[Math.floor(sorted.length * 0.5)]?.q12 || 0;
  const ref = compLabel(lo.hospitals[0]?.ref_comp);
  const famTalks = talks.filter((t) => talkOf(fam, t.talk, t.session));
  const famSpeakers = new Map<string, Set<string>>();
  // quem dá aula: mesa e moderação não contam
  for (const t of famTalks) if (t.talk && !/moderador|coordenador|presidente|debatedor|secret/.test((t as any).role || "")) famSpeakers.set(t.person_id, (famSpeakers.get(t.person_id) || new Set()).add(t.congress_id));
  const habsOf = (h: Hospital) => (lo.capOf.get(h.cnes)?.habs || []).filter((x) => (fam.habs || []).includes(x.c));
  const specOf = (h: Hospital) => lo.peopleOf.get(h.cnes)?.n || 0;
  const cBy = new Map(talks.map((t) => [t.congress_id, t.c]));
  const famSpkAt = (h: Hospital) => (lo.linksBy.byCnes.get(h.cnes) || []).filter((l) => famSpeakers.has(l.person_id));
  const hospChips = (h: Hospital) => {
    const c: { s: Src; t: string }[] = [{ s: "SUS", t: `${fmt(h.q12)} ${fam.proc} em 12 meses${h.growth != null ? ` (${pct(h.growth)})` : ""}` }];
    const hb = habsOf(h); if (hb.length) c.push({ s: "CNES", t: `habilitado: ${hb[0].d.toLowerCase()}` });
    const sp = specOf(h); if (sp) c.push({ s: "CNES", t: `${fmt(sp)} especialistas cadastrados` });
    return c;
  };

  // 1 · Janela aberta: edital aberto em hospital que produz
  for (const h of H) {
    const open = lo.buysOf(h).filter(isBid).sort((a, b) => a.closes_at!.localeCompare(b.closes_at!));
    if (!open.length) continue;
    const b = open[0];
    const d = b.closes_at ? days(b.closes_at, today) : null;
    out.push({ id: `jan:${h.cnes}`, tone: "janela", cnes: h.cnes, uf: h.uf, go: ["hospitais", h.cnes], w: 1000 + h.q12 / total * 1000, due: d ?? undefined,
      k: d != null && d >= 0 && d <= 120 ? `${d}d` : itemsValue(b) ? brl(itemsValue(b)) : `${open.length}`, kl: d != null && d >= 0 && d <= 120 ? "até encerrar o edital" : itemsValue(b) ? "itens da linha, estimado" : "edital aberto",
      title: d != null && d >= 0 && d <= 120 ? `${h.name}: edital fecha ${d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`}` : `${h.name}: edital aberto`,
      body: `Edital aberto${d != null && d >= 0 ? `, ${d > 180 ? `com prazo até ${new Date(Date.now() + d * 864e5).toLocaleDateString("pt-BR", { month: "2-digit", year: "numeric" })}` : d === 0 ? "encerra hoje" : `encerra em ${d} dia${d === 1 ? "" : "s"}`}` : ""}, num hospital que fez ${fmt(h.q12)} ${fam.proc} pelo SUS nos 12 meses até ${ref} (${doBR(h.q12 / total)}).`,
      chips: [{ s: "PNCP", t: `${open.length} edita${open.length === 1 ? "l aberto" : "is abertos"}${itemsValue(b) ? ` · itens ${brl(itemsValue(b))}` : ""}` }, ...hospChips(h)] });
  }
  // 2 · Recompra prevista: ata de registro de preços perto do fim
  for (const b of lo.buys) {
    if (!b.valid_until) continue;
    const d = days(b.valid_until, today);
    if (d < 0 || d > 150) continue;
    const h = lo.hospitals.find((x) => x.est && lo.buysOf(x).includes(b));
    out.push({ id: `rec:${b.id}`, tone: "janela", uf: b.uf, cnes: h?.cnes, go: h ? ["hospitais", h.cnes] : ["compras"], w: 900 - d, due: d,
      k: d <= 0 ? "Hoje" : `${d}d`, kl: d <= 0 ? "vence, data estimada" : "para vencer, data estimada",
      title: `${b.orgao_name || "Órgão público"}: ata de preços vence ${d === 0 ? "hoje" : d === 1 ? "amanhã" : `em ${d} dias`}`,
      body: `${[b.city, b.uf].filter(Boolean).join("/") || "Órgão público"}: ata homologada em ${(b.result_at || (b.prices || []).map((x) => x.at || "").sort().pop() || "").slice(0, 10).split("-").reverse().join("/")}, válida por até 1 ano${h ? `. O hospital ligado fez ${fmt(h.q12)} ${fam.proc} em 12 meses` : ""}.`,
      chips: [{ s: "PNCP", t: `${(b.prices || []).length} preço${(b.prices || []).length === 1 ? "" : "s"} homologado${(b.prices || []).length === 1 ? "" : "s"}` }, ...(h ? hospChips(h).slice(0, 2) : [])] });
  }
  // 3 · Hospital em alta (volume relevante): cruza com capacidade, especialistas e — se o PNCP já foi lido — compra pública
  const pncpOn = lo.buys.length > 0;
  // "em alta" = acima do próprio mercado da família (+10 pontos sobre o Brasil), nunca só um corte absoluto
  const natG = lo.natG ?? 0;
  if (lo.full) for (const h of H) {
    if (h.growth == null || h.growth < Math.max(0.2, natG + 0.1) || h.q12 < Math.max(p75, 30)) continue;
    const buys = lo.buysOf(h);
    const noBuy = pncpOn && !buys.length;
    out.push({ id: `alta:${h.cnes}`, tone: "alta", cnes: h.cnes, uf: h.uf, go: ["hospitais", h.cnes], w: 700 + Math.min(1, h.growth) * 50 + (h.q12 / total) * 3000,
      k: pct(h.growth), kl: `${fam.proc} · 12 meses`,
      title: `${h.name}: ${cresceu(h.growth!)} em um ano${noBuy ? ", sem edital público" : ""}`,
      body: `Foram ${fmt(h.q12)} ${fam.proc} pelo SUS nos últimos 12 meses contra ${fmt(h.qprev)} antes (${doBR(h.q12 / total)}).${noBuy ? " Nenhum edital público ligado ao CNPJ no período: o dado aberto não mostra por qual canal o material é adquirido." : buys.length ? ` ${buys.length} compra${buys.length === 1 ? "" : "s"} pública${buys.length === 1 ? "" : "s"} ligada${buys.length === 1 ? "" : "s"} ao CNPJ.` : ""}`,
      chips: [...hospChips(h), ...(buys.length ? [{ s: "PNCP" as Src, t: `${buys.length} compra${buys.length === 1 ? "" : "s"} no CNPJ` }] : [])] });
  }
  // 4 · Capacidade instalada x produção (só os 12 mais equipados, para não virar lista)
  const capCands: { h: Hospital; hb: { c: string; d: string }[]; eq: { n: number; d: string }[]; n: number }[] = [];
  for (const h of lo.hospitals) {
    const hb = habsOf(h);
    if (!hb.length || h.q12 > med) continue;
    const eq = Object.values(lo.capOf.get(h.cnes)?.equip || {}).filter((e) => equipOf(fam).re.test(e.d));
    const n = eq.reduce((a, e) => a + e.n, 0);
    if (n >= 2) capCands.push({ h, hb, eq, n });
  }
  for (const { h, hb, eq, n } of capCands.sort((a, b) => b.n - a.n).slice(0, 12)) {
    out.push({ id: `cap:${h.cnes}`, tone: "alerta", cnes: h.cnes, uf: h.uf, go: ["hospitais", h.cnes], w: 400 + n,
      k: `${n}`, kl: "equipamentos-chave instalados",
      title: `${h.name}: tem estrutura e ainda faz pouco pelo SUS`,
      body: `Tem habilitação (${hb.map((x) => acentos(x.d.toLowerCase())).slice(0, 2).join("; ")}) e ${eq.map((e) => `${e.n} ${plural(acentos(e.d.toLowerCase()), e.n)}`).join(", ")}, mas registrou ${fmt(h.q12)} ${fam.proc} pelo SUS em 12 meses. Capacidade instalada acima da produção registrada no SUS.`,
      chips: [{ s: "CNES", t: `${hb.length} habilitaç${hb.length === 1 ? "ão" : "ões"} da linha` }, { s: "CNES", t: eq.map((e) => e.d).slice(0, 2).join(" · ") }, { s: "SUS", t: `${fmt(h.q12)} em 12 meses` }] });
  }
  // 5 · Palco: hospital cujos especialistas palestram sobre a família
  for (const h of H) {
    const sp = famSpkAt(h);
    if (sp.length < 2 || h.q12 < Math.max(med, 20)) continue; // só hospital com volume relevante (acima da mediana da linha)
    const congs = new Set<string>(); for (const l of sp) for (const c of famSpeakers.get(l.person_id) || []) congs.add(c);
    out.push({ id: `palco:${h.cnes}`, tone: "conexao", cnes: h.cnes, uf: h.uf, go: ["hospitais", h.cnes], w: 600 + sp.length * 20 + h.q12 / total * 500,
      k: `${sp.length}`, kl: "especialistas que já palestraram no tema",
      title: `${h.name}: ${sp.length} médicos já falaram do tema em congresso`,
      body: `Eles estão no cadastro do CNES deste hospital e falaram do tema em ${congs.size} congresso${congs.size === 1 ? "" : "s"} da base (${(() => { const ys = [...congs].map((id) => (cBy.get(id)?.start_date || "").slice(0, 4)).filter(Boolean).sort(); return ys.length ? (ys[0] === ys[ys.length - 1] ? ys[0] : `de ${ys[0]} a ${ys[ys.length - 1]}`) : "histórico"; })()}). O hospital fez ${fmt(h.q12)} ${fam.proc} pelo SUS em 12 meses.`,
      chips: [{ s: "Congressos", t: `${congs.size} congresso${congs.size === 1 ? "" : "s"} com sessões do tema` }, { s: "CNES", t: `${sp.length} palestrantes no cadastro` }, { s: "SUS", t: `${fmt(h.q12)} em 12 meses` }] });
  }
  // 6 · Estado com volume e sem congresso com o tema (fato da agenda, não sugestão)
  const byUf = new Map<string, { q: number; p: number }>();
  for (const h of lo.hospitals) if (h.uf) { const v = byUf.get(h.uf) || { q: 0, p: 0 }; v.q += h.q12; v.p += h.qprev; byUf.set(h.uf, v); }
  const congUf = new Map<string, number>();
  const in12 = new Date(Date.parse(today) + 365 * 864e5).toISOString().slice(0, 10), ago24 = new Date(Date.parse(today) - 730 * 864e5).toISOString().slice(0, 10);
  const famCong = new Set(famTalks.map((t) => t.congress_id));
  for (const c of ls.congresses) if (c.state && c.status !== "descartado" && ((famCong.has(c.id) && (c.start_date || "") >= ago24) || ((c.start_date || "") >= today && (c.start_date || "") <= in12))) congUf.set(c.state, (congUf.get(c.state) || 0) + 1);
  // programação ainda não lida não é ausência do tema; edição prevista também conta como agenda
  const read20 = new Map<string, number>(); for (const t of talks) read20.set(t.congress_id, (read20.get(t.congress_id) || 0) + 1);
  const semLer = new Set(ls.congresses.filter((c) => c.state && c.status !== "descartado" && (c.start_date || "") >= ago24 && (c.start_date || "") < today && (read20.get(c.id) || 0) < 20).map((c) => c.state as string));
  for (const x of ci) if (x.predicted && x.future && x.c.state && (x.daysTo ?? 999) <= 365) congUf.set(x.c.state, (congUf.get(x.c.state) || 0) + 1);
  if (talks.length) for (const [u, v] of byUf) {
    const share = v.q / total;
    if (share < 0.04 || congUf.get(u) || semLer.has(u)) continue;
    const g = variaUF(lo, u);
    out.push({ id: `uf:${u}`, tone: "alerta", uf: u, go: ["mapa", u], w: 500 + share * 1000,
      k: parte(share), kl: "do volume nacional",
      title: `${uf(u)}: tem volume e ainda não tem congresso com o tema`,
      body: `${fmt(v.q)} ${fam.proc} pelo SUS em 12 meses${g != null ? ` (${pct(g)})` : ""}, sem congresso com sessões de ${fam.short.toLowerCase()} no estado nos últimos 2 anos nem anunciado para os próximos 12 meses.`,
      chips: [{ s: "SUS", t: doBR(share) }, { s: "Congressos", t: "tema fora das programações lidas no estado" }] });
  }
  // 7 · Estudo clínico recrutando em hospital da base
  for (const h of H) {
    const tr = (lo.trialsOf.get(h.cnes) || []).filter((t) => /RECRUITING|NOT_YET|ENROLLING|ACTIVE/i.test(t.status || ""));
    if (!tr.length || h.q12 < med) continue;
    out.push({ id: `est:${h.cnes}`, tone: "conexao", cnes: h.cnes, uf: h.uf, go: ["hospitais", h.cnes], w: 550 + tr.length * 30,
      k: `${tr.length}`, kl: `estudo${tr.length === 1 ? "" : "s"} clínico${tr.length === 1 ? "" : "s"} ativo${tr.length === 1 ? "" : "s"}`,
      title: `${h.name}: participa de estudo clínico do tema`,
      body: `${tr[0].title}${tr[0].phase && tr[0].phase !== "NA" ? ` (${tr[0].phase.replace(/PHASE/g, "fase ").toLowerCase()})` : ""}. Hospital com ${fmt(h.q12)} ${fam.proc} em 12 meses.`,
      chips: [{ s: "Estudos", t: `${tr.length} ativo${tr.length === 1 ? "" : "s"} · ClinicalTrials.gov` }, { s: "SUS", t: `${fmt(h.q12)} em 12 meses` }] });
  }
  // 9 · Preço homologado (agregado e anônimo)
  const ago12 = new Date(Date.parse(today) - 365 * 864e5).toISOString().slice(0, 10);
  for (const g of priceGroups(lo)) {
    if (g.n < 3 || g.wide || g.label === "Outros itens") continue;
    const now = g.rows.filter((r) => r.at >= ago12).map((r) => r.unit), before = g.rows.filter((r) => r.at < ago12).map((r) => r.unit);
    const ch = now.length >= 3 && before.length >= 3 ? (median(now) - median(before)) / median(before) : null;
    out.push({ id: `preco:${g.label}`, tone: "preco", go: ["compras"], w: 450 + g.n,
      k: brl(g.med), kl: `preço típico${ch != null ? ` · ${pct(ch)} em 12 meses` : ""}`,
      title: `${g.label}: preço típico de ${brl(g.med)} nos editais do Brasil`,
      body: `Preço homologado no Brasil inteiro, em ${g.n} editais públicos de ${g.ufs} estado${g.ufs === 1 ? "" : "s"} (cada edital conta uma vez); metade deles entre ${brl(g.p25)} e ${brl(g.p75)}.${g.out ? ` ${g.out} edita${g.out === 1 ? "l" : "is"} fora da faixa central não ${g.out === 1 ? "entra" : "entram"} na conta.` : ""} Valor agregado e anônimo, sem fornecedor.`,
      chips: [{ s: "PNCP", t: `${g.n} edita${g.n === 1 ? "l" : "is"} com preço homologado` }] });
  }
  // 10 · Tema nos congressos × volume no SUS
  if (lo.full && famTalks.length) {
    const y = Number(today.slice(0, 4));
    // aula distinta (não participação): três palestrantes na mesma aula contam uma
    const share = (yy: number) => { const o = temaPorAno(talks as any, fam).get(String(yy)); return o && o.aulas >= MIN_AULAS && o.cong >= MIN_CONG ? o.share : null; };
    const yA = share(y) != null ? y : y - 1, a = share(yA), b = share(yA - 1);
    const q = H.reduce((s, h) => s + h.q12, 0);
    if (a != null && b && lo.natG != null) {
      const dc = (a - b) / b, ds = lo.natG;
      const same = Math.sign(dc) === Math.sign(ds);
      out.push({ id: "tema:sus", tone: same ? "alta" : "alerta", go: ["eventos"], w: 650,
        k: `${p1(a)}%`, kl: `das aulas lidas de ${yA} falam do tema; eram ${p1(b)}% em ${yA - 1}`,
        title: `${fam.short}: ${same ? (dc > 0 ? "cresce nos congressos e no SUS" : "perde espaço nos congressos e no SUS") : dc > 0 ? "cresce nos congressos, mas não no SUS" : "cresce no SUS, mas não nos congressos"}`,
        body: `Nas programações lidas, o tema foi de ${p1(b)}% das aulas em ${yA - 1} para ${p1(a)}% em ${yA}; em 12 meses, o volume pago pelo SUS ${moveu(ds)}. ${same ? "Agenda científica e prática clínica alinhadas." : dc > 0 ? "A conversa científica cresce mais que a prática registrada no SUS." : "A prática registrada no SUS cresce mais que a presença do tema nos congressos."}`,
        chips: [{ s: "Congressos", t: `${p1(a)}% das aulas` }, { s: "SUS", t: `${fmt(q)} em 12 meses` }] });
    }
  }
  // foco: poucos sinais por tipo (os mais fortes), para não virar lista
  const CAP: Record<string, number> = { cg: 4, novo: 8, grade: 8, jan: 15, rec: 10, alta: 10, cap: 8, palco: 10, uf: 6, est: 8, preco: 6, tema: 1 };
  const used = new Map<string, number>();
  // um cartão por congresso (fica um só: agenda > anunciado > programação) e no máximo 2 por hospital
  const perEvent = new Set<string>(), perHosp = new Map<string, number>();
  return out.sort((a, b) => b.w - a.w).filter((x) => {
    const k = x.id.split(":")[0];
    if ((used.get(k) || 0) >= (CAP[k] ?? 10)) return false;
    if (x.go[0] === "eventos" && x.go[1] && perEvent.has(x.go[1])) return false;
    if (x.cnes && (perHosp.get(x.cnes) || 0) >= 2) return false;
    used.set(k, (used.get(k) || 0) + 1);
    if (x.go[0] === "eventos" && x.go[1]) perEvent.add(x.go[1]);
    if (x.cnes) perHosp.set(x.cnes, (perHosp.get(x.cnes) || 0) + 1);
    return true;
  })
    // "do mais urgente para o menos": o que tem prazo vem primeiro, pela data; o resto, pela força do sinal
    .sort((a, b) => (a.due ?? 1e6) - (b.due ?? 1e6) || b.w - a.w);
}
