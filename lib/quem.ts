import { gwPublic } from "@/lib/gateway";
import { empresa } from "@/lib/empresa";
import { FAMILY_IDS } from "@/lib/intel/escopo";

/** Quem está pedindo e o que a empresa contratou: áreas, e as linhas quando o contrato limita (1 min em memória). */
export type Quem = { role: string; areas: string[]; fams: string[] | null };
const quem = new Map<string, { t: number; p: Promise<Quem | null> }>();
export function whoIs(token: string) {
  const h = quem.get(token); if (h && Date.now() - h.t < 60_000) return h.p;
  const p = Promise.all([gwPublic({ action: "me", token }), empresa({ action: "plan_get", token })]).then(([r, e]) => {
    if (!r.role) return null;
    if (r.role !== "dono" && e.httpStatus !== 200) return null; // sem saber o contrato, não entrega: a tela tenta de novo
    return { role: r.role as string, areas: (r.org?.areas as string[]) || [], fams: e.plan?.families?.length ? (e.plan.families as string[]) : null };
  }).catch(() => null);
  if (quem.size > 2000) quem.clear();
  quem.set(token, { t: Date.now(), p }); p.then((v) => { if (!v) quem.delete(token); });
  return p;
}
/** linhas que a empresa pode ver numa área */
export const linhasDe = (q: Quem, area: string) => (FAMILY_IDS[area] || []).filter((f) => !q.fams || q.fams.includes(f));
export const linhas = (q: Quem) => q.areas.flatMap((a) => linhasDe(q, a));
