"use client";
import "./landing.css";
import { useEffect, useRef, useState } from "react";
import { Brain } from "@/components/Brand";
import { safeHref } from "@/components/ui";

/**
 * Página pública /conheca — apresentação comercial antes do login (dez/2026).
 * Conceito: estúdio cinza-gelo com cartões flutuantes em profundidade (referência Carl Hauser) + aurora nas cores da marca.
 * Narrativa: promessa → ponto cego → a ponte do congresso (coração) → como funciona → ganhos por perfil → antes × depois
 * → confiança → objeções → quem faz → Raio-X → chamada final.
 * Números = foto da base em 18/12/2026 (SUS: 12 meses até out/2026). Atualizar à mão quando a base crescer.
 */
const WA = "5541995512128";
const MAIL = "projetos@longecta.com";
const wa = (msg: string) => `https://wa.me/${WA}?text=${encodeURIComponent(msg)}`;
const DEMO = wa("Olá! Quero agendar uma demonstração da Lonora.");

const LINHAS = ["Aorta (EVAR · TEVAR)", "Doença arterial periférica", "Varizes e doença venosa", "Acesso para hemodiálise", "Trombose venosa", "Carótidas", "Embolização", "Angioplastia coronária", "Valvas cardíacas e TAVI", "Marcapasso, CDI e ablação", "Insuficiência cardíaca", "Cálculo urinário e endourologia", "Próstata", "Uro-oncologia", "Incontinência", "Prótese de quadril", "Prótese de joelho", "Coluna", "Ombro", "Medicina esportiva", "Outra linha"];
const UFS = ["Brasil inteiro", "AC", "AL", "AM", "AP", "BA", "CE", "DF", "ES", "GO", "MA", "MG", "MS", "MT", "PA", "PB", "PE", "PI", "PR", "RJ", "RN", "RO", "RR", "RS", "SC", "SE", "SP", "TO"];

const PROOF: [number, string, string, (n: number) => string][] = [
  [1.89, "milhão", "de procedimentos acompanhados no SUS em 12 meses, em 30 linhas de produto", (n) => n.toFixed(2).replace(".", ",")],
  [6.8, "bilhões de reais", "pagos pelo SUS nessas linhas no mesmo período", (n) => n.toFixed(1).replace(".", ",")],
  [709, "congressos", "mapeados desde 2021, em 7 especialidades", (n) => `${Math.round(n)}`],
  [11.6, "mil participações", "lidas nas programações científicas", (n) => n.toFixed(1).replace(".", ",")],
  [4241, "hospitais", "com produção no SUS, ligados ao cadastro nacional", (n) => Math.round(n).toLocaleString("pt-BR")],
  [2913, "editais públicos", "de dispositivos médicos acompanhados", (n) => Math.round(n).toLocaleString("pt-BR")],
];

const PAIN = [
  ["Congresso escolhido por costume.", "A cota é renovada porque sempre foi, sem medir quanto do mercado da sua linha está naquele palco."],
  ["Dados espalhados.", "SUS, hospitais, licitações, planos e ciência ficam em mais de 12 bases públicas, cada uma com um código e um formato."],
  ["Informação atrasada.", "Quando a planilha fica pronta, o edital já fechou e a programação do congresso já mudou."],
];

/** O que a pessoa entende nos primeiros segundos: o que é, o que recebe, como ajuda. */
const GET = [
  { img: "cirurgia", k: "Mercado", t: "Onde está o volume", d: "Os hospitais que mais fazem os procedimentos da sua linha, no SUS e nos planos de saúde, e quem está crescendo.", c: "pisc" },
  { img: "plateia", k: "Congressos", t: "Quem sobe ao palco", d: "Os congressos que vão falar do seu tema, quem palestra e em qual hospital cada palestrante atua.", c: "roxo" },
  { img: "sala", k: "Licitações e ciência", t: "O que está acontecendo agora", d: "Editais públicos da sua linha, preço homologado e estudos clínicos em andamento, hospital por hospital.", c: "agua" },
];

