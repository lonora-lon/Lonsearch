"use client";
import { useEffect, useRef, useState } from "react";
import { Brain } from "@/components/Brand";
import { safeHref } from "@/components/ui";

/** Página pública de apresentação (antes do login). Números = foto da base em dez/2026. */
const WA = "5541995512128";
const MAIL = "projetos@longecta.com";
const wa = (msg: string) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const DEMO = wa("Olá! Quero agendar uma demonstração da Lonora.");

const LINHAS = ["Aorta (EVAR · TEVAR)", "Doença arterial periférica", "Varizes e doença venosa", "Angioplastia coronária", "Valvas cardíacas e TAVI", "Marcapasso, CDI e ablação", "Cálculo urinário e endourologia", "Próstata", "Prótese de quadril", "Prótese de joelho", "Coluna"];
const UFS = ["Brasil inteiro", "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];

const PROOF: [number, string, string, (n: number) => string][] = [
  [534, "mil procedimentos", "acompanhados no SUS em 12 meses, em 11 linhas de produto", (n) => `${n}`],
  [4.3, "bilhões de reais", "pagos pelo SUS nessas linhas no mesmo período", (n) => n.toFixed(1).replace(".", ",")],
  [707, "congressos", "mapeados desde 2021, em 7 especialidades", (n) => `${Math.round(n)}`],
  [11.5, "mil participações", "lidas nas programações científicas", (n) => n.toFixed(1).replace(".", ",")],
  [1986, "hospitais", "com produção no SUS, ligados ao cadastro nacional", (n) => Math.round(n).toLocaleString("pt-BR")],
  [1876, "editais públicos", "de dispositivos médicos acompanhados", (n) => Math.round(n).toLocaleString("pt-BR")],
];

const TABS = [
  { id: "briefing", t: "Briefing executivo", d: "Três conclusões por linha de produto e território, cada uma com a sua base. Pronto para a reunião de segunda-feira." },
  { id: "mapa", t: "Território", d: "O Brasil por volume, crescimento e planos de saúde. Um clique no estado e aparecem os hospitais que concentram os procedimentos." },
  { id: "eventos", t: "Congressos", d: "A agenda e os fatos de cada programação: tema, rede de hospitais dos palestrantes e território, edição a edição." },
];

function Count({ to, fmt }: { to: number; fmt: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now(), dur = 1400;
      const step = (t: number) => { const k = Math.min(1, (t - t0) / dur); setV(to * (1 - Math.pow(1 - k, 3))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, { threshold: .4 });
    io.observe(el); return () => io.disconnect();
  }, [to]);
  return <span ref={ref}>{fmt(v)}</span>;
}

const I = {
  arrow: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  mic: <path d="M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3ZM5.5 11a6.5 6.5 0 0 0 13 0M12 17.5V21" />,
  hosp: <><path d="M4 20.5V8.5L12 4l8 4.5v12" /><path d="M2.5 20.5h19" /><path d="M12 9.2v5.6M9.2 12h5.6" /></>,
  pin: <><path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11Z" /><circle cx="12" cy="10" r="2.3" /></>,
  spark: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  pulse: <path d="M2.5 12h3.6l2.2-5.2 3.6 10.4 2.6-6.6 1.6 1.4h5.4" />,
  coin: <><ellipse cx="12" cy="7" rx="7" ry="3" /><path d="M5 7v5c0 1.7 3.1 3 7 3s7-1.3 7-3V7M5 12v5c0 1.7 3.1 3 7 3s7-1.3 7-3v-5" /></>,
  shield: <><path d="M12 3.2 19 6v5.4c0 4.6-3 8-7 9.4-4-1.4-7-4.8-7-9.4V6l7-2.8Z" /><path d="m9 12 2.1 2.1L15.3 10" /></>,
  doc: <><path d="M7 3h7l4 4v14H7z" /><path d="M14 3v4h4M10 12h5M10 16h5" /></>,
  lock: <><rect x="5" y="11" width="14" height="10" rx="2.5" /><path d="M8 11V8a4 4 0 0 1 8 0v3" /></>,
  user: <><circle cx="12" cy="8" r="3.6" /><path d="M5 20c.8-3.6 3.6-5.6 7-5.6s6.2 2 7 5.6" /></>,
  team: <><circle cx="9" cy="8.5" r="3" /><circle cx="17" cy="9.5" r="2.4" /><path d="M3.5 19.5c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8M15 15.2c2.6-.3 4.8 1.2 5.5 4.3" /></>,
  cal: <><rect x="3.5" y="5" width="17" height="15.5" rx="3" /><path d="M3.5 9.8h17M8 3v3.6M16 3v3.6" /></>,
  out: <><path d="M14 4h6v6M20 4l-8 8" /><path d="M18 14v5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 19V7.5A1.5 1.5 0 0 1 5.5 6H10" /></>,
};
const Ico = ({ p, c = "" }: { p: React.ReactNode; c?: string }) => <i className={`lp-ico ${c}`}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">{p}</svg></i>;

export default function Landing() {
  const [tab, setTab] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const [f, setF] = useState({ empresa: "", nome: "", linha: LINHAS[0], uf: "Brasil inteiro" });
  useEffect(() => { const on = () => setScrolled(window.scrollY > 12); on(); window.addEventListener("scroll", on, { passive: true }); return () => window.removeEventListener("scroll", on); }, []);
  useEffect(() => { const r = setInterval(() => setTab((x) => (x + 1) % TABS.length), 9000); return () => clearInterval(r); }, [tab]);
  const raio = wa(`Olá! Quero receber o Raio-X da minha linha na Lonora.\n\nEmpresa: ${f.empresa || "—"}\nNome: ${f.nome || "—"}\nLinha de produto: ${f.linha}\nTerritório: ${f.uf}`);

  return (
    <div className="lp">
      <header className={`lp-nav ${scrolled ? "on" : ""}`}>
        <a className="lp-brand" href="#topo"><span className="lp-tile"><Brain size={17} stroke={1.6} /></span>Lonora</a>
        <nav>
          <a href="#congressos">Congressos</a><a href="#para-quem">Para quem</a><a href="#produto">O que você vê</a><a href="#confianca">Confiança</a><a href="#contratar">Como contratar</a>
        </nav>
        <div className="lp-nav-r"><a className="lp-link" href="/login">Acessar conta</a><a className="lp-btn sm" href={safeHref(DEMO)} target="_blank" rel="noopener noreferrer">Agendar demonstração</a></div>
      </header>

      {/* HERO */}
      <section className="lp-hero" id="topo">
        <svg className="lp-rings" viewBox="0 0 800 800" aria-hidden>
          <defs><linearGradient id="lpg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8B6CF0" /><stop offset=".55" stopColor="#1EA8E0" /><stop offset="1" stopColor="#1FC8B0" /></linearGradient></defs>
          {[340, 270, 200].map((r, i) => <g key={r} className={`r r${i}`}><circle cx="400" cy="400" r={r} fill="none" stroke="rgba(16,24,40,.06)" /><circle cx="400" cy="400" r={r} fill="none" stroke={i === 2 ? "#F59A4A" : "url(#lpg)"} strokeWidth={i === 0 ? 1.6 : 1.3} strokeLinecap="round" strokeDasharray={`${[520, 380, 150][i]} 3000`} /></g>)}
        </svg>
        <div className="lp-hero-t">
          <div className="lp-eyebrow"><i className="lp-dot" />Inteligência de mercado para a indústria de dispositivos médicos</div>
          <h1>Saiba onde o seu mercado acontece.<br /><span>Antes de todo mundo.</span></h1>
          <p className="lp-lead">A Lonora cruza a produção do SUS, os planos de saúde, os hospitais, as compras públicas e as programações dos congressos brasileiros. Você vê, por linha de produto e por território, onde estão os procedimentos, quem fala sobre eles e o que está mudando.</p>
          <div className="lp-ctas">
            <a className="lp-btn" href={safeHref(DEMO)} target="_blank" rel="noopener noreferrer">Agendar demonstração {I.arrow}</a>
            <a className="lp-btn ghost" href="#raio-x">Receber o Raio-X da sua linha</a>
          </div>
          <div className="lp-trust"><span><i className="lp-dot a" />Somente dados públicos e oficiais</span><span><i className="lp-dot p" />Fonte e data em cada número</span><span><i className="lp-dot r" />LGPD e CFM respeitados</span></div>
        </div>
        <div className="lp-hero-v">
          <div className="lp-win"><div className="lp-win-b"><i /><i /><i /><span>lonora · briefing executivo</span></div><img src="/conheca/briefing.jpg" alt="Briefing executivo da Lonora: aorta em São Paulo" /></div>
          <div className="lp-float f1"><b className="up">+11%</b><span>aorta em São Paulo<br />em 12 meses</span></div>
          <div className="lp-float f2"><b>R$ 19,5 mi</b><span>pagos pelo SUS<br />no recorte</span></div>
          <div className="lp-float f3"><i className="lp-dot a live" /><span>Base atualizada<br />diariamente</span></div>
        </div>
      </section>

      {/* PROVA */}
      <section className="lp-proof">
        {PROOF.map(([n, u, d, fmt]) => <div key={u}><b><Count to={n} fmt={fmt} /></b><em>{u}</em><span>{d}</span></div>)}
        <p className="lp-proof-n"><i className="lp-dot a live" />Foto da base em dezembro de 2026 · DATASUS, CNES, PNCP, ANS, ClinicalTrials.gov, OpenAlex e programações oficiais</p>
      </section>

      {/* CONGRESSOS: o ativo único */}
      <section className="lp-dark" id="congressos">
        <div className="lp-dark-t">
          <div className="lp-eyebrow d"><i className="lp-dot r" />O que só a Lonora cruza</div>
          <h2>Os congressos do Brasil, ligados ao mercado real.</h2>
          <p>Lemos as programações científicas dos congressos brasileiros, nacionais e regionais, e ligamos cada palestra ao tema, ao hospital onde o palestrante atua e ao volume que esse hospital produz no SUS.</p>
          <div className="lp-trio">
            <div><Ico p={I.mic} c="r" /><b>Tema por linha de produto</b><span>Quanto da programação fala da sua linha, edição a edição.</span></div>
            <div><Ico p={I.hosp} c="a" /><b>Rede de hospitais</b><span>Onde atuam os palestrantes e quanto esses hospitais produzem.</span></div>
            <div><Ico p={I.pin} c="p" /><b>Território</b><span>Em que estados o tema ganha palco e onde ainda não tem.</span></div>
          </div>
          <p className="lp-neutral">Sem nota e sem indicação de congresso: fatos com fonte, para a sua equipe decidir.</p>
        </div>
        <div className="lp-dark-v"><div className="lp-win dark"><div className="lp-win-b"><i /><i /><i /><span>lonora · congressos</span></div><img src="/conheca/eventos.jpg" alt="Fatos por congresso na Lonora" loading="lazy" /></div></div>
      </section>

      {/* PARA QUEM */}
      <section className="lp-sec" id="para-quem">
        <div className="lp-head"><div className="lp-eyebrow"><i className="lp-dot p" />Para quem</div><h2>Uma pergunta respondida para cada time.</h2></div>
        <div className="lp-who">
          <article className="t-r"><Ico p={I.spark} c="r" /><small>Marketing e produto</small><h3>Em quais temas e congressos a minha linha aparece, e onde ela está crescendo?</h3><p>Peso do tema nas programações, próximos congressos com a linha e o território onde o assunto ganha força.</p></article>
          <article className="t-a"><Ico p={I.hosp} c="a" /><small>Vendas e contas-chave</small><h3>Quais hospitais concentram os procedimentos no meu território, e o que mudou neles?</h3><p>Volume, crescimento, capacidade instalada e especialistas por hospital, com exportação para o seu CRM.</p></article>
          <article className="t-p"><Ico p={I.coin} c="p" /><small>Acesso a mercado</small><h3>Quanto o SUS e os planos pagam por estes procedimentos, e onde há editais abertos?</h3><p>Valores pagos por estado, editais públicos da sua linha e preços homologados, sem nome de fornecedor.</p></article>
        </div>
      </section>

      {/* PRODUTO */}
      <section className="lp-sec alt" id="produto">
        <div className="lp-head"><div className="lp-eyebrow"><i className="lp-dot a" />O que você vê</div><h2>Inteligência pronta para decidir.</h2></div>
        <div className="lp-tabs">{TABS.map((t, i) => <button key={t.id} className={i === tab ? "on" : ""} onClick={() => setTab(i)}>{t.t}{i === tab ? <i className="lp-prog" key={tab} /> : null}</button>)}</div>
        <p className="lp-tab-d" key={`d${tab}`}>{TABS[tab].d}</p>
        <div className="lp-win big" key={`w${tab}`}><div className="lp-win-b"><i /><i /><i /><span>lonora · {TABS[tab].t.toLowerCase()}</span></div><img src={`/conheca/${TABS[tab].id}.jpg`} alt={`Lonora · ${TABS[tab].t}`} /></div>
      </section>

      {/* EXEMPLO */}
      <section className="lp-sec" id="exemplo">
        <div className="lp-ex">
          <div className="lp-ex-t"><div className="lp-eyebrow"><i className="lp-dot l" />Um exemplo real</div><h2>Aorta em São Paulo, em três números.</h2><p>Do jeito que aparece para quem vende endoprótese de aorta no estado. Dados de dezembro de 2026.</p></div>
          <div className="lp-ex-n">
            <div><b className="up">+11%</b><span>procedimentos de aorta pagos pelo SUS em São Paulo nos últimos 12 meses</span></div>
            <div><b className="pi">R$ 19,5 mi</b><span>pagos pelo SUS no estado no mesmo período</span></div>
            <div><b className="ro">4</b><span>especialistas do hospital que lidera o estado palestram sobre aorta nos congressos</span></div>
          </div>
        </div>
      </section>

      {/* CONFIANÇA */}
      <section className="lp-sec alt" id="confianca">
        <div className="lp-head"><div className="lp-eyebrow"><i className="lp-dot a" />Confiança</div><h2>Feita para passar pelo jurídico e pelo compliance.</h2></div>
        <div className="lp-trust4">
          <div><Ico p={I.doc} c="p" /><b>Só fontes públicas e oficiais</b><span>DATASUS (SIH, CNES, SIGTAP), PNCP, ANS, ClinicalTrials.gov, OpenAlex e as programações publicadas pelos congressos.</span></div>
          <div><Ico p={I.pulse} c="a" /><b>Fato, projeção ou estimativa: sempre dito</b><span>Fatos com fonte e data. Projeções com faixa provável de 95% e método à vista. Estimativas marcadas como piso ou categoria aproximada.</span></div>
          <div><Ico p={I.shield} c="r" /><b>LGPD e CFM</b><span>Nenhuma nota ou ranking de médicos. Só fatos públicos, com exclusão a qualquer pedido.</span></div>
          <div><Ico p={I.lock} c="l" /><b>Ambiente exclusivo</b><span>Cada empresa vê só os próprios dados. Nenhum cliente sabe quem mais usa a Lonora.</span></div>
        </div>
      </section>

      {/* LONGECTA */}
      <section className="lp-sec" id="quem-faz">
        <div className="lp-who-made">
          <div className="lp-big">50+</div>
          <div><div className="lp-eyebrow"><i className="lp-dot r" />Quem está por trás</div><h2>Feita por quem vive o congresso por dentro.</h2><p>A Lonora nasceu na Longecta, agência de Curitiba que já comunicou mais de 50 congressos médicos no Brasil. Conhecemos as sociedades, as programações e o calendário de cada especialidade, e transformamos isso em dado para a indústria.</p></div>
        </div>
      </section>

      {/* CONTRATAR */}
      <section className="lp-sec alt" id="contratar">
        <div className="lp-head"><div className="lp-eyebrow"><i className="lp-dot p" />Como contratar</div><h2>Do tamanho da sua operação.</h2></div>
        <div className="lp-plans">
          <div><Ico p={I.spark} c="r" /><b>Por especialidade e linha</b><span>Vascular, cardiologia, urologia e ortopedia, com as linhas de produto que a sua empresa trabalha.</span></div>
          <div><Ico p={I.cal} c="p" /><b>Piloto de 90 dias</b><span>Comece com uma linha e um território. Amplie quando a equipe estiver usando.</span></div>
          <div><Ico p={I.team} c="a" /><b>Equipe inteira</b><span>Acessos por pessoa, com o mesmo ambiente para marketing, vendas e acesso a mercado.</span></div>
          <div><Ico p={I.out} c="l" /><b>Leva para o seu CRM</b><span>Exportação para planilha, Salesforce e Veeva, só com dados das instituições.</span></div>
        </div>
      </section>

      {/* RAIO-X */}
      <section className="lp-sec" id="raio-x">
        <div className="lp-rx">
          <div className="lp-rx-t"><div className="lp-eyebrow"><i className="lp-dot a live" />Sem custo</div><h2>Receba o Raio-X da sua linha.</h2><p>Uma página com o volume no SUS, o crescimento, os hospitais que lideram e os próximos congressos com o tema, no território que você escolher.</p>
            <a className="lp-mail" href={`mailto:${MAIL}?subject=${encodeURIComponent("Raio-X da minha linha · Lonora")}`}>Prefere e-mail? {MAIL}</a></div>
          <form className="lp-form" onSubmit={(e) => { e.preventDefault(); window.open(raio, "_blank", "noopener"); }}>
            <label><span>Empresa</span><input value={f.empresa} onChange={(e) => setF({ ...f, empresa: e.target.value })} placeholder="Nome da empresa" required /></label>
            <label><span>Seu nome</span><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Como podemos te chamar" required /></label>
            <label><span>Linha de produto</span><select value={f.linha} onChange={(e) => setF({ ...f, linha: e.target.value })}>{LINHAS.map((l) => <option key={l}>{l}</option>)}</select></label>
            <label><span>Território</span><select value={f.uf} onChange={(e) => setF({ ...f, uf: e.target.value })}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
            <button className="lp-btn" type="submit">Pedir o Raio-X pelo WhatsApp {I.arrow}</button>
            <small>Usamos esses dados só para responder ao seu pedido.</small>
          </form>
        </div>
      </section>

      <footer className="lp-foot">
        <div className="lp-brand"><span className="lp-tile"><Brain size={15} stroke={1.6} /></span>Lonora<small>uma empresa Longecta · Curitiba/PR</small></div>
        <div className="lp-foot-l"><a href="/privacidade">Privacidade e termos</a><a href={`mailto:${MAIL}`}>{MAIL}</a><a href="/login">Acessar conta</a></div>
        <p>Conteúdo informativo, não é recomendação comercial.</p>
      </footer>
    </div>
  );
}
