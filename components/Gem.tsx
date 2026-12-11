/** Diamante em linha fina: assinatura das informações premium da Lonora (cor herdada do texto). */
export function Gem({ size = 13, className = "" }: { size?: number; className?: string }) {
  return (
    <svg className={`lo-gem ${className}`} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M4 9 8 4h8l4 5-8 11Z" />
      <path d="M4 9h16M8 4l2 5 2-5 2 5 2-5M10 9l2 11 2-11" opacity=".55" />
    </svg>
  );
}
