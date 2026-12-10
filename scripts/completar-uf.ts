/**
 * Completa estado/cidade de congressos sem UF lendo a página do próprio evento (site oficial ou página de origem).
 * Sem IA: procura "Cidade - UF", "Cidade/UF" ou capital conhecida no trecho da página que fala do evento;
 * só grava se a página apontar UMA única UF. Roda no GitHub Actions (commit com [uf]); DRY=1 só mostra.
 */
import { readAll } from "../lib/supa";
import { gw } from "../lib/gateway";
import { get } from "../lib/crawler/http";
import { htmlToLines, norm } from "../lib/crawler/text";
import { detectGeo } from "../lib/crawler/geo";

const UFS = "AC AL AP AM BA CE DF ES GO MA MT MS MG PA PB PR PE PI RJ RN RS RO RR SC SP SE TO".split(" ");
(async () => {
  const cs = (await readAll<any>("ls_congresses", "id,name,area,state,city,official_url,raw,status")).filter((c: any) => c.status !== "descartado" && !c.state);
  const upd: any[] = [];
  for (const c of cs) {
    const urls = [c.official_url, ...((c.raw?.origins || []) as any[]).map((o) => o?.u)].filter((u: any) => typeof u === "string" && /^https?:\/\//.test(u)).slice(0, 3);
    for (const u of urls) {
      const r = await get(u, { timeout: 20000 }).catch(() => null);
      if (!r?.ok || !r.text) continue;
      const lines = htmlToLines(r.text);
      // trecho do evento: a partir da linha que repete o nome (até 40 linhas)
      const key = norm(c.name).split(" ").filter((w: string) => w.length > 4).slice(0, 3);
      const i = Math.max(0, lines.findIndex((l) => key.length && key.every((k: string) => norm(l).includes(k))));
      const part = lines.slice(i, i + 40).join(" \n ");
      const found = new Set<string>();
      for (const m of part.matchAll(/[A-ZÀ-Ú][A-Za-zÀ-ú.' ]{2,40}?\s*(?:[-–\/,]|\()\s*([A-Z]{2})\b/g)) if (UFS.includes(m[1])) found.add(m[1]);
      const g = detectGeo(part);
      if (g.state) found.add(g.state);
      if (found.size !== 1) continue;
      const uf = [...found][0];
      upd.push({ id: c.id, state: uf, city: c.city || (g.state === uf ? g.city : null) || null, raw: { ...(c.raw || {}), uf_fonte: u } });
      console.log(`[${c.area}] ${c.name} → ${uf}${g.city && g.state === uf ? " · " + g.city : ""} (${u})`);
      break;
    }
  }
  console.log(`${upd.length} de ${cs.length} congressos com estado completado`);
  if (process.env.DRY !== "1") for (let i = 0; i < upd.length; i += 50) await gw(upd.slice(i, i + 50).map((p) => ({ action: "update" as const, table: "ls_congresses", payload: p })));
  process.exit(0);
})();
