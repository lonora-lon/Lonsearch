import { cookies } from "next/headers";
import { COOKIE } from "./auth";
import { gwPublic } from "./gateway";

/** Repassa ao gateway com o token da sessão (cookie httpOnly). O gateway decide papel e empresa pelo token. */
export async function gwSession(body: Record<string, any>) {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return { status: 401, error: "unauthorized" };
  return gwPublic({ ...body, token });
}