const BRIDGE: { k: string; t: string; d: string; n: string; u: string; c: string; img: string }[] = [
  { k: "Palco", t: "Lemos cada programação.", d: "Quem fala, sobre o quê, em que papel e em qual edição. Nacionais e regionais.", n: "11,6 mil", u: "participações lidas", c: "roxo", img: "palco" },
  { k: "Palestrante", t: "Reconhecemos cada pessoa.", d: "Grafias diferentes do mesmo médico viram uma ficha só. Sem nota, sem ranking: só fatos em ordem alfabética.", n: "A–Z", u: "fatos públicos, nunca nota", c: "roxo", img: "palestrante" },
  { k: "Hospital", t: "Ligamos ao hospital onde atua.", d: "Pelo cadastro nacional de estabelecimentos, com especialidade, capacidade e equipamento.", n: "4.241", u: "hospitais com produção", c: "pisc", img: "hospital" },
  { k: "Mercado", t: "Medimos o que esse hospital opera.", d: "Volume e valor da sua linha no SUS, nos planos de saúde e no particular, mês a mês.", n: "R$ 6,8 bi", u: "pagos pelo SUS em 12 meses", c: "pisc", img: "cirurgia" },
  { k: "Licitação", t: "Cruzamos com as licitações dele.", d: "Editais públicos da sua linha, atas de registro de preço e preço homologado, sem nome de fornecedor.", n: "2.913", u: "editais acompanhados", c: "agua", img: "sala" },
  { k: "Ciência", t: "Somamos o que ele pesquisa.", d: "Publicações com autoria brasileira e estudos clínicos ativos em cada hospital.", n: "7,6 mil", u: "publicações · 537 estudos", c: "agua", img: "ciencia" },
  { k: "Sua carteira", t: "E mostramos onde estão as suas contas.", d: "Quantas contas da sua carteira terão especialistas naquele palco. Só você vê.", n: "1 palco", u: "o mercado inteiro por trás", c: "lara", img: "plateia" },
];

const STEPS = [
  { n: "01", t: "Escolha", d: "A linha de produto e os estados que interessam. Leva menos de um minuto e fica salvo para a equipe inteira." },
  { n: "02", t: "Veja", d: "Hospitais, congressos, licitações e estudos da sua linha numa tela só, com fonte e data em cada número." },
  { n: "03", t: "Aja", d: "Ficha de visita do hospital, resumo do que mudou na semana e exportação para planilha, Salesforce ou Veeva." },
];

const WHO = [
  { c: "roxo", k: "Marketing e eventos", q: "Em quais congressos a minha linha é discutida, e quanto mercado está naquele palco?", g: ["Peso da linha em cada programação, edição a edição", "Hospitais e volume por trás dos palestrantes"] },
  { c: "pisc", k: "Vendas e contas-chave", q: "Quais hospitais priorizar no meu território, e o que mudou neles?", g: ["Índice transparente de cada instituição", "Ficha de visita e exportação para o CRM"] },
  { c: "agua", k: "Acesso a mercado", q: "Quanto o SUS e os planos pagam, e onde há edital aberto agora?", g: ["Valores pagos por estado e por hospital", "Editais, atas vencendo e preço homologado"] },
  { c: "lara", k: "Assuntos médicos e inteligência", q: "Quem estuda o meu tema, onde, e o que está nascendo nos congressos?", g: ["Temas em alta e tema nacional × regional", "Publicações e estudos clínicos por hospital"] },
];

const VS: [string, string, string][] = [
  ["Congressos", "Lista de datas e a cota do ano anterior", "Programação lida e ligada ao mercado de cada palestrante"],
  ["Hospitais", "Visita guiada pela intuição do território", "Volume, crescimento, capacidade e compras em uma ficha"],
  ["Licitações", "Edital descoberto quando já está fechando", "Edital aberto, ata vencendo e preço homologado no mesmo lugar"],
  ["Atualização", "Relatório anual, já velho na entrega", "Robôs todos os dias, com data em cada número"],
  ["Compliance", "Lista de médicos com nota e sem origem", "Só fatos públicos, sem ranking de médico, com fonte"],
  ["Sigilo", "Planilha circulando por e-mail", "Ambiente exclusivo: ninguém sabe quem mais é cliente"],
];

