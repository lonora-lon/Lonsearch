/**
 * O ÚNICO CAMINHO PARA O SISTEMA REAL (26/12/2026). Confere tudo na cópia de teste; só se tudo passar, assina a versão e envia.
 *   npx tsx --env-file=.env.local scripts/publicar.ts "O que muda"      publica
 *   SO=1 ...                                                          só confere, não publica
 *   PULA=desenho,botoes ...                                           só vale com SO=1
 */
import { spawnSync, execSync } from "node:child_process";
import { writeFileSync, readFileSync, existsSync } from "node:fs";
import { assinatura, SELO } from "./trava";
import { gw } from "../lib/gateway";
const SO = process.env.SO === "1", PULA = SO ? (process.env.PULA || "").split(",") : [], num = (s?: string) => Number((s || "0").replace(/\./g, "")), T = "/tmp/lonora-teste";
const PROVAS: { id: string; n: string; cmd: string; re?: RegExp }[] = [
  { id: "tipos", n: "Código sem erro de tipo", cmd: "npx tsc --noEmit -p ." },
  { id: "regras", n: "Regras do sistema", cmd: "npx tsx scripts/guardiao/regras.ts", re: /([\d.]+) certas, ([\d.]+) erradas/ },
  { id: "codigo", n: "Código e segurança", cmd: "npx tsx scripts/auditoria.ts --local", re: /(\d+)\/\d+ ok · (\d+) bloq/ },
  { id: "dados", n: "Dados do banco", cmd: "npx tsx scripts/auditoria.ts --dados", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  { id: "contas", n: "Contas refeitas por outro caminho", cmd: "npx tsx scripts/prova.ts", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  { id: "copia", n: "Cópia de teste montada", cmd: `bash scripts/copia-teste.sh ${T}` },
  { id: "telas", n: "Números escritos nas telas", cmd: "npx tsx scripts/guardiao/telas.ts", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  { id: "botoes", n: "Botões, como cliente e como dono", cmd: "npx tsx scripts/guardiao/botoes.ts", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  { id: "desenho", n: "Desenho em 10 larguras", cmd: "npx tsx scripts/guardiao/desenho.ts", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
];
(async () => {
  const t0 = new Date().toISOString(), que = process.argv[2] || ""; if (!SO && !que) { console.error("Diga o que muda, em uma frase."); process.exit(1); }
  const a0 = assinatura(), provas: { n: string; ok: number }[] = [];
  for (const p of PROVAS) {
    if (PULA.includes(p.id)) { console.log(`· pulei: ${p.n}`); continue; }
    const i = Date.now(), r = spawnSync("bash", ["-c", p.cmd], { encoding: "utf8", maxBuffer: 1 << 27, timeout: 60 * 60000, env: { ...process.env, URL: "http://127.0.0.1:3111", URL_DONO: "http://127.0.0.1:3112" } }), out = `${r.stdout || ""}\n${r.stderr || ""}`, m = p.re ? out.match(p.re) : null, mal = r.status !== 0 || (p.re ? !m || num(m[2]) > 0 : false);
    console.log(`${mal ? "✗" : "✓"} ${p.n}${m ? `: ${m[1]} certas, ${m[2]} erradas` : ""} (${Math.round((Date.now() - i) / 1000)}s)`);
    if (mal) { console.log((out.match(/✗ .+/g) || out.trim().split("\n").slice(-15)).slice(0, 40).join("\n")); console.log("\nNADA FOI PUBLICADO."); process.exit(1); }
    provas.push({ n: p.n, ok: m ? num(m[1]) : 1 });
  }
  if (assinatura() !== a0) { console.log("Algum arquivo mudou durante a conferência. NADA FOI PUBLICADO."); process.exit(1); }
  if (SO) { console.log("Tudo passou. Só conferi, não publiquei."); process.exit(0); }
  const antes = existsSync(SELO) ? JSON.parse(readFileSync(SELO, "utf8")) : {}, em = new Date().toISOString();
  writeFileSync(SELO, JSON.stringify({ assinatura: a0, em, que, provas, antes: [{ em: antes.em, que: antes.que, provas: (antes.provas || []).length, certas: (antes.provas || []).reduce((s: number, x: any) => s + x.ok, 0) }, ...(antes.antes || [])].filter((x) => x.em).slice(0, 20) }, null, 1) + "\n");
  writeFileSync("/tmp/msg.txt", `${que}\n\nCo-Authored-By: Claude <noreply@anthropic.com>\n`);
  execSync("git add -A && git commit -qF /tmp/msg.txt && git push -q origin HEAD:main", { stdio: "inherit" });
  const g = await gw([{ action: "insert", table: "lo_motor_runs", payload: { motor: "Publicação", started_at: t0, finished_at: em, status: "ok", accepted: provas.reduce((s, x) => s + x.ok, 0), rejected: 0, notes: { que, provas } } }]); if ((g[0] as any)?.error) console.log("aviso: não gravei o registro da publicação");
  console.log(`PUBLICADO: ${que}`);
})();
