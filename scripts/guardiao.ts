/**
 * GUARDIÃO: roda as provas, grava o resultado na Sala de controle e sai com erro se algo não bater.
 *   npx tsx scripts/guardiao.ts regras contas telas desenho     (DRY=1 não grava)
 */
import { spawnSync } from "node:child_process";
import { gw } from "../lib/gateway";
const P: Record<string, { cmd: string; nome: string; re: RegExp }> = {
  regras: { cmd: "scripts/guardiao/regras.ts", nome: "Guardião · regras", re: /([\d.]+) certas, ([\d.]+) erradas/ },
  dados: { cmd: "scripts/auditoria.ts --dados", nome: "Guardião · dados", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  contas: { cmd: "scripts/prova.ts", nome: "Guardião · contas", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  telas: { cmd: "scripts/guardiao/telas.ts", nome: "Guardião · telas", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  desenho: { cmd: "scripts/guardiao/desenho.ts", nome: "Guardião · desenho", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
  links: { cmd: "scripts/links.ts", nome: "Guardião · links", re: /([\d.]+) conferências certas, ([\d.]+) erradas/ },
};
(async () => {
  let ruim = 0; const num = (s?: string) => Number((s || "0").replace(/\./g, ""));
  for (const k of process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(P).filter((x) => x !== "links")) {
    const x = P[k]; if (!x) continue; const t0 = new Date().toISOString(), r = spawnSync("npx", ["tsx", ...x.cmd.split(" ")], { encoding: "utf8", maxBuffer: 1 << 26, timeout: 40 * 60000 }), out = `${r.stdout || ""}\n${r.stderr || ""}`; console.log(out.slice(-6000));
    const m = out.match(x.re), ok = num(m?.[1]), bad = num(m?.[2]), det = [...out.matchAll(/✗ (.+)/g)].map((y) => y[1].slice(0, 300)).slice(0, 40), st = !m ? "erro" : bad ? "parcial" : "ok"; if (st !== "ok") ruim++;
    if (process.env.DRY === "1") continue;
    const ops: any[] = [{ action: "insert", table: "lo_motor_runs", payload: { motor: x.nome, started_at: t0, finished_at: new Date().toISOString(), status: st, accepted: ok, rejected: bad, notes: { itens: det, ...(m ? {} : { falhou: out.trim().slice(-300) }) } } }];
    if (det.length) ops.push({ action: "insert", table: "lo_quarantine", payload: det.slice(0, 20).map((d) => ({ motor: x.nome, ref: k, reason: d.slice(0, 300) })) });
    const g = await gw(ops); const e = g.find((y) => y?.error); if (e) { console.error("não gravei o resultado:", e.error); ruim++; }
  }
  process.exit(ruim ? 1 : 0);
})();
