/** Diamante em linha fina: assinatura das informações premium da Lonora (cor herdada do texto). */
export function Gem({ size = 13, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`lo-gem ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M4 9 8 4h8l4 5-8 11Z" />
      <path d="M4 9h16M8 4l2 5 2-5 2 5 2-5M10 9l2 11 2-11" opacity=".55" />
    </svg>
  );
}

/** O encontro: dois fios que se cruzam e um ponto aceso. Só ao lado do que nasceu de um cruzamento de verdade entre bases (nunca enfeite). */
export function Encontro({ size = 18, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`lo-enc ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" strokeWidth="1.3" strokeLinecap="round" aria-hidden="true">
      <path d="M2.5 5.5C8 5.5 9.4 9.2 12 12s4 6.5 9.5 6.5" stroke="#8B6CF0" /><path d="M2.5 18.5C8 18.5 9.4 14.8 12 12s4-6.5 9.5-6.5" stroke="#1EA8E0" />
      <circle cx="12" cy="12" r="4.6" fill="#1FC8B0" opacity=".16" /><circle cx="12" cy="12" r="1.9" fill="#0E9E8A" />
    </svg>
  );
}
