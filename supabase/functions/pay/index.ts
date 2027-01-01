// The part that runs at Supabase. Set it up with PAY.md. Its secrets are set there, never written in a file.
import { answer } from "./pay.ts";
import sold from "./products.json" with { type: "json" };

declare const Deno: { serve(f: (r: Request) => Promise<Response>): void; env: { get(name: string): string | undefined } };
Deno.serve((req) => answer(req, sold, {
  STRIPE_SECRET_KEY: Deno.env.get("STRIPE_SECRET_KEY"),
  SITE_URL: Deno.env.get("SITE_URL"),
  SUPABASE_URL: Deno.env.get("SUPABASE_URL"),
  SUPABASE_ANON_KEY: Deno.env.get("SUPABASE_ANON_KEY"),
}));
