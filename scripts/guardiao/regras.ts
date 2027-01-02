import { execSync } from "node:child_process";
/**
 * GUARDIÃO · 1ª porta: as REGRAS. Não usa banco nem internet; roda em segundos e trava a publicação (npm run build).
 * Três tipos de prova, porque uma só não basta:
 *   a) casos com resposta conhecida (os erros que já aconteceram nunca voltam);
 *   b) relações que têm de valer para QUALQUER dado (somar estados = Brasil; embaralhar não muda nada), testadas em bases sorteadas;
 *   c) leitura do código: ninguém refaz conta nem arredonda fora do lugar.
 */
import { identityOf, judge } from "../../lib/crawler/hunt/classify";
import { FUNCOES } from "../../lib/funcoes";
import { buscar } from "../../lib/intel/busca";
import { assuntosDe } from "../../lib/intel/assuntos";
import { LICOES } from "../../lib/licoes";
import { entende } from "../../lib/intel/pergunta";
import { estadoProg, ROTULO, NEGA, FERRAMENTA } from "../../lib/intel/estadoProg";
import { provaEdicao, outraEdicao, aulaBarrada } from "../../lib/intel/edicao";
import { congressIntel } from "../../components/congressIntel";
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import path, { join } from "node:path";
import postcss from "postcss";
import { arred, pct, moveu, cresceu, parte, mediana, razao } from "../../lib/intel/conta";
import { variacao, passou, MIN_PREV, mesesVazios } from "../../lib/intel/firme";
import { FAMILIES, combineFams, talkOf, daTela, semRepub, type LO } from "../../components/lonora";
import { naoAula } from "../../lib/intel/naoAula";
import { ambLista } from "../../lib/intel/ambLista";
import { ordena, andar } from "../../lib/intel/ordemPerfil";
import { obraDaLinha } from "../../lib/intel/obraDaLinha";
import { estadoBusca, ROTULO_BUSCA, NEGATIVA } from "../../lib/intel/estadoProg";
import { lugar, soDe, aulasCom, proxAnunciado, proxTema, variaUF, porVolume, aulas, aulasDaLinha, temaPorAno, quemFalou, temasDe, temasDaArea, CARIMBOS } from "../../components/livro";
import { TEMA_LINHA, temaDaLinha, THEMES, nomeLugar, ufsDe } from "../../lib/intel/themes";
/** as telas da Lonora moram em Lonora.tsx e nos arquivos Lo*.tsx separados dela (31/12/2026): as travas leem tudo junto */
/** os estilos da casa moram num arquivo só (app/lonora.css, 31/12/2026), em seções na ordem antiga: as travas leem a seção de cada camada */
const secao = (f: string) => { const t = readFileSync("app/lonora.css", "utf8"), k = `/* ══ ${f} ══ */`, a = t.indexOf(k); if (a < 0) return ""; const b = t.indexOf("/* ══ ", a + k.length); return t.slice(a, b < 0 ? undefined : b); };
const lonoraTodo = () => ["Lonora", "LoHospitais", "LoCompras", "LoTerritorio", "LoResumo", "LoNovidades", "LoCiencia"].map((f) => readFileSync(`components/pages/${f}.tsx`, "utf8")).join("\n");
import { precoDoLugar } from "../../components/precoLugar";

