/** Peneira de itens das telas e da participação de mercado. O gateway usa uma CÓPIA deste arquivo (audit A15): mudou aqui, copie e publique o gateway. */
/** Peneira só das telas (23/12/2026): o que passou pelo motor e não é produto da linha. Carrinho de emergência, eletrodo descartável de
 *  eletrocardiograma e desfibrilador de parede apareciam como edital de "ritmo". O motor não muda; quando puder mudar, isto vai para itens-fora.json. */
const TELA = /^\W*(LOTE \d+\W*)?(CARR(INH)?O (DE|MACA)|ESCADA|MODELO ANAT|CATETER NASAL|DISPOSITIVO DE ACESSO INTRAOSS|CANCELAD|KIT PARA DETERMINA|ELETRODO LABORAT|ESTETOSC|CONECTOR TIPO JACARE|CURATIVO FILME|COLCHAO)/;
const PAREDE = /CARDIOVERS|DESFIBRIL/, IMPLANTAVEL = /IMPLANT|\bCDI\b|RESSINC|CAMERAL|SUBCUTAN|TRANSVEN|ENDOCARD|EPICARD|CARDIOVASCULAR/;
const ECG = /\bECG\b|ELETROCARDIOG|PRECORDIAL|^\W*(DUZENTOS|OITENTA|SETENTA|CENTO)|ELETRODOS? (CARDIOLOGICO|DESCART|MULTIFUNC)|GEL (SOLIDO|CONDUTOR)|CIRCUITO VENTILATORIO|^\W*CABO DE CONEX(?!.*ABLA)/;
const JUNTA: Record<string, RegExp> = { joelho: /JOELHO|FEMORO.?TIBIAL|PATEL|CONDIL/, quadril: /QUADRIL|ACETAB|COXO/, ombro: /OMBRO|GLENO|UMER/ }, OUTRA = /TORNOZELO|JOELHO|QUADRIL|ACETAB|OMBRO|GLENOID|COTOVELO|PUNHO/;
export const daTela = (fam: string, desc?: string | null) => {
  const d = (desc || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/\s+/g, " ").trim(); if (TELA.test(d)) return false;
  if (fam === "coronaria") return !/^\W*PARAFUSO OSSEO/.test(d);
  if (JUNTA[fam] && !JUNTA[fam].test(d) && OUTRA.test(d)) return false; // prótese de tornozelo com "componente tibial" não é de joelho
  return fam !== "ritmo" || !(ECG.test(d.slice(0, 90)) || (PAREDE.test(d.slice(0, 90)) && !IMPLANTAVEL.test(d.slice(0, 260))));
};
/** preço por unidade que faz sentido para um dispositivo: abaixo de R$ 5 é lance simbólico; acima de R$ 1 milhão é erro de digitação do órgão (já apareceu R$ 100 milhões por um desfibrilador) */
export const precoOk = (v: unknown) => Number(v) >= 5 && Number(v) <= 1e6;
