import { norm } from "./text";

export const UF: Record<string, { name: string; region: string }> = {
  AC: { name: "Acre", region: "Norte" }, AL: { name: "Alagoas", region: "Nordeste" }, AP: { name: "Amapá", region: "Norte" },
  AM: { name: "Amazonas", region: "Norte" }, BA: { name: "Bahia", region: "Nordeste" }, CE: { name: "Ceará", region: "Nordeste" },
  DF: { name: "Distrito Federal", region: "Centro-Oeste" }, ES: { name: "Espírito Santo", region: "Sudeste" }, GO: { name: "Goiás", region: "Centro-Oeste" },
  MA: { name: "Maranhão", region: "Nordeste" }, MT: { name: "Mato Grosso", region: "Centro-Oeste" }, MS: { name: "Mato Grosso do Sul", region: "Centro-Oeste" },
  MG: { name: "Minas Gerais", region: "Sudeste" }, PA: { name: "Pará", region: "Norte" }, PB: { name: "Paraíba", region: "Nordeste" },
  PR: { name: "Paraná", region: "Sul" }, PE: { name: "Pernambuco", region: "Nordeste" }, PI: { name: "Piauí", region: "Nordeste" },
  RJ: { name: "Rio de Janeiro", region: "Sudeste" }, RN: { name: "Rio Grande do Norte", region: "Nordeste" }, RS: { name: "Rio Grande do Sul", region: "Sul" },
  RO: { name: "Rondônia", region: "Norte" }, RR: { name: "Roraima", region: "Norte" }, SC: { name: "Santa Catarina", region: "Sul" },
  SP: { name: "São Paulo", region: "Sudeste" }, SE: { name: "Sergipe", region: "Nordeste" }, TO: { name: "Tocantins", region: "Norte" },
};

const CITIES: [string, string][] = [
  ["sao paulo", "SP"], ["campinas", "SP"], ["santos", "SP"], ["ribeirao preto", "SP"], ["sao jose do rio preto", "SP"], ["sorocaba", "SP"], ["guaruja", "SP"], ["campos do jordao", "SP"], ["atibaia", "SP"],
  ["rio de janeiro", "RJ"], ["niteroi", "RJ"], ["buzios", "RJ"], ["angra dos reis", "RJ"], ["petropolis", "RJ"],
  ["belo horizonte", "MG"], ["uberlandia", "MG"], ["juiz de fora", "MG"], ["ouro preto", "MG"], ["tiradentes", "MG"],
  ["vitoria", "ES"], ["vila velha", "ES"],
  ["curitiba", "PR"], ["foz do iguacu", "PR"], ["londrina", "PR"], ["maringa", "PR"],
  ["florianopolis", "SC"], ["balneario camboriu", "SC"], ["joinville", "SC"], ["blumenau", "SC"],
  ["porto alegre", "RS"], ["gramado", "RS"], ["bento goncalves", "RS"], ["caxias do sul", "RS"], ["canela", "RS"],
  ["brasilia", "DF"], ["goiania", "GO"], ["cuiaba", "MT"], ["campo grande", "MS"],
  ["salvador", "BA"], ["recife", "PE"], ["porto de galinhas", "PE"], ["fortaleza", "CE"], ["natal", "RN"], ["joao pessoa", "PB"],
  ["maceio", "AL"], ["aracaju", "SE"], ["teresina", "PI"], ["sao luis", "MA"], ["belem", "PA"], ["manaus", "AM"],
  ["palmas", "TO"], ["porto velho", "RO"], ["rio branco", "AC"], ["macapa", "AP"], ["boa vista", "RR"],
];

