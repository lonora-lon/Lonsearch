export async function sessionToken(): Promise<string> {
  const data = new TextEncoder().encode(`${process.env.APP_PASSWORD || ""}::${process.env.LS_SECRET || ""}::lonsearch`);
  const buf = await crypto.subtle.digest("SHA-256", data);
  return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
}
export const COOKIE = "ls_session";
