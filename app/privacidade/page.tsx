export const metadata = { title: "Aviso de privacidade · LonSearch" };

const H = ({ children }: { children: React.ReactNode }) => <h2 style={{ fontSize: 17, fontWeight: 650, margin: "28px 0 8px", letterSpacing: "-0.01em" }}>{children}</h2>;

export default function Privacidade() {
  return (
    <main style={{ maxWidth: 760, margin: "0 auto", padding: "56px 24px 80px", lineHeight: 1.6, fontSize: 15, color: "#0b0b14" }}>
      <div style={{ fontSize: 11, fontWeight: 650, letterSpacing: ".16em", textTransform: "uppercase", color: "#64748b" }}>LonSearch · Longecta</div>
      <h1 style={{ fontSize: 32, fontWeight: 650, letterSpacing: "-0.03em", margin: "8px 0 6px" }}>Aviso de privacidade</h1>
      <p style={{ color: "#64748b", marginTop: 0 }}>Para médicos e palestrantes citados em programações de congressos · versão de dezembro de 2026</p>

      <H>Quem trata os dados</H>
      <p>A Longecta (Curitiba/PR) mantém o LonSearch, uma base sobre congressos médicos realizados no Brasil. Contato para assuntos de dados pessoais: <a href="mailto:projetos@longecta.com">projetos@longecta.com</a>.</p>

      <H>Quais dados</H>
      <p>Somente o que já foi publicado pelos próprios congressos nas programações científicas: nome do palestrante, título da atividade, papel (palestrante, moderador, debatedor etc.), sessão, data, congresso, cidade e o link da fonte.</p>
      <p>Não coletamos CPF, CRM, telefone, e-mail, endereço, foto, redes sociais, dados de pacientes ou qualquer dado sensível.</p>

      <H>Para quê</H>
      <p>Organizar o calendário e o conteúdo científico dos congressos médicos no Brasil: quais eventos acontecem, quais temas são debatidos e quem participa das programações, sempre como registro dos fatos publicados.</p>
      <p>A base <b>não atribui notas, posições, rankings, títulos ("melhor médico", "líder" etc.) nem avaliações</b> a médicos, e não é usada para publicidade de médicos, de serviços médicos ou de produtos.</p>

      <H>Base legal</H>
      <p>Legítimo interesse (art. 7º, IX, da Lei 13.709/2018 – LGPD), aplicado a dados de acesso público, respeitando a finalidade, a boa-fé e o interesse público que justificaram a sua publicação (art. 7º, §§ 3º e 7º).</p>

      <H>Seus direitos</H>
      <p>Você pode pedir, a qualquer momento e sem custo: confirmação e acesso aos dados, correção, exclusão ou oposição ao tratamento, além de informações sobre com quem os dados são compartilhados (art. 18 da LGPD). Escreva para <a href="mailto:projetos@longecta.com">projetos@longecta.com</a>. Pedidos de exclusão retiram o nome de todas as telas e exportações.</p>

      <H>Compartilhamento e segurança</H>
      <p>O acesso ao LonSearch é restrito a usuários autorizados, sob contrato que proíbe o uso dos dados para finalidades diferentes das descritas aqui. Os dados ficam em servidores com controle de acesso.</p>
    </main>
  );
}