const INTL: [RegExp, string, string][] = [
  [/\bnew york|nova york|\bnyc\b/, "Nova York", "EUA"], [/\bmiami\b/, "Miami", "EUA"], [/\bboston\b/, "Boston", "EUA"],
  [/\bchicago\b/, "Chicago", "EUA"], [/\bwashington\b/, "Washington", "EUA"], [/\bnational harbor\b/, "National Harbor", "EUA"],
  [/\bphoenix\b/, "Phoenix", "EUA"], [/\bnew orleans\b/, "New Orleans", "EUA"], [/\blas vegas\b/, "Las Vegas", "EUA"], [/\bsan diego\b/, "San Diego", "EUA"], [/\bsan francisco\b/, "San Francisco", "EUA"], [/\borlando\b/, "Orlando", "EUA"],
  [/\bleipzig\b/, "Leipzig", "Alemanha"], [/\bberlin|berlim\b/, "Berlim", "Alemanha"], [/\bmunich|munique|munchen\b/, "Munique", "Alemanha"], [/\bhamburg/, "Hamburgo", "Alemanha"],
  [/\blondon|londres\b/, "Londres", "Reino Unido"], [/\bparis\b/, "Paris", "França"], [/\blyon\b/, "Lyon", "França"],
  [/\bmadrid\b/, "Madri", "Espanha"], [/\bbarcelona\b/, "Barcelona", "Espanha"], [/\bvalencia\b/, "Valência", "Espanha"],
  [/\blisboa|lisbon\b/, "Lisboa", "Portugal"], [/\bporto, portugal|\bporto \(portugal/, "Porto", "Portugal"],
  [/\broma|rome\b/, "Roma", "Itália"], [/\bmilao|milan|milano\b/, "Milão", "Itália"], [/\bbologna|bolonha\b/, "Bolonha", "Itália"],
  [/\bvienna|viena\b/, "Viena", "Áustria"], [/\bamsterdam|amsterda\b/, "Amsterdã", "Holanda"], [/\bcopenhag/, "Copenhague", "Dinamarca"],
  [/\bbuenos aires\b/, "Buenos Aires", "Argentina"], [/\bsantiago,? chile|santiago de chile/, "Santiago", "Chile"],
  [/\bmontevideo|montevideu\b/, "Montevidéu", "Uruguai"], [/\blima,? peru/, "Lima", "Peru"], [/\bbogota\b/, "Bogotá", "Colômbia"],
  [/\bcartagena\b/, "Cartagena", "Colômbia"], [/\bcidade do mexico|mexico city|cancun\b/, "Cidade do México", "México"],
  [/\bdubai\b/, "Dubai", "Emirados Árabes"], [/\btokyo|toquio\b/, "Tóquio", "Japão"], [/\bsingapore|singapura\b/, "Singapura", "Singapura"],
];

export type Geo = { city?: string; state?: string; country?: string; region?: string };

export function regionOf(state?: string | null, country?: string | null): string | undefined {
  if (country && !/^bra[sz]il$/i.test(country.trim())) return "Internacional";
  if (state && UF[state.toUpperCase()]) return UF[state.toUpperCase()].region;
  return undefined;
}

export function ufFromName(s?: string | null): string | undefined {
  if (!s) return;
  const t = norm(s).trim();
  if (t.length === 2 && UF[t.toUpperCase()]) return t.toUpperCase();
  for (const [k, v] of Object.entries(UF)) if (norm(v.name) === t) return k;
}

export function cityTitle(c: string): string {
  const small = new Set(["de", "da", "do", "das", "dos"]);
  return c.split(" ").map((w, i) => (i > 0 && small.has(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))).join(" ");
}

const ACCENT_CITY: Record<string, string> = {
  "sao paulo": "São Paulo", "ribeirao preto": "Ribeirão Preto", "sao jose do rio preto": "São José do Rio Preto", "guaruja": "Guarujá",
  "campos do jordao": "Campos do Jordão", "niteroi": "Niterói", "buzios": "Búzios", "petropolis": "Petrópolis", "vitoria": "Vitória",
  "foz do iguacu": "Foz do Iguaçu", "maringa": "Maringá", "florianopolis": "Florianópolis", "balneario camboriu": "Balneário Camboriú",
  "bento goncalves": "Bento Gonçalves", "brasilia": "Brasília", "goiania": "Goiânia", "cuiaba": "Cuiabá", "joao pessoa": "João Pessoa",
  "maceio": "Maceió", "sao luis": "São Luís", "belem": "Belém", "macapa": "Macapá", "uberlandia": "Uberlândia",
};

export function detectGeo(text: string): Geo {
  const t = norm(text);
  for (const [re, city, country] of INTL) if (re.test(t)) return { city, country, region: "Internacional" };
  // "Cidade - UF" / "Cidade/UF" / "Cidade (UF)"
  const m = text.match(/([A-ZÀ-Ú][A-Za-zÀ-ú.' ]{2,40}?)\s*(?:[-–\/,]|\()\s*(AC|AL|AP|AM|BA|CE|DF|ES|GO|MA|MT|MS|MG|PA|PB|PR|PE|PI|RJ|RN|RS|RO|RR|SC|SP|SE|TO)\b\)?/);
  for (const [c, uf] of CITIES) {
    if (new RegExp(`\\b${c}\\b`).test(t)) {
      return { city: ACCENT_CITY[c] ?? cityTitle(c), state: uf, country: "Brasil", region: UF[uf].region };
    }
  }
  if (m) {
    const uf = m[2];
    return { city: m[1].trim(), state: uf, country: "Brasil", region: UF[uf].region };
  }
  return {};
}

/** Cidade vinda de agenda pública: às vezes chega o nome do hotel, do congresso, "Evento online" ou tudo em maiúsculas.
 *  Só fica o que é mesmo cidade e que não contradiz o estado; na dúvida, fica vazia (a tela diz "local a confirmar"). */
export function cleanCity(city?: string | null, state?: string | null, context = ""): string | null {
  let c = (city || "").trim().replace(/\s+/g, " ");
  if (!c) return null;
  const known = CITIES.find(([k]) => k === norm(c));
  if (known && state && known[1] !== state) return detectGeo(context).state === state ? detectGeo(context).city || null : null;
  if (known) return ACCENT_CITY[known[0]] ?? cityTitle(known[0]);
  if (state === "GO" && norm(c) === "goiana") return "Goiânia";
  const cid = c.match(/cidade de ([A-ZÀ-Ú][A-Za-zÀ-ú' ]+?)(?:\s+e\s|,|$)/i)?.[1];
  if (cid) c = cid.trim();
  else if (/\d|online|on-line|virtual|evento|centro de|hotel|congresso|simp[oó]sio|jornada|encontro|cardiolog|urolog|oncolog|audit[oó]rio|convenç|hospital|universidade/i.test(c)) {
    const g = detectGeo(c); return g.city && (!state || g.state === state) && !/centro|hotel|congresso|audit/i.test(g.city) ? g.city : null;
  }
  if (c === c.toUpperCase()) c = c.length <= 3 ? "" : cityTitle(c.toLowerCase());
  return c || null;
}
