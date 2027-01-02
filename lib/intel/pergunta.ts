/**
 * PERGUNTE À BASE: entende a pergunta por regras, sem IA (26/12/2026).
 * Primeiro separa o que reconhece (linha, tema, estado, ano, intenção). O que sobra é procurado como nome: médico, hospital, cidade ou congresso.
 * Não reconheceu nada? Diz que não entendeu. Nunca responde outra coisa no lugar.
 */
import { buscar } from "./busca";
import { UF_NAMES } from "./themes";

const plano = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const REGIAO: Record<string, string[]> = { nordeste: ["BA", "SE", "AL", "PE", "PB", "RN", "CE", "PI", "MA"], sul: ["PR", "SC", "RS"], sudeste: ["SP", "RJ", "MG", "ES"], "centro.?oeste": ["GO", "DF", "MT", "MS"], norte: ["AM", "PA", "AC", "RO", "RR", "AP", "TO"] };
const NOMES_UF = Object.entries(UF_NAMES).map(([u, n]) => [plano(n), u] as const).sort((a, b) => b[0].length - a[0].length);
export type Oque = "volume" | "hospitais" | "editais" | "precos" | "atas" | "cruza" | "congressos" | "aulas" | "medicos" | "medico" | "hospital" | "congresso" | "nada";
/** nome de procedimento ou produto → linha (2/1/2027): "angioplastia" é arterial periférica; a regra dos temas das aulas não muda */
const SIN: [RegExp, string][] = [[/\bangioplast\w*/, "dap"], [/\bstents?\b/, "dap"], [/\bendoprotese\w*|\bevar\b|\btevar\b/, "aorta"], [/\btermoablac\w*|\bescleroterap\w*|\bsafenectom\w*|\bflebectom\w*/, "varizes"], [/\bfistulas?\b/, "acesso"], [/\btrombectom\w*|\bfiltro de veia cava\b/, "trombose"], [/\bendarterectom\w*/, "carotidas"]];
export type Tema = { id: string; label: string; re: RegExp; fam?: { id: string; short: string; label: string; trade?: string } };
type Pes = { id: string; name: string; aliases?: string[] | null }; type Hos = { cnes: string; name: string; city?: string | null; uf?: string | null; q12: number }; type Cg = { id: string; name: string; start_date?: string | null; status?: string | null };
export type Base = { temas: Tema[]; pessoas: Pes[]; hospitais: Hos[]; congressos: Cg[] };
export type Pergunta = { oque: Oque; temas: string[]; linha?: string; ufs: string[]; anos: string[]; mesa: boolean; proximo: boolean; cidade?: string; achados: string[]; /** pediu posição de médico ou indicação de congresso: a Lonora não faz, e diz */ limite?: "medico" | "congresso"; sobra: string; seguiu?: boolean; /** condições escritas na pergunta que a resposta NÃO cruzou (30/12/2026): a tela diz isso em vez de responder metade calada */ fora?: string[]; /** pediu crescimento: hospitais respondem por quem mais ganhou em um ano */ cresc?: boolean; /** "qual estado mais faz": a resposta de volume abre pelo estado de maior volume */ porEstado?: boolean };

/** palavras da pergunta que não são nome de nada */
export const GEN = new Set(("vem vindo vindos quem qual quais quando quanto quantos quantas onde como que o a os as um uma de da do das dos em no na nos nas e ou por para pra pro com sem sobre entre ate mais menos muito maior maiores menor menores tem teve ter ha existe existem foi ser sao esta estao estou la ai aqui me mostre mostra mostrar liste lista listar ver veja quero queria preciso saber diga fala falam falar falou falaram palestra palestras palestrou palestraram palestrante palestrantes aula aulas deu dao dar apresentou apresentam " +
  "congresso congressos evento eventos simposio encontro jornada proximo proximos proxima proximas agenda calendario ano anos mes meses semana hoje agora ultimo ultimos medico medicos doutor doutores dr dra prof cirurgiao especialista especialistas pessoa pessoas nome nomes hospital hospitais conta contas centro centros instituicao volume procedimento procedimentos cirurgia cirurgias sus faz fazem fez feitos feito cresce crescem cresceu crescendo crescimento aumentou caiu queda variacao mercado tamanho " +
  "edital editais licitacao licitacoes pregao compra compras comprando aberto abertos abertas preco precos custa custam valor valores ata atas vence vencem vencendo vencer registro atende atendem trabalha trabalham atua atuam opera operam brasil pais nacional estado estados regiao cidade tema temas assunto assuntos modera moderam moderou mesa mesas coordena presidiu debate " +
  "cresceram crescido aumentaram subiu subiram ganhou ganharam perdeu perderam cairam diminuiu diminuiram fecha fecham fechando abre abrem vencendo vencidas compram comprou comprando usa usam realiza realizam " +
  "vascular vasculares angiologia cardiologia cardiovascular urologia ortopedia area especialidade linha linhas produto produtos " +
  "sessao sessoes paga pagam pagou pago pagos bom boa dia tarde noite oi ola melhor melhores top principal principais ranking referencia influente influentes lider lideres devo deveria vale pena patrocinar ir participar investir recomenda indica palco sobe sobem entao tambem ainda ja so tudo todos todas seu sua meu minha isso esse essa este doenca tratamento").split(" "));
