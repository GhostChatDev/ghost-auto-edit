import { useState } from "react";
import { Art, Finder } from "#src/components/index.ts";
import { Go, usePath, type Page } from "#src/lib/site.tsx";
import { Reveal } from "#src/motion/index.tsx";
import { Band, Contact, Grid, Hero, PriceList, Site } from "#src/web/index.tsx";
import { HOMES } from "./homes.ts";
import { ALL, look, price, type Home } from "./logic.ts";

// Homes for sale and for rent. Add one to homes.ts and it gets its own page, search and filters by itself.
const NAME = "Key & Porch";
const EMAIL = "homes@example.com";
const at = (h: Home) => `/homes/${h.id}/`;
export const pages: Page[] = [
  { path: "/", title: `${NAME}, homes to buy and rent`, description: "Homes to buy and to rent, with every price in plain sight." },
  { path: "/homes/", title: `All homes · ${NAME}`, description: "Search by place, price and number of rooms." },
  { path: "/selling/", title: `Selling your home · ${NAME}`, description: "What we do, step by step." },
  ...HOMES.map((h) => ({ path: at(h), title: `${h.name}, ${h.area} · ${NAME}`, description: `${price(h)}. ${h.rooms} rooms, ${h.size} m². ${h.text}` })),
];
const Cards = ({ homes }: { homes: readonly Home[] }) => <ul className="goods">{homes.map((h, i) => <Reveal key={h.id} as="li" i={i % 3}><Go className="home-card" to={at(h)}><Art name={h.art} /><h3>{h.name}</h3><p>{h.how === "rent" ? "To rent" : "To buy"} · {h.area}<br />{h.rooms} {h.rooms === 1 ? "room" : "rooms"}, {h.size} m²</p><strong>{price(h)}</strong></Go></Reveal>)}</ul>;

export default function Homes() {
  const path = usePath(), home = HOMES.find((h) => at(h) === path);
  return (
    <Site name={NAME} links={[["All homes", "/homes/"], ["Selling", "/selling/"]]} action={["Ask us", home ? "#visit" : "/selling/#ask"]} foot={<p>{NAME}. Sample homes and prices: put your own in homes.ts.</p>}>
      {home ? (
        <><Hero layout="split" tone="sage" title={home.name} text={`${home.street}, ${home.area}. ${price(home)}.`} actions={[["Ask for a visit", "#visit"], ["All homes", "/homes/"]]} art={<Art name={home.art} alt={`Drawing of ${home.name}`} />} />
          <Band><Grid min={320}><div className="read"><p>{home.text}</p><ul>{home.more.map((m) => <li key={m}>{m}</li>)}</ul></div><PriceList items={[["To", home.how === "rent" ? "Rent" : "Buy"], ["Price", price(home)], ["Rooms", String(home.rooms)], ["Size", `${home.size} m²`]]} /></Grid></Band>
          <Band id="visit" tone="soft" title="Come and see it" text="Write two or three days that suit you."><Contact email={EMAIL} about={`Visit: ${home.name}`} button="Ask for a visit" /></Band></>
      ) : path === "/homes/" ? <All />
        : path === "/selling/" ? (
        <><Hero layout="type" title="Selling your home" text="We visit, we agree on a price together, and you always know who came to look." />
          <Band id="ask" tone="soft" title="Tell us about your home" text="The street, the size, and when you want to move."><Contact email={EMAIL} about="Selling" /></Band></>
      ) : (
        <><Hero layout="split" tone="main" title="A front door of your own" text="Homes to buy and to rent, with every price in plain sight." actions={[["See all homes", "/homes/"], ["Sell yours", "/selling/"]]} art={<Art name="house" alt="A small house with a tree beside it" />} />
          <Band title="Three to start with" wide><Cards homes={HOMES.slice(0, 3)} /></Band></>
      )}
    </Site>
  );
}

function All() {
  const [l, setL] = useState(ALL), hits = look(HOMES, l), areas = [...new Set(HOMES.map((h) => h.area))].sort();
  return (
    <Band wide><h1>All homes</h1>
      <Finder what="homes" words={l.words} onWords={(words) => setL((x) => ({ ...x, words }))} count={hits.length} onFilter={(id, v) => setL((x) => ({ ...x, [id]: v }))} filters={[
        { id: "how", label: "Buy or rent", value: l.how, options: [["", "Both"], ["buy", "To buy"], ["rent", "To rent"]] },
        { id: "area", label: "Place", value: l.area, options: [["", "Everywhere"], ...areas.map((a) => [a, a] as const)] },
        { id: "rooms", label: "Rooms", value: l.rooms, options: [["", "Any number"], ["2", "2 or more"], ["3", "3 or more"], ["4", "4 or more"]] },
        { id: "order", label: "Order", value: l.order, options: [["", "Newest first"], ["low", "Lowest price"], ["high", "Highest price"]] }]} />
      <h2 className="visually-hidden">What we found</h2>
      {hits.length ? <Cards homes={hits} /> : <p>Nothing fits all of this. Clear one filter, or write to {EMAIL} and say what you're looking for.</p>}
    </Band>
  );
}
