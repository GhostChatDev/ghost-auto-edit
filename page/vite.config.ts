import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { onlyHere } from "../scripts/only-here.ts";

// Everything in one file, so the page can be opened from anywhere as it is.
const oneFile = (): Plugin => ({
  name: "one-file", enforce: "post", apply: "build",
  generateBundle(_, bundle) {
    const page = Object.values(bundle).find((f) => f.fileName.endsWith(".html"));
    if (page?.type !== "asset") return;
    let html = String(page.source), script = "";
    for (const f of Object.values(bundle)) {
      if (f.type === "chunk") { html = html.replace(/<script type="module"[^>]*src="[^"]*"[^>]*><\/script>/, ""); script += f.code.replaceAll("</script", "<\\/script"); }
      else if (f.fileName.endsWith(".css")) html = html.replace(/<link rel="stylesheet"[^>]*>/, () => `<style>${String(f.source)}</style>`);
      if (f !== page) delete bundle[f.fileName];
    }
    page.source = html.replace("</body>", () => `<script type="module">${script}</script>\n  </body>`);
  },
});

// HOST=claude: as a private page on claude.ai, which itself blocks every other address and needs its own way to save files.
export default defineConfig({
  root: import.meta.dirname, base: "./", publicDir: false,
  plugins: [react(), ...(process.env.HOST === "claude" ? [] : [onlyHere()]), oneFile()],
  define: { __SITE__: '""' },
  build: { outDir: "../dist/page", emptyOutDir: true, assetsInlineLimit: 10_000_000, rollupOptions: { output: { inlineDynamicImports: true } } },
});
