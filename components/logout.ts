import { esvaziaCofre } from "@/lib/cofre";
/** Encerra a sessão e volta para a apresentação pública (/conheca). */
export async function logout() {
  await esvaziaCofre();
  try { await fetch("/api/logout", { method: "POST" }); } catch {}
  location.href = "/conheca";
}
