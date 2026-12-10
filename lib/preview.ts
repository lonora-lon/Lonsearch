/**
 * Modo prévia (SÓ no computador de desenvolvimento): `LONORA_PREVIEW=1 npm run dev`.
 * Serve para conferir as telas do cliente com dados reais sem login. Nunca liga em produção:
 * exige NODE_ENV=development E a variável explícita (que não existe na Vercel).
 */
export const PREVIEW = process.env.NODE_ENV === "development" && process.env.LONORA_PREVIEW === "1";
export const PREVIEW_ME = {
  role: "cliente" as const,
  user: { name: "Prévia", email: "previa@lonora.local" },
  org: { name: "Empresa Exemplo", plan: "prévia", areas: ["vascular", "urologia", "cardiologia", "oncologia", "endocrinologia", "ortopedia", "hematologia"], family: null },
};
