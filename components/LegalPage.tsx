import { Marca } from "./Brand";
import "../app/legal.css";
import { LEGAL } from "@/lib/legal";
export function LegalPage({ on, title, sub, children }: { on: "p" | "t" | "s"; title: string; sub: string; children: React.ReactNode }) {
  return (
    <main className="lg">
      <div className="lg-top"><a href="/conheca" aria-label="Lonora, página inicial"><Marca h={32} /></a><nav><a href="/privacidade" className={on === "p" ? "on" : ""}>Privacidade</a><a href="/termos" className={on === "t" ? "on" : ""}>Termos de uso</a><a href="/seguranca" className={on === "s" ? "on" : ""}>Segurança</a></nav></div>
      <h1>{title}</h1><p className="sub">{sub} Versão de {LEGAL.versionLabel}.</p>
      {children}
    </main>
  );
}
/** identificação do controlador: completa quando os dados do cartão CNPJ estiverem em lib/legal.ts */
export const Who = () => <>{LEGAL.company ? <>{LEGAL.company}{LEGAL.cnpj ? `, CNPJ ${LEGAL.cnpj}` : ""}{LEGAL.address ? `, ${LEGAL.address}` : ""} (“Longecta”)</> : <>Longecta, agência de comunicação estratégica com sede em Curitiba, Paraná</>}</>;
export const Mail = ({ s }: { s?: string }) => <a href={`mailto:${LEGAL.mail}${s ? `?subject=${encodeURIComponent(s)}` : ""}`}>{LEGAL.mail}</a>;
