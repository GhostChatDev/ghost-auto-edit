// npm run pay            : writes what you sell and its prices for the payment server (supabase/functions/pay/products.json)
// npm run pay -- --test  : only says if the two are still the same
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import type { Sold } from "../supabase/functions/pay/pay.ts";

const mine = existsSync("src/app/things.ts"), from = mine ? "src/app/things.ts" : "src/templates/shop/things.ts", to = "supabase/functions/pay/products.json";
const { THINGS, SELL } = (await import(pathToFileURL(from).href)) as { THINGS: Sold["things"]; SELL: { currency: string; ship: string[] } };
const wrong = THINGS.flatMap((t) => [!t.id || !t.name ? "A thing has no id or name." : "", !Number.isInteger(t.cents) || t.cents < 1 ? `${t.name}: the price must be whole cents, like 8900 for 89.00.` : "", THINGS.filter((x) => x.id === t.id).length > 1 ? `The id “${t.id}” is used twice.` : ""]).filter(Boolean);
if (!/^[a-z]{3}$/.test(SELL.currency)) wrong.push("currency must be three small letters, like eur or usd.");
if (wrong.length) { console.error([...new Set(wrong)].join("\n")); process.exit(1); }
const text = `${JSON.stringify({ currency: SELL.currency, ship: SELL.ship, things: THINGS.map(({ id, name, cents }) => ({ id, name, cents })) }, null, 2)}\n`;
if (process.argv.includes("--test")) {
  const same = existsSync(to) && readFileSync(to, "utf8") === text;
  console.log(same ? "The payment server's prices are the same as the shop's." : `The prices in ${from} changed. Run: npm run pay`);
  process.exit(same ? 0 : 1);
}
writeFileSync(to, text);
console.log(`${THINGS.length} things from ${from} are ready for the payment server.\nPut them online: npx supabase functions deploy pay  (PAY.md)`);
