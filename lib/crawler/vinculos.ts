// O vínculo médico ↔ hospital acompanha a ficha: unida a outra, muda junto; retirada, o vínculo sai.
// Em 27/12/2026, 80 fichas já retiradas ainda estavam ligadas a hospitais. Ninguém é apagado do cadastro de hospitais: só a ligação.
import { readAll } from "../supa";
import { gw, type Op } from "../gateway";

export async function acertaVinculos(): Promise<number> {
  const P = new Map((await readAll<any>("ls_people", "id,merged_into")).map((p) => [p.id, p])), S = await readAll<any>("lo_staff", "*", (q: any) => q.not("person_id", "is", null));
  if (P.size < 1000) return 0; // leitura incompleta não mexe em nada
  const viva = (id: string) => { let p = P.get(id), n = 0; while (p?.merged_into && n++ < 9) p = P.get(p.merged_into); return p && !p.merged_into ? p.id : null; };
  const troca = S.map((s) => ({ s, v: viva(s.person_id) })).filter((x) => x.v !== x.s.person_id).map(({ s, v }) => ({ ...s, person_id: v, match: v ? s.match : null }));
  for (let i = 0; i < troca.length; i += 300) { const [r] = await gw([{ action: "upsert", table: "lo_staff", onConflict: "cnes,pkey,cbo", payload: troca.slice(i, i + 300) } as Op]); if ((r as any)?.error) throw new Error((r as any).error); }
  return troca.length;
}
