import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { oneFile } from "./one-file.ts";
import { onlyHere } from "../scripts/only-here.ts";

// HOST=claude: as a private page on claude.ai, which itself blocks every other address and needs its own way to save files.
export default defineConfig({
  root: import.meta.dirname, base: "./", publicDir: false,
  plugins: [react(), ...(process.env.HOST === "claude" ? [] : [onlyHere()]), oneFile()],
  define: { __SITE__: '""' },
  build: { outDir: "../dist/page", emptyOutDir: true, assetsInlineLimit: 10_000_000, rollupOptions: { output: { inlineDynamicImports: true } } },
});
