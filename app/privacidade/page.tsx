export const metadata = { title: "Privacidade e termos · Lonora" };

const H = ({ children }: { children: React.ReactNode }) => <h2 style={{ fontSize: 17, fontWeight: 650, margin: "28px 0 8px", letterSpacing: "-0.01em" }}>{children}</h2>;

export default function Privacidade() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px", lineHeight: 1.6, fontSize: 15, color: "#0b0b14" }}>
      <div style={{ fontSize: 11, fontWeight: 650, letterSpacing: ".16em", textTransform: "uppercase", color: "#64748b" }}>Lonora · Longecta</div>
      <h1 style={{ fontSize: 32, fontWeight: 650, letterSpacing: "-0.03em", margin: "8px 0 6px" }}>Privacidade e termos de uso</h1>
      <p style={{ color: "#64748b", marginTop: 0 }}>Para médicos e palestrantes citados em programações de congressos · versão de dezembro de 2026</p>

      <H>Quem trata os dados</H>
      <p>A Longecta (Curitiba/PR) mantém a Lonora (antes LonSearch), uma base de inteligência sobre congressos médicos realizados no Brasil e dados públicos do sistema de saúde. Contato para assuntos de dados pessoais: <a href="mailto:projetos@longecta.com">projetos@longecta.com</a>.</p>

      <H>Quais dados</H>
      <p>Somente o que já foi publicado pelos próprios congressos nas programações científicas: nome do palestrante, título da atividade, papel (palestrante, moderador, debatedor etc.), sessão, data, congresso, cidade e o link da fonte.</p>
      <p>No perfil do palestrante podem aparecer também publicações científicas de acesso público (OpenAlex e PubMed) assinadas com nome idêntico, com o link de cada uma. Pode haver homônimos; a correção é feita a pedido.</p>
      <p>Do Cadastro Nacional de Estabelecimentos de Saúde (CNES/DATASUS, público), usamos apenas nome, especialidade (CBO) e o estabelecimento em que o profissional está cadastrado. A ligação entre o palestrante e o cadastro é feita automaticamente por regras de nome e especialidade e pode conter erro; ela é sinalizada como tal e é corrigida ou removida a pedido.</p>
      <p>Não coletamos CPF, CRM, telefone, e-mail, endereço, foto, redes sociais, dados de pacientes ou qualquer dado sensível.</p>

      <H>Para quê</H>
      <p>Organizar o calendário e o conteúdo científico dos congressos médicos no Brasil: quais eventos acontecem, quais temas são debatidos e quem participa das programações, sempre como registro dos fatos publicados.</p>
      <p>A base <b>não atribui notas, posições, rankings, títulos ("melhor médico", "líder" etc.) nem avaliações</b> a médicos, e não é usada para publicidade de médicos, de serviços médicos ou de produtos.</p>

      <H>Base legal</H>
      <p>Legítimo interesse (art. 7º, IX, da Lei 13.709/2018 – LGPD), aplicado a dados de acesso público, respeitando a finalidade, a boa-fé e o interesse público que justificaram a sua publicação (art. 7º, §§ 3º e 7º).</p>

      <H>Seus direitos</H>
      <p>Você pode pedir, a qualquer momento e sem custo: confirmação e acesso aos dados, correção, exclusão ou oposição ao tratamento, além de informações sobre com quem os dados são compartilhados (art. 18 da LGPD). Escreva para <a href="mailto:projetos@longecta.com">projetos@longecta.com</a>. Pedidos de exclusão retiram o nome de todas as telas e exportações.</p>

      <H>Compartilhamento e segurança</H>
      <p>O acesso à Lonora é restrito a usuários autorizados, sob contrato que proíbe o uso dos dados para finalidades diferentes das descritas aqui. Os dados ficam em servidores com controle de acesso.</p>

      <H>Contatos enviados pela página de captura</H>
      <p id="contatos">Quando você pede o Raio-X da sua linha, o calendário de congressos ou uma demonstração, guardamos só o que você digitou: nome, e-mail corporativo, empresa, cargo, telefone (opcional), segmento, o que pediu e a linha e o estado de interesse, além da página de origem. O endereço de IP não é guardado: vira um código irreversível, trocado todo dia, usado só para barrar envio automático em massa.</p>
      <p>Finalidade: responder ao seu pedido e enviar comunicações da Lonora sobre o mesmo assunto. Base legal: consentimento (art. 7º, I, da LGPD), que você pode retirar a qualquer momento por <a href="mailto:projetos@longecta.com">projetos@longecta.com</a>. Não vendemos nem compartilhamos esses contatos. Eles ficam guardados por até 24 meses ou até você pedir a exclusão.</p>

      <H>Termos de uso e limites de responsabilidade</H>
      <p><b>Fatos com fonte.</b> A Lonora organiza e cruza dados de fontes públicas oficiais — SIH/SUS, CNES e SIGTAP (DATASUS), PNCP, OpenAlex, ClinicalTrials.gov, IBGE e programações publicadas pelos próprios congressos. Cada número indica a sua fonte e a data de referência. Os dados são apresentados como publicados pelas fontes, que podem conter atrasos, revisões ou erros de origem.</p>
      <p><b>Fatos, projeções e estimativas.</b> A plataforma apresenta três tipos de informação, cada um com selo próprio em tela: <b>Fato</b> — dado oficial publicado pela fonte pública indicada, com a data de referência; <b>Projeção</b> — tendência calculada sobre a série oficial, sempre acompanhada da faixa provável (intervalo de 95% de confiança) e do método de cálculo (por exemplo, tendência linear por mínimos quadrados com correção de sazonalidade); <b>Estimativa</b> — valor mínimo observado (piso, como a produção informada voluntariamente à CIHA) ou categoria aproximada (como uma classificação fiscal que reúne mais de um tipo de produto).</p>
      <p>Projeções e estimativas são cálculos estatísticos, não fatos nem promessas de resultado: o valor real pode ficar fora da faixa provável. Elas não consideram mudanças de política, de tabela de remuneração ou de mercado que ainda não aparecem nos dados. Números de fontes diferentes não são somados entre si. As decisões tomadas com base nessas informações são de responsabilidade de quem as toma.</p>
      <p><b>Índice de instituições.</b> O índice de 0 a 100 existe só para instituições (hospitais) e segue pesos fixos e públicos, com o fato que sustenta cada ponto. Congressos e pessoas não recebem nota, posição nem recomendação.</p>
      <p><b>Conteúdo informativo.</b> O conteúdo não é recomendação comercial, de compra, de investimento, médica ou jurídica. Decisões tomadas a partir do conteúdo são de responsabilidade exclusiva de quem as toma.</p>
      <p><b>Sem garantia de completude.</b> A cobertura depende do que as fontes publicam. A ausência de um dado não significa que o fato não existiu.</p>
      <p><b>Correções.</b> Erros podem ser comunicados a <a href="mailto:projetos@longecta.com">projetos@longecta.com</a> e são corrigidos com prioridade.</p>
    </main>
  );
}
