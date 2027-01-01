import { Accordion, Art } from "#src/components/index.ts";
import { Reveal } from "#src/motion/index.tsx";
import { Band, Contact, Grid, Hero, PriceList, Site, Steps } from "#src/web/index.tsx";
import type { Page } from "#src/lib/site.tsx";

// A local business: plumber, cleaner, salon, garage. The phone number is always one tap away.
const NAME = "Hobb & Daughter";
const PHONE = "555 0142";
const EMAIL = "help@example.com";
export const pages: Page[] = [{ path: "/", title: `${NAME}, plumbers`, description: "Leaks, boilers and bathrooms. A price before we start, and a tidy floor when we leave." }];

export default function Service() {
  const tel = `tel:${PHONE.replace(/\s/g, "")}`;
  return (
    <Site name={NAME} links={[["Prices", "#prices"], ["How it works", "#how"]]} action={[`Call ${PHONE}`, tel]} foot={<p>{NAME}. Call {PHONE}. Sample business: put your own details here.</p>}>
      <Hero layout="split" tone="main" title="Dripping? We'll come today." text="Leaks, boilers and bathrooms. You get the price before we start, and a tidy floor when we leave." actions={[[`Call ${PHONE}`, tel], ["Ask for a price", "#ask"]]} art={<Art name="tap" alt="A tap over a sink, with one drop falling" />} />
      <Band id="prices" title="What it costs" text="Parts are extra, and we show you the receipt."><Grid min={320}><Reveal><PriceList title="Small jobs" items={[["Dripping tap", "€60"], ["Blocked sink", "€75"], ["Toilet that won't stop", "€70"], ["New radiator valve", "€85"]]} /></Reveal><Reveal i={1}><PriceList title="Bigger jobs" items={[["Boiler check", "€95", "Once a year"], ["New radiator", "from €220"], ["New bathroom", "from €4,800", "About eight days"]]} /></Reveal></Grid></Band>
      <Band id="how" tone="sage" title="How it works"><Steps items={[["Call or write", "Tell us what's wrong. A photo helps."], ["Get a price", "A real number, not a guess. It doesn't change unless you change the job."], ["We fix it", "We take our shoes off, and we take the rubbish with us."]]} /></Band>
      <Band title="Things people ask"><Accordion items={[["Do you come at night?", "For burst pipes, yes. Between 20:00 and 7:00 it costs €60 extra."], ["Which areas do you cover?", "The whole town, and villages up to 20 km away."], ["Is the work guaranteed?", "Two years on everything we fit."]]} /></Band>
      <Band id="ask" tone="soft" title="Ask for a price"><Contact email={EMAIL} about="Price request" button="Ask for a price" /></Band>
    </Site>
  );
}
