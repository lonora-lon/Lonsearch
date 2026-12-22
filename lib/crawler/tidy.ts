/** Texto dos registros do robô: singular certo e nada de "0 novos · 0 confirmados" (o que não aconteceu não vira notícia). */
const SING: Record<string, string> = { congressos: "congresso", "programações": "programação", sinais: "sinal", "médicos": "médico", pistas: "pista", "domínios": "domínio", links: "link", patrocinadores: "patrocinador", "requisições": "requisição", eventos: "evento", fontes: "fonte", "participações": "participação", "páginas": "página", novos: "novo", revistos: "revisto", atividades: "atividade" };
export function tidyLog(msg: string): string {
  let s = msg.replace(/(^|[^\d.,/])1 ([a-zà-ú]+)/gi, (m, p, w) => (SING[w.toLowerCase()] ? `${p}1 ${SING[w.toLowerCase()]}` : m)).replace(/arquivo\(s\)/g, "arquivo").replace(/(\d)\.(\d)s\b/, "$1,$2 s");
  s = s.replace(/→ 0 (\S+)( no Brasil)?/g, "→ nada novo$2").replace(/\(0 [^·)]+ · /g, "("); // "0 eventos" vira o que aconteceu: nada novo
  const m = s.match(/^((?:[^:·]{2,28}: )?)([\s\S]*)$/)!;
  const all = m[2].split(" · "), keep = all.filter((x) => !/^0 /.test(x.trim()));
  if (keep.length === all.length) return s;
  return keep.length ? m[1] + keep.join(" · ") : m[1] ? `${m[1]}sem novidade` : "Conferido, sem novidade";
}
