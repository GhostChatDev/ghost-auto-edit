import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "./Button.tsx";
import { Skeleton } from "../motion/index.tsx";

// The small parts. Each one is a labelled, keyboard-friendly element in the style's own colours and corners.

type FieldProps = { label: string; hint?: string; error?: string } & (
  | ({ as?: "input" } & InputHTMLAttributes<HTMLInputElement>)
  | ({ as: "textarea" } & TextareaHTMLAttributes<HTMLTextAreaElement>)
  | ({ as: "select" } & SelectHTMLAttributes<HTMLSelectElement>)
);
// A question and its answer. `error` says what to do, in words, and is read out when it appears.
export function Field({ label, hint, error, as: Tag = "input", ...rest }: FieldProps) {
  const id = useId();
  const T = Tag as "input";
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <T id={id} className="input" aria-invalid={error ? true : undefined} aria-describedby={hint || error ? `${id}-more` : undefined} {...(rest as InputHTMLAttributes<HTMLInputElement>)} />
      {hint || error ? <small id={`${id}-more`} className={error ? "is-error" : undefined} role={error ? "alert" : undefined}>{error || hint}</small> : null}
    </div>
  );
}

export function Switch({ label, on, onChange, disabled }: { label: string; on: boolean; onChange: (on: boolean) => void; disabled?: boolean }) {
  return <button type="button" role="switch" aria-checked={on} disabled={disabled} className="switch" onClick={() => onChange(!on)}><span>{label}</span><i aria-hidden="true" /></button>;
}

// Pick one of a few. For more than five, use <Field as="select">.
export function Choice<T extends string>({ label, options, value, onChange }: { label: string; options: readonly (readonly [T, string])[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="choice" role="group" aria-label={label}>
      {options.map(([v, text]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}>{text}</button>)}
    </div>
  );
}

export function Stepper({ label, value, min = 1, max = 99, onChange }: { label: string; value: number; min?: number; max?: number; onChange: (n: number) => void }) {
  return (
    <div className="stepper" role="group" aria-label={label}>
      <Button icon aria-label={`Fewer: ${label}`} disabled={value <= min} onClick={() => onChange(value - 1)}><Minus size={18} aria-hidden="true" /></Button>
      <output aria-live="polite">{value}</output>
      <Button icon aria-label={`More: ${label}`} disabled={value >= max} onClick={() => onChange(value + 1)}><Plus size={18} aria-hidden="true" /></Button>
    </div>
  );
}

export const Badge = ({ children, tone = "quiet" }: { children: ReactNode; tone?: "quiet" | "soft" | "strong" }) => <span className={`badge badge-${tone}`}>{children}</span>;
export const Avatar = ({ name }: { name: string }) => <span className="avatar" aria-hidden="true">{name.split(" ").map((w) => w[0]).slice(0, 2).join("")}</span>;
export const Stat = ({ label, children, note }: { label: string; children: ReactNode; note?: ReactNode }) => <div className="stat"><span>{label}</span><strong>{children}</strong>{note ? <small>{note}</small> : null}</div>;
export const Meter = ({ label, value, max }: { label: string; value: number; max: number }) => (
  <div className="meter" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(value, max)}><span style={{ width: `${max ? Math.min(100, (value / max) * 100) : 0}%` }} /></div>
);
export function Ring({ part, children, size = 240 }: { part: number; children: ReactNode; size?: number }) {
  return (
    <div className="ring" style={{ width: size }}>
      <svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="54" pathLength={1} /><circle cx="60" cy="60" r="54" pathLength={1} strokeDasharray={`${Math.max(0, Math.min(1, part))} 1`} /></svg>
      <div>{children}</div>
    </div>
  );
}
// A small bar chart: each bar has its name and its number in words, so it needs no legend.
export function Bars({ label, bars, format = String }: { label: string; bars: { name: string; value: number }[]; format?: (n: number) => string }) {
  const most = Math.max(1, ...bars.map((b) => b.value));
  return <ul className="bars" aria-label={label}>{bars.map((b) => <li key={b.name}><b>{b.value ? format(b.value) : ""}</b><i style={{ height: `${(b.value / most) * 100}%` }} aria-hidden="true" /><span>{b.name}</span></li>)}</ul>;
}
// One line of a list: press it to open, with small actions on the right.
export function Row({ title, note, start, end, onOpen }: { title: ReactNode; note?: ReactNode; start?: ReactNode; end?: ReactNode; onOpen?: () => void }) {
  const text = <><strong>{title}</strong>{note ? <small>{note}</small> : null}</>;
  return <li className="row">{start}{onOpen ? <button type="button" className="row-text" onClick={onOpen}>{text}</button> : <div className="row-text">{text}</div>}{end}</li>;
}
export const Accordion = ({ items }: { items: readonly (readonly [string, ReactNode])[] }) => <div className="accordion">{items.map(([q, a], i) => <details key={i} name="faq"><summary>{q}</summary><div>{a}</div></details>)}</div>;

// The two states people forget: still loading, and something went wrong.
export const Waiting = ({ what }: { what: string }) => <div className="waiting" role="status"><span className="visually-hidden">Loading {what}</span><Skeleton w="60%" h={24} /><Skeleton /><Skeleton /><Skeleton w="80%" /></div>;
export const Trouble = ({ title, text, onAgain }: { title: string; text: string; onAgain?: () => void }) => <div className="empty" role="alert"><h2>{title}</h2><p>{text}</p>{onAgain ? <Button kind="primary" onClick={onAgain}>Try again</Button> : null}</div>;