const TRUST = [
  ["Só fontes públicas e oficiais", "DATASUS (SIH, SIA, CIHA, CNES, SIGTAP), PNCP, ANS, Anvisa, ClinicalTrials.gov, OpenAlex e as programações publicadas pelos congressos."],
  ["Fato, projeção ou estimativa", "Cada número diz o que é. Fatos com fonte e data; projeções com faixa provável de 95% e método à vista; estimativas marcadas como piso."],
  ["LGPD e CFM", "Nenhuma nota, ranking ou rótulo de influência para médicos. Exclusão atendida a qualquer pedido."],
  ["Neutra com os congressos", "Mostramos fatos de cada programação. Não indicamos onde patrocinar e não interferimos em programação nem em palestrantes."],
];

const FAQ: [string, string][] = [
  ["Vocês dão nota ou ranking para médicos?", "Não. A Lonora mostra só fatos públicos (onde a pessoa palestrou, em que papel, em qual hospital atua), em ordem alfabética. Nota existe apenas para instituições, com cada ponto explicado. É o que pedem a LGPD e o CFM."],
  ["Meu concorrente vai saber que eu uso? Vai ver minha carteira?", "Não. Cada empresa entra no próprio ambiente. Carteira, itens salvos, portfólio e participação em licitações ficam só no seu acesso, e a lista de clientes não aparece para ninguém."],
  ["Vocês indicam em qual congresso patrocinar?", "Não. Mostramos os fatos de cada programação lado a lado, sem nota e sem ranking de congresso. A decisão é da sua equipe, com base em dados."],
  ["De onde vêm os dados? É permitido usar?", "De bases públicas e oficiais do governo e das próprias programações publicadas pelos congressos. Nada de CPF, CRM ou dado sensível. Bloqueio de site nunca é contornado."],
  ["E se um número estiver errado ou desatualizado?", "Todo número mostra a fonte e até quando a base vai. Falta de dado aparece como lacuna, nunca como zero, e o que não fecha fica retido para conferência antes de entrar."],
  ["Serve para farmacêutica, ou só para dispositivos?", "Serve para as duas. Congressos, palestrantes, hospitais, estudos clínicos e publicações valem para qualquer empresa que investe em congressos. O volume de procedimentos no SUS e as licitações são medidos por linha de dispositivo médico."],
  ["A minha linha está coberta?", "Congressos em 7 especialidades. Mercado em 34 linhas de vascular, cardiologia, urologia e ortopedia. Se a sua linha ainda não estiver lá, o Raio-X mostra o que já existe e o que entra na sequência."],
  ["Preciso integrar com o meu CRM?", "Não. A Lonora funciona no navegador e no celular. Quando quiser, exporta as contas para planilha, Salesforce ou Veeva, usando o código oficial do hospital."],
  ["Como começo, e em quanto tempo?", "Com um piloto de 90 dias: uma linha, um território e a sua equipe com acesso. Em poucos dias o ambiente está no ar, e você amplia quando a equipe estiver usando."],
];

const I = {
  arrow: <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>,
  plus: <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>,
};

function Count({ to, fmt }: { to: number; fmt: (n: number) => string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [v, setV] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return; io.disconnect();
      const t0 = performance.now(), dur = 1600;
      const step = (t: number) => { const k = Math.min(1, (t - t0) / dur); setV(to * (1 - Math.pow(1 - k, 4))); if (k < 1) requestAnimationFrame(step); };
      requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el); return () => io.disconnect();
  }, [to]);
  return <span ref={ref}>{fmt(v)}</span>;
}

