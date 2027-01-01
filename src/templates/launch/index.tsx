import { CalendarCheck, CloudOff, HandHeart } from "lucide-react";
import { Accordion, Art } from "#src/components/index.ts";
import { DrawTick, Reveal } from "#src/motion/index.tsx";
import { Band, Grid, Hero, Plan, Site } from "#src/web/index.tsx";
import type { Page } from "#src/lib/site.tsx";

// The page for an app or a product: what it does, what it costs, and one button.
const NAME = "Potluck";
const GET = "https://example.com/get"; // your store or sign-up address
export const pages: Page[] = [{ path: "/", title: `${NAME}: who brings what, sorted`, description: "One shared list for dinners with friends. Nobody brings a third potato salad." }];

export default function Launch() {
  return (
    <Site name={NAME} links={[["What it does", "#what"], ["Price", "#price"]]} action={["Get the app", GET]} foot={<p>{NAME}. Sample product: change the words, the price and the links.</p>}>
      <Hero layout="under" tone="soft" title="Never three potato salads again" text="Potluck is one shared list for dinners with friends. Everyone sees who brings what, and what's still missing." actions={[["Get the app", GET], ["See how it works", "#what"]]} art={<Art name="phone" alt="The Potluck app on a phone, showing tonight's list" />} />
      <Band id="what" title="Make a list, send the link, cook one thing">
        <div className="points">
          {([[CalendarCheck, "Pick a date once", "Friends vote on the day in the same place as the food, so there's no second chat."], [HandHeart, "Claim a dish", "Tap what you'll bring. It goes from missing to yours, and everyone sees it."], [CloudOff, "Works in the shop", "The list is on your phone, so it opens in a basement supermarket too."]] as const).map(([Icon, t, x], i) => <Reveal key={t} i={i} className="point"><Icon size={34} strokeWidth={1.75} aria-hidden="true" /><h3>{t}</h3><p>{x}</p></Reveal>)}
        </div>
      </Band>
      <section className="duo tone-sage"><Reveal how="wipe" className="duo-art"><Art name="plate" alt="A plate of tomatoes and herbs" /></Reveal><div className="duo-words"><DrawTick size={56} /><h2>It remembers who can't eat what</h2><p>Add allergies once. Potluck marks every dish that isn't safe, before anyone starts cooking.</p></div></section>
      <Band id="price" title="Free for one table"><Grid><Plan name="One table" price="€0" per="always" points={["Up to 8 friends", "One dinner at a time"]} to={GET} /><Plan best name="Big family" price="€12" per="a year" points={["As many friends as you like", "Every dinner you plan", "Your recipes on the list"]} to={GET} /></Grid></Band>
      <Band tone="soft" title="Before you ask"><Accordion items={[["Do my friends need the app?", "No. The link opens in any browser."], ["Can I stop paying?", "Any time, in Settings. Your lists stay."]]} /></Band>
    </Site>
  );
}
