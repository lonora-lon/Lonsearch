import { esvaziaCofre } from "@/lib/cofre";
/** Encerra a sessão e volta para a apresentação pública (/conheca). */
export async function logout() {
  await esvaziaCofre();
  try { localStorage.removeItem("lonora.prefs.ultimo"); } catch {} // a próxima pessoa neste navegador não herda a faixa de quem saiu
  try { await fetch("/api/logout", { method: "POST" }); } catch {}
  location.href = "/conheca";
}
