/**
 * GUARDIÃO · quanto acerta a ligação entre palestrante e hospital?
 * Prova por fonte independente: o estado do hospital (cadastro do CNES) contra o estado da instituição que a própria pessoa declarou em artigo científico.
 * As duas fontes não se conhecem. Parte das coincidências é sorte (muita gente é de São Paulo): a sorte é medida embaralhando os pares e descontada.
 * O resultado é um PISO: quem publicou por outro estado (doutorado, mudança) conta aqui como erro, mesmo com a ligação certa.
 * Uso: npx tsx --env-file=.env.local scripts/guardiao/ligacao.ts   (grava lib/intel/ligacao.json)
 */
import { writeFileSync } from "node:fs";
import { readAll } from "../../lib/supa";
import { todayBR } from "../../lib/crawler/dates";
const nz = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** instituição → estado: só nome que não deixa dúvida; o resto fica de fora da medida */
const REG: [RegExp, string][] = ([
  ["SP", "universidade de sao paulo|faculdade de medicina da universidade de sao paulo|federal de sao paulo|hcfmusp|einstein|unicamp|estadual de campinas|unesp|estadual paulista|dante pazzanese|medicina do abc|nove de julho|sao jose do rio preto|santa casa de sao paulo|sirio liban|cancer do estado de sao paulo|servidor publico estadual|beneficencia portuguesa de sao paulo|misericordia de sao paulo|ac camargo|sao carlos|catolica de campinas|hospital do coracao|hospital sao paulo|ribeirao preto|alemao oswaldo cruz|samaritano de sao paulo|barretos|hospital de amor|botucatu|marilia|catanduva|jundiai|santo amaro|taubate|sorocaba|unoeste|oeste paulista|mackenzie|santa marcelina|puc sao paulo|catolica de sao paulo|hospital 9 de julho|santos dumont"],
  ["MG", "minas gerais|jequitinhonha|uberlandia|juiz de fora|triangulo mineiro|alfenas|madre teresa|felicio rocho|vicosa|ouro preto|montes claros|joao del rei|itajuba|belo horizonte|mater dei|biocor"],
  ["RS", "rio grande do sul(?! do norte)|clinicas de porto alegre|moinhos de vento|saude de porto alegre|universitaria de cardiologia|santa maria|pucrs|caxias do sul|passo fundo|pelotas|ernesto dornelles|porto alegre"],
  ["RJ", "rio de janeiro|federal fluminense|traumatologia e ortopedia|instituto nacional de cardiologia|pedro ernesto|gaffree|vassouras|instituto nacional de cancer|d or institute|volta redonda|estacio de sa"],
  ["PR", "federal do parana|universidade positivo|londrina|catolica do parana|ponta grossa|hospitalar do trabalhador|maringa|oeste do parana|curitiba|erasto gaertner|pequeno principe|hospital angelina caron|evangelica mackenzie"],
  ["CE", "federal do ceara|estadual do ceara|fortaleza|messejana|cariri|unichristus"], ["PE", "federal de pernambuco|universidade de pernambuco|catolica de pernambuco|imip|recife|vale do sao francisco"], ["BA", "federal da bahia|bahiana de medicina|ana nery|estado da bahia|feira de santana|salvador"],
  ["DF", "universidade de brasilia|catolica de brasilia|distrito federal|hospital de base do"], ["GO", "federal de goias|catolica de goias|evangelica de goias|universidade evangelica|rio verde|goiania"], ["RN", "rio grande do norte|potiguar"], ["SC", "santa catarina|joinville|blumenau|itajai|florianopolis"],
  ["SE", "federal de sergipe|tiradentes"], ["PB", "federal da paraiba|campina grande|joao pessoa"], ["PA", "federal do para$|estado do para$|belem"], ["PI", "federal do piaui|teresina"], ["MA", "do maranhao"], ["AM", "do amazonas|manaus"], ["AL", "de alagoas|cesmac"], ["ES", "espirito santo|vila velha|vitoria"], ["MS", "mato grosso do sul|grande dourados"], ["MT", "federal de mato grosso$|cuiaba"], ["TO", "do tocantins"],
] as [string, string][]).map(([u, r]) => [new RegExp(r), u]);
const ufDe = (n: string) => { const x = nz(n), l = REG.filter(([r]) => r.test(x)).map(([, u]) => u); return new Set(l).size === 1 ? l[0] : null; };
(async () => {
  const st = await readAll<any>("lo_staff", "cnes,pkey,cbo,person_id,match", (q: any) => q.not("person_id", "is", null).eq("opt_out", false));
  const pe = new Map((await readAll<any>("ls_people", "id,name", (q: any) => q.is("merged_into", null).eq("opt_out", false))).map((p) => [p.id, p.name])), es = new Map((await readAll<any>("lo_establishments", "cnes,uf")).map((e) => [e.cnes, e.uf]));
  const au = new Map<string, Set<string>>(); for (const w of await readAll<any>("lo_works", "id,authors")) for (const a of w.authors || []) { const k = nz(a.name); if (k.split(" ").length < 3) continue; for (const i of [].concat(a.inst || []) as string[]) { const u = ufDe(i); if (u) (au.get(k) || au.set(k, new Set()).get(k)!).add(u); } }
  const by = new Map<string, { ufs: Set<string>; m: string }>(); for (const s of st) { const u = es.get(s.cnes); if (!u || !pe.has(s.person_id)) continue; const o = by.get(s.person_id) || { ufs: new Set<string>(), m: s.match || "" }; o.ufs.add(u); by.set(s.person_id, o); }
  const P = [...by].map(([id, o]) => ({ a: o.ufs, b: au.get(nz(pe.get(id)!)), m: o.m })).filter((x) => x.b) as { a: Set<string>; b: Set<string>; m: string }[], bate = (x: Set<string>, y: Set<string>) => [...x].some((u) => y.has(u));
  let s = 7; const r = () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  const mede = (l: typeof P) => { const A = l.filter((x) => bate(x.a, x.b)).length / l.length; let c = 0, n = 0; for (let k = 0; k < 200; k++) for (const x of l) { n++; if (bate(x.a, l[Math.floor(r() * l.length)].b)) c++; } const C = c / n, p = (A - C) / (1 - C), e = (1.96 * Math.sqrt((A * (1 - A)) / l.length)) / (1 - C); return { n: l.length, bate: A, sorte: C, piso: p, de: p - e, ate: Math.min(1, p + e) }; };
  const T = mede(P), tipos = Object.fromEntries([...new Set(P.map((x) => x.m))].map((m) => [m, P.filter((x) => x.m === m)] as const).filter(([, l]) => l.length >= 30).map(([m, l]) => [m, mede(l)]));
  console.log({ ligados: by.size, medidos: P.length, T, tipos });
  if (process.env.DRY !== "1") writeFileSync("lib/intel/ligacao.json", JSON.stringify({ em: todayBR(), ligados: by.size, ...T, tipos }, null, 1) + "\n");
  process.exit(0);
})().catch((e) => { console.error(e?.message || JSON.stringify(e)); process.exit(1); });
