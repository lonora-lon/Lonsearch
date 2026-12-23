/** Dados legais usados em /privacidade, /termos e no aceite. Um lugar só. */
export const LEGAL = {
  /** muda quando o conteúdo dos termos muda: o cliente aceita de novo no próximo acesso */
  version: "2026-12-23.2",
  versionLabel: "23 de dezembro de 2026",
  /** razão social, CNPJ e endereço: preencher com os dados do cartão CNPJ (enquanto vazio, a página mostra só o nome fantasia) */
  company: "", cnpj: "", address: "",
  /**
   * Governança: pessoa que define os critérios e supervisiona a curadoria (cargo de gestão, com o sim do Thiago em 23/12/2026).
   * NÃO é o encarregado: quem decide como o dado é usado não deve acumular as duas funções (Resolução CD/ANPD 18/2024, arts. 18 a 21).
   */
  gov: { name: "Thiago Vinicius Ferrari", role: "Diretor de Governança de Dados e Inteligência de Mercado" },
  dpo: "", // nome completo do encarregado; só depois do ato formal escrito, datado e assinado (Resolução CD/ANPD 18/2024, art. 3º)
  mail: "" as string, // e-mail próprio da Lonora, quando houver domínio,
};
