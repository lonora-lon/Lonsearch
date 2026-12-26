/**
 * ASSUNTO DENTRO DA LINHA (26/12/2026). A pessoa não filtra nada: a tela já entrega cada assunto com aulas, quem ensinou e onde atende.
 * O título manda; a sessão só decide quando o título não diz nenhum assunto. Uma aula pode tocar em dois assuntos, por isso eles não se somam.
 * Linha nova: acrescentar aqui só depois de ler TODOS os títulos dela.
 */
export type Assunto = { id: string; n: string; /** o que é, em uma frase de gente */ d: string; re: RegExp };
export const ASSUNTOS: Record<string, Assunto[]> = {
  dap: [
    { id: "perna", n: "Artérias da perna e do pé", d: "Abaixo do joelho, até o arco do pé", re: /infra[- ]?(popl|patelar|maleolar)|inframaleolar|\bbtk\b|abaixo do joelho|below[- ]the[- ]knee|art[ée]rias? (de|da) perna|tibioperon|tibiopedal|plantar|pod[áa]lic|p[ée] des[ée]rtico|ultradista|angioplastias distais|popl[íi]teo-distal/i },
    { id: "femoral", n: "Artéria da coxa", d: "Femoral e poplítea, o trecho mais tratado com stent e balão", re: /f[eê]m[ou]ro[- ]*popl|\bfem-?pop\b|\bfepo\b|femoral (superficial|comum)|(common|superficial) femoral|arteria femoral com[úu]n/i },
    { id: "critica", n: "Isquemia crítica", d: "Quando a perna corre risco de amputação", re: /isquemia cr[íi]tica|critical limb|limb salvage(?! and)|\bclti\b|\bcli\b|arterializa|arteriali[sz]ation|p[ée] des[ée]rtico|\bdva\b|rutherford [56]/i },
    { id: "aguda", n: "Isquemia aguda", d: "A artéria que fecha de repente", re: /isquemia aguda|acute limb|oclus(ão|ao) arterial aguda|oclus[õo]es (arteriais )?agudas|\boaa\b/i },
    { id: "droga", n: "Balão e stent com droga", d: "Dispositivos que soltam remédio na parede da artéria", re: /(bal[aã]o|bal[õo]es|stents?)( e bal[aã]o)?( \/ stent)? farmacol|eluidor|liberador|libera[çc][ãa]o de droga|drug[- ](coated|eluting)|lutonix|paclitaxel|sirolimus|com droga/i },
    { id: "calcio", n: "Cálcio e preparo do vaso", d: "Aterectomia, litotripsia e balões de preparo", re: /aterectomia|atherectomy|litotrips|lithotrip|shockwave|preparo d[oe] vaso|vessel prep|calcifica|c[áa]lcio/i },
    { id: "oclusao", n: "Oclusão crônica", d: "Artéria fechada há tempo: reentrada e recanalização", re: /oclus[õo]es (longas|cr[ôo]nicas|complexas)|\bctos?\b|reentrada|re-?entry|recanaliza/i },
    { id: "aberta", n: "Cirurgia aberta", d: "Ponte com veia ou prótese", re: /by-?pass|cir[úu]rgico convencional|cirurgia aberta|revasculariza[çc][ãa]o (aberta|convencional|com safena)|t[ée]cnicas abertas|fepo com veia/i },
    { id: "clinico", n: "Tratamento com remédio e exercício", d: "Antitrombóticos, controle do diabetes e caminhada", re: /tratamento cl[íi]nico|manejo cl[íi]nico|antiagreg|anticoag|antitromb|exerc[íi]cio|\bglp-?1\b|hipolipem|terapia farmacol|dislipidemia|hipertens[ãa]o|rivaroxabana|\bdoacs?\b/i },
  ],
};
export const assuntosDe = (linha: string, talk?: string | null, session?: string | null): string[] => {
  const l = ASSUNTOS[linha] || [], t = l.filter((a) => a.re.test(talk || "")); return (t.length ? t : session ? l.filter((a) => a.re.test(session)) : []).map((a) => a.id);
};
