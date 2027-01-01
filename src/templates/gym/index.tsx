import { useEffect, useState } from "react";
import { Accordion, Art, Choice } from "#src/components/index.ts";
import { usePath, type Page } from "#src/lib/site.tsx";
import { Reveal } from "#src/motion/index.tsx";
import { Band, Contact, Grid, Hero, Plan, PriceList, Site } from "#src/web/index.tsx";
import { DAYS, next, week, type Lesson } from "./logic.ts";

// A gym or studio: the week's classes, the prices, and a first visit.
const NAME = "Iron & Oak";
const EMAIL = "hello@example.com";
const l = (day: number, time: string, minutes: number, name: string, kind: string, who: string): Lesson => ({ day, time, minutes, name, kind, who });
const CLASSES: Lesson[] = [
  l(0, "07:00", 45, "Early Lift", "strength", "Mara"), l(0, "18:30", 60, "Slow Stretch", "calm", "Jon"), l(1, "12:15", 40, "Lunch Circuit", "sweat", "Mara"), l(1, "19:00", 60, "First Barbell", "strength", "Theo"),
  l(2, "07:00", 45, "Early Lift", "strength", "Mara"), l(2, "18:30", 50, "Bike Hour", "sweat", "Lena"), l(3, "12:15", 40, "Lunch Circuit", "sweat", "Theo"), l(3, "19:00", 60, "Yoga for Stiff People", "calm", "Jon"),
  l(4, "07:00", 45, "Early Lift", "strength", "Theo"), l(4, "17:30", 50, "Bike Hour", "sweat", "Lena"), l(5, "10:00", 75, "Long Saturday", "strength", "Mara"), l(6, "10:00", 60, "Slow Stretch", "calm", "Jon"),
];
const KINDS = [["", "All"], ["strength", "Strength"], ["sweat", "Sweat"], ["calm", "Calm"]] as const;
export const pages: Page[] = [
  { path: "/", title: `${NAME}, a gym for normal people`, description: "Small classes, good coaches and no mirrors to be afraid of." },
  { path: "/classes/", title: `Classes · ${NAME}`, description: "Every class of the week, with times and coaches." },
  { path: "/prices/", title: `Prices · ${NAME}`, description: "One visit, a card for ten, or as often as you like." },
  { path: "/start/", title: `Your first visit · ${NAME}`, description: "What to bring, and what happens." },
];
const until = (x: Lesson) => { const m = Number(x.time.slice(0, 2)) * 60 + Number(x.time.slice(3)) + x.minutes; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

export default function Gym() {
  const path = usePath();
  return (
    <Site name={NAME} links={[["Classes", "/classes/"], ["Prices", "/prices/"]]} action={["First visit", "/start/"]} foot={<p>{NAME}. Sample gym: put your own classes and prices here.</p>}>
      {path === "/classes/" ? <Classes />
        : path === "/prices/" ? (
        <><Hero layout="type" title="Prices" text="No joining fee. Stop whenever you like." />
          <Band title="Choose what fits"><Grid><Plan name="One visit" price="€12" per="each time" points={["Any class", "Towel included"]} to="/start/" /><Plan name="Every day" price="€49" per="a month" points={["All classes", "Open gym from 6:00", "Stop any month"]} to="/start/" best /><Plan name="Ten visits" price="€95" per="for ten" points={["Any class", "Good for a year", "Share it with a friend"]} to="/start/" /></Grid></Band></>
      ) : path === "/start/" ? (
        <><Hero layout="split" tone="sage" title="Your first visit" text="Come ten minutes early. Bring shoes, water and nothing to prove." art={<Art name="weights" />} />
          <Band title="Things people ask"><Accordion items={[["I've never been to a gym. Is that fine?", "Yes. Start with First Barbell or Slow Stretch; both begin at the beginning."], ["What if something hurts?", "Tell the coach before the class. There is another way to do every exercise. If you're not sure, ask your doctor first."], ["Is there a shower?", "Yes, and lockers. Bring your own lock."]]} /></Band>
          <Band tone="soft" title="Tell us you're coming" text="Which class, and which day."><Contact email={EMAIL} about="First visit" button="Send" /></Band></>
      ) : (
        <><Hero layout="split" tone="main" title="Strong enough for the stairs. And the rest." text="Small classes, good coaches and no mirrors to be afraid of." actions={[["Plan a first visit", "/start/"], ["See the classes", "/classes/"]]} art={<Art name="weights" alt="A kettlebell and a dumbbell on the floor" />} />
          <NextClass />
          <Band title="Three kinds of class"><Grid><Reveal><h3>Strength</h3><p>Lift a little more than last week, with someone beside you.</p></Reveal><Reveal i={1}><h3>Sweat</h3><p>Short, loud and over before you can think of an excuse.</p></Reveal><Reveal i={2}><h3>Calm</h3><p>Slow stretching for people who sit all day.</p></Reveal></Grid></Band></>
      )}
    </Site>
  );
}

// Known only in the browser: the page itself is built on another day.
function NextClass() {
  const [n, setN] = useState<Lesson | null>(null);
  useEffect(() => { const d = new Date(); setN(next(CLASSES, (d.getDay() + 6) % 7, d.toTimeString().slice(0, 5))); }, []);
  return <Band tone="soft" title="Next class"><p className="next-class">{n ? <><strong>{n.name}</strong> {DAYS[n.day]} at {n.time}, with {n.who}</> : "See all the times on the Classes page."}</p></Band>;
}
function Classes() {
  const [kind, setKind] = useState<string>("");
  return (
    <><Hero layout="type" title="Classes" text="Twelve people at most, so the coach sees you." />
      <Band title="Every week"><Choice label="Kind of class" options={KINDS} value={kind} onChange={setKind} /><div className="week-grid"><Grid min={300}>{week(CLASSES, kind).map((d) => <PriceList key={d.name} title={d.name} items={d.lessons.map((x) => [x.name, x.time, `With ${x.who}, until ${until(x)}`] as const)} />)}</Grid></div></Band></>
  );
}
