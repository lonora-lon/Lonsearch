import { LegalPage, Who, Mail } from "@/components/LegalPage";
import { LEGAL } from "@/lib/legal";
export const metadata = { title: "Segurança · Lonora", description: "Como a Lonora protege o acesso, separa as empresas e confere os números." };
export default function Seguranca() {
  return (
    <LegalPage on="s" title="Segurança" sub="Para a equipe de tecnologia, compras e jurídico da empresa que avalia a Lonora.">
      <div className="lg-short"><p><b>O essencial.</b> A Lonora trabalha com informação pública e guarda o mínimo sobre quem a usa: nome, e-mail, empresa e registro de acesso. Não pede nem guarda dado comercial do cliente, nem dado de paciente.</p></div>
      <h2>O que a sua empresa entrega à Lonora</h2>
      <p>Só o necessário para abrir a conta. Linhas, estados e hospitais acompanhados ficam no navegador de quem usa. Planilhas e apresentações são montadas no computador da pessoa e não passam pelo nosso banco.</p>
      <h2>Quem entra e o que vê</h2>
      <ul>
        <li>Cada pessoa tem o próprio acesso. A senha é guardada de forma irreversível: nem a nossa equipe consegue ler.</li>
        <li>Tentativas erradas em sequência bloqueiam a entrada por alguns minutos.</li>
        <li>O servidor confere, a cada pedido, a especialidade, a linha e o prazo do contrato. O que está fora é recusado, mesmo que alguém digite o endereço.</li>
        <li>Uma empresa nunca fica sabendo que outra é cliente.</li>
      </ul>
      <h2>Onde fica e como viaja</h2>
      <ul>
        <li>Banco de dados na região de São Paulo (Supabase). Site na Vercel. Rotinas de leitura no GitHub.</li>
        <li>Conexão sempre cifrada (HTTPS). O navegador nunca recebe a chave do banco: toda leitura passa pelo nosso servidor.</li>
        <li>As páginas não podem ser abertas dentro de outros sites, e escrita vinda de outro endereço é recusada.</li>
        <li>As rotinas usam credencial temporária, que vence em poucas horas. Nenhuma senha fica no código.</li>
      </ul>
      <h2>Como os números são conferidos</h2>
      <p>Cada número tem uma conta só, usada em todas as telas. O Guardião, nosso fiscal automático, atua em quatro momentos: testa as contas antes de cada publicação; confere os totais do SUS, dos especialistas e dos planos antes de valerem; refaz as contas por outro caminho todos os dias; e abre telas por amostra para comparar o que está escrito. Regras fixas, sem inteligência artificial.</p>
      <p>Ele não corrige erro que já veio da fonte. Por isso a fonte e a data de referência ficam ao lado do número.</p>
      <h2>Se algo der errado</h2>
      <p>Falha de segurança ou suspeita: escreva para <Mail s="Segurança na Lonora" />. Havendo incidente com risco relevante a pessoas, avisamos os afetados e a Autoridade Nacional de Proteção de Dados no prazo da Resolução CD/ANPD 15/2024.</p>
      <h2>Quem responde</h2>
      <p>A Lonora é mantida por <Who />. <b>{LEGAL.gov.name}</b>, {LEGAL.gov.role}, define os critérios e supervisiona a curadoria. O que fazemos com dados de pessoas está em <a href="/privacidade">Privacidade</a>; as regras de uso, nos <a href="/termos">Termos</a>.</p>
      <p>Precisa responder a um questionário de segurança da sua empresa? Mande para <Mail s="Questionário de segurança" />.</p>
    </LegalPage>
  );
}
