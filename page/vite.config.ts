import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({ root: import.meta.dirname, base: "./", publicDir: false, plugins: [react()], define: { __SITE__: '""' }, build: { outDir: "../dist-page", emptyOutDir: true } });