const MUDA = /^\s*(e|mas|agora|e agora|tamb[eé]m)\b/i;

export function entende(texto: string, base: Base, antes?: Pergunta | null): Pergunta {
  // "vêm aí" é lugar, não é IA: sem o acento, "aí" vira a sigla de inteligência artificial
  const falado = texto.normalize("NFC").replace(/(^|[^\p{L}])aí(?![\p{L}])/giu, "$1").replace(/\b(v[eê]m|tem|por|est[aá]|t[aá]|e|que|olha|da[ií])\s+ai\b/gi, "$1");
  const vemAi = /\bv[eê]m\s+a[ií](?![\p{L}])/iu.test(texto.normalize("NFC"));
  const p = plano(falado).replace(/[?!.,;:()"“”]+/g, " ").replace(/\s+/g, " ").trim(); let r = ` ${p} `.replace(/\b(quais|quem|quantos|quantas|onde|como)\s+sao\b/g, "$1");
  const ufs: string[] = []; for (const [n, u] of NOMES_UF) {
    if (u === "PA" && !/(^|[^a-zà-ú])pará($|[^a-zà-ú])/i.test(texto.normalize("NFC"))) continue; // "para" sem acento é preposição
    const re = new RegExp(`\\b${n}\\b`); if (re.test(r)) { ufs.push(u); r = r.replace(re, " "); } }
  // jeito de falar: "em Minas", "no Rio", "em Brasília"
  for (const [re, u] of [[/\bminas\b/, "MG"], [/\bno rio\b(?! (preto|claro|verde|branco|largo|negro|grande|de|do|das|bonito|pardo)\b)/, "RJ"], [/\bbrasilia\b/, "DF"]] as [RegExp, string][]) if (re.test(r)) { ufs.push(u); r = r.replace(re, " "); }
  for (const m of texto.matchAll(/\b([A-Z]{2})\b/g)) if (UF_NAMES[m[1]]) { ufs.push(m[1]); r = r.replace(` ${m[1].toLowerCase()} `, " "); }
  for (const [k, l] of Object.entries(REGIAO)) { const re = new RegExp(`\\b${k}\\b`); if (re.test(r)) { ufs.push(...l); r = r.replace(re, " "); } }
  const anos = [...new Set(r.match(/\b20[1-3]\d\b/g) || [])]; r = r.replace(/\b20[1-3]\d\b/g, " ");
  // tema e linha: a regra do tema, ou o nome dele escrito
  const curto = (t: Tema) => [t.label, t.fam?.short || "", ...(t.fam?.trade || "").split("·")].map((x) => plano(x).replace(/\s+/g, " ").trim()).filter((x) => x.length > 3);
  // palavra comum sozinha não é tema: "crescimento" e "SUS" aparecem em qualquer pergunta
  const casa = (t: Tema) => t.re.test(p) && [...p.matchAll(new RegExp(t.re.source, "gi"))].some((m) => { const i = p.lastIndexOf(" ", m.index!) + 1, f = p.indexOf(" ", m.index! + m[0].length); return !GEN.has(p.slice(i, f < 0 ? undefined : f)); });
  let th = base.temas.filter((t) => casa(t) || curto(t).some((c) => r.includes(` ${c} `)) || r.includes(` ${plano(t.label).split(/\s+/).filter((w) => !["e", "de", "da", "do", "·"].includes(w)).slice(0, 2).join(" ")} `));
  for (const [re, id] of SIN) if (re.test(p)) { const t = base.temas.find((x) => x.fam?.id === id); if (t && !th.includes(t)) th.push(t); r = r.replace(new RegExp(re.source, "g"), " "); }
  // "ligamentos do joelho" é um tema próprio: o de uma palavra só cede lugar ao mais específico
  if (th.length > 1) { const forte = th.filter((t) => /\s/.test(t.label) || casa(t)); if (forte.length) th = forte; }
  for (const t of th) { const g = new RegExp(t.re.source.replace(/^\^?\(\?!\.\*[^]*?\)\)\.\*/, ""), "gi"); r = r.replace(/\S+/g, (w) => (t.re.test(w) ? " " : w)); try { r = r.replace(new RegExp(`\\S*(?:${g.source})\\S*`, "gi"), " "); } catch { /* regra que não se aplica solta */ } for (const c of curto(t)) for (const w of c.split(/[^a-z0-9]+/)) if (w.length > 3) r = r.replace(new RegExp(`\\b${w}\\b`, "g"), " "); }

  const tem = (re: RegExp) => re.test(p), gente = tem(/\bquem\b|medic|palestrante|doutor|especialista|cirurgiao\b/), fala = tem(/\bfal(a|am|ou|aram|ar)\b|palestr|\baulas?\b|palco|congress/);
  const hosp = tem(/hospita|santa casa|\bcontas?\b|centros? /), limite = tem(/\b(melhor|melhores|top|ranking|principa|influen|lider|referencia|quem mais fala|mais fala)/) && (gente || fala) && !hosp && !tem(/congress|evento/) ? "medico" as const : tem(/patrocin/) || (tem(/\b(devo|vale a pena|recomend|indica|melhor|investir)/) && tem(/congress|evento|simposio/)) ? "congresso" as const : undefined;
  let oque: Oque = tem(/\batas?\b/) ? "atas" : tem(/\bpreco|\bcusta|quanto sai/) ? "precos" : tem(/edita|licita|pregao|\bcompra/) ? "editais"
    : hosp && (fala || tem(/medico/)) ? "cruza" : hosp ? "hospitais" : tem(/\btemas?\b|assunto/) && !gente ? "aulas" : tem(/volume|\bsus\b|cresc|aument|queda|caiu|variac|mercado|quant[ao]s? (procediment|cirurgi|angioplast|artroplast)|procediment/) || (!gente && !fala && tem(/\b(faz|fazem|fez|realiza|realizam)\b/)) ? "volume"
    : limite === "congresso" || tem(/congress|evento|simposio|agenda|calendario|\bquando\b/) && !gente ? "congressos" : tem(/\baulas?\b|palestras?\b|\btemas?\b|assunto/) && !gente ? "aulas" : gente || fala ? "medicos" : "nada";
  // o que sobrou é nome de alguém ou de algum lugar
  const L = r.split(/[^a-z0-9ªº]+/).filter((w) => w.length > 1 && !GEN.has(w)), sobra = L.join(" ");
  let achados: string[] = [], cidade: string | undefined;
  if (L.length) {
    const inteiro = (l: string[]) => L.every((w) => l.some((x) => plano(x).split(/[^a-z0-9]+/).includes(w)));
    const cs = [...new Set(base.hospitais.map((h) => plano(h.city || "")).filter(Boolean))].filter((c) => ` ${plano(texto).replace(/[?!.,]/g, " ")} `.includes(` ${c} `)).sort((a, b) => b.length - a.length)[0];
    const pe = buscar(base.pessoas, sobra, (x) => [x.name, ...(x.aliases || [])]), ho = buscar(base.hospitais, sobra, (h) => `${h.name} ${h.city || ""}`), cg = buscar(base.congressos.filter((c) => c.status !== "descartado"), sobra, (c) => c.name);
    const nota = (l: any[], nomes: (x: any) => string[], teto: number) => (!l.length || l.length > teto ? 0 : l.some((x) => inteiro(nomes(x))) ? 2 : 1);
    const nP = nota(pe, (x) => [[x.name, ...(x.aliases || [])].join(" ")], 25), nH = nota(ho, (x) => [`${x.name} ${x.city || ""}`], 40), nC = nota(cg, (x) => [x.name], 60);
    if (cs && !hosp && !nP && ["hospitais", "volume", "editais", "cruza"].includes(oque) || (cs && (hosp || ["volume", "editais"].includes(oque)) && cs.split(" ").every((w) => L.includes(w)) && L.length === cs.split(" ").length)) { cidade = cs; if (oque === "volume" || oque === "nada") oque = "hospitais"; }
    else if (hosp && nH) { oque = "hospital"; achados = ho.map((h) => h.cnes); }
    else if (tem(/congress|simposio|encontro|jornada|\bquando\b/) && nC) { oque = "congresso"; achados = cg.map((c) => c.id); }
    else { const m = Math.max(nP, nH, nC); if (m && m === nP) { oque = "medico"; achados = pe.map((x) => x.id); } else if (m && m === nC) { oque = "congresso"; achados = cg.map((c) => c.id); } else if (m && (hosp || ["nada", "medicos", "volume"].includes(oque))) { oque = "hospital"; achados = ho.map((h) => h.cnes); } else if (!th.length && ["nada", "medicos"].includes(oque)) oque = "nada"; }
  }
  const linhas = th.filter((t) => t.fam).map((t) => t.fam!.id);
  let q: Pergunta = { oque, temas: th.map((t) => t.id), linha: linhas[0], ufs: [...new Set(ufs)], anos, mesa: tem(/moder|presid|coorden|\bmesas?\b/), proximo: vemAi || tem(/proxim|\bquando\b|agenda/), cidade, achados, limite, sobra };
  const so = oque === "nada" || (oque === "medicos" && !gente && !fala);
  // continuação: "e em Minas?", "e de carótidas?", "em 2026?"
  if (antes && antes.oque !== "nada" && !achados.length && (MUDA.test(texto) || (so && !q.temas.length && !!(q.ufs.length || q.anos.length || cidade))) && (q.ufs.length || q.temas.length || q.anos.length || cidade || oque !== "nada")) {
    q = { ...q, oque: so ? (["medico", "hospital", "congresso"].includes(antes.oque) ? (th.length ? "medicos" : "congressos") : antes.oque) : oque, temas: q.temas.length ? q.temas : antes.temas, linha: q.temas.length ? q.linha : antes.linha, ufs: q.ufs.length ? q.ufs : cidade ? [] : antes.ufs, anos: q.anos.length ? q.anos : antes.anos, mesa: q.mesa || antes.mesa, seguiu: true };
  } else if (so && (q.temas.length || q.ufs.length || q.anos.length) && !L.length) q.oque = q.temas.length ? "medicos" : "congressos"; // só "aorta" ou "Paraná": mostra quem fala, ou a agenda do lugar
  if (sobra && !achados.length && !cidade && !q.temas.length && !["volume", "hospitais", "editais", "precos", "atas", "congressos", "aulas"].includes(q.oque)) q.oque = "nada"; // sobrou nome que a base não conhece: não responde outra coisa
  // o que a pessoa pediu e a resposta escolhida não cruza: "cresceram" + "edital aberto" vira lista de editais, e a tela avisa que o crescimento ficou de fora
  const pede: [string, boolean][] = [["crescimento", tem(/cresc|aument|subi|ganh(ou|aram|ando)|queda|cai(u|ram)|perder/)], ["edital", tem(/edita|licita|pregao/)], ["preco", tem(/preco|custa|quanto sai/)], ["ata", tem(/atas?/)], ["congresso", tem(/congress|simposio|evento/) && !["congressos", "congresso"].includes(q.oque) && !fala]];
  const cobre: Record<string, string[]> = { volume: ["crescimento"], hospitais: ["crescimento"], aulas: ["crescimento"], editais: ["edital"], precos: ["preco"], atas: ["ata"], congressos: ["congresso"], congresso: ["congresso"] };
  const fora = q.oque === "nada" ? [] : pede.filter(([k, v]) => v && !(cobre[q.oque] || []).includes(k)).map(([k]) => k);
  if (fora.length) q.fora = fora;
  if (pede[0][1]) q.cresc = true;
  if (tem(/\b(qual|quais|que) estados?\b/) && !q.ufs.length) q.porEstado = true;
  return q;
}
