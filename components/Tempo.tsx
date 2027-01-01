/** A cor do tempo, em um lugar só (pedido do Thiago): frase que diz que a programação é da edição passada = laranja;
 *  frase que diz que é da programação atual = verde piscina. "Ainda não saiu" fica neutro: não é número de edição nenhuma.
 *  Passe o texto por <Tm> e a frase ganha a cor sozinha, no claro e no escuro (tokens --passada e --atual, em app/folha.css). */
import { Children, Fragment, cloneElement, isValidElement, type ReactElement, type ReactNode } from "react";

const RE = new RegExp([
  "(?<p>(?:n[úu]meros da |equipes da |medido na |hist[óo]rico da |[nd]?a )?edi[çc](?:ão|ões) (?:passada(?:,? (?:de )?\\d{4})?|anterior|de (?<y>\\d{4}))(?:, já realizada)?",
  "|programa[çc]ão de (?<z>\\d{4})(?! ainda))",
  "|(?<c>(?:n[úu]meros da |medido na |[nd]?a )?programa[çc]ão desta edi[çc]ão(?: publicada| já saiu)?(?! (?:não|ainda))",
  "|na programa[çc]ão (?:já )?publicada|(?:da |a )?programa[çc]ão (?:nova|atual) lida|programa[çc]ão lida, aula por aula)",
].join(""), "gi");

export function corDoTempo(s: string): ReactNode {
  const o: ReactNode[] = [], ano = new Date().getFullYear(); let i = 0;
  for (const m of s.matchAll(RE)) {
    const g = m.groups!, y = g.y || g.z; if (y && +y >= ano) continue; // edição deste ano ou futura não é passado pelo ano: só "passada/anterior" escrito pinta de laranja (1/1/2027: "programação de 2027" de congresso de março saía laranja)
    // não pinta pedaço de palavra ("para" + "a edição")
    let a = m.index!; const ini = m[0]; if (a > 0 && /[A-Za-zÀ-ÿ]/.test(s[a - 1])) { const k = ini.search(/\s/) + 1; a += k; }
    if (a > i) o.push(s.slice(i, a));
    const f = m.index! + ini.length; o.push(<span key={a} className={g.p ? "tx-past" : "tx-cur"}>{s.slice(a, f)}</span>); i = f;
  }
  if (!o.length) return s;
  if (i < s.length) o.push(s.slice(i));
  return <>{o}</>;
}
const pinta = (n: ReactNode): ReactNode => {
  if (typeof n === "string") return corDoTempo(n);
  if (Array.isArray(n)) {
    // "edição passada, " + {ano} chega em dois pedaços: junta antes de ler
    const j: ReactNode[] = []; for (const x of n) { const p = j[j.length - 1]; if ((typeof x === "string" || typeof x === "number") && (typeof p === "string" || typeof p === "number")) j[j.length - 1] = `${p}${x}`; else if (x != null && typeof x !== "boolean") j.push(x); }
    return Children.toArray(j.map(pinta));
  }
  if (isValidElement(n)) {
    const e = n as ReactElement<any>, c = String(e.props.className || "");
    if ((typeof e.type === "string" || e.type === Fragment) && e.props.children != null && !/tx-(past|cur|none)/.test(c)) return cloneElement(e, undefined, pinta(e.props.children));
  }
  return n;
};
export function Tm({ children }: { children?: ReactNode }) { return <>{pinta(children)}</>; }
