import { LegalPage, Who, Mail } from "@/components/LegalPage";
import TitularForm from "@/components/TitularForm";
import { GOV, LEGAL } from "@/lib/legal";
export const metadata = { title: "Privacidade · Lonora", description: "Quais dados a Lonora usa, de onde vêm, por quê e como pedir correção ou exclusão." };

export default function Privacidade() {
  return (
    <LegalPage on="p" title="Privacidade" sub="Para médicos e palestrantes citados, clientes e quem escreve pelo site.">
      <div className="lg-short">
        <p><b>O essencial.</b> A Lonora organiza informação profissional que já é pública: quem palestrou em congressos médicos e onde o profissional está cadastrado no CNES. Não dá nota nem posição a médicos e não guarda CPF, CRM, telefone, foto ou dado de paciente.</p>
        <p>Quer ver, corrigir ou retirar o seu nome? <a href="#pedido">Faça o pedido aqui</a>. É grátis.</p>
      </div>

      <h2 id="quem">Quem responde pelos dados</h2>
      <p>A Lonora é mantida por <Who />. É ela quem decide como os dados descritos aqui são usados (controladora, na linguagem da Lei 13.709/2018, a LGPD). {LEGAL.dpo ? <>Encarregado pelo tratamento de dados pessoais: {LEGAL.dpo}, </> : <>Canal para titulares e para a Autoridade Nacional de Proteção de Dados (ANPD): </>}<Mail s="Dados pessoais na Lonora" />.</p>
      {!LEGAL.company ? <p>Razão social, CNPJ e endereço entram nesta página antes da abertura comercial. Até lá, são informados a qualquer pessoa que tenha dados aqui e peça pelo <a href="#pedido">formulário</a>.</p> : null}
      <p><b>Critérios:</b> {GOV} define os critérios de leitura, cruzamento e apresentação das informações e supervisiona a curadoria. A responsabilidade pelo tratamento dos dados é da empresa.</p>

      <h2 id="medicos">Médicos e palestrantes</h2>
      <p>Usamos somente estes dados:</p>
      <ul>
        <li><b>Programações de congressos:</b> nome, título da palestra, papel (palestrante, mesa, debate), sessão, data, congresso, cidade e o endereço de onde a informação saiu.</li>
        <li><b>Cadastro Nacional de Estabelecimentos de Saúde (CNES, Ministério da Saúde):</b> nome, especialidade e o estabelecimento em que o profissional está cadastrado. O número do cadastro nacional vira um código na leitura e não é guardado.</li>
        <li><b>Publicações científicas (OpenAlex e PubMed):</b> nome do autor, instituição informada no artigo, título, ano e o endereço de cada um. Inclui autores que não localizamos em programações de congresso.</li>
      </ul>
      <p>A ligação entre palestrante, cadastro e artigo é feita por regras fixas de nome e especialidade. Pode haver homônimo; a correção é feita a pedido.</p>
      <p><b>O que não fazemos:</b> nota, posição, ranking ou título de “melhor” ou “líder” para pessoas; decisão automática sobre alguém; venda de lista de contatos; coleta de dados sensíveis, de pacientes ou de crianças.</p>

      <h2 id="porque">Para que e com qual base legal</h2>
      <table className="lg-t"><thead><tr><th>Uso</th><th>Base legal (LGPD)</th></tr></thead><tbody>
        <tr><td>Mostrar a agenda e o conteúdo científico dos congressos e onde os palestrantes atuam, para empresas de saúde</td><td>Legítimo interesse, art. 7º, IX, sobre dado de acesso público, respeitando a finalidade e a boa-fé da publicação, art. 7º, §§ 3º, 4º e 7º. Você pode se opor a qualquer momento.</td></tr>
        <tr><td>Criar e manter o acesso de clientes</td><td>Execução de contrato, art. 7º, V</td></tr>
        <tr><td>Guardar o registro de acesso (data, hora e IP)</td><td>Obrigação legal, art. 7º, II, com o art. 15 da Lei 12.965/2014 (Marco Civil da Internet)</td></tr>
        <tr><td>Responder a quem pede o Raio-X ou uma demonstração</td><td>Consentimento, art. 7º, I, que pode ser retirado quando quiser</td></tr>
        <tr><td>Atender pedidos de titulares</td><td>Obrigação legal, art. 7º, II, e exercício regular de direitos, art. 7º, VI</td></tr>
      </tbody></table>

      <h2 id="contatos">Contatos enviados pelo site</h2>
      <p>Quando você pede o Raio-X, o calendário ou uma demonstração, guardamos o que você digitou (nome, e-mail, empresa, cargo, telefone opcional, segmento, linha e estado de interesse), a página de origem e o texto do consentimento. Nesse formulário o endereço de IP vira um código trocado todo dia, usado só para barrar envio em massa. Não vendemos nem repassamos esses contatos.</p>

      <h2 id="clientes">Clientes com acesso</h2>
      <p>Guardamos nome, e-mail, empresa, a senha cifrada, o último acesso, o aceite dos termos e o registro de acesso exigido em lei. A Lonora não pede nem guarda dado comercial da empresa cliente: nada de carteira, lista, negociação, decisão ou relatório. O CNPJ da empresa, cadastrado por nós, serve para mostrar só a ela a própria participação nos editais públicos. As planilhas são geradas no navegador de quem pede e ficam com essa pessoa. Nenhum cliente fica sabendo quem são os outros.</p>

      <h2 id="prazo">Por quanto tempo</h2>
      <table className="lg-t"><thead><tr><th>Dado</th><th>Prazo</th></tr></thead><tbody>
        <tr><td>Participação em congressos e vínculo no CNES</td><td>Enquanto a base existir ou até você pedir a retirada. Depois da retirada fica só o nome em uma lista de bloqueio, para que ele não volte.</td></tr>
        <tr><td>Contatos do site</td><td>Até 24 meses, ou antes, a pedido</td></tr>
        <tr><td>Registro de acesso</td><td>6 meses</td></tr>
        <tr><td>Conta de cliente</td><td>Durante o contrato e pelo prazo legal de defesa depois dele</td></tr>
        <tr><td>Pedidos de titulares</td><td>5 anos depois da resposta, para comprovar o atendimento</td></tr>
      </tbody></table>

      <h2 id="com-quem">Com quem os dados são compartilhados</h2>
      <ul>
        <li><b>Clientes da Lonora:</b> empresas do setor de saúde, com acesso por senha e termos que proíbem uso fora da finalidade descrita aqui.</li>
        <li><b>Fornecedores de tecnologia:</b> Supabase (banco de dados, na região de São Paulo), Vercel (hospedagem do site) e GitHub (execução das rotinas de leitura). São empresas com sede nos Estados Unidos, e parte do processamento pode acontecer fora do Brasil.</li>
        <li><b>Autoridades:</b> quando houver ordem ou obrigação legal.</li>
      </ul>

      <h2 id="navegador">O que fica no seu navegador</h2>
      <p>Um cookie necessário para manter a sessão de quem entra no sistema e preferências de tela, como as linhas e os estados escolhidos, os hospitais e congressos que a pessoa marcou para acompanhar e a hora da última visita (para mostrar o que mudou desde então). Essas escolhas não vão para o nosso banco. Para a página abrir na hora, a última leitura das telas também fica guardada no navegador de quem entrou: só essa pessoa a vê, ela é apagada ao sair da conta e some sozinha em até 3 dias. Não usamos cookies de publicidade nem de rastreamento.</p>

      <h2 id="robos">Leitura automática de sites</h2>
      <p>A Lonora lê páginas públicas de sociedades médicas, congressos, agendas e órgãos oficiais. Respeita o que cada site fecha para robôs no arquivo robots.txt, não entra em área com senha e não contorna verificação contra robôs. A cópia de trabalho de uma programação fica num armazenamento fechado, só para a leitura interna; quem usa a Lonora abre sempre o endereço de quem publicou. Se você organiza um congresso e prefere que o seu site não seja lido, avise pelo <Mail s="Leitura do site do congresso" /> e nós o retiramos.</p>

      <h2 id="seguranca">Segurança</h2>
      <p>Conexão cifrada, senhas guardadas de forma irreversível, limite de tentativas de entrada, acesso separado por empresa e gravação no banco só por porta autenticada. Se houver um incidente com risco relevante, avisamos os titulares afetados e a ANPD no prazo da Resolução CD/ANPD 15/2024.</p>

      <h2 id="direitos">Seus direitos</h2>
      <p>Pelo art. 18 da LGPD você pode pedir confirmação de que tratamos dados seus, acesso, correção, bloqueio ou eliminação, informação sobre compartilhamento, oposição ao uso e retirada do consentimento. Respondemos em até 15 dias. Se a resposta não resolver, você pode reclamar à <a href="https://www.gov.br/anpd/pt-br" target="_blank" rel="noreferrer">ANPD</a>.</p>

      <h2 id="pedido">Fazer um pedido</h2>
      <TitularForm mail={LEGAL.mail} />

      <h2 id="mudancas">Mudanças</h2>
      <p>Quando esta página mudar, a data no topo muda junto. Mudança importante é avisada aos clientes no acesso seguinte. As regras de uso da plataforma estão nos <a href="/termos">Termos de uso</a>.</p>
    </LegalPage>
  );
}
