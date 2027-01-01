import { defineConfig } from "vite";
import { oneFile } from "../page/one-file.ts";
import { onlyHere } from "../scripts/only-here.ts";

// The engine as one page that any Chrome opens from the disk, and that can't ask any address.
export default defineConfig({
  root: `${import.meta.dirname}/page`, base: "./", publicDir: false, plugins: [onlyHere(), oneFile()],
  define: { __SITE__: '""' },
  build: { outDir: "../../dist/studio/engine", emptyOutDir: true, assetsInlineLimit: 10_000_000, rollupOptions: { output: { inlineDynamicImports: true } } },
});
