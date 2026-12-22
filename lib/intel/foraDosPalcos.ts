/**
 * Pesquisador não localizado nos palcos: assina 2+ publicações da linha, com instituição brasileira, e o nome não aparece em nenhuma
 * programação lida (nem com outra grafia). Na dúvida (homônimo, nome abreviado, dois registros de autor) fica FORA da lista.
 * "Não localizado" descreve a base lida; nunca quer dizer que a pessoa não palestra.
 */
export type Pesq = { nome: string; inst: string[]; n: number; ultimo: number; obras: { t: string; y: number | null; u: string | null }[]; cnes: { esp: string; onde: string[] } | null };
export type Fora = { lista: Pesq[]; autores: number; palco: number; duvida: number; base: number };
/** nomes genéricos em inglês que o OpenAlex às vezes liga ao Brasil por engano (há centros homônimos no exterior) */
const GENERICA = /^(Cardiovascular Research (Center|Institute)|Heart (Center|Institute)|Clinical Research (Center|Institute)|Vascular (Center|Institute)|Research (Center|Institute)|Medical (Center|University)|University Hospital|General Hospital)$/i;
const SOLTA = new Set(["DE", "DA", "DO", "DAS", "DOS", "E", "DEL", "DI", "VON", "VAN"]), FIM = new Set(["JUNIOR", "JR", "FILHO", "NETO", "SOBRINHO"]);
export const normNome = (s: string) => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toUpperCase().replace(/[^A-Z]+/g, " ").trim();
const partes = (s: string) => normNome(s).split(" ").filter((w) => w && !SOLTA.has(w));
const base = (p: string[]) => p.filter((w, i) => !(FIM.has(w) && i === p.length - 1));
/** todos os pedaços de a aparecem em b, na ordem ("Julio Peclat" ⊂ "Julio Cesar Peclat de Oliveira") */
const dentro = (a: string[], b: string[]) => { let i = 0; for (const w of b) if (w === a[i]) i++; return i === a.length; };
export async function foraDosPalcos(works: any[], people: { name: string; aliases?: string[] | null; opt_out?: boolean }[], cnes: (nomes: string[]) => Promise<{ nome: string; pessoas: number; cbo: string; onde: string[] | null }[]>): Promise<Fora> {
  const idx = new Map<string, string[][]>();
  // quem pediu para sair (opt_out) também entra no índice: assim nunca reaparece por aqui
  for (const p of people) for (const n of [p.name, ...(p.aliases || [])]) { const t = base(partes(n)); if (t.length >= 2) idx.set(t[0], [...(idx.get(t[0]) || []), t]); }
  const by = new Map<string, { nome: string; ids: Set<string>; inst: Map<string, number>; orcid: Set<string>; obras: Map<string, { t: string; y: number | null; u: string | null }> }>();
  for (const w of works) for (const a of w.authors || []) {
    if (!a?.br || !a.name) continue; const k = normNome(a.name); if (!k) continue;
    // só a instituição brasileira do trabalho; autor marcado no Brasil mas só com instituição de fora fica como dúvida
    const br = new Set((w.institutions || []).map((i: any) => i?.name).filter((n: string) => n && !GENERICA.test(n))), inst = (a.inst || []).filter((i: string) => br.has(i)); if ((a.inst || []).length && !inst.length) continue;
    const o = by.get(k) || { nome: a.name, ids: new Set<string>(), inst: new Map(), orcid: new Set<string>(), obras: new Map() };
    const wid = String(w.id).split(":").pop()!; o.ids.add(wid); if (a.orcid) o.orcid.add(a.orcid); for (const i of inst) o.inst.set(i, (o.inst.get(i) || 0) + 1);
    o.obras.set(wid, { t: w.title || "", y: w.year ?? null, u: /^https?:\/\//.test(w.url || "") ? w.url : null }); by.set(k, o);
  }
  let palco = 0, duvida = 0; const ok: [string, NonNullable<ReturnType<typeof by.get>>][] = [];
  const cand = [...by].filter(([, o]) => o.ids.size >= 2);
  for (const [k, o] of cand) {
    const t = base(partes(o.nome));
    if (t.length < 2 || t.some((w) => w.length < 2) || o.orcid.size > 1) { duvida++; continue; }
    const l = idx.get(t[0]) || [];
    if (l.some((s) => dentro(s, t) || dentro(t, s))) { palco++; continue; }
    if (l.some((s) => s[s.length - 1] === t[t.length - 1])) { duvida++; continue; } // mesmo primeiro e último nome, meio diferente
    ok.push([k, o]);
  }
  // a mesma pessoa com nome curto e nome completo, na mesma instituição, vira uma só (fica o nome completo)
  ok.sort((a, b) => partes(b[1].nome).length - partes(a[1].nome).length || a[0].localeCompare(b[0]));
  for (let i = ok.length - 1; i > 0; i--) {
    const c = ok[i][1], pc = base(partes(c.nome)), par = ok.slice(0, i).filter(([, o]) => { const po = base(partes(o.nome)); return po[0] === pc[0] && po[po.length - 1] === pc[pc.length - 1] && dentro(pc, po) && [...c.inst.keys()].some((x) => o.inst.has(x)); });
    if (par.length !== 1) continue;
    const o = par[0][1]; for (const x of c.ids) o.ids.add(x); for (const [x, y] of c.obras) o.obras.set(x, y); for (const [x, n] of c.inst) o.inst.set(x, (o.inst.get(x) || 0) + n); ok.splice(i, 1);
  }
  const reg = new Map<string, { pessoas: number; cbo: string; onde: string[] | null }>();
  for (let i = 0; i < ok.length; i += 400) for (const r of await cnes(ok.slice(i, i + 400).map(([k]) => k))) reg.set(r.nome, r);
  const lista = ok.map(([k, o]) => {
    const r = reg.get(k), obras = [...o.obras.values()].sort((a, b) => (b.y || 0) - (a.y || 0) || a.t.localeCompare(b.t));
    return { nome: o.nome, inst: [...o.inst].sort((a, b) => b[1] - a[1]).slice(0, 2).map(([i]) => i), n: o.ids.size, ultimo: Math.max(0, ...obras.map((x) => x.y || 0)), obras: obras.slice(0, 5), cnes: r && r.pessoas === 1 ? { esp: r.cbo, onde: (r.onde || []).slice(0, 3) } : null };
  }).sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  return { lista, autores: cand.length, palco, duvida, base: works.length };
}
