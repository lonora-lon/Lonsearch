"use client";
/** Atalhos da página (22/12/2026): em página longa, a pessoa vê de uma vez tudo o que existe nela e vai direto. Lê os títulos que estão
 *  mesmo na tela, então nunca aponta para parte que não apareceu. Fica à mão enquanto a página corre e acende onde a pessoa está. */
import { useEffect, useRef, useState } from "react";

type Item = { l: string; el: HTMLElement };
/** `mapa` = título que está na página (começo dele) → nome curto do atalho, na ordem em que aparecem */
export function Guia({ mapa, chave }: { mapa: [string, string][]; /** muda quando o conteúdo é outro (outro hospital, outro congresso) */ chave?: string }) {
  const ref = useRef<HTMLElement>(null), [items, setItems] = useState<Item[]>([]), [on, setOn] = useState(0);
  useEffect(() => {
    const root = ref.current?.parentElement; if (!root) return; let t: any;
    const ler = () => {
      const hs = [...root.querySelectorAll<HTMLElement>("h2, h3, h4, .ix-box-h, .lo-h2, .ix-q-h")].filter((h) => h.offsetParent && !ref.current?.contains(h) && !h.closest(".fo-capa, .ps-cover, .ps-hoje, nav")), usado = new Set<string>(), out: Item[] = [];
      for (const h of hs) { const s = (h.textContent || "").replace(/\s+/g, " ").trim(), m = mapa.find(([k, l]) => s.startsWith(k) && !usado.has(l)); if (m) { usado.add(m[1]); out.push({ l: m[1], el: h }); } }
      out.sort((a, b) => a.el.getBoundingClientRect().top - b.el.getBoundingClientRect().top); // a ordem é a da tela (a Personal muda a ordem dos andares pelo trabalho)
      setItems((a) => (a.length === out.length && a.every((x, i) => x.el === out[i].el) ? a : out));
    };
    ler(); const mo = new MutationObserver(() => { clearTimeout(t); t = setTimeout(ler, 200); }); mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); clearTimeout(t); };
  }, [chave]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!items.length) return; let q = 0;
    const ver = () => { q = 0; const y = (ref.current?.getBoundingClientRect().bottom || 0) + 90; let k = 0; items.forEach((x, i) => { if (x.el.getBoundingClientRect().top <= y) k = i; }); setOn(k); ref.current?.classList.toggle("fx", items[0].el.getBoundingClientRect().top < (ref.current?.getBoundingClientRect().bottom || 0) - 2); };
    const go = () => { if (!q) q = requestAnimationFrame(ver); };
    document.addEventListener("scroll", go, { capture: true, passive: true }); ver();
    return () => { document.removeEventListener("scroll", go, { capture: true } as any); if (q) cancelAnimationFrame(q); };
  }, [items]);
  // no celular a fila corre para o lado e acompanha a parte acesa
  useEffect(() => { const f = ref.current, b = f?.children[on] as HTMLElement | undefined; if (f && b && f.scrollWidth > f.clientWidth) f.scrollTo({ left: b.offsetLeft - 24, behavior: "smooth" }); }, [on]);
  const ir = (x: Item) => { const calmo = matchMedia("(prefers-reduced-motion: reduce)").matches; x.el.scrollIntoView({ block: "start", behavior: calmo ? "auto" : "smooth" }); };
  return <nav ref={ref} className="gu" aria-label="Nesta página" hidden={items.length < 3}>{items.map((x, i) => <button key={x.l} className={i === on ? "on" : ""} aria-current={i === on || undefined} onClick={() => ir(x)}>{x.l}</button>)}</nav>;
}
