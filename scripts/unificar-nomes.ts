// Limpa nomes e unifica fichas do mesmo médico em toda a base. DRY=1 só mostra o que faria.
import { readFileSync } from "node:fs";
try { for (const l of readFileSync(".env.local", "utf8").split("\n")) { const m = l.match(/^([A-Z_]+)=(.*)$/); if (m) process.env[m[1]] ??= m[2]; } } catch {}
import("../lib/crawler/peopleSync").then(async ({ dedupePeople }) => {
  const r: any = await dedupePeople((_l, _s, m) => console.log(m), { dry: !!process.env.DRY, limit: 5000 });
  if (process.env.DRY) {
    console.log(`limpos ${r.renames.length}`); for (const x of r.renames.slice(0, 40)) console.log("  ", x.join(" → "));
    console.log(`\nunir automático ${r.auto.length}`); for (const x of r.auto) console.log("  ", x.join(" "));
    console.log(`\nrevisar ${r.review.length}`); for (const x of r.review.slice(0, 80)) console.log("  ", x.join(" "));
  } else console.log(r);
  // segunda prova: nome curto ou grafia trocada só junta com confirmação do cadastro oficial (lib/crawler/provaNome.ts)
  const { juntarProvados } = await import("../lib/crawler/provaSync");
  const p = await juntarProvados((_l, _s, m) => console.log(m), { dry: !!process.env.DRY });
  for (const x of p.provados) console.log("  ", x.a, "=", x.b, "|", x.por);
  if (!process.env.DRY) { const { acertaVinculos } = await import("../lib/crawler/vinculos"); console.log(`${await acertaVinculos()} vínculos de hospital acertados`); }
});
