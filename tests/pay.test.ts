// Paying: the price is decided on the server, a visitor can't change it, and nothing here ever talks to the real Stripe.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { answer, type Env, type Sold } from "../supabase/functions/pay/pay.ts";
import { goodPay, item } from "../src/web/design.ts";
import { checkout, paidNow } from "../src/online/pay.ts";

const sold: Sold = { currency: "eur", ship: ["NL", "DE"], things: [{ id: "lamp", name: "Slow Lamp", cents: 8900 }, { id: "cup", name: "Cup", cents: 2200 }] };
const env: Env = { STRIPE_SECRET_KEY: "test-only-not-a-key", SITE_URL: "https://shop.example/" };
const ask = (body: unknown, origin = "https://shop.example", method = "POST") => new Request("https://x.example/pay", { method, headers: { origin }, ...(method === "POST" ? { body: typeof body === "string" ? body : JSON.stringify(body) } : {}) });
type Sent = { url: string; init: RequestInit }[];
const stripe = (sent: Sent, status = 200, body: unknown = { url: "https://checkout.stripe.com/c/pay/1" }) => (async (url: string | URL | Request, init?: RequestInit) => { sent.push({ url: String(url), init: init! }); return new Response(JSON.stringify(body), { status }); }) as typeof fetch;

test("pay: Stripe gets our names and prices, whatever the visitor sends", async () => {
  const sent: Sent = [], r = await answer(ask({ items: { lamp: 2, cup: 1 }, total: 20000, prices: { lamp: 1 }, back: "https://evil.example" }), sold, env, stripe(sent));
  assert.equal(r.status, 200);
  assert.deepEqual(await r.json(), { url: "https://checkout.stripe.com/c/pay/1" });
  const p = new URLSearchParams(String(sent[0].init.body));
  assert.equal(sent[0].url, "https://api.stripe.com/v1/checkout/sessions");
  assert.deepEqual(["line_items[0][price_data][unit_amount]", "line_items[0][quantity]", "line_items[1][price_data][product_data][name]", "mode", "success_url", "cancel_url", "shipping_address_collection[allowed_countries][1]"].map((k) => p.get(k)), ["8900", "2", "Cup", "payment", "https://shop.example/?paid=yes", "https://shop.example/?paid=no", "DE"]);
  assert.equal((sent[0].init.headers as Record<string, string>).Authorization, "Bearer test-only-not-a-key");
});
test("pay: strange baskets, changed prices and other websites never reach Stripe", async () => {
  const sent: Sent = [], go = async (b: unknown, o?: string, m?: string) => (await answer(ask(b, o, m), sold, env, stripe(sent))).status;
  for (const items of [{}, { lamp: 0 }, { lamp: -1 }, { lamp: 1.5 }, { lamp: 100 }, { lamp: "1" }, { ghost: 1 }, { __proto__x: 1 }, { constructor: 1 }, [], null, "lamp"]) assert.equal(await go({ items, total: 8900 }), 400, JSON.stringify(items));
  assert.equal(await go("{not json"), 400);
  assert.equal(await go({ items: { lamp: 1 }, total: 100 }), 409, "the page showed another price");
  assert.equal(await go({ items: { lamp: 1 }, total: 8900 }, "https://evil.example"), 403);
  assert.equal(await go(null, undefined, "GET"), 405);
  assert.equal(await go(null, undefined, "OPTIONS"), 204);
  assert.equal(sent.length, 0);
});
test("pay: when something is wrong on our side it says so, without telling secrets", async () => {
  const one = { items: { lamp: 1 }, total: 8900 };
  assert.equal((await answer(ask(one), sold, { SITE_URL: env.SITE_URL }, stripe([]))).status, 503);
  const r = await answer(ask(one), sold, env, stripe([], 401, { error: { message: "Invalid API Key provided: test-only" } }));
  assert.equal(r.status, 502);
  assert.doesNotMatch(await r.text(), /key|test-only/i);
  assert.equal((await answer(ask(one), sold, env, (async () => { throw new Error("down"); }) as typeof fetch)).status, 502);
});
test("pay: the page only follows a safe address, and says what to do otherwise", async () => {
  const web = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;
  const go = (s: number, b: unknown) => checkout({ lamp: 1 }, 8900, "https://x.example/pay", web(s, b));
  assert.deepEqual(await go(200, { url: "https://checkout.stripe.com/1" }), { url: "https://checkout.stripe.com/1" });
  assert.match((await go(200, { url: "javascript:alert(1)" })).wrong!, /didn't open/);
  assert.match((await go(409, {})).wrong!, /price/);
  assert.match((await go(502, {})).wrong!, /not paid/i);
  assert.deepEqual([paidNow("?paid=yes"), paidNow("?paid=no"), paidNow("")], ["yes", "no", ""]);
});
test("pay: what the server sells is what the shop shows", () => {
  const r = spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/pay.ts", "--test"], { encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(readFileSync("supabase/functions/pay/index.ts", "utf8"), /sk_(live|test)_|rk_(live|test)_/);
});

test("pay: a payment link in the studio is a safe address or it isn't shown", () => {
  assert.equal(goodPay(" https://buy.stripe.com/abc123 "), "https://buy.stripe.com/abc123");
  for (const bad of ["javascript:alert(1)", "http://buy.stripe.com/abc", "https://buy.stripe.com", "buy.stripe.com/abc", ""]) assert.equal(goodPay(bad), "", bad);
  assert.deepEqual(item({ title: "Lamp", pay: "https://buy.stripe.com/x" }).pay, "https://buy.stripe.com/x");
  assert.ok(!("pay" in item({ title: "Lamp" })), "old websites stay as they were");
});
