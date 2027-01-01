// The ready pages the studio can add. Real facts are never made up: what only you know stands in [brackets].
export type Ready = { id: string; name: string; hint: string; place: "top" | "foot"; sections: Record<string, unknown>[] };
const art = (name: string) => ({ art: name, alt: "" });
export const PAGES: Ready[] = [
  { id: "about", name: "About", hint: "Who you are and why you do it", place: "top", sections: [
    { kind: "hero", tone: "soft", title: "Who we are", text: "Say in two sentences who you are and what you care about.", picture: art("hills") },
    { kind: "words", title: "How it started", text: "Tell the short version: the year, the place, the first customer.", picture: art("lamp") },
    { kind: "team", title: "The people", text: "Who will visitors meet or talk to?" }] },
  { id: "services", name: "Services", hint: "What you do, and for how much", place: "top", sections: [
    { kind: "hero", layout: "type", title: "What we do", text: "One sentence about who you help and how." },
    { kind: "points", title: "Our services", items: [{ title: "[Service]", text: "What people get, in one or two sentences." }, { title: "[Service]", text: "What people get, in one or two sentences." }] },
    { kind: "steps", tone: "sage", title: "How it works", items: [{ title: "You ask", text: "How people reach you." }, { title: "We plan", text: "What happens next." }, { title: "It's done", text: "What they have at the end." }] }] },
  { id: "work", name: "Work", hint: "Pictures of what you made", place: "top", sections: [
    { kind: "hero", layout: "type", title: "Our work", text: "What people see here, in one sentence." },
    { kind: "gallery", title: "Lately", items: [{ title: "[Name of the work]", text: "What it is", picture: art("vase") }, { title: "[Name of the work]", text: "What it is", picture: art("book") }] }] },
  { id: "questions", name: "Questions", hint: "What people ask you most", place: "top", sections: [
    { kind: "hero", layout: "type", title: "Good questions", text: "Not here? Write to us." },
    { kind: "questions", title: "Most asked", items: [{ title: "[A question people really ask]", text: "[A short, honest answer]" }] }] },
  { id: "contact", name: "Contact", hint: "A form, your address and opening hours", place: "top", sections: [
    { kind: "hero", layout: "type", title: "Come by, or write", text: "Say how fast you answer." },
    { kind: "contact", tone: "soft", title: "Write to us", button: "Send" },
    { kind: "map", title: "Where to find us", text: "[Your street and number]\n[Your town]" },
    { kind: "prices", title: "Open", items: [{ title: "Monday to Friday", price: "[9 to 5]" }, { title: "Saturday", price: "[10 to 4]" }] }] },
  { id: "privacy", name: "Privacy", hint: "What you keep about visitors. A start, not legal advice", place: "foot", sections: [
    { kind: "text", title: "Privacy", text: `Last changed: [date]

## Who we are
[Your name or company], [address], [email]. Write to us about anything on this page.

## What we keep, and why
When you write to us, we get your name, your email address and your message. We use them to answer you, and for nothing else.

[Do you keep anything more? For example orders, accounts or a newsletter. Say what, and why. If not, take this line out.]

## Who else sees it
[Name every service that holds this for you: your email service, your form service, your website's host.] We don't sell it.

## How long we keep it
[How long you keep messages, for example one year.]

## Cookies
[Say what your website keeps in the browser. If you don't add other tools, this website uses no cookies to follow you.]

## Videos and maps
A video from YouTube or Vimeo, or a map, opens on its own website. Their rules count there.

## Your rights
You can ask us what we have about you, and ask us to correct it or remove it. Not happy with our answer? [Name of the privacy office in your country] can help.` }] },
  { id: "terms", name: "Terms", hint: "The rules when people buy or book. A start, not legal advice", place: "foot", sections: [
    { kind: "text", title: "Terms", text: `Last changed: [date]

## Who you are dealing with
[Your name or company], [address], [email], [company and tax number, if you have one].

## Prices and paying
[Is tax in the price? How and when do people pay?]

## Delivery or appointments
[How long it takes, what it costs, and what happens when you are late.]

## Changing your mind
[Until when can people cancel, and do they get their money back? Many countries have rules for this.]

## When something is wrong
Write to [email]. [Say how you put it right.]

## Which law
[The country whose law counts.]` }] },
  { id: "empty", name: "Empty page", hint: "A first screen, and the rest is yours", place: "top", sections: [{ kind: "hero", layout: "type", title: "Say what this page is about", text: "And why someone should read on." }] },
];
