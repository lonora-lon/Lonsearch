/**
 * Abre na hora: a última leitura de cada área fica guardada neste navegador e é ela que aparece ao abrir; a leitura nova chega por trás e troca.
 * O que vale aqui:
 *  - cada pessoa só lê o que ela mesma guardou (entrou outra conta ou mudou o contrato: apaga tudo antes);
 *  - some ao sair, ao encerrar a sessão e sozinha em 3 dias;
 *  - navegador sem espaço ou em modo privado: segue sem guardar, nada quebra.
 */
const DB = "lonora", ST = "abertura", DE = "lonora.cofre.de", VIDA = 3 * 864e5, MAX = 6, V = "2";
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
  if (antes !== dono) { try { localStorage.removeItem("lonora.cofre.t"); } catch {} await faz("readwrite", (s) => s.clear()); }
}
export async function doCofre<X>(k: string): Promise<Reg<X> | null> {
  if (!dono) return null; const r = await faz<Reg<X>>("readonly", (s) => s.get(`${dono}|${k}`)); return r && Date.now() - r.t < VIDA ? r : null;
}
/** guarda depois que a tela já desenhou (copiar megabytes trava o navegador no meio da abertura) e limpa pelo índice leve,
 *  sem abrir cada registro guardado (31/12/2026: a limpeza lia todas as leituras antigas inteiras só para ver a data) */
const TEMPOS = "lonora.cofre.t";
const ocioso = (f: () => void) => { const w = globalThis as any; if (w.requestIdleCallback) w.requestIdleCallback(f, { timeout: 4000 }); else setTimeout(f, 1200); };
export function noCofre<X>(k: string, sig: string, v: X) {
  if (!dono) return Promise.resolve();
  return new Promise<void>((fim) => ocioso(async () => {
    const chave = `${dono}|${k}`; await faz("readwrite", (s) => s.put({ t: Date.now(), sig, v }, chave));
    try {
      const m: Record<string, number> = JSON.parse(localStorage.getItem(TEMPOS) || "{}"); m[chave] = Date.now();
      const l = Object.entries(m).sort((a, b) => b[1] - a[1]), fora = l.filter(([, q], i) => i >= MAX || Date.now() - q > VIDA).map(([x]) => x);
      for (const x of fora) delete m[x]; localStorage.setItem(TEMPOS, JSON.stringify(m));
      if (fora.length) await faz("readwrite", (s) => { for (const x of fora) s.delete(x); });
    } catch {}
    fim();
  }));
}
export async function esvaziaCofre() { dono = ""; try { localStorage.removeItem(DE); localStorage.removeItem(TEMPOS); } catch {} await faz("readwrite", (s) => s.clear()); }

/** espera a internet voltar (se ela caiu) ou o tempo pedido, o que vier antes de tentar de novo */
export const respira = (ms: number) => new Promise<void>((ok) => {
  const fim = () => { clearTimeout(t); window.removeEventListener("online", fim); ok(); }, t = setTimeout(() => { if (navigator.onLine !== false) fim(); }, ms);
  window.addEventListener("online", fim);
});
