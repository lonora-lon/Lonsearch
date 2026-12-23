/**
 * Leitura do mercado (23/12/2026): o mercado da linha nos estados da pessoa, pronto para o plano anual. Conta pura, sem tela, para a prova refazer por outro caminho.
 * O assunto é o MERCADO: congresso só entra somado (nunca nome, comparação ou indicação de um). Nome de médico fica na tela; o arquivo leva só a quantidade.
 */
import type { LS } from "@/components/store";
import { type LO, MIN_PREV, talkOf, p1, moveu, dosP, compLabel } from "@/components/lonora";
import { UF_NAMES, maiu, noLugar } from "./themes";
import { lessons, type CI } from "@/components/congressIntel";
import { noPalco, type NoPalco } from "@/components/pages/Palco";

const AREA: Record<string, string> = { vascular: "Vascular", cardiologia: "Cardiologia", urologia: "Urologia", ortopedia: "Ortopedia" };
export const MIN_AULAS = 100;
const soma = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);
export type Leitura = ReturnType<typeof montaLeitura>;
export function montaLeitura(ls: LS, lo: LO, talks: any[], ci: CI[], ufs: string[], hoje: string) {
  const inT = (u?: string | null) => !ufs.length || (!!u && ufs.includes(u));
  const br = lo.hospitals.filter((h) => h.q12 > 0), brVol = soma(br, (h) => h.q12);
  const hs = br.filter((h) => inT(h.uf)), vol = soma(hs, (h) => h.q12);
  // variação: só estados com 24 meses completos, e com base anterior suficiente (mesma regra do resto do sistema)
  const varia = (l: typeof lo.hospitals) => { const c = l.filter((h) => !lo.gapUF.has(h.uf || "")), p = soma(c, (h) => h.qprev); return lo.full && p >= MIN_PREV ? (soma(c, (h) => h.q12) - p) / p : null; };
  const g = varia(lo.hospitals.filter((h) => inT(h.uf))), gBR = lo.natG, fora = [...lo.gapUF.keys()].filter((u) => (ufs.length ? ufs.includes(u) : br.some((h) => h.uf === u))).sort();
  let ac = 0, metade = 0; for (const h of hs) { if (ac * 2 >= vol) break; ac += h.q12; metade++; } // hospitais já vêm em ordem de volume
  // no palco: a mesma conta da tela Hospitais no palco
  const pal = noPalco(ls, lo, talks, ci, hoje).filter((h) => inT(h.uf)), palco = new Map<string, NoPalco>(pal.filter((h) => h.falas.some((x) => x.tema)).map((h) => [h.cnes, h]));
  const medicos = (cnes: string) => new Set((palco.get(cnes)?.falas || []).filter((x) => x.tema).map((x) => x.pid)).size;
  const todos = new Set([...palco.values()].flatMap((h) => h.falas.filter((x) => x.tema).map((x) => x.pid)));
  const siglas = [...new Set((ufs.length ? hs : br).map((h) => h.uf).filter(Boolean) as string[])];
  const estados = siglas.map((u) => { const l = br.filter((h) => h.uf === u), v = soma(l, (h) => h.q12); return { uf: u, vol: v, share: brVol ? v / brVol : 0, g: varia(lo.hospitals.filter((h) => h.uf === u)), hosp: l.length, palco: l.filter((h) => palco.has(h.cnes)).length }; }).sort((a, b) => b.vol - a.vol || a.uf.localeCompare(b.uf));
  // mês a mês só com estados completos: mês faltando faria um buraco parecer queda (a tela diz quem ficou fora)
  const comps = lo.comps.slice(-24), byM = new Map<string, number>(); for (const m of lo.month) if (inT(m.uf) && !lo.gapUF.has(m.uf || "")) byM.set(m.comp, (byM.get(m.comp) || 0) + Number(m.qty || 0));
  const meses = byM.size ? comps.map((c) => ({ c, v: byM.get(c) || 0 })) : [];
  // o tema na soma de todos os congressos do ano
  const yOf = new Map(ls.congresses.map((c) => [c.id, (c.start_date || "").slice(0, 4)])), agg = new Map<string, { n: number; k: number; c: Set<string> }>();
  for (const l of lessons(talks.filter((x) => x.c?.status !== "descartado") as any)) { const cid = l.key.split("|")[0], y = yOf.get(cid); if (!y || y > hoje.slice(0, 4)) continue; const o = agg.get(y) || { n: 0, k: 0, c: new Set<string>() }; o.n++; o.c.add(cid); if (talkOf(lo.fam, l.talk, l.session)) o.k++; agg.set(y, o); }
  const tema = [...agg].filter(([, o]) => o.n >= MIN_AULAS).map(([ano, o]) => ({ ano, aulas: o.n, tema: o.k, cong: o.c.size, share: o.k / o.n })).sort((a, b) => a.ano.localeCompare(b.ano)).slice(-5);
  // de onde saiu cada aula: as programações usadas nesta leitura, com o endereço público de cada uma. É citação de fonte, nunca comparação
  const usados = new Set<string>([...[...agg].filter(([y]) => tema.some((x) => x.ano === y)).flatMap(([, o]) => [...o.c]), ...[...palco.values()].flatMap((h) => h.falas.filter((x) => x.tema).map((x) => x.cid))]);
  const urlDe = new Map<string, string>(); for (const x of talks) if (x.source_url && usados.has(x.congress_id) && !urlDe.has(x.congress_id)) urlDe.set(x.congress_id, x.source_url);
  const http = (u: any) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : "");
  const programas = [...usados].map((id) => ls.byId.get(id)).filter(Boolean).map((c) => ({ id: c!.id, nome: c!.name, ano: (c!.start_date || "").slice(0, 4), url: http(urlDe.get(c!.id)) || http(c!.program_url) || http(c!.official_url) || http(c!.ticket_url) || http((Array.isArray(c!.raw?.origins) ? c!.raw.origins : []).map((o: any) => o?.url || o).find((o: any) => http(o))) })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.ano.localeCompare(b.ano));
  const Y = Number(hoje.slice(0, 4)), ciencia = Array.from({ length: 5 }, (_, i) => String(Y - 4 + i)).map((ano) => ({ ano, n: lo.works.filter((w) => String(w.year) === ano).length })).filter((x) => x.n);
  return { programas, ufs, hs, vol, brVol, share: brVol ? vol / brVol : 0, g, gBR, fora, metade, metadeVol: ac, palco, medicos, todos, estados, meses, tema, ciencia, estudos: lo.trials.filter((t) => /RECRUIT|ENROLL|NOT_YET/i.test(t.status || "")).length, ref: lo.hospitals[0]?.ref_comp || comps[comps.length - 1] || "", valor: soma(hs, (h) => h.v12 || 0) };
}
const f = (n: number) => Math.round(n).toLocaleString("pt-BR"), s1 = (n: number, a: string, b: string) => `${f(n)} ${n === 1 ? a : b}`;
export const parte = (v: number) => (v > 0 && v < 0.0005 ? "menos de 0,1%" : `${p1(v)}%`);
const junta = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
/** os textos da leitura, escritos uma vez só: a tela, o PowerPoint e a planilha dizem exatamente a mesma coisa */
export function textos(L: Leitura, lo: LO) {
  const fam = lo.fam, proc = fam?.proc || "procedimentos", linhas = fam?.members ? fam.members.map((i) => lo.fams.find((q) => q.id === i)?.short || "").filter(Boolean) : [fam?.short || ""], tema = fam?.members ? "sobre as suas linhas" : `sobre ${(fam?.short || "").toLowerCase()}`;
  const br = !L.ufs.length, onde = maiu(noLugar(L.ufs)), lugar = br ? "Brasil" : junta(L.ufs.map((u) => UF_NAMES[u] || u)), ate = compLabel(L.ref), nh = L.hs.length;
  const fatos = [
    { k: "Volume no SUS", v: f(L.vol), u: "", s: `${proc} em 12 meses, até ${ate}` },
    br ? { k: "Quantos hospitais fazem", v: f(nh), u: nh === 1 ? "hospital" : "hospitais", s: `em ${s1(L.estados.length, "estado", "estados")}` } : { k: "O peso no Brasil", v: parte(L.share), u: "", s: `dos ${f(L.brVol)} ${proc} do país` },
    nh > 2 ? { k: "Metade do volume", v: f(L.metade), u: L.metade === 1 ? "hospital" : "hospitais", s: `de ${f(nh)} ${L.metade === 1 ? "faz" : "fazem"} metade de tudo` } : null,
    L.g != null ? { k: "Variação em um ano", v: Math.round(L.g * 100) === 0 ? "Estável" : `${L.g > 0 ? "+" : ""}${Math.round(L.g * 100)}%`, u: "", s: br || L.gBR == null ? "contra os 12 meses anteriores" : `no Brasil, ${moveu(L.gBR)}` } : null,
  ].filter(Boolean) as { k: string; v: string; u: string; s: string }[];
  const u = L.tema[L.tema.length - 1], ci = L.ciencia[L.ciencia.length - 1];
  const frases = [
    nh > 2 ? { q: "Onde está concentrado", t: `${s1(L.metade, "hospital faz", "hospitais fazem")} metade ${dosP(proc)} ${proc}. O maior é ${L.hs[0].name}, com ${f(L.hs[0].q12)}.` } : nh ? { q: "Quem faz", t: `${junta(L.hs.map((h) => `${h.name} (${f(h.q12)})`))}.` } : null,
    L.g != null ? { q: "Para onde vai", t: `O volume ${moveu(L.g)} em um ano${!br && L.gBR != null ? `. No Brasil, ${moveu(L.gBR)}` : ""}.` } : null,
    L.palco.size ? { q: "Quem fala do assunto", t: `Em ${L.palco.size === nh ? (nh === 1 ? "um hospital" : `todos os ${f(nh)} hospitais`) : `${f(L.palco.size)} dos ${f(nh)} hospitais`} atende pelo menos um médico que deu aula ${tema} nos últimos 24 meses, ou vai dar. São ${s1(L.todos.size, "médico", "médicos")}.`.replace("São 1 médico", "É 1 médico") } : null,
    u && u.tema ? { q: "Quanto se fala dele", t: `${f(u.tema)} das ${f(u.aulas)} aulas lidas de ${u.ano} foram ${tema}, ${parte(u.share)} do total.`.replace(/^1 das (.+?) foram/, "1 das $1 foi") } : ci ? { q: "Quanto se pesquisa", t: `${s1(ci.n, "artigo publicado", "artigos publicados")} em ${ci.ano} com autor no Brasil.` } : null,
  ].filter(Boolean) as { q: string; t: string }[];
  const fora = L.fora.length ? `${junta(L.fora.map((x) => UF_NAMES[x] || x))} ${L.fora.length === 1 ? "ficou" : "ficaram"} fora da comparação entre anos e do mês a mês: a fonte oficial ainda não publicou todos os meses.` : "";
  const manchete = br ? `No Brasil, ${s1(nh, "hospital fez", "hospitais fizeram")} ${f(L.vol)} ${proc} pelo SUS em 12 meses.` : `${onde}, ${s1(nh, "hospital fez", "hospitais fizeram")} ${f(L.vol)} ${proc} pelo SUS em 12 meses, ${parte(L.share)} do Brasil.`;
  return { proc, linha: fam?.members && fam.members.length === lo.fams.length ? `${AREA[lo.area as string] || "Área"}, todas as linhas` : junta(linhas), siglas: br ? "Brasil" : L.ufs.length > 6 ? `${L.ufs.length} estados` : L.ufs.join(" "), tema, br, onde, lugar, ate, fatos, frases, fora, manchete };
}
export type Textos = ReturnType<typeof textos>;
