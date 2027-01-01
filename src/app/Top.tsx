import { ArrowLeft, Settings as Gear, X } from "lucide-react";
import { Button } from "#src/components/Button.tsx";

// The bar on top: one step back, where you are, the settings, and the way out.
export type Step = "clips" | "style" | "film";
const STEPS: [Step, string][] = [["clips", "Clips"], ["style", "Style"], ["film", "Film"]];
export function Top({ name, inside, step, can, back, onBack, onGo, onSettings, onLeave }: { name: string; inside: boolean; step: Step; can: (s: Step) => boolean; back: string; onBack: () => void; onGo: (s: Step) => void; onSettings: () => void; onLeave: () => void }) {
  const gear = <Button kind="ghost" icon aria-label="Settings" onClick={onSettings}><Gear size={20} aria-hidden="true" /></Button>;
  if (!inside) return <header className="topbar"><span className="wordmark">{name}<span aria-hidden="true">.</span></span>{gear}</header>;
  return (
    <header className="topbar ae-top">
      <Button kind="ghost" icon aria-label={back} onClick={onBack}><ArrowLeft size={22} aria-hidden="true" /></Button>
      <nav aria-label="Steps"><ol>{STEPS.map(([s, text], n) => <li key={s}><button type="button" aria-current={s === step ? "step" : undefined} disabled={s !== step && !can(s)} onClick={() => s !== step && onGo(s)}><i aria-hidden="true">{n + 1}</i>{text}</button></li>)}</ol></nav>
      <div className="topbar-actions">{gear}<Button kind="ghost" icon aria-label="Leave this film" onClick={onLeave}><X size={22} aria-hidden="true" /></Button></div>
    </header>
  );
}
