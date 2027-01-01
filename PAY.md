# Taking payments

Two ways, both with [Stripe](https://stripe.com). People type their card on Stripe's own page, never on yours. Look at Stripe's [prices](https://stripe.com/pricing) and at which countries it works in before you start.

| | A payment link | A basket |
|---|---|---|
| For | A few products, tickets, one service | Several things in one order |
| Needs | A Stripe account | A Stripe account and a [Supabase](https://supabase.com) project |
| Where | The studio, or any button | The shop template |

Not connected? The shop keeps taking orders by email.

## A payment link
1. In Stripe, make a [payment link](https://docs.stripe.com/payment-links) for the product.
2. In the studio, open the section **Things to buy**, and paste it at **Payment link**. A **Buy** button appears.

In code it is only a link: `<a className="btn btn-primary" href="https://buy.stripe.com/...">Buy</a>`.

## A basket
The price is decided on a small server, so a visitor can't change it. It is ready in `supabase/functions/pay`.

**1. What you sell** is in `src/app/things.ts` (start with `npm run new -- --template shop`). Prices are in cents. Set `ship` there to the countries you send to. Then:

```bash
npm run pay
```

**2. Connect your Supabase project.** Sign in, then use your project's id, the first part of its address:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref your-project-id
```

**3. Save two secrets at Supabase:** in your project, open **Edge Functions**, **Secrets**.

| Name | Value |
|---|---|
| `STRIPE_SECRET_KEY` | From Stripe, **Developers**, **API keys**. Start with the one for testing |
| `SITE_URL` | Your website's full address, like `https://example.com`. Only this website can start a payment |

The secret key can take money out of your account. Never put it in this project, in `.env.local`, or in a chat.

**4. Put the server online:**

```bash
npx supabase functions deploy pay
```

**5. Tell the shop.** In your host's settings, set `VITE_PAY_URL` to `https://your-project-id.supabase.co/functions/v1/pay`, and build again. The basket now has **Pay**.

**6. Buy something yourself,** with Stripe's [test card](https://docs.stripe.com/testing): it takes no real money. Look in Stripe: is the order right? Then change the secret to your live key and buy one thing for real.

## Every day
- **Orders are in Stripe.** "Thank you" on your website only means someone came back from paying. Send things only when Stripe says **Succeeded**.
- **Changed a price?** Run `npm run pay`, deploy the function again, then put the website online. In between, visitors are told that the price changed; nobody pays the wrong amount.
- Turn on receipts by email in Stripe's settings if you want customers to get one.

## Not in here
Subscriptions, discounts, tax, stock, and refunds from your own website (refund in Stripe). Selling has rules too: prices with tax, returns, invoices. They differ by country: ask someone who knows yours.

**In a phone app** the basket goes back to orders by email: the payment server only answers your website. Digital things in an app usually have to be sold through the store's own payments. Check the rules of [Apple](https://developer.apple.com/app-store/review/guidelines/) and [Google](https://support.google.com/googleplay/android-developer/answer/9858738) first.

**Tested here:** the rules, the server's answers and the whole path in a browser, against a stand-in for Stripe. **Not tested:** a real Stripe account. That is what step 6 is for.
