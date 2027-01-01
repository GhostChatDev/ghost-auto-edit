import { cssOf } from "../catalog/css.ts";
import { styleOf, type Style } from "../catalog/styles.ts";
import { APP } from "../app.config.ts";
import { loadFonts } from "./fonts.ts";

export type Theme = "light" | "dark";
const KEY = "app:theme";
const PREVIEW = "app:style-preview"; // a style tried in the kit: { id, css }, shown until "Back to my style"

export const currentTheme = (): Theme => (document.documentElement.dataset.theme === "dark" ? "dark" : "light");

function paintBar() {
  const bg = getComputedStyle(document.documentElement).getPropertyValue("--bg").trim();
  if (bg) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", bg));
}

export function setTheme(t: Theme): void {
  document.documentElement.dataset.theme = t;
  paintBar();
  try {
    localStorage.setItem(KEY, t);
  } catch {
    /* not remembered: fine */
  }
}

// The style on screen: one tried in the kit, else your app's own (src/app.config.ts).
export function shownStyle(): Style {
  try {
    const id = JSON.parse(localStorage.getItem(PREVIEW) ?? "null")?.id;
    if (id) return styleOf(id);
  } catch {
    /* none */
  }
  return styleOf(APP.style);
}

// Try a style on the whole app. index.html applies a saved one before the page paints, so it never flashes.
export function previewStyle(s: Style | null): void {
  const root = document.documentElement;
  let tag = document.getElementById("style-preview") as HTMLStyleElement | null;
  const mine = !s || s.id === APP.style;
  if (mine) {
    tag?.remove();
    delete root.dataset.style;
  } else {
    if (!tag) {
      tag = document.createElement("style");
      tag.id = "style-preview";
      document.head.append(tag);
    }
    tag.textContent = cssOf(s, "html[data-style]");
    root.dataset.style = s.id;
  }
  void loadFonts(s ?? styleOf(APP.style));
  paintBar();
  try {
    if (mine) localStorage.removeItem(PREVIEW);
    else localStorage.setItem(PREVIEW, JSON.stringify({ id: s.id, css: tag!.textContent }));
  } catch {
    /* not remembered: fine */
  }
}
