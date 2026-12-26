// Pesquisa neural, passo 1: lê as programações de uma lista [nome, início, fim, cidade, UF, link_programação, site, ano?] e monta o JSON do importar-ia.ts.
// Uso: npx tsx scripts/ia-ler-programacoes.ts lista.json <area> saida.json  (revisar a saída antes de importar)
import { readFileSync, writeFileSync } from "node:fs";
import { fetchDoc, sniff } from "../lib/crawler/hunt/net";
import { textOf } from "../lib/crawler/hunt/extract";
import { parseProgram } from "../lib/crawler/program";
import { bestRange } from "../lib/crawler/dates";
// uso: npx tsx scripts/_ia_build.ts spec.json area out.json
const [specF, area, outF] = process.argv.slice(2);
const S: any[] = JSON.parse(readFileSync(specF, "utf8"));
const BAD = /\b(presidentes?|diretoria|comiss[aã]o|sociedade|sbacv|sbu|laser|parameters|session|sess[aã]o|mesa|debate|equipe|abertura|intervalo|almo[cç]o|coffee|simp[oó]sio|congresso|encontro|jornada|curso|workshop|hands|patroc[ií]nio|apoio|grupo|servi[cç]o|hospital|universidade|cl[ií]nica|todos|convidados?|discuss[aã]o|caso|perguntas|encerramento|premia[cç][aã]o|tema|aula|confer[eê]ncia|update|nacional|regionais|faculdade|arena|local|endopr[oó]tese|angioplastia|aplica[cç][oõ]es|sistema|dispositivos|multidisciplinar|membro|trombose|chefe|hemodin[aâ]mica|titular|flebologia|lipedema|endolaser|safena|tribut[aá]rias|isqu[eê]mico|transluminal|femoral|trombectomia|mec[aâ]nica|livre|lote|hospedagem|procedimentos?|technique|definition|assembleia|associa[cç][aã]o|master|diamante|ouro|prata|bronze|legislativa|academia|instituto|federal|estadual|rio grande|minas gerais|mato grosso|esp[ií]rito santo|santa catarina|paran[aá]|bahia|pernambuco|goi[aá]s|cear[aá]|par[aá]|amazonas|distrito)\b/i;
const ROLEPFX = /^(moderador(?:es|a|as)?|presidente|coordenador(?:es|a)?|debatedor(?:es|a)?|palestrante|msb|local|juiz(?:a)?|ataque|defesa|j[uú]ri|relator(?:a)?)\s+/i;
const clean = (n: string) => n.replace(ROLEPFX, "").replace(/^(e|and)\s+/i, "").replace(/^(dra?|prof(a)?|dr\(a\))\.?\s+/i, "").replace(/\s*\((?:[A-Z]{2}|[A-Za-zÀ-ú\s]+)\)\s*$/, "").replace(/[\s\-–—,;:.]+$/, "").replace(/\s+/g, " ").trim();
const WORD = /^([A-ZÀ-Ý][a-zà-ÿ'’.]*(?:[-'’][A-ZÀ-Ýa-zà-ÿ][a-zà-ÿ]*)*|[A-ZÀ-Ý][a-zà-ÿ]+[A-ZÀ-Ý][a-zà-ÿ]+|[A-ZÀ-Ý]\.|de|da|do|dos|das|e|di|van|von|del|D[’']?[A-ZÀ-Ý][a-zà-ÿ]+)$/;
const okName = (n: string) => { const w = n.split(" "); return w.length >= 2 && w.length <= 7 && !/\d/.test(n) && !BAD.test(n) && w.every((x) => WORD.test(x)) && /^[A-ZÀ-Ý]/.test(n); };

(async () => {
  const out: any[] = new Array(S.length);
  let k = 0;
  const work = async () => { while (k < S.length) { const i = k++; const [name, s, e, city, state, prog, official] = S[i];
    const ent: any = { area, ia: "Pesquisa neural", congresso: { name, start_date: s, end_date: e, city, state, official_url: official }, link_programacao: null, palestras: [] };
    let note = "";
    if (prog) {
      const d = await fetchDoc(prog, { timeout: 60000, skipRobots: true } as any);
      if (!d.ok || !d.buf) note = `ERRO ${d.error || d.status}`;
      else {
        const sn = sniff(d.buf, d.mime, d.url) || "?";
        const { text } = await textOf(sn as any, d.buf);
        writeFileSync(`${outF}.${i}.txt`, text);
        if (s === "?") { const yr = S[i][7] || Number((name.match(/20\d\d/) || [])[0]) || undefined; const rg = bestRange(text.slice(0, 30000), yr); if (rg) { ent.congresso.start_date = rg.start; ent.congresso.end_date = rg.end; } }
        const p = parseProgram(text.split("\n").slice(0, 20000));
        const drop = new Set<string>();
        for (const it of p.items) for (const sp of it.speakers) { const n = clean(sp.name); if (!okName(n)) { drop.add(sp.name); continue; } ent.palestras.push({ medico: n, papel: (sp.role || "palestrante").toLowerCase(), tema: it.title.replace(/\s+—\s+/g, " ").slice(0, 300), sessao: it.session || null, dia: it.day || null, hora: it.start || null }); }
        ent.link_programacao = d.url;
        note = `${sn} ${Math.round(d.buf.byteLength / 1000)}KB chars=${text.length} itens=${p.items.length} pal=${ent.palestras.length} médicos=${new Set(ent.palestras.map((x: any) => x.medico)).size} drop:${[...drop].slice(0, 6).join(" | ")}`;
      }
    }
    out[i] = ent;
    console.log(`${String(i).padStart(2)} ${ent.congresso.start_date} ${name.slice(0, 60)} :: ${note || "sem programação"}`);
  } };
  await Promise.all([work(), work(), work(), work(), work()]);
  writeFileSync(outF, JSON.stringify(out, null, 1));
})();
