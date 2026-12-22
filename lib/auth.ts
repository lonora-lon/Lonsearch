import { gwPublic } from "./gateway";

export const COOKIE = "ls_session";
const cache = new Map<string, number>();

const going = new Map<string, Promise<boolean>>();
export async function validSession(token?: string): Promise<boolean> {
  if (!token) return false;
  const hit = cache.get(token);
  if (hit && hit > Date.now()) return true;
  // uma tela abre com vários pedidos juntos: todos esperam a mesma conferência (antes, cada um ia ao banco)
  const g = going.get(token); if (g) return g;
  const p = check(token).finally(() => going.delete(token)); going.set(token, p); return p;
}
async function check(token: string): Promise<boolean> {
  try {
    const r = await gwPublic({ action: "verify", token });
    if (r.ok) { cache.set(token, Date.now() + 2 * 60_000); return true; }
  } catch {}
  return false;
}
