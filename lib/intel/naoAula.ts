/**
 * Linha da programação que não é aula: cerimônia, intervalo, rótulo ("Debatedores", "MODERADOR(A) - …"), número de pôster ou cidade.
 * Só vale quando o TÍTULO INTEIRO é isso: "Abertura – situação do câncer de bexiga" continua sendo aula. Nada sai do banco; só não conta como aula.
 * Título vazio NÃO entra aqui: há fonte que publica só o horário e a sessão, e a pessoa falou de verdade.
 */
const RE = [
  /^temas? livres?\b(?!\s*correlato).{0,90}$/i, /^apresenta[çc][ãa]o (dos|de) (\d+ )?(melhores )?(temas livres|trabalhos|p[ôo]ster|e-?p[ôo]ster).*$/i, /^(e-?p[ôo]steres?|trabalhos cient[íi]ficos)\b.{0,60}$/i,
  /^assembl[ée]ia\b.{0,60}$/i, /^confraterniza[çc][ãa]o\b.*$/i, /^(banca|avaliadores|participantes|jurados)\b[^?]{0,140}$/i, /^debate q&a$/i, /^intervalo\b.*$/i, /^[^\p{L}\d]+$/u, /^simp[óo]sio$/i,
  /^(pocket )?show\b.*$/i, /^coquetel\b.{0,40}$/i, /^happy hour\b.{0,40}$/i, /^batalha\b.{0,20}\bligas?\b/i,
  /^(premia[çc][ãa]o|homenage(m|ns))\b.{0,40}$/i,
  /^(discuss[ãa]o|debate|debatedor(es)?|palestrantes?|convidad[oa]s?|topic|curso|intervalo|coffee[- ]?break|almo[çc]o|coquetel|confraterniza[çc][ãa]o|credenciamento)( [ivx]{1,3})?\s*[:.]?$/i,
  /^(moderador|coordenador|debatedor)(es|a|as|\(a\))?\s*[:\-–—]/i, /^(moderador|coordenador)(es|a|as)?$/i,
  /^abertura(\s*(oficial|solene|do evento|do congresso|e apresenta[çc][ãa]o|apresenta[çc][ãa]o)|\s*[/&e]+\s*boas[- ]vindas.*)?\s*\.?$/i, /^solenidade de abertura(\s*\/.*)?$/i, /^boas[- ]vindas$/i, /^(abertura opening|welcome( and opening)?|opening( ceremony)?|boas[- ]vindas e abertura.*)$/i,
  /^encerramento\b/i, /^perguntas(\s*(e|&)\s*respostas.*|\s+da plateia)?$/i, /^visita aos (estandes|expositores)$/i, /^entrega d[oae]s? pr[êe]mios?\b.{0,20}$/i,
  /^(\d+\s*[º°ªoa]\.?\s*)?(vice[- ]?)?(president[ea]|diretora?|secret[áa]ri[oa]|tesoureir[oa])\s*(-?\s*geral\s+)?(d[aoe]s?|regional|nacional|cient[íi]fic[oa]|executiv[oa]|do)\s.{2,110}$/i, /^apresenta[çc][ãa]o d[oa] (curso|comiss[ãa]o|programa[çc][ãa]o|evento)$/i, /^boas[- ]vindas( e apresenta[çc][ãa]o.{0,40})?$/i,
  /^presidente d[oa] svs\b.*$/i, /^(special guest|expert \d{1,2})$/i, /^s[íi]ntese da (manh[ãa]|tarde)\b.{0,30}$/i, /^simp[óo]sio patrocinado$/i, /^reuni[ãa]o d[oa]s ex-residentes\b.{0,40}$/i,
  /^\d{1,3}$/, /^[A-ZÀ-Ý][a-zà-ý]+( [A-Za-zÀ-ý]+){0,3}, (AC|AL|AM|AP|BA|CE|DF|ES|GO|MA|MG|MS|MT|PA|PB|PE|PI|PR|RJ|RN|RO|RR|RS|SC|SE|SP|TO)$/,
];
const memo = new Map<string, boolean>();
export function naoAula(t?: string | null): boolean {
  const s = (t || "").trim(); let v = memo.get(s);
  if (v === undefined) { v = !!s && RE.some((r) => r.test(s)); memo.set(s, v); }
  return v;
}
