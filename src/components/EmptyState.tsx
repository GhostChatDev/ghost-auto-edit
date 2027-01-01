import type { ReactNode } from "react";

// The app's own little drawing: a paper list with a coral tick. Swap it for your mascot (DESIGN.md, "Mascot").
export function Mascot() {
  return (
    <svg className="mascot" viewBox="0 0 132 120" aria-hidden="true">
      <ellipse cx="66" cy="110" rx="44" ry="6" fill="var(--sage)" opacity=".55" />
      <rect x="30" y="10" width="72" height="92" rx="12" fill="var(--surface)" stroke="var(--ink)" strokeWidth="3" />
      <path d="M44 34h44M44 52h44M44 70h28" stroke="var(--border)" strokeWidth="6" strokeLinecap="round" />
      <circle cx="94" cy="78" r="16" fill="var(--accent)" />
      <path d="m87 78 5 5 9-10" fill="none" stroke="var(--on-accent)" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// What a screen shows when there is nothing in it yet: what it is for, and the one thing to do next.
export function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="empty">
      <Mascot />
      <h2>{title}</h2>
      <p>{text}</p>
      {action}
    </div>
  );
}
