/**
 * O LIVRO DOS NÚMEROS (Guardião, 23/12/2026). Ordem do Thiago: "jamais pode numa tela mostrar uma porcentagem e na outra tela o mesmo assunto mostrar outra".
 * Cada número que aparece em mais de uma tela tem UMA conta, escrita aqui. Tela, PowerPoint, planilha, sinal e boletim pedem o número ao Livro; nenhuma refaz a conta.
 * Conta pura, sem tela. Quem confere é o Guardião (scripts/guardiao.ts), que recalcula por outro caminho e lê as telas de verdade.
 * Número novo que vá aparecer em duas telas → entra aqui primeiro, e em CARIMBOS.
 */
import { type LO, type Family, FAMILIES, isBid, isOpen, talkOf } from "./lonora";
import { ASSUNTOS, assuntosDe, type Assunto } from "@/lib/intel/assuntos";
import { THEMES, TEMA_LINHA, noLugar, oUF, type Theme } from "@/lib/intel/themes";
import { variacao } from "@/lib/intel/firme";
import { lessons, LEAD, type Lesson } from "./congressIntel";
import { naoAula } from "@/lib/intel/naoAula";
import { NF } from "../lib/intel/nf";

const memo = new WeakMap<object, Map<string, any>>();
/** o mesmo pedido, sobre os mesmos dados, devolve o mesmo resultado (e não custa outra conta) */
function uma<T>(base: object, k: string, f: () => T): T { let m = memo.get(base); if (!m) memo.set(base, (m = new Map())); if (!m.has(k)) m.set(k, f()); return m.get(k); }
const chave = (ufs: string[]) => [...ufs].sort().join(",");
const soma = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);

/* ───── mercado: volume, participação e variação de um lugar ───── */
export type Lugar = { ufs: string[]; /** procedimentos em 12 meses */ vol: number; /** só dos estados com 24 meses completos */ agora: number; antes: number; /** null = sem base; 0 = estável */ g: number | null; /** estados do lugar que dão para comparar entre anos, e os que ficam fora (mês ainda não publicado) */ comp: string[]; fora: string[]; /** quanto do volume fica fora da comparação */ foraP: number; /** hospitais que fizeram a linha em 12 meses */ hosp: number; valor: number; /** parte do Brasil */ share: number };
/** ufs vazio = Brasil */
export function lugar(lo: LO, ufs: string[] = []): Lugar {
  return uma(lo, `lugar|${chave(ufs)}`, () => {
    const s = new Set(ufs), l = lo.hospitals.filter((h) => !ufs.length || (!!h.uf && s.has(h.uf))), c = l.filter((h) => !lo.gapUF.has(h.uf || ""));
    const vol = soma(l, (h) => h.q12), br = ufs.length ? soma(lo.hospitals, (h) => h.q12) : vol, agora = soma(c, (h) => h.q12), antes = soma(c, (h) => h.qprev);
    const q = new Map<string, number>(); for (const h of l) if (h.uf && h.q12) q.set(h.uf, (q.get(h.uf) || 0) + h.q12);
    const us = [...q].filter(([, v]) => vol && v / vol >= 0.005).map(([u]) => u).sort(), fora = us.filter((u) => lo.gapUF.has(u));
    return { ufs, vol, agora, antes, comp: us.filter((u) => !lo.gapUF.has(u)), fora, foraP: vol ? 1 - agora / vol : 0, g: lo.full ? variacao(agora, antes, lo.fam) : null, hosp: l.filter((h) => h.q12 > 0).length, valor: soma(l, (h) => Number(h.v12) || 0), share: br ? vol / br : 0 };
  });
}
/** a variação vale para quem? Quando um estado escolhido ainda não tem todos os meses na fonte, a frase diz só os que se comparam. "" = vale para todos */
export const soDe = (l: Lugar) => (l.fora.length && l.comp.length && l.ufs.length ? noLugar(l.comp) : "");
/** "sem o Paraná": quem ficou fora da comparação. "" = ninguém, ou menos de 5% do volume (a cobertura, no topo, diz quem) */
export const semQuem = (l: Lugar) => (!l.fora.length || l.foraP < 0.05 ? "" : l.fora.length <= 2 ? `sem ${l.fora.map(oUF).join(" e ")}` : `sem ${l.fora.length} estados`);
export const porQueFora = (l: Lugar, graf = false) => (l.fora.length ? `${l.fora.length <= 3 ? cap(l.fora.map(oUF).join(" e ")) : `${l.fora.length} estados`} ${l.fora.length === 1 ? "fica" : "ficam"} fora da comparação entre anos${graf ? " e do gráfico" : ""}: há mês sem registro, ou quase vazio, na fonte oficial.` : "");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** variação de um estado; estado com mês faltando no DATASUS não se compara */
export const variaUF = (lo: LO, uf?: string | null) => (uf && !lo.gapUF.has(uf) ? lugar(lo, [uf]).g : null);

