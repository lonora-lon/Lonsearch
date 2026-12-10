// Lê as programações guardadas na pasta e vira grade + palestras. Uso: npx tsx scripts/ler-arquivos.ts [areas…]
import { readStoredPrograms } from "../lib/crawler/readFiles";
import { withArea } from "../lib/crawler/areas";
(async () => {
  const areas = process.argv.slice(2).length ? process.argv.slice(2) : ["cardiologia", "vascular", "urologia", "ortopedia", "oncologia", "endocrinologia", "hematologia"];
  for (const a of areas) {
    const r = await withArea(a as any, () => readStoredPrograms(a, { log: (s) => console.log(`[${a}] ${s}`) }));
    console.log(`[${a}] ${r.done} grades novas · ${r.talks} atividades`);
  }
  process.exit(0);
})();
