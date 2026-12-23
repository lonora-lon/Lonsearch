/**
 * Abre na hora: a última leitura de cada área fica guardada neste navegador e é ela que aparece ao abrir; a leitura nova chega por trás e troca.
 * O que vale aqui:
 *  - cada pessoa só lê o que ela mesma guardou (entrou outra conta ou mudou o contrato: apaga tudo antes);
 *  - some ao sair, ao encerrar a sessão e sozinha em 3 dias;
 *  - navegador sem espaço ou em modo privado: segue sem guardar, nada quebra.
 */
const DB = "lonora", ST = "abertura", DE = "lonora.cofre.de", VIDA = 3 * 864e5, MAX = 6, V = "1";
type Reg<X> = { t: number; sig: string; v: X };
let base: Promise<IDBDatabase | null> | null = null, dono = "";
const abre = () => base || (base = new Promise((ok) => {
  try {
    const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(ST)) r.result.createObjectStore(ST); };
    r.onsuccess = () => ok(r.result); r.onerror = () => ok(null); r.onblocked = () => ok(null); setTimeout(() => ok(null), 1500);
  } catch { ok(null); }
}));
const faz = async <X,>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest | void): Promise<X | null> => {
  const d = await abre(); if (!d) return null;
  return new Promise((ok) => { try { const t = d.transaction(ST, modo), r = f(t.objectStore(ST)); t.oncomplete = () => ok((r ? r.result : null) as X); t.onerror = t.onabort = () => ok(null); } catch { ok(null); } });
};
/** quem está usando: chamado assim que a sessão é conferida, antes de qualquer leitura */
export async function donoDoCofre(id: string) {
  dono = `${V}|${id}`; let antes = ""; try { antes = localStorage.getItem(DE) || ""; localStorage.setItem(DE, dono); } catch {}
  if (antes !== dono) await faz("readwrite", (s) => s.clear());
}
export async function doCofre<X>(k: string): Promise<Reg<X> | null> {
  if (!dono) return null; const r = await faz<Reg<X>>("readonly", (s) => s.get(`${dono}|${k}`)); return r && Date.now() - r.t < VIDA ? r : null;
}
export async function noCofre<X>(k: string, sig: string, v: X) {
  if (!dono) return; await faz("readwrite", (s) => s.put({ t: Date.now(), sig, v }, `${dono}|${k}`));
  const d = await abre(); if (!d) return;
  // limpa o vencido e fica com as últimas aberturas
  try {
    const l: [IDBValidKey, number][] = [], t = d.transaction(ST, "readwrite"), s = t.objectStore(ST), c = s.openCursor();
    c.onsuccess = () => { const x = c.result; if (x) { l.push([x.key, (x.value as Reg<unknown>).t || 0]); x.continue(); } else l.sort((a, b) => b[1] - a[1]).forEach(([key, q], i) => { if (i >= MAX || Date.now() - q > VIDA) s.delete(key); }); };
  } catch {}
}
export async function esvaziaCofre() { dono = ""; try { localStorage.removeItem(DE); } catch {} await faz("readwrite", (s) => s.clear()); }

/** espera a internet voltar (se ela caiu) ou o tempo pedido, o que vier antes de tentar de novo */
export const respira = (ms: number) => new Promise<void>((ok) => {
  const fim = () => { clearTimeout(t); window.removeEventListener("online", fim); ok(); }, t = setTimeout(() => { if (navigator.onLine !== false) fim(); }, ms);
  window.addEventListener("online", fim);
});
