/**
 * Modo prévia (SÓ no computador de desenvolvimento): `LONORA_PREVIEW=1 npm run dev`.
 * Serve para conferir as telas do cliente com dados reais sem login. Nunca liga em produção:
 * exige NODE_ENV=development E a variável explícita (que não existe na Vercel).
 */
export const PREVIEW = process.env.NODE_ENV === "development" && process.env.LONORA_PREVIEW === "1";
const OWNER = process.env.LONORA_PREVIEW_ROLE === "dono";
export const PREVIEW_ME = OWNER ? { role: "dono" as const, user: { name: "Thiago (prévia)", email: null }, org: null } : {
  role: "cliente" as const,
  user: { name: "Prévia", email: "previa@lonora.local" },
  org: { name: "Empresa Exemplo", plan: "prévia", areas: process.env.LONORA_PREVIEW_AREAS?.split(",") || ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"], family: null },
};

/** A prévia só vale na própria máquina (rode também com `next dev -H 127.0.0.1`): nunca na rede local. */
export const localHost = (host?: string | null) => /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host || "");
