// Motor de investigação v2 — em construção.
export type InvestigationResult = { result: string; accepted: { url: string; kind: string; score: number; method: string }[]; review: any[]; rejected: any[]; discovered: any[]; strategies: any[] };
export async function investigate(_c: any, _area: string, _o: { dryRun?: boolean; isStale: (d: string[]) => boolean; budgetMs?: number }): Promise<InvestigationResult> {
  throw new Error("motor v2 ainda não publicado");
}