export type Res = { ok: number; bad: string[] };
export function regras(): Res {
  let ok = 0; const bad: string[] = [];
  const eq = (n: string, a: unknown, b: unknown) => { if (JSON.stringify(a) === JSON.stringify(b)) ok++; else bad.push(`${n}: veio ${JSON.stringify(a)}, devia ser ${JSON.stringify(b)}`); };
  const is = (n: string, c: boolean, d = "") => { if (c) ok++; else bad.push(`${n}${d ? `: ${d}` : ""}`); };

  /* ── a) respostas conhecidas ── */
  for (const [de, para, solto, frase] of [[80, 70, "−13%", "caiu 13%"], [200, 195, "−3%", "caiu 3%"], [100, 102, "+2%", "subiu 2%"], [1000, 1005, "+1%", "subiu 1%"], [40, 63, "+58%", "subiu 58%"], [1000, 1004, "estável", "ficou estável"], [100, 100, "estável", "ficou estável"]] as const) {
    const g = (para - de) / de; eq(`${de} → ${para} solto`, pct(g), solto); eq(`${de} → ${para} na frase`, moveu(g), frase);
  }
  eq("18 vezes", pct(17), "18×"); eq("sem base", pct(null), "sem base anterior");
  eq("parte pequena", parte(0.0002), "menos de 0,1%"); eq("parte zero", parte(0), "0%"); eq("parte", parte(0.36806), "36,8%"); eq("tudo", parte(1), "100%");
  eq("metade para longe do zero", [arred(12.5), arred(-12.5), arred(2.5), arred(-2.5), arred(0.05, 1)], [13, -13, 3, -3, 0.1]);
  eq("mediana par", mediana([4, 1, 3, 2]), 2.5); eq("mediana ímpar", mediana([9, 1, 5]), 5); eq("mediana vazia", mediana([]), null); eq("razão sem denominador", razao(5, 0), 0);
  const aorta = { id: "aorta" };
  eq("45 → 56 é oscilação", variacao(56, 45, aorta), 0); is("1.000 → 1.400 é alta", (variacao(1400, 1000, aorta) || 0) > 0.39); eq("29 antes não compara", variacao(80, 29, aorta), null); is("queda grande é queda", (variacao(500, 1000, aorta) || 0) < 0);

  /* ── texto e número contam a mesma história, em 20 mil variações sorteadas ── */
  let semente = 20261223; const rnd = () => ((semente = (Math.imul(semente, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff), ri = (a: number, b: number) => a + Math.floor(rnd() * (b - a + 1));
  let div = 0, ex = ""; for (let i = 0; i < 20000; i++) {
    const p = ri(1, 5000), q = ri(0, 9000), g = (q - p) / p, a = pct(g), b = moveu(g), c = cresceu(g), n0 = div;
    if (Math.abs(g) <= 3) { const na = a.replace(/[^\d,]/g, ""), nb = b.replace(/[^\d,]/g, ""); if (na !== nb) div++; }
    if ((a === "estável") !== (b === "ficou estável") || (a === "estável") !== (c === "ficou estável") || arred(g * 100) + arred(-g * 100) !== 0) div++;
    if (passou(q, p, aorta) !== passou(p, q, aorta)) div++; // a régua vale igual para subir e para descer
    const v = variacao(q, p, aorta); if ((v == null) !== (p < MIN_PREV) || (v && Math.sign(v) !== Math.sign(q - p))) div++;
    if (div > n0 && !ex) ex = `${p} → ${q}: "${a}" × "${b}" × "${c}"`;
  }
  is("número e frase iguais em 20 mil variações", div === 0, `${div} divergências (${ex})`);

  /* ── edição: programação de um ano nunca entra em congresso de outro (26/12/2026) ── */
  { const c27 = { start_date: "2027-09-16", end_date: "2027-09-18" }, c22 = { start_date: "2022-06-21", end_date: "2022-06-24" }, c26 = { start_date: "2026-10-15", end_date: "2026-10-17" }, U = "https://x.com.br/";
    const barra = (n: string, m: string | null) => is(`barrada: ${n}`, !!m, "passou"), passa = (n: string, m: string | null) => is(`aceita: ${n}`, !m, m || "");
    barra("ScIENCE 2027 com dias de 2026", provaEdicao(c27, { source_url: U + "programacao/", days: ["9 de abril de 2026"] }));
    barra("CICE 2022 com arquivo de 2011", provaEdicao(c22, { source_url: U + "cice2011.pdf", days: [], text: "20-23 de Abril, 2011" }));
    barra("CBAEM 2027 com dias 21/11/07", provaEdicao({ start_date: "2027-09-03", end_date: "2027-09-06" }, { source_url: U + "p", days: ["Quarta-Feira – 21/11/07"] }));
    barra("programação sem nenhuma prova", provaEdicao(c27, { source_url: U + "programacao/", days: ["Dia 1"], text: "08h00 Abertura" }));
    barra("dia da semana que não bate com o ano", provaEdicao(c26, { source_url: U, days: [], text: "15 DE OUTUBRO – SEXTA-FEIRA" }));
    barra("curso de pré-congresso", outraEdicao({ source_url: U + "pre-congresso2027/" }, c27)); barra("curso publicado 17 meses antes", outraEdicao({ source_url: U + "wp-content/uploads/2026/04/Programa.pdf" }, c27));
    barra("anais no lugar da programação", outraEdicao({ source_url: U + "SBOT_Anais-Eletronicos_2027.pdf" }, c27));
    // programação certa no congresso certo (caso de 29/12/2026): os três cenários pedidos pelo Thiago, no arquivo e no robô
    { const en = { name: "I Simpósio Interdisciplinar Vascular Entre Nós - Santa Casa de São Paulo 2026", start_date: "2026-06-19", end_date: "2026-06-19" }, cb = { name: "46º Congresso Brasileiro de Angiologia e de Cirurgia Vascular (CBACV 2026)", start_date: "2026-10-06", end_date: "2026-10-09" };
      barra("arquivo de outro congresso (28º CBCENF no Simpósio Vascular)", outraEdicao({ source_url: "https://www.cofen.gov.br/wp-content/uploads/2026/11/Programacao-Sessao-de-lancamento-de-livros_28o-CBCENF_ATUALIZADO-30_11.pdf", found_on: "https://www.cofen.gov.br/28o-cbcenf-divulga-programacao-atualizada/" }, en));
      barra("mesmo congresso, outra edição (45º CBACV no 46º)", outraEdicao({ source_url: U + "programacao-45o-cbacv.pdf" }, cb));
      passa("congresso e edição certos (46º CBACV)", outraEdicao({ source_url: U + "programacao-46o-cbacv-2026.pdf" }, cb));
      passa("evento conjunto: as duas edições do nome valem (23ª Jornada + 8º Simpósio)", outraEdicao({ source_url: "https://eventos.santacasa.org.br/evento/23a-jornada-8o-simposio-2025", title: "Programação · 23ª Jornada de Urologia + 8º Simpósio de Endourologia" }, { name: "23ª Jornada de Urologia + 8º Simpósio de Endourologia", start_date: "2025-05-10", end_date: "2025-05-10" }));
      const g = "08:00 Abertura 08:30 Mesa redonda 09:00 Palestra 09:30 Conferencia 10:00 Sessao 10:30 Debate moderador palestrante coordenador sala 1 sala 2 ";
      const robo = (n: string, d: string, ctx: string, t: string) => { const v = judge(g + t, ctx, identityOf(n, d), { official: true, days: 1 }); return !v.reject && v.identity; };
      is("robô: só cidade e instituição não provam o congresso, nem no site oficial", !robo(en.name, en.start_date, "programacao.pdf", "Santa Casa de São Paulo 2026 programação científica de enfermagem"));
      is("robô: aceita a programação do próprio evento", robo(en.name, en.start_date, "programacao.pdf", "I Simpósio Interdisciplinar Vascular Entre Nós 2026 programação científica"));
      is("robô: XIV no texto prova a 14ª edição", robo("XIV Encontro Norte-Nordeste de Angiologia e Cirurgia Vascular", "2025-08-01", "programacao.pdf", "XIV ENCONTRO NORTE E NORDESTE 2025 programação científica"));
      is("robô: recusa a 45ª edição no 46º congresso", !robo(cb.name, cb.start_date, "programacao 45o-cbacv 2025", "45º CBACV 2025")); }
    barra("aula fora dos dias", aulaBarrada({ day: "2026-04-09" }, c27)); barra("aula com link de 2026", aulaBarrada({ day: null, source_url: U + "2026/programacao" }, c27));
    passa("dias com o ano certo", provaEdicao(c26, { source_url: U, days: ["15 de outubro de 2026"] })); passa("dia da semana que bate", provaEdicao(c26, { source_url: U, days: [], text: "15 DE OUTUBRO – QUINTA-FEIRA" }));
    passa("ano no endereço", provaEdicao(c27, { source_url: "https://science2027.com.br/programacao" })); passa("data curta no texto", provaEdicao({ start_date: "2022-07-30" }, { source_url: U, text: "30/07/22 das 9h às 14h" }));
    passa("arquivo publicado no mês do congresso", provaEdicao({ start_date: "2026-04-23", end_date: "2026-04-25" }, { source_url: U + "wp-content/uploads/2026/04/CISP-PROGRAMACAO-Online-v2.pdf", text: "estudos de 2015 e 2025" }));
    const T26 = Array.from({ length: 24 }, (_, i) => ({ congress_id: "a", c: { start_date: "2026-04-09" }, person_id: `p${i}`, talk: `Endoprótese de aorta caso ${i}`, role: "palestrante", session: null, day: null, start_time: null, end_time: null })), Lo = { hospitals: [], gapUF: new Map(), full: true, fam: FAMILIES.vascular!.find((f) => f.id === "aorta")!, fams: FAMILIES.vascular!, buys: [], linksBy: { byPerson: new Map(), byCnes: new Map() } } as unknown as LO;
    const ci = congressIntel([{ id: "a", name: "ScIENCE 2026 – Simpósio Internacional de Cirurgia Endovascular", start_date: "2026-04-09", end_date: "2026-04-11", status: "confirmado" }, { id: "b", name: "ScIENCE 2027 – Simpósio Internacional de Cirurgia Endovascular", start_date: "2027-09-16", end_date: "2027-09-18", status: "confirmado" }] as any, T26 as any, Lo, "2026-12-26"), b = ci.find((x) => x.c.id === "b")!;
    is("ficha de 2027 não mostra nada de 2026", !!b && !b.base && !b.talks && !b.famTalks && !b.people.length && !b.speakers); is("e aponta a edição de 2026 como outro congresso", b?.ant?.c.id === "a" && b.ant.talks === 24);
  }

  /* ── b) relações que valem para qualquer base ── */
  const UF = ["SP", "PR", "RJ", "MG", "BA"], fam = FAMILIES.vascular!.find((f) => f.id === "aorta")!, outra = FAMILIES.vascular!.find((f) => f.id === "varizes")!;
  const TIT = ["Endoprótese em aneurisma de aorta abdominal", "EVAR: quando indicar", "Varizes: laser endovenoso", "Safena e termoablação", "Honorários e carreira", "Complicações tardias", "Trombose venosa profunda", "Moderadores", "Abertura", "Arco aórtico em 2026"], SES = ["Sessão aorta", "Sessão venosa", null, "Mesa 1"], ROLE = ["palestrante", "palestrante", "palestrante", "moderador", "debatedor"];
  for (let k = 0; k < 60; k++) {
    const nH = ri(4, 60), H = Array.from({ length: nH }, (_, i) => ({ cnes: String(i).padStart(7, "0"), name: `Hospital ${String.fromCharCode(65 + (i % 26))}${i}`, uf: UF[ri(0, 4)], q12: rnd() < 0.15 ? 0 : ri(1, 900), qprev: ri(0, 900), v12: ri(0, 1e6) }));
    const gap = new Map<string, string[]>(rnd() < 0.3 ? [["BA", ["202610"]]] : []);
    const mk = (hs: typeof H) => ({ hospitals: hs, gapUF: gap, full: true, fam, buys: [] } as unknown as LO), lo = mk(H), br = lugar(lo), us = UF.map((u) => lugar(lo, [u]));
    is("soma dos estados = Brasil", us.reduce((a, x) => a + x.vol, 0) === br.vol && us.reduce((a, x) => a + x.hosp, 0) === br.hosp);
    is("partes somam 100%", !br.vol || Math.abs(us.reduce((a, x) => a + x.share, 0) - 1) < 1e-9);
    is("dois estados = um mais o outro", lugar(lo, ["SP", "PR"]).vol === us[0].vol + us[1].vol && lugar(lo, ["PR", "SP"]).vol === lugar(lo, ["SP", "PR"]).vol);
    is("nenhum estado maior que o Brasil", us.every((x) => x.vol <= br.vol && x.share >= 0 && x.share <= 1 + 1e-9));
    // 24/12/2026: crescer muito não é mês faltando; buraco entre meses normais é
    is("estado que cresceu muito não vira mês vazio", mesesVazios([92, 216, 148, 174, 214, 261, 243, 296, 301, 268, 384, 299, 354, 535, 417, 469, 496, 392, 595, 712, 557, 731, 625, 683]).length === 0);
    is("buraco no meio e no fim é mês vazio", mesesVazios([100, 110, 90, 105, 4, 98, 101, 97, 103, 99, 100, 6]).join() === "4,11");
    is("programa que acabou não é mês vazio", mesesVazios([300, 310, 290, 305, 300, 310, 60, 62, 58, 61, 60, 59]).length === 0);
    { const q = lugar(mk(H), ["SP", "BA"]); is("variação de dois estados diz quem ficou fora", !gap.has("BA") || !q.vol || !q.fora.length || (q.fora.join() === "BA" && /São Paulo/.test(soDe(q)))); }
    is("estado com mês faltando não se compara", !gap.has("BA") || variaUF(lo, "BA") === null);
    const lo2 = mk([...H].reverse()); is("embaralhar não muda nada", lugar(lo2).vol === br.vol && lugar(lo2).g === br.g && porVolume(lo2).map((h) => h.cnes).join() === porVolume(lo).map((h) => h.cnes).join());
    is("ordem é do maior para o menor", porVolume(lo).every((h, i, l) => !i || l[i - 1].q12 >= h.q12));
    const x2 = lugar(mk(H.map((h) => ({ ...h, q12: h.q12 * 2, qprev: h.qprev * 2 }))), ["SP"]); is("dobrar tudo não muda a participação", Math.abs(x2.share - us[0].share) < 1e-9);

    const C = Array.from({ length: 7 }, (_, i) => ({ id: `c${i}`, name: `Congresso ${i}`, start_date: `${2024 + (i % 3)}-05-1${i}`, status: i === 6 ? "descartado" : "confirmado", state: UF[i % 5] }));
    const T = Array.from({ length: ri(20, 220) }, (_, i) => { const c = C[ri(0, C.length - 1)]; return { person_id: `p${ri(0, 40)}`, congress_id: c.id, talk: `${TIT[ri(0, TIT.length - 1)]}${rnd() < 0.5 ? ` ${ri(1, 30)}` : ""}`, session: SES[ri(0, 3)], role: ROLE[ri(0, 4)], day: "2026-05-10", start_time: `${10 + (i % 8)}:00`, c }; }) as any[];
    const A = aulas(T), L = aulasDaLinha(T, fam), ano = temaPorAno(T, fam);
    is("aulas do tema ≤ aulas", L.length <= A.length);
    is("soma dos anos = total", [...ano.values()].reduce((a, o) => a + o.aulas, 0) === A.length && [...ano.values()].reduce((a, o) => a + o.tema, 0) === L.length);
    is("fatia entre 0 e 100%", [...ano.values()].every((o) => o.share >= 0 && o.share <= 1 && Math.abs(o.share * o.aulas - o.tema) < 1e-9));
    const dup = [...T, ...T.slice(0, 15).map((t) => ({ ...t }))]; is("aula repetida conta uma vez", aulas(dup).length === A.length && quemFalou(dup, fam).size === quemFalou(T, fam).size);
    const mesa = [...T, { ...T[0], person_id: "pz", role: "moderador", talk: "EVAR: mesa" }]; is("conduzir mesa não é dar aula", aulas(mesa).length === A.length && !quemFalou(mesa, fam).has("pz"));
    is("embaralhar aulas não muda nada", aulas([...T].reverse()).length === A.length && quemFalou([...T].reverse(), fam).size === quemFalou(T, fam).size);
    const duas = combineFams("vascular", [fam, outra])!; is("duas linhas juntas: nunca menos que uma, nunca mais que a soma", aulasDaLinha(T, duas).length >= L.length && aulasDaLinha(T, duas).length <= L.length + aulasDaLinha(T, outra).length);
    is("tema = linha, aula por aula", T.every((l) => temasDe("vascular", l.talk, l.session).includes("aorta") === !!talkOf(fam, l.talk, l.session)));
  }
  for (const [area, m] of Object.entries(TEMA_LINHA)) { const fs = (FAMILIES as any)[area] as any[]; for (const [t, f] of Object.entries(m as Record<string, string>)) is(`${area}: tema ${t} ligado à linha ${f}`, temasDaArea(area as any).some((x: any) => x.id === t && x.fam?.id === f)); for (const f of fs) { const t = temaDaLinha(area as any, f); is(`${area}: a linha ${f.id} abre no próprio tema`, temasDaArea(area as any).some((x: any) => x.id === t && x.fam?.id === f.id)); } }

  /* ── sentido: a conta certa com a frase errada (24/12/2026, achado lendo tela por tela) ── */
  is("tornozelo não é joelho", !daTela("joelho", "PRÓTESE DE TORNOZELO IMPLANTÁVEL, COMPONENTE: COMPONENTE TIBIAL") && daTela("joelho", "Prótese de joelho, componente tibial") && daTela("joelho", "COMPONENTE TIBIAL PRIMÁRIO"));
  is("haste femoral de joelho não é quadril", !daTela("quadril", "HASTE FEMORAL PARA REVISÃO DE PRÓTESE TOTAL DE JOELHO") && daTela("quadril", "HASTE FEMORAL CIMENTADA"));
  { const e = (id: string, d: string, v = 500, o = "A") => ({ id, orgao_cnpj: o, published_at: `${d}T12:00:00-03:00`, closes_at: "2026-01-02T10:00:00-03:00", items: [{ qtd: 10, valor_total_est: v }], prices: null } as any);
    is("edital republicado aparece uma vez, o mais novo", semRepub([e("a", "2026-01-01"), e("b", "2026-02-01")]).map((x) => x.id).join() === "b" && semRepub([e("a", "2026-01-01"), e("b", "2026-07-01")]).length === 2 && semRepub([e("a", "2026-01-01"), e("b", "2026-02-01", 501)]).length === 2 && semRepub([e("a", "2026-01-01"), e("b", "2026-02-01", 500, "B")]).length === 2);
    is("compra judicial parecida não é republicação", semRepub([{ ...e("a", "2026-01-01"), title: "Prótese para a paciente do processo, joelho direito" }, { ...e("b", "2026-02-01"), title: "Prótese para outro processo, joelho esquerdo" }]).length === 2); }
  is("mais médicos que aulas: a frase começa por quem falou", aulasCom(2, 14, "sobre x") === "14 médicos em 2 aulas sobre x" && aulasCom(3, 1) === "3 aulas, com 1 médico");
  { const c = (d: string, o = {}) => ({ future: true, famTalks: 0, c: { start_date: d }, ...o }), l = [c("2027-05-05"), c("2027-04-09", { predicted: {}, famTalks: 41 })]; is("próximo anunciado e próximo com o tema são perguntas diferentes", proxAnunciado(l)?.c.start_date === "2027-05-05" && proxTema(l)?.c.start_date === "2027-04-09"); }
  is("cargo e cerimônia não são aula", ["Presidente da Regional SBOT-RS", "Diretora -Geral do DETRAN/RS", "Apresentação do curso", "1º Vice-Presidente da SBOT"].every((x) => naoAula(x)) && !naoAula("Diretrizes de anticoagulação") && !naoAula("Apresentação de caso: aorta"));

  /* ── programação lida nunca aparece como "não publicada" (26/12/2026, erro que o Thiago achou na tela) ── */
  is("aula gravada decide a situação da programação", estadoProg(20, "2025-01-01", "2026-12-26") === "lida" && estadoProg(1, "2025-01-01", "2026-12-26") === "parte" && estadoProg(0, "2027-05-01", "2026-12-26") === "aguardando" && estadoProg(0, "2026-12-26", "2026-12-26") === "aguardando" && estadoProg(0, "2026-12-25", "2026-12-26") === "pesquisa");
  is("nenhum rótulo diz que o congresso não publicou", Object.values(ROTULO).every((x) => !/não publicad/i.test(x)));
  is("a frase proibida é reconhecida", ["não publicada em aberto", "a programação de 2027 ainda não foi publicada", "A programação ainda não saiu"].every((x) => NEGA.test(x)) && !NEGA.test("aguardando programação") && FERRAMENTA.test("Pesquisa IA (GPT)") && !FERRAMENTA.test("Pesquisa neural"));
  { const L = readFileSync("components/pages/lists.tsx", "utf8"), C = readFileSync("components/pages/CongressList.tsx", "utf8"), R = readFileSync("app/api/dados/[tabela]/route.ts", "utf8");
    is("a coluna Programação usa a situação única e recebe as aulas", L.includes("estadoProg(aulas") && /<DownloadButton[^>]*aulas=/.test(C));
    is("cópia vencida nunca chega à tela", !/revalidate/.test(R) || /x-janela/.test(R)); }

  /* ── Sala de controle: toda tela está registrada em lib/funcoes.ts (26/12/2026) ── */
  { const A = readFileSync("components/App.tsx", "utf8").match(/const PAGES: Page\[\] = \[([^\]]+)\]/)![1].match(/"([a-z]+)"/g)!.map((x) => x.slice(1, -1)), F = new Set(FUNCOES.map((x) => x.ver).filter(Boolean));
    for (const x of A) is(`a tela "${x}" está na Sala de controle (lib/funcoes.ts)`, F.has(x)); is("função registrada uma vez só", new Set(FUNCOES.map((x) => x.id)).size === FUNCOES.length); is("data de cada função existe", FUNCOES.every((x) => /^20\d\d-\d\d-\d\d$/.test(x.desde)));
    is("a publicação passa pela trava", /scripts\/trava\.ts/.test(readFileSync("package.json", "utf8"))); }

  /* ── busca: a pessoa aparece como quer que seja procurada (26/12/2026, Júlio Peclat) ── */
  { const N = ["Julio Cesar Peclat de Oliveira", "Ana Paula Peclat", "Lucas Peclat", "Carlos Eduardo Virgini Magalhães", "Thiago Melo Souza", "Luiz Fernando Cruz", "Hospital das Clínicas de São Paulo"], a = (q: string) => buscar(N, q, (x) => x);
    is("nome do meio, ordem, acento e título não atrapalham", ["Júlio Peclat", "julio peclati", "Peclat Julio", "JULIO OLIVEIRA", "Dr. Júlio César Peclat", "julio cesar", "Julio Pecla", "jUlio  péclat"].every((q) => a(q).join() === N[0]));
    is("grafia parecida acha", a("tiago mello").join() === N[4] && a("luis fernando").join() === N[5] && a("virgini carlos").join() === N[3] && a("hospital clinicas").join() === N[6]);
    is("letra que faltou não impede", buscar(["Daniela Stafanon"], "daniela staanon", (x) => x).length === 1 && buscar(["Amanda Joseph"], "amanda josph", (x) => x).length === 1);
    is("busca certa não traz nome parecido", a("peclat").length === 3 && a("ana peclat").length === 1 && a("zzzz").length === 0 && a("").length === N.length);
    is("palavras de duas pessoas não se misturam", buscar([["Julio Souza", "Ana Peclat"]], "julio peclat", (x) => x).length === 0); }

  /* ── arterial periférica e os assuntos dela ── */
  { const d = (FAMILIES as any).vascular.find((f: any) => f.id === "dap"), tk = (t: string, s?: string) => talkOf(d, t, s);
    is("grafias da arterial periférica", ["Angioplastia do eixo fêmoro-poplíteo", "Balão com droga BTK", "Novas tecnologias no tratamento infra-patelar", "Critical issues for CLTI", "Aterectomia direcional", "Isquemia crítica"].every((t) => tk(t)));
    is("fístula, carótida, subclávia e víscera não são arterial periférica", ["Balão farmacológico trata lesão estenótica da FAV?", "Balão farmacológico em fístula arteriovenosa", "Revascularização carotídea em pacientes", "Left Subclavian Revascularization in TEVAR", "Mesenteric Claudication Challenge", "Revascularização visceral"].every((t) => !tk(t)) && !tk("Balão farmacológico: indicações", "Sessão VII - NEFRODAY"));
    is("assunto pelo título, sessão só quando o título não diz", assuntosDe("dap", "Litotripsia no segmento infrapoplíteo", "Isquemia crítica").join() === "perna,calcio" && assuntosDe("dap", "Meu algoritmo", "Tratamento da lesão femoropoplítea").join() === "femoral"); }

  /* ── c) ninguém refaz conta fora do lugar ── */
  const arq = (d: string): string[] => readdirSync(d).flatMap((x) => { const p = join(d, x); return statSync(p).isDirectory() ? arq(p) : /\.tsx?$/.test(x) ? [p] : []; });
  const LUGAR = /components\/(livro|lonora)\.ts$|lib\/intel\/(conta|firme)\.ts$|components\/system\//;
  const PROIBE: [string, RegExp, RegExp?][] = [
    ["afirma que o congresso não publicou (use estadoProg)", NEGA, /^\s*(\/\/|\*|\/\*)|export const NEGA/],
    ["busca com regra própria (use buscar de lib/intel/busca)", /(normTxt|strip)\([^)]*\)\.includes\((s|t|q|n|busca|strip\(q\))\)/, /AcervoLeitor/],
    ["cita nome de ferramenta (use Pesquisa neural)", FERRAMENTA, /export const FERRAMENTA/],
    ["arredonda por cento na tela (use parte, p1, pct ou moveu)", /Math\.round\([^;]{0,70}\* ?100\)\}?%|\* ?100\)\.toFixed|Math\.round\([^;]{0,60}\* ?1000\) ?\/ ?10/, /style=|color-mix|scale\(/],
    ["refaz a conta de variação (use variacao, lugar ou variaUF)", /\(\s*[\w.!]*\b(q12|vol)\s*-\s*[\w.!]*\b(qprev|prev)\s*\)\s*\/\s*[\w.!]*\b(qprev|prev)\b/],
    ["escreve \"dos\" fixo antes do procedimento (use dosP: \"das artroplastias\")", /\bdos (\$\{(f\([^}]*\)\} \$\{)?proc\}|\{proc\})/],
    ["afirma como o hospital compra: o dado aberto não mostra", /hospital compra \{|compra direta(mente)? d[eo]|>Compra de \{/i],
    ["refaz a fatia do tema (use temaPorAno ou fatia)", /talkOf\([^)]*\)\)\.length ?\/ ?\w+\.length/],
  ];
  for (const p of [...arq("components"), ...arq("lib/intel"), ...arq("app")]) { if (LUGAR.test(p)) continue; readFileSync(p, "utf8").split("\n").forEach((l, i) => { for (const [n, re, menos] of PROIBE) if (re.test(l) && !(menos && menos.test(l)) && !/GUARDIAO-OK/.test(l)) bad.push(`${p}:${i + 1} ${n}`); else ok++; }); }
  // trava do número novo: conta quantos números cada tela escreve sem carimbo; passou do que já foi conferido, a publicação para
  const SOLTO = /(carimbo\([^}]*\}\s*>\s*)?\{(?:f|fmtN|pct|parte|p1|n1|money|brl)\(/g, conta: Record<string, number> = {}; for (const p of arq("components")) { if (LUGAR.test(p)) continue; const n = [...readFileSync(p, "utf8").matchAll(SOLTO)].filter((m) => !m[1]).length; if (n) conta[p] = n; }
  is("corrigir a grafia guarda o nome da fonte como apelido", /name: p\.nome, aliases:/.test(readFileSync("lib/crawler/provaSync.ts", "utf8")));
  is("ficha retirada leva o vínculo de hospital junto", ["lib/crawler/run.ts", "scripts/unificar-nomes.ts", "scripts/importar-conferida.ts"].every((f) => /acertaVinculos\(\)/.test(readFileSync(f, "utf8"))));
  is("importação: sobrenome comum não une sozinho", /!COMMON\.has\(t\[t\.length - 1\]\)/.test(readFileSync("scripts/importar-conferida.ts", "utf8")));
  is("título de sessão administrativa não é aula", ["Presidente do SVS Charpter: Fulano de Tal (SP) Vice - Presidente do SVS Charpter", "Special Guest", "Expert 1"].every((t) => naoAula(t)) && !naoAula("Expert opinion on EVAR"));
  // SITE: o mesmo número com o mesmo valor na página inteira, uma data só, e congresso que ainda vai acontecer nunca com aula de outro ano
  { const h = readFileSync("public/conheca/index.html", "utf8"), n = [...h.matchAll(/data-n="(\d+)"/g)].map((m) => +m[1]), br = (x: number) => x.toLocaleString("pt-BR"), mil = (x: number) => `${(Math.round(x / 100) / 10).toLocaleString("pt-BR")} mil`;
    is("site: edições iguais na faixa e nas dúvidas", h.includes(`Das ${br(n[0])} edições`)); is("site: participações iguais na faixa e nas etapas", h.split(mil(n[1])).length === 4); is("site: hospitais iguais na faixa e nas etapas", h.split(`"${br(n[2])}"`).length === 2); is("site: compras iguais na faixa e nas etapas", h.split(br(n[3])).length === 4);
    // o número que conta na tela e o escrito no texto são o mesmo (em 26/12 duas marcas guardavam o valor antigo)
    for (const m of h.matchAll(/data-n="(\d+)"[^>]*>([\d.]+)</g)) is(`site: número que conta (${m[1]}) igual ao escrito (${m[2]})`, br(+m[1]) === m[2]);
    const M = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"], dt = [...new Set([...[...h.matchAll(/Base da Lonora em (\d+)\/(\d+)\/(\d+)/g)].map((m) => `${+m[1]}-${+m[2]}-${m[3]}`), ...[...h.matchAll(/(\d+) de (\p{L}+) de (20\d\d)/gu)].map((m) => `${+m[1]}-${M.indexOf(m[2]) + 1}-${m[3]}`)])];
    is(`site: uma data só da base (${dt.join(", ")})`, dt.length === 1);
    is("site: congresso futuro sem aula de outro ano", ![...h.matchAll(/<li>(?:(?!<\/li>)[^])*<\/li>/g)].some((m) => /\b20(2[7-9]|3\d)\b|previsto/.test(m[0]) && /\daulas?\b|\d aulas?\b/.test(m[0]))); }
  // AMBULATÓRIO: tela e planilha fecham (auditoria 28/12/2026)
  { const U = (cnes: string, uf: string, q: number, nome = "") => ({ cnes, uf, q, v: q * 10, nome, cidade: "" });
    const l = [...Array.from({ length: 39 }, (_, i) => U(`n${i}`, "SP", 18 + (i === 0 ? 18 : 0), `Hospital ${i}`)), ...Array.from({ length: 81 }, (_, i) => U(`s${i}`, "SP", 21 + (i < 3 ? 1 : 0)))];
    const r = ambLista(l, (u) => u === "SP");
    is("ambulatório: unidades sem nome entram na lista e na planilha", r.lista.length === 120 && r.linhas.length === 120 && r.linhas.reduce((a, x) => a + x[4], 0) === r.total);
    is("ambulatório: unidade sem nome aparece uma vez, pelo CNES", r.linhas.filter((x) => x[1] === "s0").length === 1 && /CNES s0/.test(String(r.linhas.find((x) => x[1] === "s0")![0])));
    is("ambulatório: estado sem produção não exporta outros estados", ((x) => x.fora && !x.linhas.length)(ambLista(l, (u) => u === "MG")));
    is("ambulatório: a busca vale para a tela e para a planilha", ((x) => x.lista.length === 1 && x.linhas.length === 1)(ambLista(l, () => true, "Hospital 38")));
    is("ambulatório: a tela usa a mesma conta da planilha", /ambLista\(/.test(readFileSync("components/Ambulatorio.tsx", "utf8")) && !/\.filter\(\(x\) => x\.nome\)/.test(readFileSync("components/Ambulatorio.tsx", "utf8"))); }
  // PERSONAL NA ORDEM DO TRABALHO: nada some, só muda o que vem primeiro
  { const L = ["m", "c", "p", "e"].map((k) => ({ k })), o = (t?: any) => ordena(t, L, (x) => x.k).map((x) => x.k).join("");
    is("personal: marketing abre pelo palco", o("marketing") === "pmce"); is("personal: vendas abre pelos hospitais", o("vendas") === "cpem");
    is("personal: inteligência abre pelo mercado", o("inteligencia") === "mcpe"); is("personal: direção abre pelo mercado e pelos editais antes do palco", o("direcao") === "mcep");
    is("personal: quem não respondeu vê o palco primeiro", o(undefined) === "pmce"); is("personal: linha sem SUS fica no lugar do mercado", ordena("vendas", [{ k: "n" }, { k: "c" }], (x) => x.k)[0].k === "c");
    is("personal: nenhum assunto some ao trocar o trabalho", ["vendas", "marketing", "inteligencia", "direcao"].every((t) => o(t).length === 4)); }
  // nada de palavra negativa sem saída nas telas do cliente: o termo já vem com o que está acontecendo (Thiago, 29/12/2026)
  { const dono = /System\.tsx|Clients\.tsx|nodes\.ts|Empresa\.tsx|Acervo|TitularForm/;
    const r = execSync(`grep -rlniE "n.o encontrad|nenhum resultado|sem resultado|indispon.vel|n.o h. dados" components --include=*.tsx --include=*.ts || true`).toString().trim().split("\n").filter((x) => x && !dono.test(x));
    is(`tela sem palavra negativa sem saída${r.length ? `: ${r.join(", ")}` : ""}`, !r.length);
    is("programações: estados com saída", estadoBusca(true, true) === "buscando" && estadoBusca(false, true) === "verificacao" && estadoBusca(false, false) === "sem_confirmacao" && !Object.values(ROTULO_BUSCA).some((x) => NEGATIVA.test(x)));
    is("programações: os anos vêm de todos os congressos (2027 aparece)", /useListFilter\([^)]*, "todos", all\)/.test(readFileSync("components/pages/ProgramFolder.tsx", "utf8"))); }
  // trava das lições de 29/12/2026
  { const cg = readFileSync("components/pages/Congressos.tsx", "utf8"), lo = readFileSync("components/lonora.ts", "utf8"), cf = readFileSync("components/Conferido.tsx", "utf8"), vv = readFileSync("components/Vivo.tsx", "utf8");
    is("congresso: o mercado segue o que a pessoa escolheu", /prefs\?\.ufs/.test(cg) && /onde acontece o congresso/.test(cg));
    is("publicação: valva aórtica não é aorta", !obraDaLinha("aorta", "Surgical Bailout in Patients Undergoing Transfemoral Transcatheter Aortic Valve Replacement") && !obraDaLinha("aorta", "Abdominal aortic branches of red-rumped agouti (Dasyprocta leporina)") && obraDaLinha("aorta", "EVAR for abdominal aortic aneurysm in Brazil") && obraDaLinha("aorta", "Bicuspid aortic valve aortopathy and ascending aorta dissection"));
    is("publicação: a peneira vale na tela e na lista de pesquisadores", /obraDaLinha\(/.test(lo) && /obraDaLinha\(/.test(readFileSync("app/api/pesquisadores/route.ts", "utf8")));
    is("estado das bases: nenhuma base some", /falta: true/.test(cf) && /"M02 ", "M04 ", "M05 ", "M06 ", "M09 ", "M10 ", "M16 "/.test(lo));
    is("nada roda sozinho escondendo o resto", !/setInterval\(\(\) => setI\(/.test(vv)); }
  // a Personal inteira segue o trabalho: andares na ordem, nenhum some, e nada fecha esperando clique (Thiago, 30/12/2026)
  { const ps = readFileSync("components/pages/Personal.tsx", "utf8");
    is("personal: os andares seguem o trabalho", ["vendas", "marketing", "inteligencia", "direcao"].every((t) => ["agora", "cong", "palco", "contas", "ent"].every((k) => andar(t as any, k) < 9)) && andar("vendas", "contas") < andar("vendas", "cong") && andar("marketing", "cong") < andar("marketing", "contas"));
    is("personal: nenhuma parte fecha esperando clique", !/<Sec[^>]*\bcel(=\{cel\})?\s/.test(ps)); }
  // nada de botão de recarregar: a tela busca de novo sozinha
  { const r = execSync(`grep -rln 'location.reload()' components --include=*.tsx || true`).toString().trim(); is(`tela sem botão de recarregar${r ? `: ${r}` : ""}`, !r); }
  // LIÇÕES: cada erro já achado tem a sua trava viva; apagou a trava, não publica
  /* ── o número diz de onde é (30/12/2026: preço do Brasil lido como da Bahia; planilha sem período) ── */
  { const dap = FAMILIES.vascular!.find((f) => f.id === "dap")!, buy = (id: string, uf: string, unit: number) => ({ id: `dap:${id}`, uf, prices: [{ unit, descricao: "STENT PERIFÉRICO AUTOEXPANSÍVEL", unidade: "UN", at: "2026-05-10", f: "dap" }] });
    const lo = { fam: dap, fams: [dap], buys: [buy("1", "SP", 100), buy("2", "SP", 110), buy("3", "SP", 120), buy("4", "BA", 900), buy("5", "BA", 950), buy("6", "BA", 1000), buy("7", "PE", 5000)] } as unknown as LO;
    const esc = (uf: string, mine: string[] = []) => ({ uf, mine, inScope: (u?: string | null) => (uf === "__br" ? true : uf ? u === uf : !mine.length || (!!u && mine.includes(u))) });
    const ba = precoDoLugar(lo, esc("BA")), sp = precoDoLugar(lo, esc("", ["SP"])), pe = precoDoLugar(lo, esc("PE")), br = precoDoLugar(lo, esc("BA"), true);
    is("preço: com Bahia escolhida, a conta usa só a Bahia e diz Bahia", ba.lugar === "Bahia" && !ba.recuo && ba.groups[0]?.med === 950, JSON.stringify({ l: ba.lugar, m: ba.groups[0]?.med }));
    is("preço: com os estados da pessoa, a conta usa só eles", sp.lugar === "São Paulo" && sp.groups[0]?.med === 110);
    is("preço: lugar sem 3 editais cai para o Brasil e AVISA (recuo)", pe.recuo && pe.lugar === "Brasil inteiro" && pe.groups[0]?.n === 7);
    is("preço: pedir o Brasil mostra o Brasil e diz Brasil", br.lugar === "Brasil inteiro" && !br.recuo && br.groups[0]?.n === 7);
    is("lugar por extenso", nomeLugar([]) === "Brasil inteiro" && nomeLugar(["BA", "PE"]) === "Bahia e Pernambuco" && ufsDe({ uf: "__br", mine: ["SP"] }).length === 0);
    const csv = readFileSync("components/csv.ts", "utf8"), lon = lonoraTodo();
    is("planilha sem contexto não compila (ctx obrigatório)", /rows: \(string \| number \| null \| undefined\)\[\]\[\], ctx: Ctx \| "crm"\)/.test(csv) && /"Período dos dados"/.test(csv) && /"Gerado em"/.test(csv) && /"Fonte", ctx\.fonte/.test(csv));
    is("compras: a exportação segue a aba aberta", /const baixa = pt === "precos"/.test(lon) && /Exportar preços/.test(lon) && /Exportar atas/.test(lon) && /Exportar editais/.test(lon) && /<Xls n=\{baixa\.n\} label=\{baixa\.l\}/.test(lon));
    is("compras: o painel de preços usa o preço do lugar", /function PricePanel\([^)]*pr: ReturnType<typeof precoDoLugar>/.test(lon) && !/function PricePanel[\s\S]{0,400}priceGroups\(lo\)/.test(lon) && /cp-recuo/.test(lon));
    const soltos = [...arq("components"), ...arq("app")].filter((f) => !/csv\.ts$/.test(f)).flatMap((f) => [...readFileSync(f, "utf8").matchAll(/priceGroups\(lo\)/g)].map(() => f));
    is("preço do Brasil só onde a tela diz Brasil", soltos.every((f) => /Brasil inteiro|do Brasil/.test(readFileSync(f, "utf8"))), soltos.join(", ")); }

  { const h = readFileSync("public/conheca/index.html", "utf8");
    is("site: cada convite diz o próprio compromisso", /class="rx-tipo"/.test(h) && /combinar o dia e o horário/.test(h) && /chega por e-mail em até 2 dias úteis/.test(h) && /a\.dataset\.pedido==='demo'\?'demo':'raiox'/.test(h)); }
  { const ac = readFileSync("components/acompanho.tsx", "utf8"), cg = readFileSync("components/pages/Congressos.tsx", "utf8"), mn = readFileSync("components/menu.tsx", "utf8");
    is("acompanhar: diz o que acontece e não tira nada calado no limite", /if \(!ja && a\.length >= MAX\) return "cheio"/.test(ac) && !/\.slice\(0, MAX\)/.test(ac) && /Vai aparecer na sua Personal/.test(ac));
    is("botão diz o que vai acontecer", /"Adicionar à comparação"/.test(cg) && /Ver comparação lado a lado/.test(cg) && /"Pesquisadores fora dos palcos"/.test(mn) && /"Anvisa e importações"/.test(mn) && /"Resumo para a diretoria"/.test(mn)); }
  { const lm = lonoraTodo();
    is("território: a página da manhã de 30/12 (mapa claro e lista ao lado), sem cena 3D nem painel", /import\("\.\/BrazilMap"\)/.test(lm) && !/TerrPainel|BrazilMap3|BrazilMapGL/.test(lm) && /<div className="lo-map">/.test(lm)); }
  { const css = (d: string): string[] => readdirSync(d).flatMap((x) => { const q = join(d, x); return statSync(q).isDirectory() ? css(q) : /\.css$/.test(x) && !/mapa[34]\.css$/.test(x) ? [q] : []; });
    const miudo = [...css("app"), ...css("components")].flatMap((f) => [...readFileSync(f, "utf8").replace(/@media print[\s\S]*?\n\}/g, "").matchAll(/font-size:\s*([0-9.]+)px/g)].filter((m) => +m[1] < 12).map((m) => `${f} ${m[1]}px`));
    is("pente fino: letra mínima de 12 px", !miudo.length, miudo.slice(0, 5).join(", "));
    const fl = secao("app/folha.css");
    is("pente fino: alta em água e queda em laranja, sem verde e vermelho soltos", /\.lo-up, em\.up[^}]*#0E9E8A/.test(fl) && /\.lo-down, em\.down[^}]*#D9772B/.test(fl)); }
  { const pa = readFileSync("components/pages/Palco.tsx", "utf8"), pe = readFileSync("components/pages/Pesquisa.tsx", "utf8"), it = readFileSync("components/pages/Intel.tsx", "utf8"), tk = readFileSync("components/pages/Talks.tsx", "utf8");
    is("planilha do cliente sem nome de médico ou pesquisador", !/"Médico", "Aula"/.test(pa) && !/"Nome na publicação"/.test(pe) && /cliente \? undefined : <Xls n=\{list\.length\} onClick=\{\(\) => exportCsv\(`Palestrantes/.test(it) && /\{client \? null : <ExportBtn n=\{list\.length\} onClick=\{\(\) => exportCsv\(`Médicos/.test(tk) && /acts=\{client \? null : <ExportBtn/.test(tk)); }
  { const lm = lonoraTodo();
    is("planilha de preços: grupo sem referência vai sem número de preço", /g\.wide\s*\n?\s*\/\/[^\n]*\n\s*\? \[g\.label, "Sem preço de referência[^\]]*"", "", "", "", ""/.test(lm));
    const qq = entende("Quais hospitais da Bahia e de Pernambuco cresceram em aorta e têm edital aberto?", { temas: temasDaArea("vascular"), pessoas: [], hospitais: [], congressos: [] } as any);
    is("pergunta composta: diz o que não foi cruzado", qq.oque === "editais" && (qq.fora || []).includes("crescimento") && /P\?\.fora\?\.length/.test(readFileSync("components/pages/Pergunte.tsx", "utf8"))); }
  { const lm = lonoraTodo(), fl = secao("app/folha.css");
    // 30/12/2026: o motivo de saída lia o 1º pedaço do id (a linha) e dizia sempre "deixou de valer com os dados novos"
    is("aviso que saiu diz o motivo real", !/deixou de valer com os dados novos/.test(lm) && /const tipoDe = \(id: string\) => id\.split\(":"\)\.find/.test(lm) && /fimDe\(x\.id\)\)\.map/.test(lm));
    // 30/12/2026: pílula com fio verde embaixo, aba com traço preto grosso e menu com moldura azul do navegador ("anos 2000")
    is("botões e escolhas no padrão Lonora", /\.seg button\.on \{ border-bottom: 0/.test(fl) && /nav\.cg-tabs button::after[^}]*display: none/.test(fl) && /:is\(\.gu, \.seg, \.br2-reg\) button\.on/.test(fl) && /\.hj-acts button/.test(fl) && /select\.lx-select:focus[^}]*outline: none/.test(fl) && /\.pt button::after \{[^}]*display: none/.test(fl) && /\.lo-lens-more \{ text-decoration: none/.test(fl)); }
  is("edital lançado já encerrado não vira novidade", /dentro\(b\.uf\) && !\(b\.closes_at && b\.closes_at < \(b\.published_at/.test(lonoraTodo()));
  is("contorno do Vendo inteiro, com a luz por cima", /\.fp-btn\.chama, \.fp-g\.chama \{ box-shadow:[^}]*inset 0 0 0 1\.5px/.test(secao("components/fampicker.css")));
  is("saldo dos hospitais explica o total estável", /D\.g === 0 && D\.net !== 0 \? ", dentro da oscilação normal/.test(readFileSync("components/pages/Personal.tsx", "utf8")));
  is("homologado longe do estimado fica fora do preço e avisado na tela", /p\.unit < est \/ 10 \|\| p\.unit > est \* 10\)\) continue/.test(readFileSync("components/insights.ts", "utf8")) && /foraDoEstimado\(Number\(hp\.unit\)/.test(lonoraTodo()));
  { const it = readFileSync("components/pages/Intel.tsx", "utf8"); is("fatia do tema por ano sempre com os dois percentuais, nunca só a diferença", !/\{pts\(sY - sP\)\}/.test(it) && !/\{pontos\(d\)\}/.test(it) && !/Temas que mais cresceram/.test(it)); }
  is("parte dos maiores hospitais conta os mesmos 6 na Personal e no Resumo", /sort\(\(a, b\) => b\.q12 - a\.q12\)\.slice\(0, 6\)[^;]*;[^;]*maiores hospitais/.test(lonoraTodo()) && /if \(out\.size < 6\)/.test(readFileSync("components/pages/Personal.tsx", "utf8")));
  { const cg = readFileSync("components/pages/Congressos.tsx", "utf8"); is("já realizados mostra todo o histórico desde 2021", /!x\.future && x\.c\.start_date! >= DESDE/.test(cg) && /const DESDE = "2021-01-01"/.test(cg) && !/nos últimos 2 anos\. <\/>/.test(cg)); }
  { const cg = readFileSync("components/pages/Congressos.tsx", "utf8");
    is("quem falou da linha em linhas, com o diamante no título e no hospital, nunca ao lado do nome", /<div className="cg-lns">\{vis\.map\(pessoa\)\}/.test(cg) && /<Sec sl="d" className="ps-gr cg-p" t=/.test(cg) && /<Diamante size=\{13\} \/>\{h\?\.name/.test(cg) && !/className="nm"[^>]*>[^<]*<Diamante/.test(cg));
    is("congresso sem programação mostra a edição anterior só como outro congresso, em laranja e com o ano", /!x\.base && x\.ant && antRows\.length \? <Sec sl="d" className="ps-gr cg-p cg-ant" t=\{<><span className="tx-past">Na edição de/.test(cg) && /const ab = !base && x\.ant\?\.base/.test(cg)); }
  { const tp = readFileSync("components/pages/PersonalTopo.tsx", "utf8"), tc = secao("components/pages/topo.css"), ps = readFileSync("components/pages/Personal.tsx", "utf8"), ly2 = readFileSync("app/layout.tsx", "utf8");
    is("Personal: No palco, O seu mercado hoje e O que só a Lonora junta", /<PalcoHero/.test(ps) && /<Junta /.test(ps) && /export function Junta/.test(tp) && /import "\.\/lonora\.css"/.test(ly2) && /══ components\/pages\/topo\.css ══/.test(readFileSync("app/lonora.css", "utf8")));
    is("cartão da Personal nunca passa da borda", /\.ct-hl li \{ min-width: 0; \}/.test(tc) && /\.ct-viz \{ min-width: 0; \}/.test(tc) && /table-layout: fixed/.test(tc));
    is("Junta: nunca zero na tabela de duas linhas", /sem registro/.test(tp));
    is("design da sutileza é a última camada", /══ app\/sutil\.css ══ \*\/(?![\s\S]*══)/.test(readFileSync("app/lonora.css", "utf8")) && /import "\.\/lonora\.css"/.test(ly2)); }
  { const tc2 = secao("components/pages/topo.css"), su = secao("app/sutil.css"); is("classe da Personal nova não colide com as portas da página (.pt)", !/(^|[\s,}])\.pt(?=[\s.:,{>\[])/m.test(tc2) && !/(^|[\s,}])\.pt(?=[\s.:,{>\[])/m.test(su)); }
  { const fpx = readFileSync("components/FamPicker.tsx", "utf8"), fpc = secao("components/fampicker.css");
    is("janela O seu mercado na Lonora: cabeça no azul-noite, resumo vivo, regiões e frase do que muda", /className="fx-sheet"/.test(fpx) && /fx-res/.test(fpx) && /REGIOES/.test(fpx) && /A Personal vai abrir/.test(fpx) && !/>Mostrar</.test(fpx) && /\.pp-sheet\.fx-sheet:focus/.test(fpc) && !/title=\{f\.label\}/.test(fpx)); }
  { const tc3 = secao("components/pages/topo.css"), ap2 = readFileSync("components/App.tsx", "utf8"), pt3 = readFileSync("components/pages/PersonalTopo.tsx", "utf8"), de = readFileSync("scripts/guardiao/desenho.ts", "utf8");
    is("celular: cartões da Personal sempre em uma coluna, com qualquer quantidade", /@container \(max-width: 640px\) \{\s*\.ct-g, \.ct-g\.jt, \.ct-g\.n2, \.ct-g\.jt\.n2/.test(tc3));
    is("editais por prazo em faixas fixas, sem rótulo solto que se sobreponha", /FAIXAS_PRAZO/.test(pt3) && /export const FAIXAS_PRAZO/.test(readFileSync("lib/intel/prazos.ts", "utf8")) && !/ct-pt/.test(pt3));
    // avaliação do Osvaldo (31/12/2026) e virada do ano (1/1/2027)
    const ps = readFileSync("components/pages/Personal.tsx", "utf8"), fp = readFileSync("components/FamPicker.tsx", "utf8"), ins = readFileSync("components/insights.ts", "utf8"), nv = readFileSync("components/pages/LoNovidades.tsx", "utf8"), cp = readFileSync("components/pages/LoCompras.tsx", "utf8"), hv = readFileSync("components/pages/LoHospitais.tsx", "utf8"), pg = readFileSync("components/pages/Pergunte.tsx", "utf8"), tp = readFileSync("components/Tempo.tsx", "utf8"), pf = readFileSync("components/prefs.ts", "utf8"), op = readFileSync("lib/intel/ordemPerfil.ts", "utf8"), rs = readFileSync("components/pages/LoResumo.tsx", "utf8");
    is("No palco: fio só se move quando a pessoa escolhe, nunca pela posição na lista", /const luz = sel \?/.test(pt3) && !/i % Math\.max\(1, Math\.ceil\(fios\.length/.test(pt3) && !/className="pul" cx=\{xH\}/.test(pt3));
    is("No palco: o número grande vem com o universo por extenso, e a aula da linha separada", /<span>\{P\.universo\}<\/span>/.test(pt3) && /universo: own \?/.test(ps) && /aula sobre/.test(pt3) && !/<span>de \{P\.de\}<\/span>/.test(pt3));
    is("curva do mercado diz que é mês a mês em 24 meses, com o primeiro e o último mês e o valor do ponto", /Produção por mês · últimos/.test(pt3) && /ct-l24-e/.test(pt3) && /<Linha24 v=\{D\.v\} m=\{months\} \/>/.test(ps));
    is("botões da faixa do mercado dizem o que fazem", /Configurar meu mercado/.test(fp) && /Alterar linhas e estados/.test(fp) && !/Escolha agora/.test(fp));
    is("sinal que fala de um edital abre aquele edital", /id: `jan:\$\{h\.cnes\}`[^\n]*go: \["compras", b\.id\]/.test(ins) && /go: \["compras", b\.id\], w: 900 - d/.test(ins) && /nav\.go\("compras", s\.ref\)/.test(nv));
    is("régua dos editais: faixa vazia diz nenhum e faixa tocada abre aqueles editais", /<small>nenhum<\/small>/.test(pt3) && /go=\{\(i\) => nav\.go\("compras", `prazo:\$\{i\}`\)\}/.test(ps) && /startsWith\("prazo:"\)/.test(cp) && /naFaixa\(diasAte/.test(cp));
    is("ficha de visita abre pela dúvida de quem compra", /lo-vs-comp/.test(hv) && /Quem compra/.test(hv));
    is("pergunta composta: cresceu E tem edital aberto numa lista só, com os casos a conferir à parte", /const ambos = useMemo/.test(pg) && /lo\.buysOf\(x\.h\)/.test(pg) && /A conferir:/.test(pg));
    is("termo amplo de produto oferece as categorias que existem", /function catsDe/.test(pg) && /Escolha uma:/.test(pg) && /Não há categoria de/.test(pg));
    is("ano atual ou futuro nunca sai em laranja de edição passada", /if \(y && \+y >= ano\) continue;/.test(tp));
    is("trabalho Licitações e distribuição abre pelos prazos", /licitacoes: \{ l: "Licitações e distribuição"/.test(pf) && /licitacoes: \["e", "c", "m", "p"\]/.test(op) && /licitacoes: \["agora"/.test(op));
    // a Lonora viva (1/1/2027): a Lonora diz o que mudou, o que vence e até quando conferiu
    const mu = readFileSync("components/Mudou.tsx", "utf8");
    is("edital: histórico antes e agora, com publicado pela fonte, encontrado pela Lonora e última conferência", /Publicado pela fonte/.test(mu) && /Encontrado pela Lonora/.test(mu) && /Última conferência deste edital/.test(mu) && /<Historico lo=\{lo\} b=\{foco\} \/>/.test(cp) && /lo_purchase_changes/.test(readFileSync("components/lonora.ts", "utf8")) && /lo_purchase_changes: \{ ttl: C, por: "family" \}/.test(readFileSync("app/api/dados/[tabela]/route.ts", "utf8")));
    is("histórico do edital só com mudança que pesa, nunca reformatação", /const PESA = new Set\(\["prazo", "abertura", "situacao", "qtd", "unidade", "resultado", "resultado_corrigido"\]\)/.test(mu));
    is("Personal: o que mudou e o que vence hoje em listas separadas, com até quando foi conferido", /<Desde lo=\{lo\}/.test(ps) && /Vence hoje/.test(mu) && /Você está em dia até/.test(mu) && /continuam iguais/.test(mu));
    is("compras lidas duas vezes por dia e edital que fecha em até 10 dias relido em toda leitura", /cron: "30 11 \* \* \*"/.test(readFileSync(".github/workflows/motores.yml", "utf8")) && /cron: "30 17 \* \* \*"/.test(readFileSync(".github/workflows/motores.yml", "utf8")) && /dez = \(datetime/.test(readFileSync("worker/motores.py", "utf8")));
    is("todo coletor respeita o robots.txt, e a política de privacidade diz isso", /if \(!\(await allowedByRobots\(url\)\)\)/.test(readFileSync("lib/crawler/http.ts", "utf8")) && /robots\.txt/.test(readFileSync("app/privacidade/page.tsx", "utf8")));
    { const css = readFileSync("app/lonora.css", "utf8");
      is("celular: pílulas, anos e abas quebram em linhas, nunca escondem a opção escolhida fora da tela", /\.seg \{ max-width: 100%; flex-wrap: wrap !important; overflow: visible;/.test(css) && /nav\.cg-tabs \{ flex-wrap: wrap; overflow: visible;/.test(css) && !/\.seg \{[^}]*flex-wrap: nowrap !important/.test(css));
      is("calendário vira lista até 860 px: nenhuma data cortada na borda", /\.ix-g-head, \.ix-g-track, \.ix-g-today \{ display: none !important; \}/.test(css) && !/\.ix-g-head, \.ix-g-body \{ min-width: 680px; \}/.test(css)); }
    { const pq = readFileSync("lib/intel/pergunta.ts", "utf8"), pg2 = readFileSync("components/pages/Pergunte.tsx", "utf8");
      is("Pergunte: hospital que mais cresceu responde pelo crescimento, e qual estado mais faz responde pelo estado", /hospitais: \["crescimento"\]/.test(pq) && /quem mais cresceu em/.test(pg2) && /q\.porEstado = true/.test(pq) && /é o estado que mais faz/.test(pg2)); }
    is("falha de leitura do portal aparece onde ela importa", /parte dos órgãos não respondeu/.test(mu) && /conf\.parcial/.test(cp));
    is("última visita guardada só no navegador (não é CRM)", /localStorage/.test(mu) && !/supa\(\)|fetch\(/.test(mu));
    is("Resumo para a diretoria abre com três fatos, a evidência e o que pede atenção, sem recomendar compra", /className="lo-bf-3"/.test(rs) && /Pede atenção:/.test(rs) && !/(recomendamos|patrocine|vale a pena patrocinar)/i.test(rs));
    is("trocar de página abre no topo", /useEffect\(\(\) => \{ window\.scrollTo\(0, 0\); \}, \[area, page\]\)/.test(ap2));
    is("desenho confere a Personal com todas as linhas e o Brasil inteiro", /\["vascular", "", \[\], \["personal"/.test(de)); }
  { const ap = readFileSync("components/App.tsx", "utf8"), lt = readFileSync("components/lonora.ts", "utf8"), lx = lonoraTodo();
    is("troca de página sem tela de espera: tela já baixada abre direto (PRONTAS)", /const PRONTAS/.test(ap) && /for \(const pega of PRONTAS\)/.test(ap));
    is("autores e instituições das publicações chegam só na tela que usa (useObras)", /export function useObras/.test(lt) && /"lo_works", "id,doi,pmid,title,year,venue,type,cited_by,url"/.test(lt) && /useObras\(lo\)/.test(lx));
    is("segunda leva das bases só depois do núcleo, e leituras dos motores em dois pedidos", /const faseB = \(\) => Promise\.all/.test(lt) && /await faseB\(\)/.test(lt) && (lt.match(/from\("lo_motor_runs"\)/g) || []).length === 1);
    { const pt4 = readFileSync("components/pages/PersonalTopo.tsx", "utf8"), mw = readFileSync("middleware.ts", "utf8"), au = readFileSync("lib/auth.ts", "utf8"), sy = readFileSync("app/api/admin/system/route.ts", "utf8"), sr = readFileSync("components/pages/System.tsx", "utf8"), pv = readFileSync("components/pages/Privados.tsx", "utf8"), pg = readFileSync("components/pages/Pergunte.tsx", "utf8"), op = readFileSync("lib/intel/ordemPerfil.ts", "utf8"), ps = readFileSync("components/pages/Personal.tsx", "utf8"), cg = readFileSync("components/pages/Congressos.tsx", "utf8");
      is("entrada não cai com o banco ocupado: página abre com token válido se o gateway não responder; /api segue estrito", /validSession\(req\.cookies\.get\(COOKIE\)\?\.value, !pathname\.startsWith\("\/api\/"\)\)/.test(mw) && /PRAZO = 5_000/.test(au) && /if \(!tolerante\) return false;/.test(au));
      is("Sala de controle: resumo guardado 60 s por sessão e lido a cada minuto", /const VALE = 60_000/.test(sy) && /setInterval\(load, 60000\)/.test(sr));
      is("o SUS não diz que o hospital parou, diz sem produção registrada", !/"que pararam"/.test(pt4) && /sem produção registrada no SUS no período/.test(pt4));
      is("Começou e manteve e Duas linhas abrem a lista inteira", (pt4.match(/mais: /g) || []).length >= 2 && /"lo_r_hospital", "family,cnes,uf,q12,qprev"/.test(pt4));
      is("aviso de edital abre o próprio edital em Compras", (lx.match(/nav\.go\("compras", b\.id\)/g) || []).length >= 4 && /id="cp-foco"/.test(lx) && (ps.match(/nav\.go\("compras", b\.id\)/g) || []).length >= 2);
      is("aba Ritmo exporta a série mensal, pela mesma conta da tela", /Exportar série mensal/.test(lx) && /function ritmoMeses/.test(lx) && /= ritmoMeses\(lo, inScope\)/.test(lx));
      is("edital fechando em até 7 dias põe Agora no topo da Personal", /urgente && k === "agora"\) return -1/.test(op) && /andar\(p\.perfil, "agora", urgente\)/.test(ps));
      is("Pergunte à base: crescimento não cruzado vem logo abaixo, com os hospitais que mais cresceram", /P\?\.fora\?\.includes\("crescimento"\)/.test(pg) && /className="pa-cresc"/.test(pg));
      is("comparação de congressos: evento de referência sem guardar nada", /Usar como referência/.test(cg) && !/localStorage[^\n]*refer/.test(cg));
      is("Particular e planos não afirma como o hospital compra", !/"Compra por edital"/.test(pv)); }
    { const fo = secao("app/folha.css"), cgx = readFileSync("components/pages/Congressos.tsx", "utf8");
      is("uma ênfase por linha: destaque só na cor, mesmo peso, sem degradê junto de outra cor", /\.tx-past, \.tx-cur \{[^}]*font-weight: inherit !important/.test(fo) && /:has\(\.tx-past, \.tx-cur\) em\.gc \{ background: none/.test(fo) && /\.fo-capa h2 b \{ font-weight: inherit/.test(fo) && /\.fo-capa h2 b\[class\] ~ b\[class\]/.test(fo) && !/className="tx-past"[^\n]{0,160}className="gc"/.test(cgx)); }
    { const lc = readFileSync("app/lonora.css", "utf8"), nu = readFileSync("components/nucleo.css", "utf8");
      is("caixas escuras com o fundo dos cartões da Personal, nunca o azul-noite chapado", /--caixa-noite: [^;]*linear-gradient\(165deg, #13244d/.test(lc) && /\.fo-capa \{[^}]*background: var\(--caixa-noite\)/.test(lc) && /\.fo-capa::after \{[^}]*ptFio/.test(lc) && /\.ps-cover \{ background: var\(--caixa-noite\)/.test(lc) && /background: var\(--caixa-noite\)/.test(nu) && !/\.(fo-capa|nu|ps-cover)[^{]*\{[^}]*background: var\(--noite\)/.test(lc + nu)); }
    { // o estilo não volta a acumular camadas (31/12/2026): cada seletor aparece uma vez por contexto; as 405 repetições que sobraram da junção não podem crescer
      const mapa = new Map<string, number>(); postcss.parse(readFileSync("app/lonora.css", "utf8")).walkRules((x) => { const c: string[] = []; let p: any = x.parent; while (p && p.type !== "root") { if (p.type === "atrule") c.unshift(`@${p.name} ${p.params}`); p = p.parent; } if (c.some((k) => k.startsWith("@keyframes"))) return; const k = c.join(">") + "|" + x.selector.replace(/\s+/g, " ").trim(); mapa.set(k, (mapa.get(k) || 0) + 1); });
      const rep = [...mapa.values()].reduce((a, v) => a + (v > 1 ? v - 1 : 0), 0);
      is(`estilo sem camada nova: o mesmo seletor não se repete para trocar um valor (${rep} de no máximo 405)`, rep <= 405); }
    is("crescimento das fichas de hospital sempre diz o período", ["components/pages/Congressos.tsx", "components/pages/Palco.tsx", "components/pages/Lonora2.tsx"].every((f) => !/\{pct\([a-z.]+growth\)\}<\/span>\s*<\/?[a-z]/.test(readFileSync(f, "utf8")))); }
  { const lo2 = lonoraTodo(); is("Resumo e Personal: o mesmo N de 6 maiores hospitais com médico que deu aula", /label="Com médico que deu aula em congresso"/.test(lo2) && !/label="Com especialistas que palestram"/.test(lo2)); }
  { const ly = readFileSync("app/layout.tsx", "utf8"), fp = readFileSync("components/FamPicker.tsx", "utf8"), pr = readFileSync("components/prefs.ts", "utf8"); is("a faixa da escolha nunca pisca outra antes", /import "\.\/lonora\.css"/.test(ly) && /══ components\/fampicker\.css ══/.test(readFileSync("app/lonora.css", "utf8")) && !/import "\.\/fampicker\.css"/.test(fp) && /!loaded \? \(/.test(fp) && /fp-espera/.test(fp) && /lonora\.prefs\.ultimo/.test(pr)); }
  { const fc = secao("components/fampicker.css"); is("Comece por aqui legível e em uma coluna no celular", /\.fp-g\.fp-ini \.fp-ini-s b \{ color: #fff; \}/.test(fc) && /\.fp-g\.fp-ini \{ grid-template-columns: minmax\(0, 1fr\) !important/.test(fc) && /\.fp-g\.fp-ini \.fp-ini-go \{ grid-column: 1 !important/.test(fc)); }
  { const it = readFileSync("components/pages/Intel.tsx", "utf8"); is("escolher um tema leva à resposta dele", /getElementById\("ix-det"\)\?\.scrollIntoView/.test(it) && /id="ix-det"/.test(it) && /Trocar de tema/.test(it)); }
  for (const l of LICOES) is(`lição sem trava viva: ${l.erro}`, existsSync(l.trava[0]) && readFileSync(l.trava[0], "utf8").toLowerCase().includes(l.trava[1].toLowerCase()));
  is("show não é aula", ["Pocket Show - Guri de Uruguaiana", "COQUETEL CIVAT"].every((t) => naoAula(t)) && !["The inner branch fuss: what does experience and data show?", "Efeitos da música na distância de claudicação"].some((t) => naoAula(t)));
  // um congresso não é um estado: comparação entre estados exige 3 programações lidas
  is("um congresso não é um estado", /tresNo = \(u: string\) => \(porUf\.get\(u\)\?\.size \|\| 0\) >= 3/.test(readFileSync("components/pages/Intel.tsx", "utf8")));
  // a porta de gravação roda também no servidor leve: nada do que ela usa pode puxar rede (já derrubou a montagem do site)
  { const visto = new Set<string>(), anda = (f: string): string[] => { if (visto.has(f) || !existsSync(f)) return []; visto.add(f); const t = readFileSync(f, "utf8"); return [...(/from "node:(dns|net|tls|fs)/.test(t) ? [f] : []), ...[...t.matchAll(/from "(\.[^"]+)"/g)].flatMap((m) => { const b = path.join(path.dirname(f), m[1]); return [`${b}.ts`, `${b}.tsx`].flatMap(anda); })]; };
    const x = anda("lib/crawler/porta.ts"); is(`a porta de gravação não puxa rede${x.length ? `: ${x.join(", ")}` : ""}`, !x.length); }
  // PERGUNTE À BASE: entende o que se escreve, acha com erro de grafia e, sem saber, diz que não sabe
  { const B: any = { temas: temasDaArea("vascular"), pessoas: [{ id: "p1", name: "Julio Cesar Peclat de Oliveira" }, { id: "p2", name: "Fábio Henrique Rossi" }], hospitais: [{ cnes: "h1", name: "Hospital das Clínicas da UNICAMP de Campinas", city: "Campinas", uf: "SP", q12: 9 }], congressos: [{ id: "c1", name: "CICE 2026 – Congresso Internacional de Cirurgia Endovascular", start_date: "2026-04-30" }] };
    const e = (t: string, a?: any) => { const q = entende(t, B, a); return [q.oque, q.linha || "", q.ufs.join(), q.achados.join(), q.limite || ""].join("|"); }, a0 = entende("Quem fala de aorta?", B);
    // teste das 30 personas (2/1/2027): perguntas comuns da indústria que saíam erradas
    const casos: [string, string, any?][] = [["Qual o próximo congresso de vascular?", "congressos||||"], ["Onde devo patrocinar?", "congressos||||congresso"], ["Atas de registro de preço vencendo", "atas||||"], ["Quanto a Bahia faz de varizes?", "volume|varizes|BA||"], ["Qual estado mais faz angioplastia?", "volume|dap|||"], ["Quais hospitais cresceram e têm edital aberto em Minas Gerais?", "editais||MG||", a0], ["Quais temas mais cresceram nos congressos?", "aulas||||"], ["Quem fala de aorta?", "medicos|aorta|||"], ["e em Minas Gerais?", "medicos|aorta|MG||", a0], ["e de carótidas?", "medicos|carotidas|||", a0], ["quais hospitais mais fazem aorta em São Paulo", "hospitais|aorta|SP||"], ["tem edital aberto de aorta?", "editais|aorta|||"], ["quanto custa uma endoprótese", "precos|aorta|||"], ["júlio peclati", "medico|||p1|"], ["quando é o próximo CICE", "congresso|||c1|"], ["unicamp", "hospital|||h1|"], ["quais hospitais têm médico que fala de aorta", "cruza|aorta|||"], ["qual o melhor médico de aorta", "medicos|aorta|||medico"], ["qual congresso devo patrocinar?", "congressos||||congresso"], ["xpto blablabla", "nada||||"], ["bom dia", "nada||||"], ["volume de EVAR no rio de janeiro", "volume|aorta|RJ||"], ["Quais congressos vêm aí?", "congressos||||"], ["quais congressos vem ai", "congressos||||"], ["Quais são os próximos congressos em Minas?", "congressos||MG||"], ["quem fala de aorta no Rio?", "medicos|aorta|RJ||"], ["onde está o crescimento no SUS?", "volume||||"]];
    // a palavra "aí" não é a sigla de inteligência artificial, e palavra comum sozinha não é tema, em nenhuma área
    for (const ar of Object.keys(THEMES)) { const b: any = { temas: temasDaArea(ar), pessoas: [], hospitais: [], congressos: [] }; is(`${ar}: "vêm aí" não é inteligência artificial`, entende("Quais congressos vêm aí?", b).temas.length === 0 && entende("quem fala de IA?", b).temas.includes("inovacao")); is(`${ar}: palavra comum não é tema`, ["onde está o crescimento no SUS?", "quantas cirurgias no sul?"].every((q) => !entende(q, b).temas.length)); }
    for (const [t, r, a] of casos) is(`pergunta “${t}”: esperava ${r}, entendeu ${e(t, a)}`, e(t, a) === r); }
  const LISTA = "scripts/guardiao/soltos.json"; if (process.env.APROVA === "1") writeFileSync(LISTA, JSON.stringify(conta, null, 1) + "\n"); const visto = JSON.parse(readFileSync(LISTA, "utf8")) as Record<string, number>;
  for (const [p, n] of Object.entries(conta)) if (n > (visto[p] || 0)) bad.push(`${p}: ${n - (visto[p] || 0)} número novo sem carimbo. Leve a conta para o Livro e use carimbo(); se for detalhe de uma ficha só, confira e aprove com APROVA=1`); else ok++;
  const tudo = arq("components").concat(arq("lib/intel")).map((p) => readFileSync(p, "utf8")).join("\n");
  for (const id of Object.keys(CARIMBOS)) is(`carimbo ${id} em uso`, tudo.includes(`carimbo("${id}"`));
  return { ok, bad };
}
if (/regras\.ts$/.test(process.argv[1] || "")) { const t = Date.now(), r = regras(); r.bad.slice(0, 40).forEach((x) => console.log("✗", x)); console.log(`Guardião · regras: ${r.ok.toLocaleString("pt-BR")} certas, ${r.bad.length} erradas, em ${((Date.now() - t) / 1000).toFixed(1).replace(".", ",")}s`); process.exit(r.bad.length ? 1 : 0); }
