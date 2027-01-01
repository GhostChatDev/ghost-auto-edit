import { useId, type ReactNode } from "react";
import { Check, CircleHelp } from "lucide-react";
import type { Asked } from "#src/edit/ask.ts";

// The box where a person types what they want, with prompts that are ready to tap. What was understood is always shown,
// and so is what wasn't. The reading itself is code (src/edit/ask.ts), nothing is sent anywhere.
export function Ask({ label, hint, value, onChange, ready, onReady, read, error, children }: {
  label: string; hint: string; value: string; onChange: (t: string) => void; ready: { name: string; text: string }[]; onReady: (t: string) => void; read: Asked | null; error?: string; children?: ReactNode;
}) {
  const id = useId();
  return (
    <div className="ae-ask">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} className="input" rows={3} maxLength={600} placeholder={hint} value={value} onChange={(e) => onChange(e.target.value)} />
      <div className="ae-ready" role="group" aria-label="Ready prompts">{ready.map((p) => <button key={p.name} type="button" onClick={() => onReady(p.text)}>{p.name}</button>)}</div>
      {children}
      <div role="status" className="ae-read">
        {read?.did.length ? <ul aria-label="Understood">{read.did.map((d) => <li key={d}><Check size={15} aria-hidden="true" /> {d}</li>)}</ul> : null}
        {read?.unsure.length ? <p><CircleHelp size={15} aria-hidden="true" /> Not understood: {read.unsure.join(", ")}. Words for the film go in quotes, like "Big sale".</p> : null}
        {error ? <p className="ae-wrong">{error}</p> : null}
      </div>
    </div>
  );
}
