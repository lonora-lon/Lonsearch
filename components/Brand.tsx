/** Marca Lonora: cérebro em traço fino (ícone de linha, minimalista). Usa currentColor. */
export function Brain({ size = 28, stroke = 1.6 }: { size?: number; stroke?: number }) {
  // metade esquerda desenhada uma vez; a direita é o espelho
  const half = (
    <>
      <path d="M15 7.2c-.9-1.7-3.3-2.5-5.2-1.6-1.4.7-2.2 2.1-2.1 3.6-2 .5-3.4 2.3-3.4 4.4 0 1 .3 2 .9 2.7-1 .8-1.7 2.1-1.7 3.5 0 2.2 1.6 4 3.7 4.3.3 2.1 2.1 3.7 4.3 3.7 1.6 0 3-.9 3.6-2.2" />
      <path d="M9.6 12.6c1.7-.1 3.1 1.1 3.3 2.7" />
      <path d="M7.4 19.4c1.4-.8 3.3-.4 4.3.9" />
      <path d="M12.9 9.2c.2 1.1-.3 2.2-1.2 2.8" />
      <path d="M11.4 24.2c.1-1.3 1-2.4 2.3-2.7" />
    </>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="lo-brain">
      {half}
      <g transform="translate(32 0) scale(-1 1)">{half}</g>
      <path d="M16 7.6v17.6" />
    </svg>
  );
}
/** Nome antigo mantido para os imports existentes. */
export const Prism = Brain;
