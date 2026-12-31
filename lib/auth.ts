import { GATEWAY } from "./gateway";

export const COOKIE = "ls_session";
/**
 * Porta de entrada (31/12/2026): a conferência do login não pode derrubar o site quando o banco está ocupado.
 *  · login conferido vale 10 minutos (antes 2): menos idas ao gateway;
 *  · a conferência tem prazo de 5 s; se o gateway não responder a tempo (banco ocupado, rede), a PÁGINA abre
 *    quando o token tem o formato certo e ainda está dentro da validade. A tela em si não tem dado nenhum:
 *    os dados só saem por /api/dados, que confere o login de verdade (whoIs) a cada pedido.
 *  · token recusado pelo gateway (assinatura errada, vencido, usuário desativado) continua sendo barrado na hora.
 */
const cache = new Map<string, number>();
const going = new Map<string, Promise<boolean | null>>();
const VALE = 10 * 60_000, PRAZO = 5_000;

/** validade escrita dentro do token (sem conferir a assinatura): só para decidir se a página pode abrir enquanto o gateway não responde */
export function validadeDoToken(token: string): number | null {
  const [body, sig] = token.split(".");
  if (!body || !sig || sig.length < 20) return null;
  try {
    const p = JSON.parse(atob(body.replace(/-/g, "+").replace(/_/g, "/")));
    return typeof p?.e === "number" ? p.e : null;
  } catch { return null; }
}

/** `tolerante` = pedido de página (sem dado): abre se o gateway não responder a tempo. Pedido de /api é sempre estrito. */
export async function validSession(token?: string, tolerante = false): Promise<boolean> {
  if (!token) return false;
  const hit = cache.get(token);
  if (hit && hit > Date.now()) return true;
  // uma tela abre com vários pedidos juntos: todos esperam a mesma conferência
  let p = going.get(token);
  if (!p) { p = check(token).finally(() => going.delete(token)); going.set(token, p); }
  const r = await p;
  if (r === true) return true;
  if (r === false) return false;
  // r === null: o gateway não respondeu a tempo
  if (!tolerante) return false;
  const e = validadeDoToken(token);
  return e != null && e > Date.now();
}
/** true = válido · false = recusado pelo gateway · null = não deu para conferir (sem resposta a tempo) */
async function check(token: string): Promise<boolean | null> {
  const c = new AbortController(), t = setTimeout(() => c.abort(), PRAZO);
  try {
    const r = await fetch(GATEWAY, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ action: "verify", token }), cache: "no-store", signal: c.signal });
    if (r.status >= 500) return null;
    const j: any = await r.json().catch(() => null);
    if (!j) return null;
    if (j.ok) { cache.set(token, Date.now() + VALE); if (cache.size > 5000) cache.clear(); return true; }
    return false;
  } catch { return null; } finally { clearTimeout(t); }
}
