/** Preço homologado pelo lugar escolhido — conta única da tela, da planilha e do Guardião. */
import { priceGroups } from "./insights";
import type { LO } from "./lonora";
import { nomeLugar, ufsDe } from "@/lib/intel/themes";

export type Sc = { uf: string; mine: string[]; inScope: (u?: string | null) => boolean };
/**
 * Preço homologado DO LUGAR que a pessoa escolheu (30/12/2026: a mediana do Brasil aparecia como se fosse da Bahia).
 * Lugar sem 3 editais comparáveis para nenhum produto → Brasil inteiro, e a tela diz isso antes dos números (`recuo`).
 * `br` = a pessoa pediu para ver o Brasil. 3 editais no mínimo: com 2, a "mediana" já foi média de uma fibra e um aparelho.
 */
export function precoDoLugar(lo: LO, sc: Sc, br = false) {
  const quer = ufsDe(sc), nac = priceGroups(lo).filter((g) => g.n >= 3);
  if (!quer.length || br) return { ufs: [] as string[], lugar: "Brasil inteiro", groups: nac, recuo: false, quer };
  const loc = priceGroups(lo, undefined, sc.inScope).filter((g) => g.n >= 3 && !g.wide);
  return loc.length ? { ufs: quer, lugar: nomeLugar(quer), groups: priceGroups(lo, undefined, sc.inScope).filter((g) => g.n >= 3), recuo: false, quer } : { ufs: [] as string[], lugar: "Brasil inteiro", groups: nac, recuo: true, quer };
}
export const mesAno = (m: string) => (m ? `${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(m.slice(5, 7)) - 1]}/${m.slice(2, 4)}` : "");
/** Período dos resultados de um grupo de preço: "resultados de mar/24 a nov/26". */
export const periodoPreco = (gs: { de: string; ate: string }[]) => { const de = gs.map((g) => g.de).filter(Boolean).sort()[0], ate = gs.map((g) => g.ate).filter(Boolean).sort().pop(); return de && ate ? (de === ate ? `resultados de ${mesAno(de)}` : `resultados de ${mesAno(de)} a ${mesAno(ate)}`) : ""; };

