// Saved shop prices: Supabase is only a stand-in here; no test talks to a real service.
import { test } from "node:test";
import assert from "node:assert/strict";
import { answer, type Env, type Sold } from "../supabase/functions/pay/pay.ts";

const sold: Sold = { currency: "eur", ship: ["NL", "DE"], things: [{ id: "lamp", name: "Slow Lamp", cents: 8900 }, { id: "cup", name: "Cup", cents: 2200 }] };
const env: Env = { STRIPE_SECRET_KEY: "sample", SITE_URL: "https://shop.example/" };
const savedEnv: Env = { ...env, SUPABASE_URL: "https://db.example/", SUPABASE_ANON_KEY: "sample" };
const supa = "https://db.example/rest/v1/content?key=eq.shop&select=data";
const stripe = "https://api.stripe.com/v1/checkout/sessions";
const ask = (body: unknown) => new Request("https://x.example/pay", { method: "POST", headers: { origin: "https://shop.example" }, body: JSON.stringify(body) });
type Sent = { url: string; init: RequestInit }[];
type Reply = () => Response | Promise<Response>;
const reply = (status: number, body: unknown): Reply => () => new Response(JSON.stringify(body), { status });
const web = (sent: Sent, saved: Reply) => (async (url: string | URL | Request, init?: RequestInit) => {
  const call = { url: String(url), init: init! };
  sent.push(call);
  if (call.url === supa) return saved();
  return new Response(JSON.stringify({ url: "https://checkout.stripe.com/c/pay/1" }), { status: 200 });
}) as typeof fetch;
const stripeBody = (sent: Sent) => new URLSearchParams(String(sent.find((c) => c.url === stripe)!.init.body));

test("pay saved: a valid row sets names and prices, but not currency or shipping", async () => {
  const sent: Sent = [];
  const rows = [{ data: { things: [{ id: "lamp", name: "Saved Lamp", cents: 10000 }, { id: "cup", name: "Saved Cup", cents: 2500 }] } }];
  const r = await answer(ask({ items: { lamp: 2, cup: 1 }, total: 22500, prices: { lamp: 1 } }), sold, savedEnv, web(sent, reply(200, rows)));
  assert.equal(r.status, 200);
  assert.deepEqual(sent.map((c) => c.url), [supa, stripe]);
  assert.equal((sent[0].init.headers as Record<string, string>).apikey, "sample");
  assert.ok(sent[0].init.signal instanceof AbortSignal);
  const p = stripeBody(sent);
  assert.equal(p.get("line_items[0][price_data][unit_amount]"), "10000");
  assert.equal(p.get("line_items[0][price_data][product_data][name]"), "Saved Lamp");
  assert.equal(p.get("line_items[0][price_data][currency]"), "eur");
  assert.equal(p.get("shipping_address_collection[allowed_countries][1]"), "DE");

  sent.length = 0;
  const oldTotal = await answer(ask({ items: { lamp: 1 }, total: 8900 }), sold, savedEnv, web(sent, reply(200, rows)));
  assert.equal(oldTotal.status, 409, "the page total is checked against the saved price, never used as it");
  assert.deepEqual(sent.map((c) => c.url), [supa]);
});

test("pay saved: a 404 that doesn't say the table is missing charges nothing", async () => {
  for (const body of [{ message: "not found" }, {}, null]) {
    const sent: Sent = [];
    const r = await answer(ask({ items: { lamp: 1 }, total: 8900 }), sold, savedEnv, web(sent, reply(404, body)));
    assert.equal(r.status, 503);
    assert.deepEqual(sent.map((c) => c.url), [supa]);
  }
});

test("pay saved: no row or no content table uses products.json", async () => {
  for (const saved of [reply(200, []), reply(404, { code: "PGRST205" }), reply(404, { code: "42P01" })]) {
    const sent: Sent = [];
    const r = await answer(ask({ items: { lamp: 1 }, total: 8900 }), sold, savedEnv, web(sent, saved));
    assert.equal(r.status, 200);
    assert.deepEqual(sent.map((c) => c.url), [supa, stripe]);
    assert.equal(stripeBody(sent).get("line_items[0][price_data][unit_amount]"), "8900");
    assert.equal(stripeBody(sent).get("line_items[0][price_data][product_data][name]"), "Slow Lamp");
  }
});

test("pay saved: request failures and non-OK answers refuse payment before Stripe", async () => {
  const replies: Reply[] = [
    () => { throw new Error("stand-in offline"); },
    reply(500, { message: "stand-in failure" }),
    () => new Response("{not json", { status: 200 }),
  ];
  for (const saved of replies) {
    const sent: Sent = [];
    const r = await answer(ask({ items: { lamp: 1 }, total: 8900 }), sold, savedEnv, web(sent, saved));
    assert.equal(r.status, 503);
    assert.deepEqual(await r.json(), { wrong: "payment service" });
    assert.deepEqual(sent.map((c) => c.url), [supa]);
  }
});

test("pay saved: every invalid row refuses payment before Stripe", async () => {
  const thing = { id: "lamp", name: "Lamp", cents: 100 };
  const row = (things: unknown) => [{ data: { things } }];
  const badThings = [
    null, [], {}, { ...thing, id: "" }, { ...thing, id: " " }, { ...thing, id: 1 },
    { ...thing, name: "" }, { ...thing, name: " " }, { ...thing, name: 1 },
    { ...thing, cents: 0 }, { ...thing, cents: -1 }, { ...thing, cents: 1.5 }, { ...thing, cents: "100" },
  ];
  const badRows: unknown[] = [
    null, {}, [{}, {}], [{}], [{ data: null }], row(null), row({}),
    ...badThings.map((value) => row([value])),
    row([thing, { ...thing, name: "Duplicate" }]),
    row(Array.from({ length: 201 }, (_, i) => ({ ...thing, id: `id${i}` }))),
  ];
  for (const rows of badRows) {
    const sent: Sent = [];
    const r = await answer(ask({ items: { lamp: 1 }, total: 100 }), sold, savedEnv, web(sent, reply(200, rows)));
    assert.equal(r.status, 503, JSON.stringify(rows));
    assert.deepEqual(await r.json(), { wrong: "payment service" });
    assert.deepEqual(sent.map((c) => c.url), [supa]);
  }
});

test("pay saved: unset or empty Supabase settings make no extra request", async () => {
  const settings: Partial<Env>[] = [
    {}, { SUPABASE_URL: "https://db.example" }, { SUPABASE_ANON_KEY: "sample" },
    { SUPABASE_URL: "", SUPABASE_ANON_KEY: "sample" }, { SUPABASE_URL: "https://db.example", SUPABASE_ANON_KEY: "" },
  ];
  for (const extra of settings) {
    const sent: Sent = [];
    const saved = () => { throw new Error("unexpected saved-price request"); };
    const r = await answer(ask({ items: { lamp: 1 }, total: 8900 }), sold, { ...env, ...extra }, web(sent, saved));
    assert.equal(r.status, 200);
    assert.deepEqual(sent.map((c) => c.url), [stripe]);
  }
});
