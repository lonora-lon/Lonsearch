export function Orb({ running, size = 230 }: { running?: boolean; size?: number }) {
  const s = size / 230;
  return (
    <div style={{ width: size, height: size, flex: "none" }}>
      <div className={`orb-wrap ${running ? "running" : ""}`} style={{ transform: `scale(${s})`, transformOrigin: "0 0" }}>
        <div className="orb-disc" />
        <div className="orb-capsule" />
        <div className="orb-sphere" />
      </div>
    </div>
  );
}
