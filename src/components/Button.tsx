import type { ButtonHTMLAttributes } from "react";

type Kind = "primary" | "quiet" | "ghost" | "danger";

// One button for the whole app. An icon-only button must have a label (aria-label) so screen readers can say it.
export function Button({ kind = "quiet", icon = false, className = "", ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & { kind?: Kind; icon?: boolean }) {
  return <button type="button" className={`btn btn-${kind}${icon ? " btn-icon" : ""} ${className}`.trim()} {...rest} />;
}
