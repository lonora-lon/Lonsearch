/** Publicação que entrou na linha por palavra, mas não é dela (29/12/2026, "Fora dos palcos" da aorta):
 *  valva aórtica (TAVI, estenose aórtica) é cardiologia, não doença da aorta; estudo em animal não é a prática clínica da linha.
 *  Só na tela: o motor que lê o OpenAlex não muda. */
const ANIMAL = /\b(rats?|mice|mouse|murine|porcine|swine|pigs?|piglets?|rabbits?|canine|dogs?|feline|cats?|ovine|sheep|equine|horses?|bovine|cattle|agouti|dasyprocta|primates?|zebrafish|veterinar\w*|animal model)\b/i;
const VALVA = /\b(aortic valve|valve replacement|valvular|tavr|tavi|transcatheter aortic|aortic stenosis|v[aá]lvula a[oó]rtica|estenose a[oó]rtica)\b/i;
const DA_AORTA = /\b(aneurysm\w*|dissection|aortopath\w*|aortic arch|thoracic aort\w*|abdominal aort\w*|endograft\w*|evar|tevar|aneurism\w*|dissec[çc][aã]o)\b/i;
export function obraDaLinha(family: string | undefined, titulo: string | null | undefined): boolean {
  const t = titulo || "";
  if (ANIMAL.test(t)) return false;
  if (family === "aorta" && VALVA.test(t) && !DA_AORTA.test(t)) return false;
  return true;
}
