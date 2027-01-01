import type { Plugin } from "vite";
import { wrongKey } from "../src/online/words.ts";

// Stops `npm run dev` and `npm run build` when a secret key would end up in the website. Never prints the key.
export const guard = (): Plugin => ({
  name: "no-secret-keys",
  configResolved({ env }) {
    const wrong = wrongKey(String(env.VITE_SUPABASE_KEY ?? "").trim());
    if (wrong) throw new Error(wrong);
  },
});