/* ───── congressos: aulas, fatia do tema por ano e quem falou ───── */
type Fala = { person_id: string; congress_id: string; talk: string; session?: string | null; role?: string; c: { id?: string; start_date?: string | null; status?: string | null; state?: string | null; scope?: string | null; name?: string } };
export type Aula = Lesson & { cid: string; ano: string; uf: string | null; c: Fala["c"] };
/** toda aula distinta da área: a mesma aula com três nomes conta uma; mesa, abertura e intervalo não são aula; congresso descartado não entra */
export function aulas(talks: Fala[]): Aula[] {
  return uma(talks, "aulas", () => { const c = new Map(talks.map((t) => [t.congress_id, t.c])); return lessons(talks.filter((t) => t.c?.status !== "descartado") as any).map((l) => { const cid = l.key.split("|")[0], x = c.get(cid)!; return { ...l, cid, ano: (x?.start_date || "").slice(0, 4), uf: x?.state || null, c: x }; }); });
}
const fk = (fam?: Family | null) => (fam ? (fam.members || [fam.id]).join("+") : "-");
/** a aula é do tema da linha: título primeiro; sessão só quando o título é genérico (talkOf) */
export const aulasDaLinha = (talks: Fala[], fam?: Family | null): Aula[] => (fam ? uma(talks, `linha|${fk(fam)}`, () => aulas(talks).filter((l) => talkOf(fam, l.talk, l.session))) : []);
export type AnoTema = { ano: string; aulas: number; tema: number; cong: number; share: number };
/** ano com menos de 100 aulas lidas não vira percentual */
export const MIN_AULAS = 100;
/** para dizer que o tema subiu ou caiu, cada ano precisa de 3 congressos lidos: com menos, o que mudou foi a amostra */
export const MIN_CONG = 3;
export function temaPorAno(talks: Fala[], fam?: Family | null): Map<string, AnoTema> {
  return uma(talks, `ano|${fk(fam)}`, () => {
    const m = new Map<string, AnoTema & { c: Set<string> }>(), t = new Set(aulasDaLinha(talks, fam).map((l) => l.key));
    for (const l of aulas(talks)) { if (!l.ano) continue; let o = m.get(l.ano); if (!o) m.set(l.ano, (o = { ano: l.ano, aulas: 0, tema: 0, cong: 0, share: 0, c: new Set() })); o.aulas++; o.c.add(l.cid); if (t.has(l.key)) o.tema++; }
    return new Map([...m].sort((a, b) => a[0].localeCompare(b[0])).map(([y, { c, ...o }]) => [y, { ...o, cong: c.size, share: o.aulas ? o.tema / o.aulas : 0 }]));
  });
}
/** assunto por assunto dentro da linha: aulas distintas, quem ensinou e em que congressos. Do mais ensinado para o menos; assunto sem aula não aparece */
export type PorAssunto = Assunto & { aulas: Aula[]; pessoas: string[]; congs: string[] };
export function porAssunto(talks: Fala[], linha: Family): PorAssunto[] {
  return uma(talks, `assunto|${linha.id}`, () => { const L = aulasDaLinha(talks, linha).map((l) => ({ l, a: assuntosDe(linha.id, l.talk, l.session) }));
    return (ASSUNTOS[linha.id] || []).map((s) => { const x = L.filter((o) => o.a.includes(s.id)).map((o) => o.l); return { ...s, aulas: x, pessoas: [...new Set(x.flatMap((l) => l.people))], congs: [...new Set(x.map((l) => l.cid))] }; }).filter((s) => s.aulas.length).sort((a, b) => b.aulas.length - a.aulas.length || a.n.localeCompare(b.n, "pt-BR")); });
}
/** a fatia do tema num ano, ou null quando a base é pequena */
export const fatia = (talks: Fala[], fam: Family | null | undefined, ano: string | number) => { const o = temaPorAno(talks, fam).get(String(ano)); return o && o.aulas >= MIN_AULAS ? o.share : null; };
/** quem deu aula da linha (pessoa conta uma vez; mesa e debate não contam) */
export const quemFalou = (talks: Fala[], fam?: Family | null): Set<string> => uma(talks, `quem|${fk(fam)}`, () => new Set(aulasDaLinha(talks, fam).flatMap((l) => l.people)));

