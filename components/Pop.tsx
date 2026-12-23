"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

/**
 * Tudo que abre por cima da tela nasce aqui, direto no corpo da página: nunca atrás do menu, nunca fora da tela.
 *  Sheet  = painel grande (centro no computador, folha que sobe no celular), com fundo, Esc e clique fora
 *  Menu   = lista ou explicação presa a um botão; escolhe o lado que cabe e acompanha a rolagem
 */
export function Sheet({ label, onClose, children, width = 760, className = "" }: { label: string; onClose: () => void; children: React.ReactNode; width?: number; className?: string }) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  useEffect(() => {
    const back = document.activeElement as HTMLElement | null, old = document.body.style.overflow;
    document.body.style.overflow = "hidden"; box.current?.focus({ preventScroll: true });
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.stopPropagation(); close.current(); return; }
      if (e.key !== "Tab" || !box.current) return;
      const f = [...box.current.querySelectorAll<HTMLElement>("button,a[href],input,select,textarea")].filter((x) => !(x as any).disabled && x.offsetParent);
      if (!f.length) return; const a = document.activeElement;
      if (e.shiftKey && (a === f[0] || a === box.current)) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f[f.length - 1]) { e.preventDefault(); f[0].focus(); }
    };
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("keydown", k); document.body.style.overflow = old; back?.focus?.({ preventScroll: true }); };
  }, []);
  return createPortal(
    <div className="pp-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div ref={box} className={`pp-sheet ${className}`} role="dialog" aria-modal="true" aria-label={label} tabIndex={-1} style={{ ["--w" as any]: `${width}px` }}>
        <button type="button" className="pp-x" onClick={onClose} aria-label="Fechar">×</button>
        {children}
      </div>
    </div>, document.body);
}
export function Menu({ anchor, onClose, children, width = 300, className = "", role = "menu", hover, left }: { anchor: React.RefObject<HTMLElement | null>; onClose: () => void; children: React.ReactNode; width?: number; className?: string; role?: string; hover?: boolean; /** encosta na esquerda do botão */ left?: boolean }) {
  const box = useRef<HTMLDivElement>(null), close = useRef(onClose); close.current = onClose;
  const [at, setAt] = useState<{ left: number; top: number; w: number; max: number } | null>(null);
  useLayoutEffect(() => {
    const place = () => {
      const r = anchor.current?.getBoundingClientRect(); if (!r) return;
      const W = document.documentElement.clientWidth, H = window.innerHeight, w = Math.min(width, W - 24), h = box.current?.scrollHeight || 200;
      if (r.bottom < 0 || r.top > H) { close.current(); return; }
      const below = H - r.bottom - 20, up = r.top - 20, down = below >= Math.min(h, 260) || below >= up;
      const max = Math.max(120, down ? below : up);
      setAt({ left: Math.max(12, Math.min(left ? r.left : r.right - w, W - w - 12)), top: down ? r.bottom + 8 : Math.max(12, r.top - 8 - Math.min(h, max)), w, max });
    };
    place(); const t = requestAnimationFrame(place);
    window.addEventListener("resize", place); window.addEventListener("scroll", place, true);
    return () => { cancelAnimationFrame(t); window.removeEventListener("resize", place); window.removeEventListener("scroll", place, true); };
  }, [anchor, width, left]);
  useEffect(() => {
    const off = (e: PointerEvent) => { const t = e.target as Node; if (!box.current?.contains(t) && !anchor.current?.contains(t)) close.current(); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") { close.current(); anchor.current?.focus?.(); } };
    document.addEventListener("pointerdown", off); document.addEventListener("keydown", k);
    return () => { document.removeEventListener("pointerdown", off); document.removeEventListener("keydown", k); };
  }, [anchor]);
  return createPortal(<div ref={box} role={role} className={`pp-menu ${className}`} onMouseLeave={hover ? () => close.current() : undefined} style={at ? { left: at.left, top: at.top, width: at.w, maxHeight: at.max } : { left: 0, top: 0, width, visibility: "hidden" }}>{children}</div>, document.body);
}
