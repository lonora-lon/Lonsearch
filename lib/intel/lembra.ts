/**
 * Conta pesada que várias telas pedem com as mesmas bases: a primeira tela calcula, as outras recebem pronta.
 * Vale só enquanto as bases são as mesmas (mesmo objeto); chegou leitura nova, calcula de novo. Guarda as 4 últimas
 * de cada conta (uma tela que pede com outro recorte não apaga a das outras). (31/12/2026: trocar de página refazia tudo)
 */
const MEM = new Map<string, { k: unknown[]; v: unknown }[]>();
export function lembra<X>(nome: string, k: unknown[], f: () => X): X {
  const l = MEM.get(nome) || [];
  const i = l.findIndex((o) => o.k.length === k.length && o.k.every((x, j) => x === k[j]));
  if (i >= 0) { const o = l[i]; if (i) { l.splice(i, 1); l.unshift(o); } return o.v as X; }
  const v = f(); l.unshift({ k, v }); if (l.length > 4) l.length = 4; MEM.set(nome, l); return v;
}
