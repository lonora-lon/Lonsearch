/**
 * O que a Lonora guarda do cliente (ordem do Thiago, 23/12/2026): SÓ o acesso (login, contrato, aceite dos termos e registro de acesso).
 * Nada que lembre um CRM: sem carteira, lista salva, produtos, etapas, próxima ação, decisões, relatórios guardados ou participação por CNPJ.
 * As telas antigas continuam no código, desligadas aqui em um lugar só. Linha e estados escolhidos ficam no navegador da pessoa.
 * Com `false`, a tela não mostra e o servidor recusa gravar.
 */
export const GUARDA_CLIENTE = false;
/** gravações que o servidor recusa enquanto a guarda estiver desligada */
export const GRAVA = new Set(["portfolio_add", "portfolio_remove", "accounts_set", "accounts_remove", "line_decide", "feedback_set", "feedback_remove", "stage_set", "report_save", "report_remove"]);
export const RECUSA = "A Lonora não guarda dados da sua empresa. Use o dossiê ou a planilha para levar a informação.";
