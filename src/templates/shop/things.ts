import type { ArtName } from "#src/components/index.ts";
import type { Product } from "./logic.ts";

// What you sell. Prices are in cents. After a change: npm run pay (only if people pay with a card, PAY.md).
export const SELL = { currency: "eur", ship: [] as string[] }; // ship: countries you send to, like ["NL", "DE"]; empty asks for no address
export const THINGS: (Product & { art: ArtName; line: string })[] = [
  { id: "slow-lamp", name: "Slow Lamp", cents: 8900, art: "lamp", line: "Warm light, linen shade" },
  { id: "harbour-cup", name: "Harbour Cup", cents: 2200, art: "cup", line: "Holds a proper coffee" },
  { id: "field-vase", name: "Field Vase", cents: 4600, art: "vase", line: "Stands up to tall stems" },
  { id: "supper-plate", name: "Supper Plate", cents: 2800, art: "plate", line: "Wide rim, safe in the oven" },
  { id: "ridge-print", name: "Ridge Print", cents: 3500, art: "hills", line: "Three inks, 40 by 30 cm" },
  { id: "open-book", name: "House Notebook", cents: 1600, art: "book", line: "Lies flat, 160 pages" },
];
