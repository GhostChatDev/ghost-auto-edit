---
name: payments
description: "Let people pay on a website: payment links and a basket with Stripe. Use when someone wants a pay button, a checkout, to sell something or take orders."
---

# Payments

Read PAY.md first.

1. **Choose the small way.** A few products: a payment link for each, no server. Several things in one order: the basket.
2. **The person makes the Stripe account** and signs in themselves. You never ask for, see or write a secret key. They put it in Supabase under Edge Functions, Secrets.
3. **Prices live on the server.** What is sold is in `src/app/things.ts`; after any change run `npm run pay`. Never send a price from the page and trust it.
4. Changed `supabase/functions/pay/pay.ts`? First a test in `tests/pay.test.ts`, with a stand-in for Stripe, never the real one.
5. Every way out has words: paid, stopped, didn't open, price changed. "You have not paid" when that is true.
6. Never say an order is paid because the address says so. Only Stripe knows.
7. Before it is live: one order with the test card, then one real one, both by the person.

Say plainly what is not in here: tax, subscriptions, refunds, stock.
