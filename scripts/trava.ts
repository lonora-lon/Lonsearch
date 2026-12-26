/**
 * TRAVA DE PUBLICAÇÃO (26/12/2026). O sistema real só aceita uma versão que passou por TODAS as conferências.
 * scripts/publicar.ts roda as conferências e assina a versão em lib/conferido.json; aqui, na montagem do endereço real, a assinatura é conferida.
 * Qualquer arquivo mudado depois da conferência muda a assinatura: a montagem para e continua no ar a versão anterior.
 */
import { createHash } from "node:crypto";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join } from "node:path";
const DIRS = ["app", "components", "lib", "public", "scripts", "supabase", "worker"], SOLTOS = ["middleware.ts", "next.config.mjs", "package.json", "package-lock.json", "tsconfig.json", "vercel.json"];
export const SELO = "lib/conferido.json";
export function assinatura(): string {
  const l: string[] = [], anda = (d: string) => { for (const x of readdirSync(d)) { const p = join(d, x); if (/(^|\/)(__pycache__|node_modules|\.DS_Store)$/.test(p) || p === SELO || p === "scripts/reset.ts" || /^scripts\/_/.test(p)) continue; if (statSync(p).isDirectory()) anda(p); else l.push(p); } };
  for (const d of DIRS) if (existsSync(d)) anda(d); for (const f of SOLTOS) if (existsSync(f)) l.push(f);
  const h = createHash("sha256"); for (const p of l.sort()) h.update(p).update(createHash("sha256").update(readFileSync(p)).digest()); return h.digest("hex");
}
if (/trava\.ts$/.test(process.argv[1] || "")) {
  const real = process.env.VERCEL_ENV === "production" || process.env.TRAVA === "1"; if (!real) { console.log("Trava: versão de teste, segue sem assinatura"); process.exit(0); }
  const s = existsSync(SELO) ? JSON.parse(readFileSync(SELO, "utf8")) : null, a = assinatura();
  if (s?.assinatura === a) { console.log(`Trava: versão conferida em ${s.em}`); process.exit(0); }
  console.error("Trava: esta versão não passou pelas conferências. Rode: npx tsx --env-file=.env.local scripts/publicar.ts"); process.exit(1);
}
