import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { guard } from "./scripts/keys.ts";
import { studio } from "./scripts/design.ts";
import { onlyHere } from "./scripts/only-here.ts";

// BASE_PATH is only needed when the site lives in a folder, as on GitHub Pages (/my-repo/).
export default defineConfig(({ mode }) => ({
  base: process.env.BASE_PATH ?? "/",
  // onlyHere: the page can't reach any other address. It gives way only if the owner connects a service of their own (ONLINE.md).
  plugins: [react(), studio(), guard(), ...(loadEnv(mode, process.cwd(), "VITE_").VITE_SUPABASE_URL ? [] : [onlyHere()])],
  define: { __SITE__: JSON.stringify(loadEnv(mode, process.cwd(), "SITE_").SITE_URL ?? "") },
}));