const nf = (n: number) => NF.format(n);
/** "41 aulas sobre joelho, com 34 médicos"; em mesa e aula conjunta há mais gente que aula, e a frase começa por quem falou: "14 médicos em 2 aulas sobre coronária" */
export const aulasCom = (n: number, m: number, tema = "") => { const a = `${nf(n)} ${n === 1 ? "aula" : "aulas"}${tema ? ` ${tema}` : ""}`, p = `${nf(m)} ${m === 1 ? "médico" : "médicos"}`; return m > n ? `${p} em ${a}` : `${a}, com ${p}`; };

/* ───── o próximo congresso: dois significados, cada um com o seu nome ───── */
type Prox = { future: boolean; predicted?: unknown; famTalks: number; ant?: { famTalks: number } | null; c: { start_date?: string | null } };
const porData = <X extends Prox>(l: X[]): X[] => l.filter((x) => x.future).sort((a, b) => (a.c.start_date || "").localeCompare(b.c.start_date || ""));
/** o primeiro da agenda com data ANUNCIADA */
export const proxAnunciado = <X extends Prox>(l: X[]): X | undefined => porData(l).find((x) => !x.predicted);
/** o primeiro da agenda (anunciado ou previsto) que já teve aula da linha */
export const proxTema = <X extends Prox>(l: X[]): X | undefined => porData(l).find((x) => x.famTalks > 0 || !!x.ant?.famTalks);

/* ───── temas: tema que é linha usa a regra da linha ───── */
const listaT = new Map<string, (Theme & { fam?: Family })[]>();
/** os temas da área; linha sem tema próprio (ex.: próstata) entra com o nome dela */
export function temasDaArea(area: string): (Theme & { fam?: Family })[] {
  let l = listaT.get(area); if (l) return l;
  const fams = (FAMILIES as Record<string, Family[] | undefined>)[area] || [], m = TEMA_LINHA[area] || {}, usadas = new Set(Object.values(m));
  l = (THEMES[area] || []).map((t) => ({ ...t, fam: fams.find((f) => f.id === m[t.id]) }));
  if (l.length) for (const f of fams) if (!usadas.has(f.id)) l.push({ id: `linha:${f.id}`, label: f.label, color: "#8B6CF0", re: f.talk, fam: f });
  listaT.set(area, l); return l;
}
export const temaPorId = (area: string) => new Map(temasDaArea(area).map((t) => [t.id, t]));
/** de que temas é a aula. O título manda; a sessão só decide quando o título não diz nenhum tema */
const TEMAS = new Map<string, string[]>();
export function temasDe(area: string, talk?: string | null, session?: string | null): string[] {
  // a mesma aula é marcada uma vez só (30/12/2026: refazer por tela custava 7 s na abertura)
  const k = `${area}\u0001${talk || ""}\u0001${session || ""}`; let r = TEMAS.get(k); if (!r) { r = temasDe0(area, talk, session); if (TEMAS.size > 200000) TEMAS.clear(); TEMAS.set(k, r); } return [...r];
}
function temasDe0(area: string, talk?: string | null, session?: string | null): string[] {
  const l = temasDaArea(area), t = talk || "", livre = l.filter((x) => !x.fam), no = livre.filter((x) => x.re.test(t)), comLinha = l.filter((x) => x.fam && talkOf(x.fam, t, session));
  const mudo = !no.length && !l.some((x) => x.fam && x.fam.talk.test(t));
  return [...comLinha, ...(mudo && session ? livre.filter((x) => x.re.test(session)) : no)].map((x) => x.id);
}

