import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import { guard } from "./scripts/keys.ts";
import { studio } from "./scripts/design.ts";

// BASE_PATH is only needed when the site lives in a folder, as on GitHub Pages (/my-repo/).
export default defineConfig(({ mode }) => ({ base: process.env.BASE_PATH ?? "/", plugins: [react(), studio(), guard()], define: { __SITE__: JSON.stringify(loadEnv(mode, process.cwd(), "SITE_").SITE_URL ?? "") } }));
