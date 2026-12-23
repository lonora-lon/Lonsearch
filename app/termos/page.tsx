import { LegalPage, Who, Mail } from "@/components/LegalPage";
export const metadata = { title: "Termos de uso · Lonora", description: "O que a Lonora entrega, como pode ser usada e os limites de responsabilidade." };

export default function Termos() {
  return (
    <LegalPage on="t" title="Termos de uso" sub="Regras para empresas e pessoas que usam a Lonora.">
      <div className="lg-short">
        <p><b>O essencial.</b> A Lonora mostra fatos públicos com fonte e data, e cálculos sempre identificados como cálculo. Não recomenda compra, congresso, médico nem investimento. Dado de pessoa só pode ser usado para fins profissionais legítimos.</p>
      </div>

      <h2>1. Quem oferece e quem aceita</h2>
      <p>A Lonora é mantida por <Who />. Ao entrar com uma conta, você aceita estes termos em seu nome e em nome da empresa que contratou o acesso. Se houver contrato assinado, ele prevalece no que for diferente.</p>

      <h2>2. O que a Lonora entrega</h2>
      <p>Uma base que organiza e cruza informações públicas: programações de congressos médicos, produção do SUS (SIH, SIA e CIHA), cadastro de estabelecimentos (CNES), tabela de procedimentos (SIGTAP), planos de saúde (ANS), registros e alertas da Anvisa, compras públicas (PNCP), comércio exterior (Comex Stat), avaliações da Conitec, publicações (OpenAlex e PubMed) e estudos clínicos (ClinicalTrials.gov). Os dados vêm como as fontes publicam, com possíveis atrasos, revisões e erros de origem.</p>

      <h2>3. Fato, projeção e estimativa</h2>
      <ul>
        <li><b>Fato:</b> dado publicado pela fonte indicada, com data de referência.</li>
        <li><b>Projeção:</b> tendência calculada sobre a série oficial, com a faixa provável de 95% e o método à vista.</li>
        <li><b>Estimativa:</b> valor mínimo observado ou categoria aproximada.</li>
      </ul>
      <p>Projeção e estimativa não são promessa de resultado: o valor real pode ficar fora da faixa. Números de fontes diferentes não são somados.</p>

      <h2>4. Edição passada e programação nova</h2>
      <p>Enquanto um congresso não publica a programação nova, a Lonora pode mostrar o histórico da edição anterior, sempre com o ano e o selo “edição passada”. Isso não significa que os mesmos temas ou palestrantes estarão na próxima edição.</p>

      <h2>5. Sem indicação nem avaliação</h2>
      <p>A ordem em que os hospitais aparecem segue uma conta fixa, só com fatos públicos da instituição, explicada no sistema. Congressos e pessoas não recebem nota, posição nem recomendação. O conteúdo é informativo: não é recomendação de compra, patrocínio, investimento, conduta médica nem parecer jurídico. A decisão é de quem a toma.</p>

      <h2>6. Uso permitido</h2>
      <p>Uso interno pela empresa contratante, para planejamento, pesquisa de mercado, educação e relacionamento profissional. Relatórios podem ser compartilhados dentro da empresa com a fonte preservada.</p>

      <h2>7. O que não é permitido</h2>
      <ul>
        <li>Criar nota, ranking ou perfil de comportamento de médicos com os dados da Lonora.</li>
        <li>Usar nomes para publicidade, contato em massa, discriminação ou finalidade diferente da profissional.</li>
        <li>Oferecer vantagem a profissional de saúde ou agente público em troca de prescrição, indicação ou compra. Valem a Lei 12.846/2013 (anticorrupção), as regras do Conselho Federal de Medicina sobre relação com a indústria e o código de conduta do seu setor.</li>
        <li>Usar a informação para combinar preço, dividir mercado ou coordenar conduta com concorrentes (Lei 12.529/2011).</li>
        <li>Copiar a base por meio automático, revender, dar acesso a terceiros ou tentar descobrir quem são os outros clientes.</li>
        <li>Emprestar senha ou contornar os controles de acesso.</li>
      </ul>

      <h2>8. Dados pessoais</h2>
      <p>Pelos dados públicos da base, a empresa que mantém a Lonora responde como controladora, como explica a <a href="/privacidade">página de privacidade</a>. Quando a sua empresa exporta ou usa esses dados por conta própria, ela passa a responder como controladora desse uso. Se um profissional pedir a retirada do nome, a sua empresa também deve parar de usar o dado exportado quando for avisada.</p>

      <h2>9. Confidencialidade</h2>
      <p>A Lonora não pede nem guarda dado comercial da sua empresa. Os dados do acesso e do contrato são confidenciais e não são usados para outro cliente. A Lonora não informa quem são os clientes.</p>

      <h2>10. Propriedade intelectual</h2>
      <p>A marca, o sistema, os cruzamentos e a organização da base pertencem à empresa que mantém a Lonora. Os dados públicos continuam públicos. Programações, logos e textos dos congressos pertencem a quem os publicou: a Lonora registra fatos e leva ao endereço original.</p>
      <p>A Lonora não representa os congressos nem fala em nome deles. O que ela mostra não é material oficial e não substitui o book comercial, a programação ou qualquer comunicação do organizador. O organizador que quiser corrigir uma informação ou conversar sobre ela pode usar o <Mail />.</p>

      <h2>11. Disponibilidade e mudanças</h2>
      <p>A plataforma pode parar para manutenção ou quando uma fonte pública sai do ar. A ausência de um dado não significa que o fato não existiu. Fontes, telas e métodos podem mudar; mudança que reduza de forma relevante o serviço contratado é avisada antes.</p>

      <h2>12. Responsabilidade</h2>
      <p>A Lonora trabalha com cuidado técnico e corrige erros comunicados. Na medida permitida em lei, não responde por erro de origem nas fontes, por decisão tomada com base no conteúdo nem por lucro que se esperava e não veio. Nada aqui afasta responsabilidade por dolo, culpa grave, dano a titulares de dados ou direitos que a lei não permite limitar.</p>

      <h2>13. Suspensão e encerramento</h2>
      <p>O acesso pode ser suspenso se houver uso proibido ou risco à segurança, com aviso ao contratante. No fim do contrato, os dados gravados pela empresa podem ser exportados por 30 dias e depois são apagados, salvo o que a lei mandar guardar.</p>

      <h2>14. Lei e foro</h2>
      <p>Vale a lei brasileira. O foro é o de Curitiba, Paraná, salvo quando a lei garantir outro ao contratante ou ao titular de dados.</p>

      <h2>15. Contato</h2>
      <p>Dúvidas, erros e avisos: use o <Mail s="Termos de uso da Lonora" />.</p>
    </LegalPage>
  );
}