export default function Landing() {
  const root = useRef<HTMLDivElement>(null);
  const bridge = useRef<HTMLElement>(null);
  const [scrolled, setScrolled] = useState(false);
  const [step, setStep] = useState(0);
  const [open, setOpen] = useState<number | null>(0);
  const [f, setF] = useState({ empresa: "", nome: "", linha: LINHAS[0], uf: "Brasil inteiro" });
  const raio = wa(`Olá! Quero receber o Raio-X da minha linha na Lonora.\n\nEmpresa: ${f.empresa || "—"}\nNome: ${f.nome || "—"}\nLinha de produto: ${f.linha}\nTerritório: ${f.uf}`);

  // movimento: rolagem (paralaxe, ponte, inclinação) + ponteiro (profundidade do hero), num único quadro por vez
  useEffect(() => {
    const el = root.current; if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let mx = 0, my = 0, raf = 0, last = -1;
    const depth = [...el.querySelectorAll<HTMLElement>("[data-depth]")];
    const tilts = [...el.querySelectorAll<HTMLElement>("[data-tilt]")];
    const frame = () => {
      raf = 0;
      const y = window.scrollY, vh = window.innerHeight;
      setScrolled(y > 14);
      if (!reduce) {
        for (const d of depth) {
          const k = Number(d.dataset.depth || 0);
          d.style.transform = `translate3d(${(mx * k * 26).toFixed(2)}px, ${(my * k * 18 - y * k * 0.22).toFixed(2)}px, 0) rotateX(${(-my * k * 5).toFixed(2)}deg) rotateY(${(mx * k * 7).toFixed(2)}deg)`;
        }
        for (const t of tilts) {
          const r = t.getBoundingClientRect();
          const p = Math.min(1, Math.max(0, (r.top - vh * 0.18) / (vh * 0.75)));
          t.style.setProperty("--t", p.toFixed(3));
        }
      }
      const b = bridge.current;
      if (b) {
        const r = b.getBoundingClientRect();
        const p = Math.min(1, Math.max(0, -r.top / Math.max(1, r.height - vh)));
        b.style.setProperty("--p", p.toFixed(4));
        const s = Math.min(BRIDGE.length - 1, Math.floor(p * BRIDGE.length * 0.999));
        if (s !== last) { last = s; setStep(s); }
      }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(frame); };
    const move = (e: PointerEvent) => { mx = e.clientX / window.innerWidth - 0.5; my = e.clientY / window.innerHeight - 0.5; ask(); };
    window.addEventListener("scroll", ask, { passive: true });
    window.addEventListener("resize", ask);
    if (!reduce) window.addEventListener("pointermove", move, { passive: true });
    frame();
    // revelação ao entrar na tela
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: 0.16, rootMargin: "0px 0px -6% 0px" });
    el.querySelectorAll(".rv").forEach((n) => io.observe(n));
    return () => { window.removeEventListener("scroll", ask); window.removeEventListener("resize", ask); window.removeEventListener("pointermove", move); if (raf) cancelAnimationFrame(raf); io.disconnect(); };
  }, []);

  const B = BRIDGE[step];
  return (
    <div className="lx" ref={root}>
      {/* NAVEGAÇÃO */}
      <header className={`lx-nav ${scrolled ? "on" : ""}`}>
        <a className="lx-brand" href="#topo" aria-label="Lonora, início"><span className="lx-tile"><Brain size={16} stroke={1.6} /></span>Lonora</a>
        <nav aria-label="Seções">
          <a href="#o-que-e">O que é</a><a href="#ponte">Como liga</a><a href="#para-quem">Para quem</a><a href="#confianca">Confiança</a><a href="#perguntas">Perguntas</a>
        </nav>
        <div className="lx-nav-r"><a className="lx-link" href="/login">Entrar</a><a className="lx-btn sm" href={safeHref(DEMO)} target="_blank" rel="noopener noreferrer"><span className="lx-l">Agendar demonstração</span><span className="lx-s">Demonstração</span></a></div>
      </header>

      {/* 1 · PROMESSA */}
      <section className="lx-hero" id="topo">
        <div className="lx-aurora" aria-hidden />
        <div className="lx-floor" aria-hidden />
        <div className="lx-hero-t">
          <div className="lx-eyebrow rv"><i className="lx-dot live" />Inteligência de congressos e mercado para a indústria da saúde</div>
          <h1 className="rv d1">Saiba onde o seu mercado acontece.<br /><em>Antes de todo mundo.</em></h1>
          <p className="lx-lead rv d2">A Lonora acompanha todos os dias os <b>congressos médicos do Brasil</b>, lê cada programação e liga <b>quem palestra</b> ao <b>hospital onde atua</b>. Junto, mostra o que esse hospital opera no <b>SUS</b> e nos <b>planos de saúde</b>, as <b>licitações</b> e os <b>estudos clínicos</b>. Assim, a sua empresa decide com dados onde investir em congressos, quais hospitais priorizar e quando agir.</p>
          <div className="lx-for rv d2"><span>Para</span><b>Dispositivos médicos</b><b>Farmacêuticas</b><b>Distribuidores</b></div>
          <div className="lx-ctas rv d3">
            <a className="lx-btn" href={safeHref(DEMO)} target="_blank" rel="noopener noreferrer">Agendar demonstração {I.arrow}</a>
            <a className="lx-btn ghost" href="#raio-x">Receber o Raio-X da minha linha</a>
          </div>
          <ul className="lx-trust rv d4"><li><i className="lx-dot a" />Só dados públicos e oficiais</li><li><i className="lx-dot p" />Fonte e data em cada número</li><li><i className="lx-dot r" />Nenhum concorrente vê o seu ambiente</li></ul>
        </div>

        <div className="lx-stage" aria-label="Exemplo real: aorta em São Paulo, dezembro de 2026">
          <figure className="lx-photo" data-depth="0.22"><img src="/conheca/fotos/palco.jpg" alt="Plateia de um congresso médico" fetchPriority="high" /><figcaption><i className="lx-dot r live" />Exemplo · aorta em São Paulo</figcaption></figure>
          <div className="lx-orb" data-depth="0.35" aria-hidden><svg viewBox="0 0 400 400"><defs><linearGradient id="lxg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8B6CF0" /><stop offset=".55" stopColor="#1EA8E0" /><stop offset="1" stopColor="#1FC8B0" /></linearGradient></defs>{[170, 130, 90].map((r, i) => <g key={r} className={`o o${i}`}><circle cx="200" cy="200" r={r} fill="none" stroke="rgba(16,24,40,.07)" /><circle cx="200" cy="200" r={r} fill="none" stroke={i === 2 ? "#F59A4A" : "url(#lxg)"} strokeWidth="1.4" strokeLinecap="round" strokeDasharray={`${[260, 190, 80][i]} 2000`} /></g>)}</svg></div>
          <div className="lx-card dark" data-depth="0.6">
            <div className="lx-card-h"><span><b>Aorta</b><small>São Paulo</small></span><i className="lx-x" aria-hidden /></div>
            <div className="lx-big">+6<sup>%</sup></div>
            <div className="lx-card-f"><span>procedimentos no SUS<br />últimos 12 meses</span><span className="lx-live"><i className="lx-dot a" />dez/2026</span></div>
          </div>
          <div className="lx-card glass" data-depth="1">
            <div className="lx-card-h"><span><small>Pagos pelo SUS no estado</small></span><i className="lx-x" aria-hidden /></div>
            <div className="lx-mid">R$ 18,7 <small>mi</small></div>
            <div className="lx-mini"><span><b>Hospitais</b>41 no estado</span><span><b>Maior</b>18% do volume</span><span><b>Período</b>nov/25–out/26</span></div>
          </div>
          <div className="lx-chip" data-depth="1.35"><i className="lx-dot r" />788 procedimentos de aorta no SUS em São Paulo em 12 meses</div>
        </div>
        <a className="lx-scroll" href="#prova" aria-label="Rolar para baixo"><i /></a>
      </section>

      {/* 1b · O QUE É, EM SEGUNDOS */}
      <section className="lx-sec lx-get" id="o-que-e">
        <div className="lx-head"><div className="lx-eyebrow rv"><i className="lx-dot a" />O que você recebe</div><h2 className="rv d1">Três respostas sobre a sua linha.<br /><span>Numa tela só.</span></h2></div>
        <div className="lx-get-g">
          {GET.map((g, i) => <article key={g.k} className={`rv d${i + 1} c-${g.c}`}><div className="lx-get-ph"><img src={`/conheca/fotos/${g.img}.jpg`} alt="" loading="lazy" /><span>{g.k}</span></div><h3>{g.t}</h3><p>{g.d}</p></article>)}
        </div>
        <p className="lx-get-n rv"><b>Como isso ajuda:</b> a sua equipe sabe em quais hospitais focar, quais congressos discutem o tema e quando agir, com fonte e data em cada número.</p>
      </section>

      {/* 2 · PROVA */}
      <section className="lx-proof" id="prova">
        {PROOF.map(([n, u, d, fmt], i) => <div key={u} className={`rv d${(i % 3) + 1}`}><b><Count to={n} fmt={fmt} /></b><em>{u}</em><span>{d}</span></div>)}
        <p className="lx-proof-n rv"><i className="lx-dot a live" />Foto da base em 18 de dezembro de 2026 · DATASUS, CNES, PNCP, ANS, Anvisa, ClinicalTrials.gov, OpenAlex e programações oficiais</p>
      </section>

      {/* 3 · PONTO CEGO */}
      <section className="lx-sec" id="problema">
        <div className="lx-head"><div className="lx-eyebrow rv"><i className="lx-dot l" />O problema</div><h2 className="rv d1">Sem a Lonora, essas respostas<br />levam semanas.</h2></div>
        <div className="lx-pain">
          {PAIN.map(([t, d], i) => <article key={t} className={`rv d${i + 1}`}><span className="lx-n">0{i + 1}</span><h3>{t}</h3><p>{d}</p></article>)}
        </div>
        <p className="lx-punch rv">A Lonora junta tudo. <span>Todos os dias.</span></p>
      </section>

      {/* 4 · A PONTE (o coração) */}
      <section className="lx-bridge" id="ponte" ref={bridge}>
        <div className="lx-pin">
          <div className="lx-bphoto" aria-hidden>{BRIDGE.map((b, i) => <img key={b.k} src={`/conheca/fotos/${b.img}.jpg`} alt="" loading="lazy" className={i === step ? "on" : ""} />)}</div>
          <div className="lx-aurora dark" aria-hidden />
          <div className="lx-bridge-top">
            <div className="lx-eyebrow d"><i className="lx-dot r live" />Como a Lonora liga as informações</div>
            <h2>Do palco do congresso<br /><span>até a sua carteira.</span></h2>
          </div>
          <div className="lx-bridge-main">
            <div className="lx-bcount"><b>{String(step + 1).padStart(2, "0")}</b><span>/ {String(BRIDGE.length).padStart(2, "0")}</span></div>
            <div className="lx-bcopy" key={step}>
              <div className={`lx-bk c-${B.c}`}>{B.k}</div>
              <h3>{B.t}</h3>
              <p>{B.d}</p>
            </div>
            <div className="lx-bstat" key={`s${step}`}><b>{B.n}</b><span>{B.u}</span></div>
          </div>
          <div className="lx-chain" aria-hidden>
            <div className="lx-rail"><i /></div>
            {BRIDGE.map((b, i) => <div key={b.k} className={`lx-node c-${b.c} ${i <= step ? "on" : ""} ${i === step ? "now" : ""}`}><i /><span>{b.k}</span></div>)}
          </div>
          {/* versão empilhada (celular) */}
          <ol className="lx-blist">
            {BRIDGE.map((b) => <li key={b.k} className="rv"><img className="lx-bli" src={`/conheca/fotos/${b.img}.jpg`} alt="" loading="lazy" /><div className={`lx-bk c-${b.c}`}>{b.k}</div><h3>{b.t}</h3><p>{b.d}</p><div className="lx-bstat sm"><b>{b.n}</b><span>{b.u}</span></div></li>)}
          </ol>
        </div>
      </section>

      {/* 5 · COMO FUNCIONA */}
      <section className="lx-sec" id="como">
        <div className="lx-head"><div className="lx-eyebrow rv"><i className="lx-dot p" />Como funciona</div><h2 className="rv d1">Como funciona,<br /><span>em 3 passos.</span></h2></div>
        <div className="lx-steps">
          {STEPS.map((s, i) => <div key={s.n} className={`rv d${i + 1}`}><span className="lx-n">{s.n}</span><h3>{s.t}</h3><p>{s.d}</p></div>)}
        </div>
        <div className="lx-tilt" data-tilt>
          <div className="lx-win"><div className="lx-win-b"><i /><i /><i /><span>lonora · briefing executivo</span></div><img src="/conheca/briefing.jpg" alt="Briefing executivo da Lonora" loading="lazy" /></div>
          <div className="lx-win side l"><img src="/conheca/eventos.jpg" alt="Fatos por congresso na Lonora" loading="lazy" /></div>
          <div className="lx-win side r"><img src="/conheca/mapa.jpg" alt="Território na Lonora" loading="lazy" /></div>
        </div>
      </section>

      {/* 6 · PARA QUEM */}
      <section className="lx-sec alt" id="para-quem">
        <div className="lx-head"><div className="lx-eyebrow rv"><i className="lx-dot a" />O que você ganha</div><h2 className="rv d1">Uma pergunta respondida<br />para cada time.</h2></div>
        <div className="lx-who">
          {WHO.map((w, i) => <article key={w.k} className={`rv d${(i % 4) + 1} c-${w.c}`}><small>{w.k}</small><h3>“{w.q}”</h3><ul>{w.g.map((g) => <li key={g}>{g}</li>)}</ul></article>)}
        </div>
      </section>

      {/* 7 · ANTES × DEPOIS */}
      <section className="lx-sec" id="antes-depois">
        <div className="lx-head"><div className="lx-eyebrow rv"><i className="lx-dot r" />Antes e depois</div><h2 className="rv d1">Antes e depois<br /><span>da Lonora.</span></h2></div>
        <div className="lx-vs rv">
          <div className="lx-vs-h"><span /><span>Do jeito de sempre</span><span>Com a Lonora</span></div>
          {VS.map(([k, a, b]) => <div key={k} className="lx-vs-r"><b>{k}</b><span>{a}</span><span>{b}</span></div>)}
        </div>
      </section>

      {/* 8 · CONFIANÇA */}
      <section className="lx-dark" id="confianca">
        <div className="lx-aurora dark soft" aria-hidden />
        <div className="lx-head d"><div className="lx-eyebrow d rv"><i className="lx-dot a" />Confiança</div><h2 className="rv d1">Feita para passar pelo<br />jurídico e pelo compliance.</h2></div>
        <div className="lx-trust4">
          {TRUST.map(([t, d], i) => <div key={t} className={`rv d${i + 1}`}><span className="lx-n">0{i + 1}</span><b>{t}</b><p>{d}</p></div>)}
        </div>
      </section>

      {/* 9 · OBJEÇÕES */}
      <section className="lx-sec" id="perguntas">
        <div className="lx-faq">
          <div className="lx-head left"><div className="lx-eyebrow rv"><i className="lx-dot p" />Perguntas diretas</div><h2 className="rv d1">O que todo diretor<br />pergunta antes.</h2><p className="rv d2">E as respostas, sem letra miúda.</p></div>
          <div className="lx-acc">
            {FAQ.map(([q, a], i) => (
              <div key={q} className={`lx-q ${open === i ? "on" : ""}`}>
                <button onClick={() => setOpen(open === i ? null : i)} aria-expanded={open === i}><span>{q}</span>{I.plus}</button>
                <div className="lx-a"><p>{a}</p></div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 10 · QUEM FAZ */}
      <section className="lx-sec alt" id="quem-faz">
        <div className="lx-made">
          <div className="lx-made-n rv">50<sup>+</sup></div>
          <div className="rv d1"><div className="lx-eyebrow"><i className="lx-dot r" />Quem está por trás</div><h2>Nascemos dentro do congresso.</h2><p>A Lonora é da Longecta, agência de Curitiba que já comunicou mais de 50 congressos médicos no Brasil. Conhecemos as sociedades, as programações e o calendário de cada especialidade, e transformamos esse conhecimento em dado para a indústria.</p></div>
        </div>
      </section>

      {/* 11 · RAIO-X */}
      <section className="lx-sec" id="raio-x">
        <div className="lx-rx rv">
          <div className="lx-rx-t"><div className="lx-eyebrow"><i className="lx-dot a live" />Sem custo</div><h2>Receba o Raio-X<br />da sua linha.</h2><p>Uma página com o volume no SUS, o crescimento, os hospitais que lideram e os próximos congressos com o tema, no território que você escolher.</p>
            <a className="lx-mail" href={`mailto:${MAIL}?subject=${encodeURIComponent("Raio-X da minha linha · Lonora")}`}>Prefere e-mail? {MAIL}</a></div>
          <form className="lx-form" onSubmit={(e) => { e.preventDefault(); window.open(raio, "_blank", "noopener"); }}>
            <label><span>Empresa</span><input value={f.empresa} onChange={(e) => setF({ ...f, empresa: e.target.value })} placeholder="Nome da empresa" required /></label>
            <label><span>Seu nome</span><input value={f.nome} onChange={(e) => setF({ ...f, nome: e.target.value })} placeholder="Como podemos te chamar" required /></label>
            <label><span>Linha de produto</span><select value={f.linha} onChange={(e) => setF({ ...f, linha: e.target.value })}>{LINHAS.map((l) => <option key={l}>{l}</option>)}</select></label>
            <label><span>Território</span><select value={f.uf} onChange={(e) => setF({ ...f, uf: e.target.value })}>{UFS.map((u) => <option key={u}>{u}</option>)}</select></label>
            <button className="lx-btn" type="submit">Pedir o Raio-X pelo WhatsApp {I.arrow}</button>
            <small>Usamos esses dados só para responder ao seu pedido.</small>
          </form>
        </div>
      </section>

      {/* 12 · CHAMADA FINAL */}
      <section className="lx-final">
        <div className="lx-aurora dark" aria-hidden />
        <div className="lx-final-t">
          <div className="lx-eyebrow d rv"><i className="lx-dot r live" />Próximo passo</div>
          <h2 className="rv d1">Veja a sua linha de produto na Lonora.<br /><span>Com os dados do seu território.</span></h2>
          <div className="lx-ctas c rv d2"><a className="lx-btn light" href={safeHref(DEMO)} target="_blank" rel="noopener noreferrer">Agendar demonstração {I.arrow}</a><a className="lx-btn ghost d" href="/login">Já sou cliente · Entrar</a></div>
          <p className="lx-final-n rv d3">Piloto de 90 dias com uma linha e um território.</p>
        </div>
      </section>

      <footer className="lx-foot">
        <div className="lx-brand"><span className="lx-tile"><Brain size={15} stroke={1.6} /></span>Lonora<small>uma empresa Longecta · Curitiba/PR</small></div>
        <div className="lx-foot-l"><a href="/privacidade">Privacidade</a><a href="/termos">Termos de uso</a><a href={`mailto:${MAIL}`}>{MAIL}</a><a href="/login">Entrar</a></div>
        <p>Conteúdo informativo, não é recomendação comercial. Fotos ilustrativas.</p>
      </footer>
    </div>
  );
}