/* ───── compras públicas ───── */
/** editais com prazo correndo (credenciamento contínuo é dito à parte) e tudo o que está na base, no lugar pedido */
export function compras(lo: LO, ufs: string[] = []) {
  // o prazo muda com a hora: o que está aberto nunca é guardado
  const l = lo.buys.filter((b) => !ufs.length || (!!b.uf && ufs.includes(b.uf)));
  return { todos: l, abertos: l.filter(isBid), comCred: l.filter(isOpen) };
}
/** hospitais do lugar que fazem a linha, do maior para o menor volume; empate de A a Z. É a ordem de TODA lista de hospitais */
export const porVolume = (lo: LO, ufs: string[] = []) => uma(lo, `vol|${chave(ufs)}`, () => lo.hospitals.filter((h) => h.q12 > 0 && (!ufs.length || (!!h.uf && ufs.includes(h.uf)))).sort((a, b) => b.q12 - a.q12 || a.name.localeCompare(b.name, "pt-BR")));

/** congresso com programação LIDA: 20 ou mais participações na base, ao menos uma aula com título, e não descartado. A mesma régua em toda tela */
type LsMin = { gradeIds: Set<string>; congresses: { id: string; status?: string | null }[]; apps: { congress_id: string; talk?: string | null; role?: string }[] };
export const lidos = (ls: LsMin): Set<string> => uma(ls.gradeIds, `lidos|${ls.congresses.length}`, () => { const com = new Set(ls.apps.filter((a) => a.talk && !LEAD.test(a.role || "") && !naoAula(a.talk)).map((a) => a.congress_id)); return new Set(ls.congresses.filter((c) => c.status !== "descartado" && ls.gradeIds.has(c.id) && com.has(c.id)).map((c) => c.id)); });

/* ───── carimbo ─────
 * O número na tela leva uma etiqueta invisível: qual número é e de que lugar. O Guardião abre as telas, lê as etiquetas e compara o que está ESCRITO
 * com a conta refeita por outro caminho e com as outras telas. */
export type NumId = "vol" | "varia" | "share" | "hosp" | "fatia" | "falou" | "abertos" | "congressos" | "previstos" | "cg_aulas" | "cg_tema" | "cg_peso" | "hosp_vol" | "hosp_varia" | "palco_hosp" | "palco_med" | "lidos" | "assunto";
export const CARIMBOS: Record<NumId, string> = {
  vol: "Procedimentos em 12 meses", varia: "Variação em um ano", share: "Parte do Brasil", hosp: "Hospitais que fazem a linha", fatia: "Fatia do tema nas aulas do ano",
  falou: "Quem já deu aula da linha", abertos: "Editais abertos", congressos: "Próximos congressos com data", previstos: "Congressos previstos pelo histórico", cg_aulas: "Aulas do congresso", cg_tema: "Aulas do tema no congresso", cg_peso: "Peso dos hospitais do palco",
  hosp_vol: "Procedimentos do hospital", hosp_varia: "Variação do hospital", palco_hosp: "Hospitais com médico no palco", palco_med: "Médicos no palco", lidos: "Congressos com programação lida", assunto: "Aulas do assunto",
};
/** de = lugar, ano, hospital ou congresso a que o número se refere ("BR" = Brasil) */
export const carimbo = (n: NumId, de: string | string[] | null = "BR") => ({ "data-n": `${n}|${Array.isArray(de) ? chave(de) || "BR" : de || "BR"}` });
