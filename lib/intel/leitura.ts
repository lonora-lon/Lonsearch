/**
 * Leitura do mercado (23/12/2026): o mercado da linha nos estados da pessoa, pronto para o plano anual. Conta pura, sem tela, para a prova refazer por outro caminho.
 * O assunto é o MERCADO: congresso só entra somado (nunca nome, comparação ou indicação de um). Nome de médico fica na tela; o arquivo leva só a quantidade.
 */
import type { LS } from "@/components/store";
import { type LO, pct, parte, moveu, dosP, compLabel } from "@/components/lonora";
import { UF_NAMES, maiu, noLugar } from "./themes";
import type { CI } from "@/components/congressIntel";
import { lugar, soDe, semQuem, variaUF, aulas, temaPorAno, carimbo, MIN_AULAS } from "@/components/livro";
import { noPalco, type NoPalco } from "@/components/pages/Palco";
import { NF } from "./nf";

const AREA: Record<string, string> = { vascular: "Vascular", cardiologia: "Cardiologia", urologia: "Urologia", ortopedia: "Ortopedia" };
export { MIN_AULAS, parte };
const soma = <T,>(l: T[], f: (x: T) => number) => l.reduce((a, x) => a + f(x), 0);
export type Leitura = ReturnType<typeof montaLeitura>;
export function montaLeitura(ls: LS, lo: LO, talks: any[], ci: CI[], ufs: string[], hoje: string) {
  const inT = (u?: string | null) => !ufs.length || (!!u && ufs.includes(u));
  const br = lo.hospitals.filter((h) => h.q12 > 0), brVol = soma(br, (h) => h.q12);
  const hs = br.filter((h) => inT(h.uf)), vol = soma(hs, (h) => h.q12);
  // variação: só estados com 24 meses completos, e com base anterior suficiente (mesma regra do resto do sistema)
  const Lg = lugar(lo, ufs), g = Lg.g, so = soDe(Lg), semBR = semQuem(lugar(lo)), gBR = lo.natG, fora = [...lo.gapUF.keys()].filter((u) => (ufs.length ? ufs.includes(u) : br.some((h) => h.uf === u))).sort();
  let ac = 0, metade = 0; for (const h of hs) { if (ac * 2 >= vol) break; ac += h.q12; metade++; } // hospitais já vêm em ordem de volume
  // no palco: a mesma conta da tela Hospitais no palco
  const pal = noPalco(ls, lo, talks, ci, hoje).filter((h) => inT(h.uf)), palco = new Map<string, NoPalco>(pal.filter((h) => h.falas.some((x) => x.tema)).map((h) => [h.cnes, h]));
  const medicos = (cnes: string) => new Set((palco.get(cnes)?.falas || []).filter((x) => x.tema).map((x) => x.pid)).size;
  const todos = new Set([...palco.values()].flatMap((h) => h.falas.filter((x) => x.tema).map((x) => x.pid)));
  const siglas = [...new Set((ufs.length ? hs : br).map((h) => h.uf).filter(Boolean) as string[])];
  const estados = siglas.map((u) => { const l = br.filter((h) => h.uf === u), v = soma(l, (h) => h.q12); return { uf: u, vol: v, share: brVol ? v / brVol : 0, g: variaUF(lo, u), hosp: l.length, palco: l.filter((h) => palco.has(h.cnes)).length }; }).sort((a, b) => b.vol - a.vol || a.uf.localeCompare(b.uf));
  // mês a mês só com estados completos: mês faltando faria um buraco parecer queda (a tela diz quem ficou fora)
  const comps = lo.comps.slice(-24), byM = new Map<string, number>(); for (const m of lo.month) if (inT(m.uf) && !lo.gapUF.has(m.uf || "")) byM.set(m.comp, (byM.get(m.comp) || 0) + Number(m.qty || 0));
  const meses = byM.size ? comps.map((c) => ({ c, v: byM.get(c) || 0 })) : [];
  // o tema na soma de todos os congressos do ano
  const tema = [...temaPorAno(talks, lo.fam).values()].filter((o) => o.aulas >= MIN_AULAS && o.ano <= hoje.slice(0, 4)).slice(-5);
  // de onde saiu cada aula: as programações usadas nesta leitura, com o endereço público de cada uma. É citação de fonte, nunca comparação
  const usados = new Set<string>([...aulas(talks).filter((l) => tema.some((x) => x.ano === l.ano)).map((l) => l.cid), ...[...palco.values()].flatMap((h) => h.falas.filter((x) => x.tema).map((x) => x.cid))]);
  const urlDe = new Map<string, string>(); for (const x of talks) if (x.source_url && usados.has(x.congress_id) && !urlDe.has(x.congress_id)) urlDe.set(x.congress_id, x.source_url);
  const http = (u: any) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : "");
  const programas = [...usados].map((id) => ls.byId.get(id)).filter(Boolean).map((c) => ({ id: c!.id, nome: c!.name, ano: (c!.start_date || "").slice(0, 4), url: http(urlDe.get(c!.id)) || http(c!.program_url) || http(c!.official_url) || http(c!.ticket_url) || http((Array.isArray(c!.raw?.origins) ? c!.raw.origins : []).map((o: any) => o?.url || o).find((o: any) => http(o))) })).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR") || a.ano.localeCompare(b.ano));
  const Y = Number(hoje.slice(0, 4)), ciencia = Array.from({ length: 5 }, (_, i) => String(Y - 4 + i)).map((ano) => ({ ano, n: lo.works.filter((w) => String(w.year) === ano).length })).filter((x) => x.n);
  return { programas, ufs, hs, vol, brVol, share: brVol ? vol / brVol : 0, g, so, semBR, gBR, fora, metade, metadeVol: ac, palco, medicos, todos, estados, meses, tema, ciencia, estudos: lo.trials.filter((t) => /RECRUIT|ENROLL|NOT_YET/i.test(t.status || "")).length, ref: lo.hospitals[0]?.ref_comp || comps[comps.length - 1] || "", valor: soma(hs, (h) => h.v12 || 0) };
}
const f = (n: number) => NF.format(Math.round(n)), s1 = (n: number, a: string, b: string) => `${f(n)} ${n === 1 ? a : b}`;
const junta = (l: string[]) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} e ${l[l.length - 1]}`);
/** os textos da leitura, escritos uma vez só: a tela, o PowerPoint e a planilha dizem exatamente a mesma coisa */
export function textos(L: Leitura, lo: LO) {
  const fam = lo.fam, proc = fam?.proc || "procedimentos", linhas = fam?.members ? fam.members.map((i) => lo.fams.find((q) => q.id === i)?.short || "").filter(Boolean) : [fam?.short || ""], tema = fam?.members ? "sobre as suas linhas" : `sobre ${(fam?.short || "").toLowerCase()}`;
  const br = !L.ufs.length, onde = maiu(noLugar(L.ufs)), lugar = br ? "Brasil" : junta(L.ufs.map((u) => UF_NAMES[u] || u)), ate = compLabel(L.ref), nh = L.hs.length;
  const fatos = [
    { k: "Volume no SUS", n: carimbo("vol", L.ufs), v: f(L.vol), u: "", s: `${proc} em 12 meses, até ${ate}` },
    br ? { k: "Quantos hospitais fazem", n: carimbo("hosp", L.ufs), v: f(nh), u: nh === 1 ? "hospital" : "hospitais", s: `em ${s1(L.estados.length, "estado", "estados")}` } : { k: "O peso no Brasil", n: carimbo("share", L.ufs), v: parte(L.share), u: "", s: `${dosP(proc)} ${f(L.brVol)} ${proc} do país` },
    nh > 2 ? { k: "Metade do volume", v: f(L.metade), u: L.metade === 1 ? "hospital" : "hospitais", s: `de ${f(nh)} ${L.metade === 1 ? "faz" : "fazem"} metade de tudo` } : null,
    L.g != null ? { k: "Variação em um ano", n: carimbo("varia", L.ufs), v: pct(L.g).replace("estável", "Estável"), u: "", s: `${L.so ? `só ${L.so}; ` : ""}${br || L.gBR == null ? `contra os 12 meses anteriores${br && L.semBR ? `, ${L.semBR}` : ""}` : `no Brasil${L.semBR ? `, ${L.semBR}` : ""}, ${moveu(L.gBR)}`}` } : null,
  ].filter(Boolean) as { k: string; v: string; u: string; s: string; n?: { "data-n": string } }[];
  const u = L.tema[L.tema.length - 1], ci = L.ciencia[L.ciencia.length - 1];
  const frases = [
    nh > 2 ? { q: "Onde está concentrado", t: `${s1(L.metade, "hospital faz", "hospitais fazem")} metade ${dosP(proc)} ${proc}. O maior é ${L.hs[0].name}, com ${f(L.hs[0].q12)}.` } : nh ? { q: "Quem faz", t: `${junta(L.hs.map((h) => `${h.name} (${f(h.q12)})`))}.` } : null,
    L.g != null ? { q: "Para onde vai", t: `${L.so ? `${maiu(L.so)}, o` : "O"} volume ${moveu(L.g)} em um ano${br && L.semBR ? `, ${L.semBR}` : ""}${!br && L.gBR != null ? `. No Brasil${L.semBR ? `, ${L.semBR}` : ""}, ${moveu(L.gBR)}` : ""}.` } : null,
    L.palco.size ? { q: "Quem fala do assunto", t: `Em ${L.palco.size === nh ? (nh === 1 ? "um hospital" : `todos os ${f(nh)} hospitais`) : `${f(L.palco.size)} dos ${f(nh)} hospitais`} atende pelo menos um médico que deu aula ${tema} nos últimos 24 meses, ou vai dar. São ${s1(L.todos.size, "médico", "médicos")}.`.replace("São 1 médico", "É 1 médico") } : null,
    u && u.tema ? { q: "Quanto se fala dele", t: `${f(u.tema)} das ${f(u.aulas)} aulas lidas de ${u.ano} foram ${tema}, ${parte(u.share)} do total.`.replace(/^1 das (.+?) foram/, "1 das $1 foi") } : ci ? { q: "Quanto se pesquisa", t: `${s1(ci.n, "artigo publicado", "artigos publicados")} em ${ci.ano} com autor no Brasil.` } : null,
  ].filter(Boolean) as { q: string; t: string }[];
  const fora = L.fora.length ? `${junta(L.fora.map((x) => UF_NAMES[x] || x))} ${L.fora.length === 1 ? "ficou" : "ficaram"} fora da comparação entre anos e do mês a mês: há mês sem registro, ou quase vazio, na fonte oficial.` : "";
  const manchete = br ? `No Brasil, ${s1(nh, "hospital fez", "hospitais fizeram")} ${f(L.vol)} ${proc} pelo SUS em 12 meses.` : `${onde}, ${s1(nh, "hospital fez", "hospitais fizeram")} ${f(L.vol)} ${proc} pelo SUS em 12 meses, ${parte(L.share)} do Brasil.`;
  return { proc, linha: fam?.members && fam.members.length === lo.fams.length ? `${AREA[lo.area as string] || "Área"}, todas as linhas` : junta(linhas), siglas: br ? "Brasil" : L.ufs.length > 6 ? `${L.ufs.length} estados` : L.ufs.join(" "), tema, br, onde, lugar, ate, fatos, frases, fora, manchete };
}
export type Textos = ReturnType<typeof textos>;
