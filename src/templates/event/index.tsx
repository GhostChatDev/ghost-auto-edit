import { useState } from "react";
import { Accordion, Art, Choice } from "#src/components/index.ts";
import { Marquee, Reveal } from "#src/motion/index.tsx";
import { Band, Grid, Hero, Plan, Site } from "#src/web/index.tsx";
import type { Page } from "#src/lib/site.tsx";

// A festival, conference or party: the poster, the days, the tickets and the questions.
const NAME = "Lowlight";
const TICKETS = "mailto:tickets@example.com?subject=Lowlight%20tickets"; // put your ticket shop's address here
export const pages: Page[] = [{ path: "/", title: `${NAME}: three nights of small, loud music`, description: "Twelve bands, one stage and a river. 12 to 14 June." }];
const DAYS = {
  fri: [["18:00", "Gates open", "Food on the river side"], ["19:30", "Paper Foxes", "Loud guitars, soft singing"], ["21:00", "Ode to Rust", "Two drummers"], ["22:30", "Marlow Kin", "Ends with everyone singing"]],
  sat: [["16:00", "Open stage", "Put your name down at the gate"], ["19:00", "Tin Harbour", "Brass and a very old piano"], ["21:00", "Velvet Static", "Bring earplugs"], ["23:00", "Night walk", "Along the river, with lanterns"]],
  sun: [["12:00", "Long lunch", "One table, two hundred seats"], ["15:00", "Small Hours", "The quiet set"], ["17:00", "Last song", "All the bands, one stage"]],
} as const;
type Day = keyof typeof DAYS;

export default function Event() {
  const [day, setDay] = useState<Day>("fri");
  return (
    <Site name={NAME} links={[["Programme", "#programme"], ["Questions", "#questions"]]} action={["Get tickets", "#tickets"]} foot={<p>{NAME}, Riverside Yard. Sample event: change the dates and names.</p>}>
      <Hero layout="poster" title="Three nights. One stage. The river." text="Lowlight, 12 to 14 June, Riverside Yard" actions={[["Get tickets", "#tickets"]]} art={<Art name="stage" alt="A microphone on a lit stage, with a crowd in front" />} />
      <div className="tone-main strip"><Marquee seconds={26}>{["Paper Foxes", "Ode to Rust", "Marlow Kin", "Tin Harbour", "Velvet Static", "Small Hours"].map((b) => <b key={b}>{b}</b>)}</Marquee></div>
      <Band id="programme" title="Who plays when">
        <Choice label="Day" options={[["fri", "Friday 12"], ["sat", "Saturday 13"], ["sun", "Sunday 14"]] as const} value={day} onChange={setDay} />
        <ol className="times" key={day}>{DAYS[day].map(([t, n, x], i) => <li key={t} className="enter" style={{ animationDelay: `${i * 60}ms` }}><time>{t}</time><strong>{n}</strong><span>{x}</span></li>)}</ol>
      </Band>
      <Band id="tickets" tone="soft" title="Tickets">
        <Grid><Reveal><Plan name="One night" price="€28" per="each" points={["Any one night", "Food tent and river side"]} to={TICKETS} /></Reveal><Reveal i={1}><Plan best name="All three" price="€65" per="each" points={["Every night", "The long lunch on Sunday", "A printed programme"]} to={TICKETS} /></Reveal><Reveal i={2}><Plan name="Under 16" price="€0" per="with an adult" points={["Until 22:00", "Ear defenders to borrow"]} to={TICKETS} /></Reveal></Grid>
      </Band>
      <Band id="questions" title="Good to know"><Accordion items={[["How do I get there?", "The tram stops at the gate, and the last one leaves at 00:40."], ["What if it rains?", "The stage has a roof and we play on. Bring a coat."], ["Can I get in with a wheelchair?", "Yes. The yard is flat, and there is a raised platform beside the sound desk."]]} /></Band>
    </Site>
  );
}
