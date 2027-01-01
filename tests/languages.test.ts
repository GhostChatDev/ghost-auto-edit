// One website in several languages: its own addresses, a switch, missing words, and how prices and times look.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as D from "../src/web/design.ts";
import * as L from "../src/web/languages.ts";

const site = () => D.revive({
  version: 1, name: "Corner Cafe", description: "Coffee on the corner", lang: "en",
  langs: [{ code: "fr", words: { "Coffee on the corner": "Le café du coin", "Welcome": "Bienvenue", "About": "À propos", "See about": "Voir" } }],
  sections: [{ kind: "hero", id: "hero-1", title: "Welcome", text: "Fresh bread", button: "See about", to: "/about/" }],
  pages: [{ path: "about", name: "About", sections: [{ kind: "prices", id: "prices-1", title: "Prices", items: [{ title: "Coffee", price: "€3.50" }, { title: "Open", price: "17:00" }] }] }],
})!;

test("languages are kept when a website is saved and read, and bad ones are dropped", () => {
  const d = site();
  assert.deepEqual(D.revive(JSON.parse(JSON.stringify(d))), d);
  const bad = D.revive({ ...d, langs: [{ code: "<x>", words: {} }, { code: "en", words: {} }, { code: "about", words: {} }, { code: "de", words: { a: 5 } }] })!;
  assert.deepEqual(bad.langs, [{ code: "de", words: {} }]);
  assert.equal("langs" in D.revive({ version: 1, sections: [] })!, false);
});

test("an address says which language and which page", () => {
  const d = site();
  assert.deepEqual(L.whereIn(d, "/"), { code: "en", page: "" });
  assert.deepEqual(L.whereIn(d, "/about/"), { code: "en", page: "about" });
  assert.deepEqual(L.whereIn(d, "/fr/"), { code: "fr", page: "" });
  assert.deepEqual(L.whereIn(d, "/fr/about/"), { code: "fr", page: "about" });
  assert.equal(L.addressOf(d, "fr", "about"), "/fr/about/");
  assert.equal(L.addressOf(d, "en", "about"), "/about/");
});

test("the translated website has its words, its links stay in the language, and missing words stay readable", () => {
  const fr = L.translate(site(), "fr");
  assert.equal(fr.sections[0].title, "Bienvenue");
  assert.equal(fr.sections[0].text, "Fresh bread");
  assert.equal(fr.sections[0].to, "/fr/about/");
  assert.equal(fr.pages[0].name, "À propos");
  assert.equal(fr.name, "Corner Cafe");
});

test("the words still to translate are listed, without the name, and plain prices are not nagged about", () => {
  const left = L.missingWords(site(), "fr");
  for (const w of ["Fresh bread", "Prices", "Coffee", "Skip to the content"]) assert.ok(left.includes(w), w);
  for (const w of ["Welcome", "Corner Cafe", "€3.50", "17:00"]) assert.ok(!left.includes(w), w);
  assert.ok(D.missing(site()).some((m) => /words? still need/i.test(m.text) && m.text.includes("Français")));
});

test("prices and times are written the way the language does, and right-to-left is known", () => {
  assert.match(L.local("€3.50", "fr"), /^3,50\s€$/);
  assert.match(L.local("17:00", "en"), /5:00\sPM/);
  assert.equal(L.local("17:00", "fr"), "17:00");
  assert.equal(L.local("from €3", "fr"), "from €3");
  assert.equal(L.translate(site(), "fr").pages[0].sections[0].items[0].price.replace(/\s/g, " "), "3,50 €");
  assert.equal(L.dirOf("ar"), "rtl");
  assert.equal(L.dirOf("fr"), "ltr");
});

test("every page is written for every language, with its language told to search engines and screen readers", async () => {
  const { pageHtml } = await import("../scripts/after-build.ts");
  const shell = '<html lang="en"><head><title>x</title><meta name="description" content="x" /></head><body><div id="root"></div></body></html>';
  const others = [{ lang: "en", path: "/about/" }, { lang: "ar", path: "/ar/about/" }];
  const page = { path: "/ar/about/", title: "t", description: "d", lang: "ar", dir: "rtl", others };
  const html = pageHtml(shell, page, "", "Cafe", "https://example.com/shop");
  assert.match(html, /<html lang="ar" dir="rtl"/);
  assert.match(html, /<link rel="alternate" hreflang="en" href="https:\/\/example\.com\/shop\/about\/" \/>/);
  assert.match(html, /hreflang="ar" href="https:\/\/example\.com\/shop\/ar\/about\/"/);
  assert.doesNotMatch(pageHtml(shell, page, "", "Cafe"), /hreflang/);
});

test("the studio can add a language, keep its words and remove it", () => {
  const d = D.revive({ version: 1, sections: [{ kind: "hero", id: "hero-1", title: "Welcome" }], pages: [{ path: "de", name: "De", sections: [] }] })!;
  const two = L.addLanguage(d, "es");
  assert.deepEqual(two.langs, [{ code: "es", words: {} }]);
  assert.equal(L.addLanguage(two, "es"), two, "not twice");
  assert.equal(L.addLanguage(d, "en"), d, "not the main one");
  assert.equal(L.addLanguage(d, "de"), d, "a page already has that address");
  const said = L.setWord(two, "es", "Welcome", "Bienvenido");
  assert.equal(L.translate(said, "es").sections[0].title, "Bienvenido");
  assert.ok(L.missingWords(L.setWord(said, "es", "Welcome", ""), "es").includes("Welcome"));
  assert.equal("langs" in L.removeLanguage(said, "es"), false);
  const main = L.setMain(two, "es");
  assert.equal(main.lang, "es");
  assert.equal("langs" in main, false);
});

test("video, map, newsletter and slider words are shown translated", async () => {
  const { readFileSync } = await import("node:fs");
  const more = readFileSync(new URL("../src/web/more.tsx", import.meta.url), "utf8");
  for (const w of ["Play the video", "Opens", "Plays from", "Open the map", "Keep me posted", "Sending", "Thank you. We'll write to", "Only for our news. Write to us and we take you off the list.", "It didn't send. Try again, or write to", "Your email app should have opened. Send that message and you're on the list.", "Your email", "Back", "Next"])
    assert.ok(more.includes(`say("${w}")`), w);
});

test("a new page can't take a language's address", () => {
  const { design } = D.addPage(site(), "empty");
  assert.equal(D.changePage(design, design.pages[1].path, { path: "fr" }).pages[1].path, "fr-2");
});
