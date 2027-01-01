import { createContext, useContext, type AnchorHTMLAttributes, type MouseEvent } from "react";

// A website's pages. `path` is the page being shown; links go through <Go>, so the same template works on its real
// address (/about/) and inside the kit's preview (/#/t/cafe/about/).
export type Page = { path: string; title: string; description: string; lang?: string; dir?: string; others?: { lang: string; path: string }[] };
export type TemplateModule = { default: () => React.JSX.Element; pages?: Page[] };
export const has = (pages: Page[] | undefined, path: string) => !pages || pages.some((p) => p.path === path); // apps and games have no pages
export const SiteContext = createContext<{ path: string; preview?: string }>({ path: "/" });
export const usePath = () => useContext(SiteContext).path;

const base = import.meta.env.BASE_URL.replace(/\/$/, "");
export const tidy = (p: string) => (p === "/" || p === "" ? "/" : `/${p.replace(/^\/|\/$/g, "")}/`);

// A link: "/about/" is a page, "#menu" a place on this page, anything else ("https:", "mailto:", "tel:") is left alone.
export function Go({ to, onClick, ...rest }: AnchorHTMLAttributes<HTMLAnchorElement> & { to: string }) {
  const { preview } = useContext(SiteContext);
  const href = to.startsWith("/") ? (preview ? `#/t/${preview}${tidy(to)}` : base + tidy(to)) : to;
  const jump = (e: MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (!preview || !to.startsWith("#")) return;
    e.preventDefault(); // in the preview the address bar belongs to the kit, so scroll by hand
    const el = document.getElementById(to.slice(1));
    el?.scrollIntoView({ behavior: "smooth" });
    el?.focus({ preventScroll: true });
  };
  return <a href={href} onClick={jump} {...rest} />;
}
