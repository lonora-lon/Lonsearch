"use client";
import { useEffect, useSyncExternalStore } from "react";
import type { LS } from "./store";
import type { LO } from "./lonora";
import { p1, famIds } from "./lonora";
import { type CI, edYear } from "./congressIntel";
import { sameBrand } from "./ui";
import { emp } from "./empresa";
import { useMe } from "./me";

/**
 * Preparação de patrocínio: o gerente já escolheu olhar um congresso e a Lonora organiza os fatos nas perguntas dele.
 * Nunca indica, nunca dá nota, nunca promete retorno. Resposta sempre com o limite ("isto não mostra…").
 * O que a empresa escreve é opcional e fica só na conta dela (tabela lo_patrocinios, função lonora-empresa).
 */
export type Sit = "avaliando" | "vamos" | "nao";
export const SIT: Record<Sit, string> = { avaliando: "Estamos avaliando", vamos: "Vamos patrocinar", nao: "Desta vez não" };
type Item = { ok?: boolean; r?: string; q?: string };
export type Dados = { status?: Sit; objetivo?: string; motivo?: string; cota?: string; quem?: string; perg?: Record<string, Item>; plano?: Record<string, Item>; depois?: { aconteceu?: string; manter?: string; mudar?: string } };
export type Patch = Omit<Dados, "perg" | "plano"> & { perg?: Record<string, Item | null>; plano?: Record<string, Item | null> };
/** a foto dos fatos no dia em que a empresa começou (ou marcou "entendi"): serve para avisar o que mudou */
export type Foto = { linhas: string; base: string | null; ano: string; aulas: number; tema: number; contas: string[]; inicio: string | null; prevista: boolean };
export type Pat = { id: string; area: string; ref: string; name: string; start_date: string | null; data: Dados; facts: Foto | null; created_at: string; updated_at: string };

