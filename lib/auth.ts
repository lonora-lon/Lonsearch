import { gwPublic } from "./gateway";

export const COOKIE = "ls_session";
const cache = new Map<string, number>();

export async function validSession(token?: string): Promise<boolean> {
  if (!token) return false;
  const hit = cache.get(token);
  if (hit && hit > Date.now()) return true;
  try {
    const r = await gwPublic({ action: "verify", token });
    if (r.ok) { cache.set(token, Date.now() + 10 * 60_000); return true; }
  } catch {}
  return false;
}
