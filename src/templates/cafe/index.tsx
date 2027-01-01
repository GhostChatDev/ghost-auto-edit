import { Art } from "#src/components/index.ts";
import { Reveal } from "#src/motion/index.tsx";
import { Band, Contact, Grid, Hero, PriceList, Site } from "#src/web/index.tsx";
import type { Page } from "#src/lib/site.tsx";

// A café or restaurant. Change the words here; the menu and the hours are plain lists.
const NAME = "Morning Tide";
const EMAIL = "hello@example.com";
export const pages: Page[] = [{ path: "/", title: `${NAME}: breakfast and coffee by the harbour`, description: "Slow breakfasts, our own bread and good coffee, every day from seven." }];

const FOOD = [["Soft eggs on sourdough", "9.50", "Brown butter, chives"], ["Smoked fish and rye", "12.00", "Pickled cucumber, dill"], ["Porridge with pears", "7.00", "Toasted oats, honey"], ["Tomatoes and white beans", "10.50", "Basil oil, warm flatbread"]] as const;
const DRINKS = [["Filter coffee", "3.20", "Changes every week"], ["Flat white", "3.80"], ["Fresh mint tea", "3.00"], ["Apple and ginger", "4.20", "Pressed this morning"]] as const;
const HOURS = [["Monday to Friday", "7 to 4"], ["Saturday", "8 to 5"], ["Sunday", "8 to 3"]] as const;

export default function Cafe() {
  return (
    <Site name={NAME} links={[["Menu", "#menu"], ["Find us", "#find"]]} action={["Book a table", "#book"]} foot={<p>{NAME}, 4 Harbour Street. Sample words and prices: make them yours.</p>}>
      <Hero layout="split" tone="soft" title="Breakfast, right by the water" text="Eggs, our own bread and coffee worth getting up for. We open at seven, before the boats go out." actions={[["Book a table", "#book"], ["See the menu", "#menu"]]} art={<Art name="cup" alt="A cup of coffee in the morning sun" />} />
      <Band id="menu" title="On the table this week" text="Short on purpose. It changes when the market does.">
        <Grid min={320}><Reveal><PriceList title="To eat" items={FOOD} /></Reveal><Reveal i={1}><PriceList title="To drink" items={DRINKS} /></Reveal></Grid>
      </Band>
      <section className="duo tone-sage">
        <Reveal how="wipe" className="duo-art"><Art name="plate" alt="A plate of tomatoes and herbs" /></Reveal>
        <div className="duo-words"><h2>Bread first, then everything else</h2><p>The oven goes on at four. By seven there are two loaves on every shelf, and by noon there are usually none. Ring ahead and we'll keep one back for you.</p></div>
      </section>
      <Band id="find" title="Come by"><Grid min={280}><PriceList title="Open" items={HOURS} /><div className="prices"><h3>Where</h3><p>4 Harbour Street, two doors from the ferry. Dogs are welcome inside.</p></div></Grid></Band>
      <Band id="book" title="Book a table" text="Tell us the day, the time and how many. We answer the same day." tone="soft"><Contact email={EMAIL} about="Table booking" button="Ask for a table" /></Band>
    </Site>
  );
}
