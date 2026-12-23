/** Compromisso para o calendário da pessoa (Outlook, Google, iPhone): gerado no navegador, nada é guardado. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/([,;])/g, "\\$1").replace(/\r?\n/g, "\\n");
const dobra = (l: string) => l.replace(/(.{70})(?=.)/gu, "$1\r\n ");
/** quando: "2026-12-30" (dia inteiro) ou data e hora ISO; avisa um dia antes */
export function ics(e: { id: string; titulo: string; quando: string; ate?: string | null; local?: string; texto?: string; link?: string }): string {
  const dia = /^\d{4}-\d{2}-\d{2}$/.test(e.quando), d = (s: string) => s.replace(/-/g, ""), z = (x: number) => new Date(x).toISOString().replace(/[-:]|\.\d{3}/g, "");
  const mais1 = (s: string) => d(new Date(Date.parse(`${s}T12:00:00Z`) + 864e5).toISOString().slice(0, 10)), t = Date.parse(e.quando);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Lonora//PT-BR", "CALSCALE:GREGORIAN", "BEGIN:VEVENT", `UID:${e.id}@lonora`, `DTSTAMP:${z(Date.now())}`,
    ...(dia ? [`DTSTART;VALUE=DATE:${d(e.quando)}`, `DTEND;VALUE=DATE:${mais1(e.ate && e.ate >= e.quando ? e.ate : e.quando)}`] : [`DTSTART:${z(t - 30 * 60000)}`, `DTEND:${z(t)}`]),
    `SUMMARY:${esc(e.titulo)}`, e.local ? `LOCATION:${esc(e.local)}` : "", e.texto || e.link ? `DESCRIPTION:${esc([e.texto, e.link].filter(Boolean).join("\n"))}` : "", e.link ? `URL:${e.link}` : "",
    "BEGIN:VALARM", "TRIGGER:-P1D", "ACTION:DISPLAY", `DESCRIPTION:${esc(e.titulo)}`, "END:VALARM", "END:VEVENT", "END:VCALENDAR"].filter(Boolean).map(dobra).join("\r\n") + "\r\n";
}
export function baixaIcs(e: Parameters<typeof ics>[0]) {
  const u = URL.createObjectURL(new Blob([ics(e)], { type: "text/calendar;charset=utf-8" })), a = document.createElement("a");
  a.href = u; a.download = `${e.titulo.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 _.-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 60)}.ics`; a.click(); setTimeout(() => URL.revokeObjectURL(u), 4000);
}
