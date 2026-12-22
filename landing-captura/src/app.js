(() => {
  "use strict";
  const D = window.__D, M = D.mercado, C = D.cong;
  const API = "https://xaadhhcqkgwnbizclmqx.supabase.co/functions/v1/lonora-leads";
  const WA = "5541995512128";
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const T0 = Date.now();
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const AREAS = [["vascular", "Vascular"], ["cardiologia", "Cardiologia"], ["urologia", "Urologia"], ["ortopedia", "Ortopedia"], ["oncologia", "Oncologia"], ["endocrinologia", "Endocrinologia"], ["hematologia", "Hematologia"]];
  const UFN = { AC: "Acre", AL: "Alagoas", AM: "Amazonas", AP: "Amapá", BA: "Bahia", CE: "Ceará", DF: "Distrito Federal", ES: "Espírito Santo", GO: "Goiás", MA: "Maranhão", MG: "Minas Gerais", MS: "Mato Grosso do Sul", MT: "Mato Grosso", PA: "Pará", PB: "Paraíba", PE: "Pernambuco", PI: "Piauí", PR: "Paraná", RJ: "Rio de Janeiro", RN: "Rio Grande do Norte", RO: "Rondônia", RR: "Roraima", RS: "Rio Grande do Sul", SC: "Santa Catarina", SE: "Sergipe", SP: "São Paulo", TO: "Tocantins" };
  // mapa em grade (coluna, linha)
  const GRID = { RR: [1, 0], AP: [2, 0], AC: [0, 1], AM: [1, 1], PA: [2, 1], MA: [3, 1], CE: [4, 1], RN: [5, 1], RO: [1, 2], MT: [2, 2], TO: [3, 2], PI: [4, 2], PB: [5, 2], MS: [2, 3], GO: [3, 3], BA: [4, 3], PE: [5, 3], DF: [3, 4], AL: [5, 4], SP: [2, 5], MG: [3, 5], ES: [4, 5], SE: [5, 5], PR: [2, 6], RJ: [3, 6], SC: [2, 7], RS: [2, 8] };
  const FAMS = M.fams.filter((f) => f.ufs.BR && f.ufs.BR[1] >= 100);
  const famsOf = (a) => FAMS.filter((f) => f.area === a).sort((x, y) => y.ufs.BR[1] - x.ufs.BR[1]);
  const MES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];
  const refY = +M.ref.slice(0, 4), refM = +M.ref.slice(4);
  const per = `${MES[refM % 12]}/${String(refM === 12 ? refY : refY - 1).slice(2)} a ${MES[refM - 1]}/${String(refY).slice(2)}`;

  const nf = (n) => Math.round(n).toLocaleString("pt-BR");
  const money = (v) => v >= 1e9 ? `R$ ${(v / 1e9).toFixed(2).replace(".", ",")} bi` : v >= 1e6 ? `R$ ${(v / 1e6).toFixed(1).replace(".", ",")} mi` : v >= 1e3 ? `R$ ${Math.round(v / 1e3)} mil` : `R$ ${Math.round(v)}`;
  const today = new Date(new Date().toLocaleString("en-US", { timeZone: "America/Sao_Paulo" })); today.setHours(0, 0, 0, 0);
  const dOf = (s) => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
  const upcoming = C.prox.filter((c) => dOf(c[3] || c[2]) >= today);

  // ---------- estado ----------
  const st = { area: "vascular", fam: "", uf: "SP" };
  try { const q = new URLSearchParams(location.search); const a = q.get("area"); if (a && AREAS.some((x) => x[0] === a)) st.area = a; const u = (q.get("uf") || "").toUpperCase(); if (UFN[u]) st.uf = u; } catch {}
  const pickFam = () => { const l = famsOf(st.area); if (!l.some((f) => f.id === st.fam)) st.fam = (l.find((f) => f.id === "aorta") || l.find((f) => f.id === "coronaria") || l[0] || {}).id || ""; };
  pickFam();

  // ---------- contagem animada ----------
  const anim = new WeakMap();
  function count(el, to, fmt) {
    const from = anim.get(el) ?? 0; anim.set(el, to);
    if (reduce || !isFinite(to)) { el.textContent = fmt(to); return; }
    const t0 = performance.now(), dur = 900;
    const step = (t) => { const k = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - k, 4); el.textContent = fmt(from + (to - from) * e); if (k < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }

  // ---------- construção ----------
  const areasEl = $("#areas");
  areasEl.innerHTML = AREAS.map(([id, n]) => `<button class="chip" role="tab" type="button" data-a="${id}">${n}</button>`).join("");
  const sUf = $("#sUf"), sLinha = $("#sLinha");
  const ufOpts = `<option value="BR">Brasil inteiro</option>` + Object.keys(UFN).sort((a, b) => UFN[a].localeCompare(UFN[b])).map((u) => `<option value="${u}">${UFN[u]}</option>`).join("");
  sUf.innerHTML = ufOpts;
  const map = $("#map");
  map.innerHTML = Object.entries(GRID).map(([u, [c, r]]) => `<button class="tl" type="button" data-uf="${u}" style="grid-column:${c + 1};grid-row:${r + 1}" aria-label="${UFN[u]}">${u}</button>`).join("");

  function fillLinhas(sel, area, val) {
    const l = famsOf(area);
    sel.innerHTML = l.map((f) => `<option value="${f.id}">${f.label}</option>`).join("");
    if (val) sel.value = val;
  }

  function render() {
    const demo = $("#demo"), fams = famsOf(st.area), has = fams.length > 0;
    demo.classList.toggle("nomkt", !has);
    $$(".chip", areasEl).forEach((b) => { const on = b.dataset.a === st.area; b.classList.toggle("on", on); b.setAttribute("aria-selected", on); });
    if (has) { fillLinhas(sLinha, st.area, st.fam); }
    sUf.value = st.uf;
    const ufLab = st.uf === "BR" ? "Brasil" : UFN[st.uf];
    $("#dsrc").textContent = has ? `Fato · DATASUS/SIH · ${per}` : `Fato · programações oficiais · foto de ${D.cong.foto.split("-").reverse().join("/")}`;

    if (has) {
      const f = fams.find((x) => x.id === st.fam), own = f.ufs[st.uf], semReg = !(own && own[1]), row = semReg ? f.ufs.BR : own; // estado sem registro da linha: mostra o Brasil e diz isso, nunca "0"
      const onde = semReg ? "Brasil" : ufLab;
      const [n, q, p, v, ...sh] = row;
      $("#kQl").textContent = `Procedimentos no SUS · ${onde}${semReg ? ` (${ufLab} não registrou esta linha no período)` : ""}`;
      count($("#kQ"), q, nf);
      count($("#kV"), v, money);
      const g = $("#kG");
      if (p >= 30) { const pct = ((q - p) / p) * 100; g.className = pct >= 0.05 ? "up" : pct <= -0.05 ? "dn" : ""; count(g, pct, (x) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(1).replace(".", ",")}%`); }
      else { anim.set(g, 0); g.className = "na"; g.textContent = q ? "base pequena para comparar" : "sem produção no período"; }
      count($("#kN"), n, nf);
      $("#bars").innerHTML = sh.length ? sh.map((x, i) => `<div class="bar"><em>Hospital ${i + 1}</em><i style="--w:0%"></i><span>${String(x).replace(".", ",")}%</span></div>`).join("") : "";
      requestAnimationFrame(() => $$("#bars i").forEach((b, i) => b.style.setProperty("--w", Math.min(100, sh[i] * (100 / Math.max(sh[0], 1)) ) + "%")));
      // mapa
      const max = Math.max(...Object.keys(GRID).map((u) => (f.ufs[u] || [0, 0])[1]), 1);
      $$(".tl", map).forEach((t) => {
        const qq = (f.ufs[t.dataset.uf] || [0, 0])[1], k = Math.sqrt(qq / max);
        t.style.background = qq ? `rgba(${Math.round(30 - 10 * k)},${Math.round(168 - 48 * k)},${Math.round(224 - 48 * k)},${(0.14 + 0.86 * k).toFixed(2)})` : "rgba(16,24,40,.04)";
        t.style.color = k > 0.45 ? "#fff" : "var(--ink2)";
        t.classList.toggle("on", t.dataset.uf === st.uf);
        t.title = qq ? `${UFN[t.dataset.uf]}: ${nf(qq)} procedimentos` : `${UFN[t.dataset.uf]}: sem registro desta linha no período`;
      });
      // página de exemplo do Raio-X
      $("#pgT").textContent = `Raio-X · ${f.short} · ${onde}`;
      $("#pgQ").textContent = nf(q); $("#pgV").textContent = money(v); $("#pgN").textContent = nf(n);
      $$(".pg-l div").forEach((d, i) => { d.style.display = sh[i] != null ? "" : "none"; if (sh[i] != null) d.querySelector("span").textContent = String(sh[i]).replace(".", ",") + "%"; });
      $("#ctaTxt").innerHTML = `<b>Quer os nomes dos hospitais e a lista completa?</b> Receba o Raio-X de ${f.short.toLowerCase()} · ${ufLab}, grátis.`;
    } else {
      const a = C.areas[st.area] || [0, 0, 0];
      count($("#kC"), a[0], nf); count($("#kP"), a[1], nf);
      $("#ctaTxt").innerHTML = `<b>Quer o calendário completo de ${AREAS.find((x) => x[0] === st.area)[1].toLowerCase()}?</b> Receba grátis, com datas e cidades.`;
    }
    // congressos da área
    const list = upcoming.filter((c) => c[0] === st.area);
    const local = st.uf !== "BR" ? list.filter((c) => c[5] === st.uf) : [];
    const show = [...local, ...list.filter((c) => !local.includes(c))].slice(0, 3);
    $("#cgN").textContent = list.length ? `${list.length} nos próximos 12 meses` : "";
    $("#cgs").innerHTML = show.length ? show.map((c) => {
      const d = dOf(c[2]), dias = Math.round((d - today) / 864e5);
      return `<div class="cg"><time>${String(d.getDate()).padStart(2, "0")} ${MES[d.getMonth()]}<small>${dias <= 0 ? "acontecendo" : `em ${dias} dias`}</small></time><div><b title="${c[1].replace(/"/g, "")}">${c[1]}</b><span>${c[4]} · ${c[5]}${local.includes(c) ? " · no seu estado" : ""}</span></div></div>`;
    }).join("") : `<p class="tip" style="margin:0">Nenhum congresso da área com data publicada nos próximos meses.</p>`;
    syncForm();
  }

  areasEl.addEventListener("click", (e) => { const b = e.target.closest(".chip"); if (!b) return; st.area = b.dataset.a; pickFam(); render(); b.scrollIntoView({ block: "nearest", inline: "center", behavior: reduce ? "auto" : "smooth" }); });
  sLinha.addEventListener("change", () => { st.fam = sLinha.value; render(); });
  sUf.addEventListener("change", () => { st.uf = sUf.value; render(); });
  map.addEventListener("click", (e) => { const t = e.target.closest(".tl"); if (!t) return; st.uf = st.uf === t.dataset.uf ? "BR" : t.dataset.uf; render(); });
  $("#brAll").addEventListener("click", () => { st.uf = "BR"; render(); });

  // ---------- faixa de congressos ----------
  const mq = upcoming.slice(0, 26);
  const item = (c) => { const d = dOf(c[2]); return `<div class="mi"><time>${String(d.getDate()).padStart(2, "0")}<br>${MES[d.getMonth()]}</time><div><b>${c[1]}</b><span>${c[4]} · ${c[5]}</span></div></div>`; };
  $("#track").innerHTML = mq.map(item).join("") + mq.map(item).join("");
  $("#mqH").textContent = `${upcoming.length} próximos congressos já mapeados · fatos publicados, sem indicação`;

  // ---------- números ----------
  const tq = FAMS.reduce((s, f) => s + f.ufs.BR[1], 0), tv = M.fams.reduce((s, f) => s + (f.ufs.BR ? f.ufs.BR[3] : 0), 0);
  const NUMS = [
    [C.total.congressos, (n) => nf(n), "congressos mapeados", "desde 2021, em 7 especialidades"],
    [C.total.palestrantes, (n) => nf(n), "palestrantes", "com participação lida nas programações"],
    [C.total.participacoes / 1000, (n) => n.toFixed(1).replace(".", ",") + " mil", "participações", "palestra, mesa e debate, com fonte"],
    [M.hosp || 4241, (n) => nf(n), "hospitais", "com produção no SUS, ligados ao CNES"],
    [M.fams.reduce((s, f) => s + (f.ufs.BR ? f.ufs.BR[1] : 0), 0) / 1e6, (n) => n.toFixed(2).replace(".", ","), "milhão de procedimentos", `no SUS em 12 meses (${per})`],
    [tv / 1e9, (n) => "R$ " + n.toFixed(1).replace(".", ",") + " bi", "pagos pelo SUS", "nas linhas acompanhadas, mesmo período"],
  ];
  $("#nums").innerHTML = NUMS.map(([, , e, s], i) => `<div><b data-i="${i}">0</b><em>${e}</em><span>${s}</span></div>`).join("");
  void tq;

  // ---------- perguntas ----------
  const FAQ = [
    ["É grátis mesmo?", "Sim. O Raio-X e o calendário são gratuitos e sem compromisso. Não pedimos cartão nem contrato."],
    ["De onde vêm os números?", "De bases públicas e oficiais: DATASUS (internações, ambulatório, cadastro de hospitais e tabela de procedimentos), PNCP (licitações), ANS, Anvisa, ClinicalTrials.gov e as programações publicadas pelos próprios congressos. Cada número leva fonte e período."],
    ["Serve para farmacêutica?", "Serve. Congressos, palestrantes, hospitais, estudos clínicos e publicações valem para qualquer empresa que investe em congressos. O volume de procedimentos no SUS é medido por linha de dispositivo médico."],
    ["Vocês dão nota ou ranking de médicos?", "Não. Mostramos só fatos públicos, sem nota, posição ou rótulo de influência, como pedem a LGPD e o CFM. Nota existe apenas para instituições, com cada ponto explicado."],
    ["Outra empresa vai saber que eu pedi?", "Não. Seu pedido fica só com a equipe da Lonora. Não vendemos nem compartilhamos contatos, e você pode pedir a exclusão a qualquer momento."],
    ["E depois do Raio-X?", "Se fizer sentido, mostramos a plataforma ao vivo com a sua linha e o seu território. Sem pressão: você decide."],
  ];
  $("#faq").innerHTML = FAQ.map(([q, a], i) => `<div class="q rv${i ? "" : " on"}"><button type="button" aria-expanded="${!i}">${q}<svg width="18" height="18"><use href="#pls"/></svg></button><div class="a"><div><p>${a}</p></div></div></div>`).join("");
  $("#faq").addEventListener("click", (e) => { const b = e.target.closest("button"); if (!b) return; const q = b.parentElement, on = !q.classList.contains("on"); q.classList.toggle("on", on); b.setAttribute("aria-expanded", on); });

  // ---------- formulário ----------
  const fArea = $("#fArea"), fLinha = $("#fLinha"), fUf = $("#fUf"), wLinha = $("#wLinha");
  fArea.innerHTML = AREAS.map(([id, n]) => `<option value="${id}">${n}</option>`).join("");
  fUf.innerHTML = ufOpts;
  let touched = false;
  function syncForm() { if (touched) return; fArea.value = st.area; fillLinhas(fLinha, st.area, st.fam); fUf.value = st.uf; linhaVis(); }
  const interesse = () => ($("input[name=interesse]:checked") || {}).value || "Raio-X da linha";
  function linhaVis() { const show = famsOf(fArea.value).length > 0 && interesse() !== "Calendário de congressos 2027"; wLinha.hidden = !show; }
  fArea.addEventListener("change", () => { touched = true; fillLinhas(fLinha, fArea.value); linhaVis(); });
  [fLinha, fUf].forEach((x) => x.addEventListener("change", () => (touched = true)));
  $$("input[name=interesse]").forEach((r) => r.addEventListener("change", linhaVis));

  const st1 = $("#st1"), st2 = $("#st2"), st3 = $("#st3");
  const go = (n) => {
    st1.hidden = n !== 1; st2.hidden = n !== 2; st3.hidden = n !== 3;
    $("#pgS").textContent = n === 3 ? "Pronto" : `Passo ${n} de 2`; $("#pgB").style.setProperty("--p", n === 1 ? "50%" : "100%");
    if (n === 2) setTimeout(() => $("#fNome").focus({ preventScroll: true }), 250);
    const f = $("#form"), r = f.getBoundingClientRect(); if (r.top < 70 || r.top > innerHeight * 0.5) f.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  };
  $("#next").addEventListener("click", () => go(2));
  $("#back").addEventListener("click", () => go(1));

  const EMAIL = /^[^\s@]{1,64}@[^\s@]{1,120}\.[a-z]{2,24}$/i;
  const FREE = /@(gmail|hotmail|outlook|live|yahoo|icloud|bol|uol|terra|ig)\./i;
  const utm = {}; try { const q = new URLSearchParams(location.search); ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"].forEach((k) => q.get(k) && (utm[k.slice(4)] = q.get(k).slice(0, 80))); } catch {}

  $("#fEmail").addEventListener("blur", (e) => { const v = e.target.value.trim(); $("#hint").textContent = v && FREE.test(v) ? "Se puder, use o e-mail da empresa: o Raio-X chega mais rápido para a equipe certa." : ""; });

  $("#form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const nome = $("#fNome").value.trim(), email = $("#fEmail").value.trim(), emp = $("#fEmp").value.trim();
    let bad = false;
    [["#wNome", nome.length >= 2], ["#wEmail", EMAIL.test(email)], ["#wEmp", emp.length >= 2]].forEach(([w, ok]) => { $(w).classList.toggle("err", !ok); if (!ok) bad = true; });
    const err = $("#ferr");
    if (bad) { err.hidden = false; err.textContent = "Confira nome, e-mail e empresa."; return; }
    if (!$("#fOk").checked) { err.hidden = false; err.textContent = "Para enviar, marque que concorda em receber o material."; return; }
    err.hidden = true;
    const btn = $("#send"); btn.disabled = true; btn.firstChild.textContent = "Enviando… ";
    const fam = famsOf(fArea.value).find((f) => f.id === fLinha.value);
    const body = {
      nome, email, empresa: emp, cargo: $("#fCargo").value.trim(), telefone: $("#fTel").value.trim(), segmento: $("#fSeg").value,
      interesse: interesse(), area: fArea.value, linha: !wLinha.hidden && fam ? fam.label : "", uf: fUf.value === "BR" ? "Brasil" : fUf.value,
      consent: true, consent_text: $("#consTxt").textContent.trim(), origem: location.href.split("#")[0].slice(0, 200), utm,
      site: $("#fSite").value, t: Date.now() - T0,
    };
    try {
      const r = await fetch(API, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.ok) throw new Error(j.error || "falha");
      const what = body.interesse === "Demonstração" ? "Vamos combinar o melhor horário para a demonstração" : body.interesse.startsWith("Calendário") ? "Seu calendário de congressos chega no seu e-mail em até 2 dias úteis" : "Seu Raio-X chega no seu e-mail em até 2 dias úteis";
      $("#okTxt").textContent = `${nome.split(" ")[0]}, ${what.charAt(0).toLowerCase() + what.slice(1)}. Se preferir adiantar, chame a equipe no WhatsApp.`;
      $("#okWa").href = `https://wa.me/${WA}?text=${encodeURIComponent(`Olá! Sou ${nome}, da ${emp}. Acabei de pedir: ${body.interesse}${body.linha ? ` · ${body.linha}` : ""} · ${body.uf}.`)}`;
      go(3);
      try { window.dataLayer && window.dataLayer.push({ event: "lead", interesse: body.interesse }); } catch {}
    } catch (x) {
      err.hidden = false;
      err.innerHTML = String(x.message) === "limite" ? "Muitos envios seguidos. Tente de novo daqui a pouco." : `Não conseguimos enviar agora. Tente de novo ou escreva para <a href="mailto:projetos@longecta.com">projetos@longecta.com</a>.`;
    } finally { btn.disabled = false; btn.firstChild.textContent = "Receber grátis "; }
  });

  // CTA da demonstração leva a escolha para o formulário
  $("#ctaDemo").addEventListener("click", () => { touched = false; syncForm(); if (!famsOf(st.area).length) { const r = $("input[value='Calendário de congressos 2027']"); r.checked = true; linhaVis(); } });

  // ---------- revelação, números, barra fixa ----------
  const io = new IntersectionObserver((es) => es.forEach((en) => {
    if (!en.isIntersecting) return; const t = en.target; t.classList.add("in"); io.unobserve(t);
    if (t.id === "nums") $$("b", t).forEach((b) => { const [to, fmt] = NUMS[+b.dataset.i]; count(b, to, fmt); });
    if (t.id === "paper") { const l = $("#pgLine"); if (l) { l.style.transition = "stroke-dashoffset 2.2s cubic-bezier(.16,.84,.28,1)"; l.style.strokeDashoffset = "0"; } }
  }), { threshold: 0.15, rootMargin: "0px 0px -6% 0px" });
  $$(".rv").forEach((n) => io.observe(n));
  if (reduce) { const l = $("#pgLine"); if (l) l.style.strokeDashoffset = "0"; }

  const mbar = $("#mbar"), formEl = $("#raio-x");
  let fIn = false;
  new IntersectionObserver(([e]) => { fIn = e.isIntersecting; tick(); }, { threshold: 0.05 }).observe(formEl);
  function tick() { mbar.classList.toggle("on", scrollY > innerHeight * 0.9 && !fIn); }
  addEventListener("scroll", tick, { passive: true });

  render();
})();
