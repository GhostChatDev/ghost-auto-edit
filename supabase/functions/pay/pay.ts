// Takes a basket and answers with the address of Stripe's payment page. The secret key and the prices stay on this side.
// A visitor sends only what and how many; the names and prices come from products.json (npm run pay writes it),
// or from the saved shop row when Supabase is connected.
export type Sold = { currency: string; ship: string[]; things: { id: string; name: string; cents: number }[] };
export type Env = { STRIPE_SECRET_KEY?: string; SITE_URL?: string; SUPABASE_URL?: string; SUPABASE_ANON_KEY?: string };

function validThings(value: unknown): value is Sold["things"] {
  if (!Array.isArray(value) || value.length > 200) return false;
  const ids = new Set<string>();
  return value.every((thing) => {
    if (!thing || typeof thing !== "object") return false;
    const { id, name, cents } = thing as Record<string, unknown>;
    if (typeof id !== "string" || !id.trim() || ids.has(id) || typeof name !== "string" || !name.trim() || typeof cents !== "number" || !Number.isInteger(cents) || cents < 1) return false;
    ids.add(id);
    return true;
  });
}

export async function answer(req: Request, sold: Sold, env: Env, web: typeof fetch = fetch): Promise<Response> {
  const site = (env.SITE_URL ?? "").trim(), home = URL.canParse(site) ? new URL(site) : null;
  const headers = { "Content-Type": "application/json", Vary: "Origin", "Access-Control-Allow-Origin": home?.origin ?? "null", "Access-Control-Allow-Methods": "POST", "Access-Control-Allow-Headers": "content-type" };
  const say = (status: number, body: object) => new Response(status === 204 ? null : JSON.stringify(body), { status, headers });
  if (req.method === "OPTIONS") return say(204, {});
  if (req.method !== "POST") return say(405, { wrong: "method" });
  if (!home || !env.STRIPE_SECRET_KEY) return say(503, { wrong: "not set up" });
  if (req.headers.get("origin") !== home.origin) return say(403, { wrong: "website" });

  let things = sold.things;
  const base = env.SUPABASE_URL?.trim().replace(/\/+$/, ""), key = env.SUPABASE_ANON_KEY?.trim();
  if (base && key) {
    try {
      const r = await web(`${base}/rest/v1/content?key=eq.shop&select=data`, { headers: { apikey: key }, signal: AbortSignal.timeout(5000) });
      // Only "there is no content table" (admin.sql was never run) means products.json. Any other 404 is a fault.
      const noTable = r.status === 404 && ["PGRST205", "42P01"].includes(((await r.json().catch(() => null)) as { code?: string } | null)?.code ?? "");
      if (!noTable) {
        if (!r.ok) return say(503, { wrong: "payment service" });
        const rows = await r.json() as unknown;
        if (!Array.isArray(rows)) return say(503, { wrong: "payment service" });
        if (rows.length) {
          const data = rows.length === 1 && rows[0] && typeof rows[0] === "object" ? (rows[0] as { data?: unknown }).data : null;
          const list = data && typeof data === "object" && !Array.isArray(data) ? (data as { things?: unknown }).things : null;
          if (!validThings(list)) return say(503, { wrong: "payment service" });
          things = list;
        }
      }
    } catch { return say(503, { wrong: "payment service" }); }
  }

  let body: { items?: unknown; total?: unknown };
  try { body = JSON.parse((await req.text()).slice(0, 10_000)) ?? {}; } catch { return say(400, { wrong: "basket" }); }
  const items = body.items && typeof body.items === "object" && !Array.isArray(body.items) ? Object.entries(body.items) : [];
  const lines = items.map(([id, n]) => ({ thing: things.find((t) => t.id === id), n: n as number }));
  if (!lines.length || lines.some((l) => !l.thing || !Number.isInteger(l.n) || l.n < 1 || l.n > 99)) return say(400, { wrong: "basket" });
  if (lines.reduce((a, l) => a + l.thing!.cents * l.n, 0) !== body.total) return say(409, { wrong: "price" });

  const back = (paid: string) => { const u = new URL(home); u.searchParams.set("paid", paid); return String(u); };
  const p = new URLSearchParams({ mode: "payment", success_url: back("yes"), cancel_url: back("no") });
  lines.forEach(({ thing, n }, i) => {
    p.set(`line_items[${i}][quantity]`, String(n));
    p.set(`line_items[${i}][price_data][currency]`, sold.currency);
    p.set(`line_items[${i}][price_data][unit_amount]`, String(thing!.cents));
    p.set(`line_items[${i}][price_data][product_data][name]`, thing!.name);
  });
  sold.ship.forEach((c, i) => p.set(`shipping_address_collection[allowed_countries][${i}]`, c));
  try {
    const r = await web("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, "Content-Type": "application/x-www-form-urlencoded" }, body: p.toString() });
    const out = (await r.json()) as { url?: string; error?: { type?: string; code?: string } };
    if (r.ok && out.url) return say(200, { url: out.url });
    console.error("Stripe said no:", r.status, out.error?.type, out.error?.code); // for the function's own log, never the visitor
  } catch { console.error("Stripe didn't answer"); }
  return say(502, { wrong: "payment service" });
}
