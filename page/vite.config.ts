import { cpSync, existsSync } from "node:fs";
import { join } from "node:path";
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { oneFile } from "./one-file.ts";
import { onlyHere } from "../scripts/only-here.ts";

// HOST=claude: as a private page on claude.ai, which itself blocks every other address and needs its own way to save files. It can
// serve files beside the page, so the small AI (npm run models) and the ready 3D heroes come along. ffmpeg stays out: too large there.
const claude = process.env.HOST === "claude", out = join(import.meta.dirname, "../dist/page");
const beside = { name: "beside", closeBundle() { for (const n of ["models", "heroes"]) if (existsSync(join(import.meta.dirname, "../public", n))) cpSync(join(import.meta.dirname, "../public", n), join(out, n), { recursive: true }); } };
export default defineConfig({
  root: import.meta.dirname, base: "./", publicDir: false,
  plugins: [react(), ...(claude ? [beside] : [onlyHere()]), oneFile(claude)],
  define: { __SITE__: '""' },
  // The page's own piece lies beside index.html, so that addresses in it are right once it stands in the page.
  build: { outDir: out, emptyOutDir: true, assetsInlineLimit: 10_000_000, rollupOptions: { output: { inlineDynamicImports: true, entryFileNames: "[name].js" } } },
});
