/**
 * Gera lib/crawler/firstNames.ts: prenomes reais dos profissionais do CNES (base pública já carregada em lo_staff).
 * Serve para reconhecer "palestrante" que na verdade é título de aula ou rótulo de site. Rodar quando quiser ampliar.
 */
import { writeFileSync } from "fs";
import { readAll } from "../lib/supa";
const fold = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
(async () => {
  const rows = await readAll<{ name: string }>("lo_staff", "name");
  const n = new Map<string, number>();
  for (const r of rows) { const f = fold((r.name || "").trim().split(/\s+/)[0] || ""); if (/^[a-z]{2,}$/.test(f)) n.set(f, (n.get(f) || 0) + 1); }
  const list = [...n.entries()].filter(([, c]) => c >= 2).map(([f]) => f).sort();
  writeFileSync("lib/crawler/firstNames.ts", `// gerado por scripts/gerar-prenomes.ts a partir do CNES (${rows.length} profissionais) — não editar à mão\nexport const FIRST_NAMES = new Set<string>(${JSON.stringify(list)});\n`);
  console.log(rows.length, "profissionais ·", list.length, "prenomes");
  process.exit(0);
})();
