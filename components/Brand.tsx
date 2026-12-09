import { useId } from "react";

/** Marca Lonora: prisma de vidro (triângulo arredondado com luz iridescente), desenhado em SVG. */
export function Prism({ size = 28 }: { size?: number }) {
  // ids únicos: com dois prismas na página (um escondido), url(#id) apontaria para o gradiente invisível
  const u = useId().replace(/:/g, "");
  const A = `lpA${u}`, B = `lpB${u}`, C = `lpC${u}`;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden="true" className="lo-prism">
      <defs>
        <linearGradient id={A} x1="10" y1="54" x2="54" y2="8" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#4F5BFF" /><stop offset=".42" stopColor="#8C7BFF" /><stop offset=".72" stopColor="#D9D0FF" /><stop offset="1" stopColor="#62B6FF" />
        </linearGradient>
        <linearGradient id={B} x1="32" y1="8" x2="32" y2="58" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffffff" stopOpacity=".95" /><stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={C} x1="14" y1="50" x2="50" y2="50" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#5E7BFF" stopOpacity=".55" /><stop offset=".5" stopColor="#B39DFF" stopOpacity=".35" /><stop offset="1" stopColor="#6FC9FF" stopOpacity=".55" />
        </linearGradient>
      </defs>
      <path d="M27.6 9.6a5 5 0 0 1 8.8 0l19.3 35.6a5 5 0 0 1-4.4 7.4H12.7a5 5 0 0 1-4.4-7.4Z" fill={`url(#${A})`} />
      <path d="M27.6 9.6a5 5 0 0 1 8.8 0L45 25.4c-6.6-3.7-19.4-3.7-26 0Z" fill={`url(#${B})`} opacity=".85" />
      <path d="M8.9 46.4c10.4 3.2 35.8 3.2 46.2 0l.6 1a5 5 0 0 1-4.4 5.2H12.7a5 5 0 0 1-4.4-5.2Z" fill={`url(#${C})`} />
      <path d="M32 16.5 44.6 40.2H19.4Z" fill="#ffffff" opacity=".22" />
      <path d="M27.6 9.6a5 5 0 0 1 8.8 0l19.3 35.6a5 5 0 0 1-4.4 7.4H12.7a5 5 0 0 1-4.4-7.4Z" fill="none" stroke="#3d3fb8" strokeOpacity=".25" strokeWidth="1" />
    </svg>
  );
}
