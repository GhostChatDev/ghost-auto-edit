import { revive, type Design } from "../web/design.ts";
import { TEMPLATES } from "../catalog/templates.ts";

// What the studio can start from: the ready websites written as data, and an almost empty page.
const art = (name: string, alt = "") => ({ art: name, alt });
const list = (...xs: [title: string, price?: string, text?: string, picture?: string][]) => xs.map(([title, price = "", text = "", p]) => ({ title, price, text, picture: p ? art(p, title) : null }));

const RAW: Record<string, { email?: string; foot?: string; sections: object[] }> = {
  cafe: { email: "hello@example.com", foot: "4 Harbour Street. Sample words and prices: make them yours.", sections: [
    { kind: "hero", id: "start", tone: "soft", title: "Breakfast, right by the water", text: "Eggs, our own bread and coffee worth getting up for. We open at seven, before the boats go out.", button: "Book a table", to: "#book", button2: "See the menu", to2: "#menu", picture: art("cup", "A cup of coffee in the morning sun") },
    { kind: "prices", id: "menu", menu: "Menu", title: "On the table this week", text: "Short on purpose. It changes when the market does.", items: list(["Soft eggs on sourdough", "9.50", "Brown butter, chives"], ["Smoked fish and rye", "12.00", "Pickled cucumber, dill"], ["Porridge with pears", "7.00", "Toasted oats, honey"], ["Filter coffee", "3.20", "Changes every week"], ["Flat white", "3.80"], ["Fresh mint tea", "3.00"]) },
    { kind: "words", id: "bread", tone: "sage", title: "Bread first, then everything else", text: "The oven goes on at four. By seven there are two loaves on every shelf, and by noon there are usually none. Ring ahead and we'll keep one back for you.", picture: art("plate", "A plate of tomatoes and herbs") },
    { kind: "prices", id: "hours", menu: "Hours", title: "Come by", text: "4 Harbour Street, two doors from the ferry. Dogs are welcome inside.", items: list(["Monday to Friday", "7 to 4"], ["Saturday", "8 to 5"], ["Sunday", "8 to 3"]) },
    { kind: "contact", id: "book", tone: "soft", title: "Book a table", text: "Tell us the day, the time and how many. We answer the same day.", button: "Ask for a table" }] },
  service: { email: "help@example.com", foot: "Sample business: put your own details here.", sections: [
    { kind: "hero", id: "start", tone: "main", title: "Dripping? We'll come today.", text: "Leaks, boilers and bathrooms. You get the price before we start, and a tidy floor when we leave.", button: "Call 555 0142", to: "tel:5550142", button2: "Ask for a price", to2: "#ask", picture: art("tap", "A tap over a sink, with one drop falling") },
    { kind: "prices", id: "prices", menu: "Prices", title: "What it costs", text: "Parts are extra, and we show you the receipt.", items: list(["Dripping tap", "€60"], ["Blocked sink", "€75"], ["New radiator valve", "€85"], ["Boiler check", "€95", "Once a year"], ["New radiator", "from €220"], ["New bathroom", "from €4,800", "About eight days"]) },
    { kind: "steps", id: "how", menu: "How it works", tone: "sage", title: "How it works", items: list(["Call or write", "", "Tell us what's wrong. A photo helps."], ["Get a price", "", "A real number, not a guess."], ["We fix it", "", "We take our shoes off, and we take the rubbish with us."]) },
    { kind: "questions", id: "questions", title: "Things people ask", items: list(["Do you come at night?", "", "For burst pipes, yes. Between 20:00 and 7:00 it costs €60 extra."], ["Which areas do you cover?", "", "The whole town, and villages up to 20 km away."], ["Is the work guaranteed?", "", "Two years on everything we fit."]) },
    { kind: "contact", id: "ask", tone: "soft", title: "Ask for a price", button: "Ask for a price" }] },
  event: { email: "tickets@example.com", foot: "Riverside Yard. Sample event: change the dates and names.", sections: [
    { kind: "hero", id: "start", layout: "poster", title: "Three nights. One stage. The river.", text: "12 to 14 June, Riverside Yard", button: "Get tickets", to: "#tickets", picture: art("stage", "A microphone on a lit stage") },
    { kind: "strip", id: "bands", tone: "main", items: list(["Paper Foxes"], ["Ode to Rust"], ["Marlow Kin"], ["Tin Harbour"], ["Velvet Static"], ["Small Hours"]) },
    { kind: "times", id: "programme", menu: "Programme", title: "Friday", items: list(["Gates open", "18:00", "Food on the river side"], ["Paper Foxes", "19:30", "Loud guitars, soft singing"], ["Ode to Rust", "21:00", "Two drummers"], ["Marlow Kin", "22:30", "Ends with everyone singing"]) },
    { kind: "plans", id: "tickets", tone: "soft", title: "Tickets", button: "Buy", to: "mailto:tickets@example.com", items: list(["One night", "€28", "Any one night\nFood tent and river side"], ["All three", "€65", "Every night\nThe long lunch on Sunday\nA printed programme"], ["Under 16", "€0", "With an adult, until 22:00\nEar defenders to borrow"]) },
    { kind: "questions", id: "questions", menu: "Questions", title: "Good to know", items: list(["How do I get there?", "", "The tram stops at the gate, and the last one leaves at 00:40."], ["What if it rains?", "", "The stage has a roof and we play on. Bring a coat."]) }] },
  launch: { foot: "Sample product: change the words, the price and the links.", sections: [
    { kind: "hero", id: "start", layout: "under", tone: "soft", title: "Never three potato salads again", text: "Potluck is one shared list for dinners with friends. Everyone sees who brings what, and what's still missing.", button: "Get the app", to: "https://example.com/get", button2: "See how it works", to2: "#what", picture: art("phone", "The app on a phone, showing tonight's list") },
    { kind: "points", id: "what", menu: "What it does", title: "Make a list, send the link, cook one thing", items: list(["Pick a date once", "", "Friends vote on the day in the same place as the food."], ["Claim a dish", "", "Tap what you'll bring. Everyone sees it."], ["Works in the shop", "", "The list is on your phone, so it opens in a basement supermarket too."]) },
    { kind: "words", id: "allergies", tone: "sage", title: "It remembers who can't eat what", text: "Add allergies once. Potluck marks every dish that isn't safe, before anyone starts cooking.", picture: art("plate", "A plate of tomatoes and herbs") },
    { kind: "plans", id: "price", menu: "Price", title: "Free for one table", button: "Get", to: "https://example.com/get", items: list(["One table", "€0", "Up to 8 friends\nOne dinner at a time"], ["Big family", "€12", "A year for everyone\nEvery dinner you plan\nYour recipes on the list"]) },
    { kind: "questions", id: "questions", tone: "soft", title: "Before you ask", items: list(["Do my friends need the app?", "", "No. The link opens in any browser."], ["Can I stop paying?", "", "Any time, in Settings. Your lists stay."]) }] },
  portfolio: { email: "studio@example.com", foot: "Sample work: put your own in its place.", sections: [
    { kind: "hero", id: "start", layout: "type", title: "I draw posters, maps and books in a few flat colours.", text: "Ines Moreau, illustrator. Taking new work from March.", button: "Write to me", to: "#write" },
    { kind: "gallery", id: "work", menu: "Work", title: "Work", items: list(["Night Swim", "", "Festival poster", "waves"], ["Slow Lamp", "", "Product pictures", "lamp"], ["North Ridge", "", "Trail map", "hills"], ["Field Notes", "", "Book cover", "book"]) },
    { kind: "contact", id: "write", tone: "soft", title: "Have something to draw?", text: "Tell me what it's for and when you need it.", button: "Send" }] },
  shop: { email: "orders@example.com", foot: "Sample shop: change the products to yours.", sections: [
    { kind: "hero", id: "start", tone: "sage", title: "Six good things for the house", text: "Made in small workshops and packed by us. If something arrives broken, we send another.", button: "Look around", to: "#things", picture: art("vase", "A white vase with one orange flower") },
    { kind: "goods", id: "things", menu: "Everything", title: "Everything we sell", button: "Order by email", items: list(["Slow Lamp", "€89", "Warm light, linen shade", "lamp"], ["Harbour Cup", "€22", "Holds a proper coffee", "cup"], ["Field Vase", "€46", "Stands up to tall stems", "vase"], ["Supper Plate", "€28", "Wide rim, safe in the oven", "plate"], ["Ridge Print", "€35", "Three inks, 40 by 30 cm", "hills"], ["House Notebook", "€16", "Lies flat, 160 pages", "book"]) },
    { kind: "contact", id: "write", tone: "soft", title: "Ask us something", button: "Send" }] },
};
const EMPTY = { sections: [{ kind: "hero", id: "start", tone: "soft", title: "Say what it is, in one line", text: "Then who it's for, and why they'd care.", picture: art("hills") }] };

export const STARTS = Object.keys(RAW);
export function startFrom(template: string | null, id: string): Design {
  const t = TEMPLATES.find((x) => x.id === template);
  return revive({ version: 1, id, template: t?.id ?? "launch", name: t?.name ?? "My website", description: t?.oneLine ?? "", style: t?.style ?? "warm", email: "", ...(t ? RAW[t.id] : EMPTY) })!;
}
