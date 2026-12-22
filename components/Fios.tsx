/** Os fios do encontro: três caminhos separados que se cruzam em um ponto e seguem juntos. O símbolo da Lonora em movimento. */
export function Fios({ n }: { n: number }) {
  const c = 1000 / n, a = c + 6, m = 2 * c + 8, z = 3 * c;
  const top = `M0 22H${a}C${a + c * .5} 22 ${m - c * .45} 60 ${m} 60S${z - c * .3} 98 ${z} 98H1000`, bot = `M0 98H${a}C${a + c * .5} 98 ${m - c * .45} 60 ${m} 60S${z - c * .3} 22 ${z} 22H1000`, mid = "M0 60H1000";
  return <div className="ps-fio" aria-hidden="true" style={{ ["--m" as any]: `${m / 10}%` }}><svg viewBox="0 0 1000 120" preserveAspectRatio="none">
    <defs>{[["r", "#8B6CF0"], ["p", "#1EA8E0"], ["a", "#1FC8B0"]].map(([k, x]) => <linearGradient key={k} id={`fio-${k}`} gradientUnits="userSpaceOnUse" x1="0" x2="1000" y1="0" y2="0"><stop offset="0" stopColor={x} stopOpacity=".3" /><stop offset={m / 1000} stopColor={x} /><stop offset="1" stopColor={x} stopOpacity=".12" /></linearGradient>)}</defs>
    {[[top, "r"], [mid, "p"], [bot, "a"]].map(([d, k]) => <g key={k}><path d={d} stroke={`url(#fio-${k})`} /><path d={d} className="lz" pathLength={100} style={{ stroke: k === "r" ? "#6E4FE0" : k === "p" ? "#1478B0" : "#0E9E8A" }} /></g>)}
  </svg><i /></div>;
}
