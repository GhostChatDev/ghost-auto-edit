import type { Plugin } from "vite";

// Everything in one file, so the page can be opened from anywhere as it is. Vite's mark for files to load before is emptied: there are none.
export const oneFile = (): Plugin => ({
  name: "one-file", enforce: "post", apply: "build",
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find((f) => f.fileName.endsWith(".html"));
    if (page?.type !== "asset") return;
    let html = String(page.source), script = "";
    for (const f of Object.values(bundle)) {
      if (f.type === "chunk") { html = html.replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, ""); script += f.code.replaceAll("__VITE_PRELOAD__", "void 0").replaceAll("</script", "<\\/script"); }
      else if (f.fileName.endsWith(".css")) html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${String(f.source)}</style>`);
      if (f !== page) delete bundle[f.fileName];
    }
    page.source = html.replace("</body>", () => `<script type="module">${script}</script>\n  </body>`);
  },
});