const fmtN = (n: number) => Math.round(n).toLocaleString("pt-BR");
const un = (n: number, a: string, b: string) => `${fmtN(n)} ${n === 1 ? a : b}`;
const lista = (l: string[], max = 3) => { const a = l.slice(0, max), r = l.length - a.length; return r > 0 ? `${a.join(", ")} e mais ${r}` : a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} e ${a[a.length - 1]}`; };

/* ───── uma leitura por sessão, para todas as telas ───── */
type St = { l: Pat[]; ok: boolean; err: string };
let st: St = { l: [], ok: false, err: "" }, lendo = false; const ouve = new Set<() => void>();
const muda = (n: Partial<St>) => { st = { ...st, ...n }; ouve.forEach((f) => f()); };
export const relerPats = () => { lendo = true; return emp("pat_list").then((r) => { lendo = false; muda(r.error || !r.results ? { err: r.error || "Não consegui abrir agora." } : { l: r.results, ok: true, err: "" }); }); };
export function usePats() {
  const { me } = useMe(), s = useSyncExternalStore((f) => { ouve.add(f); return () => ouve.delete(f); }, () => st, () => st);
  useEffect(() => { if (me && !st.ok && !st.err && !lendo) relerPats(); }, [me]);
  return s;
}
export async function gravaPat(x: { area: string; ref: string; name: string; start_date?: string | null; patch: Patch; facts?: Foto }): Promise<string | null> {
  const r = await emp("pat_set", x); if (!r.result) return r.error || "Não consegui salvar.";
  muda({ l: [...st.l.filter((y) => y.id !== r.result.id), r.result] }); return null;
}
export async function apagaPat(id: string) { const r = await emp("pat_remove", { id }); if (r.ok) muda({ l: st.l.filter((x) => x.id !== id) }); return r.ok ? null : r.error || "Não consegui apagar."; }

/** O congresso de uma ficha. Edição prevista troca de código quando a data oficial sai: aí vale a mesma marca, perto da mesma data. */
export function congressoDe(p: Pick<Pat, "ref" | "start_date">, ci: CI[], ls: LS): CI | null {
  const eu = ci.find((x) => x.c.id === p.ref); if (eu) return eu;
  const orig = ls.byId.get(p.ref.replace("prev:", "")); if (!orig) return null;
  const t = p.start_date ? Date.parse(p.start_date) : 0;
  return ci.filter((x) => (x.c.start_date || "") > (orig.start_date || "") && sameBrand(x.c, orig) && (!t || Math.abs(Date.parse(x.c.start_date!) - t) < 200 * 864e5)).sort((a, b) => Math.abs(Date.parse(a.c.start_date!) - t) - Math.abs(Date.parse(b.c.start_date!) - t))[0] || null;
}

/* ───── a leitura: seis perguntas, resposta em frase, limite dito ───── */
export type Conta = { cnes: string; status: string; label?: string | null };
export type Resp = { k: "tema" | "quem" | "onde" | "contas" | "mudou" | "falta"; q: string; a: string; nao?: string };
export const temaDe = (lo: LO) => (lo.fam?.members ? "das suas linhas" : `sobre ${lo.fam?.short.toLowerCase()}`);
export function rede(x: CI, lo: LO, contas: Conta[] | null) {
  const hBy = new Map(lo.hospitals.map((h) => [h.cnes, h])), tot = lo.hospitals.reduce((a, h) => a + h.q12, 0) || 1;
  const gente = x.famPeople.length ? x.famPeople : x.people, achados = gente.filter((p) => lo.linksBy.byPerson.get(p)?.size);
  const casas = new Set(achados.flatMap((p) => [...lo.linksBy.byPerson.get(p)!]));
  const hosp = [...casas].filter((c) => hBy.get(c)?.q12).sort((a, b) => hBy.get(b)!.q12 - hBy.get(a)!.q12), vol = hosp.reduce((a, c) => a + hBy.get(c)!.q12, 0);
  const on = new Set(x.people), ativas = (contas || []).filter((c) => !/^(perdida|inativa)$/.test(c.status));
  const minhas = ativas.map((c) => ({ ...c, nome: hBy.get(c.cnes)?.name || c.label || "Conta da carteira", n: new Set((lo.linksBy.byCnes.get(c.cnes) || []).map((l) => l.person_id).filter((p) => on.has(p))).size })).filter((c) => c.n).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  const dentro = new Set(ativas.map((c) => c.cnes));
  return { gente, achados: achados.length, casas: casas.size, hosp, share: vol / tot, minhas, ativas: ativas.length, fora: hosp.filter((c) => !dentro.has(c)), hBy };
}
export type Rede = ReturnType<typeof rede>;
export function leitura(x: CI, lo: LO, r: Rede, contas: Conta[] | null): Resp[] {
  const T = temaDe(lo), y = edYear(x), novo = (x.c.start_date || "").slice(0, 4), pas = x.prevBase || x.status === "realizada", ed = x.prevBase ? `na edição passada, de ${y}` : x.status === "realizada" ? "nesta edição" : "na programação desta edição";
  const semBase = x.status === "realizada" ? "A programação desta edição ainda não foi lida." : "Ainda não dá para saber. A programação não saiu e não há edição recente lida.";
  const out: Resp[] = [];
  out.push({ k: "tema", q: "O nosso tema está lá?", a: !x.base ? semBase : x.famTalks ? `${pas ? "Estava" : "Está"}. ${fmtN(x.famTalks)} das ${fmtN(x.talks)} aulas ${x.prevBase ? `da edição passada, de ${y},` : "desta edição"} ${pas ? (x.famTalks === 1 ? "foi" : "foram") : x.famTalks === 1 ? "é" : "são"} ${T}.` : `Não encontramos aula ${T} entre as ${fmtN(x.talks)} lidas ${ed}.`,
    nao: x.prevBase ? `Use como histórico. A programação de ${novo} pode mudar.` : undefined });
  out.push({ k: "quem", q: "Quem fala dele?", a: !x.base ? "Os nomes aparecem quando a programação for lida." : x.famPeople.length ? `${un(x.famPeople.length, "pessoa", "pessoas")} ${pas ? (x.famPeople.length === 1 ? "deu" : "deram") : x.famPeople.length === 1 ? "dá" : "dão"} aula ${T} ${ed}.` : `Ninguém com aula ${T} na programação lida. O evento teve ${un(x.speakers, "palestrante", "palestrantes")} ao todo.`,
    nao: x.base && x.famPeople.length ? "Dar aula não prova que a pessoa usa ou compra o produto." : undefined });
  const dono = x.famPeople.length ? `${pas ? "Quem falou" : "Quem vai falar"} ${T} trabalha` : "Os palestrantes trabalham";
  const todos = x.famPeople.length && x.reachHosp.length > r.hosp.length ? ` Somando todos os palestrantes do evento, são ${fmtN(x.reachHosp.length)} hospitais e ${p1(x.reachShare)}%.` : "";
  out.push({ k: "onde", q: "Em que hospitais essas pessoas trabalham?", a: !x.base ? "Depende da programação." : lo.miss?.includes("Vínculos") ? "O cadastro de hospitais não respondeu agora. Recarregue em instantes." : r.hosp.length ? `${dono} em ${un(r.hosp.length, "hospital", "hospitais")} que ${r.hosp.length === 1 ? "faz" : "fazem"} ${r.share < 0.001 ? "menos de 0,1" : p1(r.share)}% dos ${lo.fam?.proc || "procedimentos"} do SUS no país.${todos}` : r.casas ? `${dono} em ${un(r.casas, "instituição", "instituições")} do cadastro nacional, sem volume desta linha no SUS.` : "Ainda não localizamos essas pessoas no cadastro de hospitais.",
    nao: x.base && r.casas ? `Isto não mostra quem estará na plateia. O volume é só do SUS${r.achados < r.gente.length ? `, e localizamos ${fmtN(r.achados)} de ${fmtN(r.gente.length)} no cadastro` : ""}.` : undefined });
  out.push({ k: "contas", q: "Quais das nossas contas estão lá?", a: contas === null ? "Aparece com a carteira da empresa cliente." : !r.ativas ? "Coloque as suas contas na carteira e a Lonora cruza sozinha." : !x.base ? "Depende da programação." : r.minhas.length ? `${fmtN(r.minhas.length)} ${r.minhas.length === 1 ? "das suas contas tem" : "das suas contas têm"} profissionais que ${pas ? "deram" : "vão dar"} aula no evento: ${lista(r.minhas.map((c) => c.nome))}.` : `Nenhuma das suas ${fmtN(r.ativas)} contas tem palestrante localizado ${ed}.`,
    nao: contas?.length && r.minhas.length ? "Conta sem palestrante também pode mandar gente ao evento; só o organizador sabe." : undefined });
  const ant = x.prevShare, a1 = x.famShare;
  out.push({ k: "mudou", q: "O tema ganhou ou perdeu espaço?", a: !x.base ? "Depende da programação." : ant == null ? "Só há uma edição lida até agora, então não dá para comparar." : Math.abs(a1 - ant) < 0.005 ? `Ficou igual: ${p1(a1)}% das aulas, como na edição anterior.` : `${a1 > ant ? "Ganhou" : "Perdeu"}. Era ${p1(ant)}% das aulas na edição anterior${x.prevTalks ? ` (${fmtN(x.prevTalks)} aulas)` : ""} e ${pas ? "foi" : "é"} ${p1(a1)}% ${x.prevBase ? `na de ${y}` : "nesta"} (${fmtN(x.talks)} aulas).`,
    nao: ant != null && x.base ? "Mais aulas não significa mais público." : undefined });
  const falta = [x.status !== "realizada" && (x.prevBase || !x.base) ? `a programação de ${novo}` : "", x.predicted ? "a data oficial" : "", "quantas pessoas vão", "a especialidade delas", "o que a cota entrega"].filter(Boolean) as string[];
  out.push({ k: "falta", q: "O que ainda não sabemos?", a: `${lista(falta, 9).replace(/^./, (c) => c.toUpperCase())}.`, nao: "Isto não está em fonte pública. Por isso as perguntas ao organizador." });
  return out;
}

export const PERG: [string, string, (t: string) => string][] = [
  ["publico", "Público", () => "Quantos inscritos a última edição teve, e quantos eram médicos?"],
  ["perfil", "Público", () => "Qual é a especialidade e o estado dos inscritos?"],
  ["prova", "Público", () => "Que documento comprova esses números?"],
  ["cota", "Cota", () => "O que a cota inclui, item por item? Há exclusividade na nossa categoria?"],
  ["espaco", "Cota", () => "Onde fica o nosso espaço e qual é o fluxo de pessoas ali?"],
  ["grade", "Programação", (t) => (/^das suas/.test(t) ? "Quando a programação sai, e que temas já estão definidos?" : `Quando a programação sai, e haverá aula ${t}?`)],
  ["simposio", "Programação", () => "Podemos ter simpósio? Em que horário, e o que acontece nas outras salas?"],
  ["contato", "Regras", () => "Quais são as regras para falar com os médicos e usar os contatos dentro da LGPD?"],
  ["cancela", "Regras", () => "O que acontece se o evento mudar de data ou for cancelado?"],
  ["relatorio", "Depois", () => "Que relatório recebemos depois do evento, e em quantos dias?"],
];
export const PLANO: [string, string, number, string][] = [
  ["m60", "M-60", -60, "Fechar o objetivo e mandar as perguntas ao organizador"],
  ["m45", "M-45", -45, "Escolher as contas para visitar antes do evento"],
  ["m30", "M-30", -30, "Conferir a programação e escolher as aulas para acompanhar"],
  ["m15", "M-15", -15, "Fechar equipe, material e quem fala com quem"],
  ["m7", "M-7", -7, "Confirmar montagem, credenciais e agenda de conversas"],
  ["dia", "No evento", 0, "Anotar dúvidas e pedidos no mesmo dia"],
  ["d7", "7 dias depois", 7, "Retomar as conversas que ficaram abertas"],
  ["d30", "30 dias depois", 30, "Registrar o que aconteceu e o que levar para a próxima"],
];
/** antes do evento conta do início; depois, do fim */
export const dataDo = (x: { start_date?: string | null; end_date?: string | null }, n: number) => { const b = (n > 0 ? x.end_date || x.start_date : x.start_date) || ""; return b ? new Date(Date.parse(b) + n * 864e5).toISOString().slice(0, 10) : ""; };

export const fotoDe = (x: CI, lo: LO, r: Rede): Foto => ({ linhas: famIds(lo.fam).join(","), base: x.base?.id || null, ano: edYear(x), aulas: x.talks, tema: x.famTalks, contas: r.minhas.map((c) => c.cnes), inicio: x.c.start_date || null, prevista: !!x.predicted });
/** o que mudou desde a foto, em frases; vazio = nada mudou */
export function mudancas(f: Foto | null, x: CI, lo: LO, r: Rede): string[] {
  if (!f) return []; const o: string[] = [], h = fotoDe(x, lo, r), T = temaDe(lo), d = (s: string | null) => (s ? new Date(s + "T12:00").toLocaleDateString("pt-BR") : "");
  if (f.inicio && h.inicio && f.inicio !== h.inicio) o.push(f.prevista && !h.prevista ? `A data oficial saiu: ${d(h.inicio)}.` : `A data ${h.prevista ? "prevista " : ""}mudou de ${d(f.inicio)} para ${d(h.inicio)}.`);
  const mesmas = f.linhas === h.linhas;
  if (h.base && f.base !== h.base) o.push(`${x.prevBase ? `Agora os números vêm da edição de ${h.ano}` : `A programação de ${h.ano} saiu`}: ${fmtN(h.aulas)} aulas${mesmas && h.tema ? `, ${fmtN(h.tema)} ${T}` : ""}.${f.ano && f.ano !== h.ano ? ` Antes, os números eram de ${f.ano}.` : ""}`);
  else if (h.base && f.aulas !== h.aulas) o.push(`A programação foi relida: eram ${fmtN(f.aulas)} aulas, agora são ${fmtN(h.aulas)}.`);
  if (mesmas && h.base) { const n = r.minhas.filter((c) => !f.contas.includes(c.cnes)).map((c) => c.nome); if (n.length) o.push(`${n.length === 1 ? "Mais uma conta sua" : `Mais ${n.length} contas suas`} com gente no evento: ${lista(n)}.`); }
  return o;
}

/* ───── o resumo: três frases que qualquer pessoa entende sem aprender nada ───── */
export type Trecho = { t: string; f?: boolean };
/** lê "texto *forte* texto" */
const forte = (s: string): Trecho[] => s.split("*").map((t, i) => ({ t, f: i % 2 === 1 })).filter((a) => a.t);
export function resumo(x: CI, lo: LO, r: Rede): Trecho[] {
  const T = temaDe(lo), y = edYear(x), pas = x.prevBase || x.status === "realizada", o: string[] = [];
  if (!x.base) o.push(x.status === "realizada" ? "A programação desta edição ainda não foi lida." : "A programação ainda não saiu, e não há edição recente para comparar.");
  else if (x.famTalks) o.push(x.prevBase ? `Na edição de ${y}, *${fmtN(x.famTalks)} das ${fmtN(x.talks)} aulas* ${x.famTalks === 1 ? "foi" : "foram"} ${T}.` : `*${fmtN(x.famTalks)} das ${fmtN(x.talks)} aulas* desta edição ${pas ? (x.famTalks === 1 ? "foi" : "foram") : x.famTalks === 1 ? "é" : "são"} ${T}.`);
  else o.push(`Entre as ${fmtN(x.talks)} aulas ${x.prevBase ? `da edição de ${y}` : "lidas desta edição"}, não encontramos nenhuma ${T}.`);
  if (r.minhas.length) o.push(`*${r.minhas.length === 1 ? "Uma conta sua" : `${fmtN(r.minhas.length)} contas suas`}* ${r.minhas.length === 1 ? (pas ? "tinha" : "tem") : pas ? "tinham" : "têm"} gente dando aula: ${lista(r.minhas.map((c) => c.nome), 2)}.`);
  else if (x.base && r.hosp.length) o.push(`${x.famPeople.length ? (pas ? "Quem falou do tema trabalha" : "Quem vai falar do tema trabalha") : "Os palestrantes trabalham"} em *${un(r.hosp.length, "hospital", "hospitais")}* com esse tipo de procedimento no SUS.`);
  if (x.status !== "realizada") o.push(x.prevBase ? `A programação de ${(x.c.start_date || "").slice(0, 4)} ainda não saiu. Quantas pessoas vão, só o organizador sabe.` : "Quantas pessoas vão, só o organizador sabe.");
  return o.flatMap((a, i) => forte(`${i ? " " : ""}${a}`));
}

/* ───── o caminho: um passo por vez ───── */
export type Passo = { k: string; c: string; t: string; s: string; feito: string; n: number };
export const PASSOS: Passo[] = [
  { k: "m60", c: "Perguntar", t: "Mande as perguntas ao organizador", s: "A mensagem já está escrita. É só mandar.", feito: "Já mandei", n: -60 },
  { k: "dec", c: "Decidir", t: "E aí, vocês vão patrocinar?", s: "Quando o organizador responder, marque aqui. A sua equipe vê a mesma resposta.", feito: "", n: -50 },
  { k: "m45", c: "Visitar", t: "Escolha quem visitar antes do evento", s: "Comece por quem já tem gente no palco.", feito: "Já escolhi", n: -45 },
  { k: "m30", c: "Aulas", t: "Escolha as aulas para acompanhar", s: "Assim a equipe chega com o roteiro pronto.", feito: "Já escolhi", n: -30 },
  { k: "m15", c: "Equipe", t: "Combine quem fala com quem", s: "Feche a equipe, o material e a lista de conversas.", feito: "Combinado", n: -15 },
  { k: "m7", c: "Montagem", t: "Confirme montagem e credenciais", s: "Última conferência antes de viajar.", feito: "Confirmado", n: -7 },
  { k: "dia", c: "Evento", t: "Anote dúvidas e pedidos no mesmo dia", s: "Uma linha por conversa já basta.", feito: "Anotado", n: 0 },
  { k: "d7", c: "Retomar", t: "Retome as conversas que ficaram abertas", s: "Enquanto a conversa ainda está fresca.", feito: "Já retomei", n: 7 },
  { k: "d30", c: "Fechar", t: "Guarde o que aprenderam", s: "Três linhas aqui valem a decisão do ano que vem.", feito: "Guardado", n: 30 },
];
type Datas = { start_date?: string | null; end_date?: string | null };
export const feito = (d: Dados, k: string) => (k === "dec" ? d.status === "vamos" : !!d.plano?.[k]?.ok);
/** o passo de agora. Antes do evento só valem os de antes; depois que ele começa, os de antes ficam para trás. null = nada a fazer agora */
export function passoDe(d: Dados, c: Datas, hoje: string): (Passo & { d: string }) | null {
  if (d.status === "nao") return null;
  const ini = c.start_date || "", fim = c.end_date || ini, comecou = !!ini && hoje >= ini, acabou = !!fim && hoje > fim;
  const p = PASSOS.find((a) => !feito(d, a.k) && (a.n < 0 ? !comecou : a.n === 0 ? comecou && !acabou : acabou));
  return p ? { ...p, d: dataDo(c, p.n) } : null;
}
