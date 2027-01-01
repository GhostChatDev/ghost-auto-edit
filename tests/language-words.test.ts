// The website's own words (forms, buttons, the order email) in each language, the main one too.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer, type ViteDevServer } from "vite";
import * as D from "../src/web/design.ts";
import * as L from "../src/web/languages.ts";
import { fromEmail } from "../src/online/words.ts";

let vite: ViteDevServer;
before(async () => { vite = await createServer({ logLevel: "silent", server: { middlewareMode: true, hmr: false }, appType: "custom" }); });
after(() => vite.close());

const draw = async (design: D.Design, path: string) => {
  const { Built } = await vite.ssrLoadModule("/src/web/built.tsx");
  const { SiteContext } = await vite.ssrLoadModule("/src/lib/site.tsx");
  return renderToStaticMarkup(createElement(SiteContext.Provider, { value: { path } }, createElement(Built, { design, live: false })));
};

const shop = () => D.revive({
  version: 1, name: "Shop", email: "sam@shop.test", lang: "es",
  sections: [
    { kind: "goods", id: "goods-1", title: "Cosas", button: "Pedir", items: [{ title: "Taza", price: "€4" }] },
    { kind: "slides", id: "slides-1", items: [{ title: "Uno" }] },
  ],
  pages: [{ path: "aviso", name: "Aviso", place: "foot", sections: [] }],
})!;

test("a main language that isn't English can have its own form and button words", async () => {
  let d = shop();
  assert.ok(L.missingWords(d, "es").includes("Skip to the content"));
  assert.ok(!L.missingWords(d, "es").includes("Cosas"), "your own words are already in the main language");
  assert.ok(D.missing(d).some((m) => m.text.includes("Español")));
  d = L.setWord(d, "es", "Skip to the content", "Saltar al contenido");
  d = L.setWord(d, "es", "More", "Más");
  d = L.setWord(d, "es", "I'd like to order", "Quiero pedir");
  d = L.setWord(d, "es", "Photos", "Fotos");
  assert.deepEqual(D.revive(JSON.parse(JSON.stringify(d))), d, "kept when saved and read");
  const html = await draw(d, "/");
  assert.match(html, /Saltar al contenido/);
  assert.match(html, /<nav aria-label="Más"/);
  assert.match(html, /body=Quiero%20pedir/);
  assert.match(html, /aria-label="Fotos"/);
});

test("English as a second language needs no translation of the built-in words", () => {
  const d = L.addLanguage(shop(), "en");
  assert.ok(!L.missingWords(d, "en").includes("Skip to the content"));
  assert.ok(L.missingWords(d, "en").includes("Cosas"));
});

test("the order email is written in the visitor's language and is listed for translation", async () => {
  let d = L.addLanguage(D.revive({ version: 1, email: "sam@shop.test", sections: [{ kind: "goods", id: "goods-1", button: "Order it", items: [{ title: "Mug", price: "€4" }] }] })!, "fr");
  for (const w of ["Order", "I'd like to order", "How many:", "My address:"]) assert.ok(L.missingWords(d, "fr").includes(w), w);
  d = L.setWord(L.setWord(d, "fr", "I'd like to order", "Je voudrais commander"), "fr", "How many:", "Combien :");
  const html = await draw(d, "/fr/");
  assert.match(html, /body=Je%20voudrais%20commander/);
  assert.match(html, /Combien%20%3A/);
});

test("picking a main language never throws translations away", () => {
  const d = L.setWord(L.addLanguage(D.revive({ version: 1, sections: [{ kind: "hero", id: "hero-1", title: "Welcome" }] })!, "fr"), "fr", "Welcome", "Bienvenue");
  assert.equal(L.setMain(d, "fr"), d);
  // words typed for one main language are still there after trying another
  const es = L.setWord(L.setMain(d, "es"), "es", "Skip to the content", "Saltar");
  const back = L.setMain(L.setMain(es, "de"), "es");
  assert.equal(L.wordsIn(back, "es")["Skip to the content"], "Saltar");
});

test("an expired or used email link is also sent to the page that explains it", () => {
  assert.ok(fromEmail("#error=access_denied&error_code=otp_expired&error_description=x"));
  assert.ok(fromEmail("#access_token=a&type=recovery"));
  for (const h of ["", "#menu", "#/admin", "#contact"]) assert.ok(!fromEmail(h), h);
});

test("the admin page shows which words still need translating", async () => {
  const { SiteEditor } = await vite.ssrLoadModule("/src/admin/Editor.tsx");
  const design = L.addLanguage(D.revive({ version: 1, sections: [{ kind: "hero", id: "hero-1", title: "A new sentence" }] })!, "fr");
  const html = renderToStaticMarkup(createElement(SiteEditor, { design, onChange: () => {} }));
  assert.match(html, /still to translate/);
  assert.match(html, /A new sentence<\/label>/);
});

test("a language that a page's address is in the way of says so", async () => {
  const { Languages } = await vite.ssrLoadModule("/src/studio/Languages.tsx");
  const d = D.revive({ version: 1, sections: [], pages: [{ path: "de", name: "Delivery", sections: [] }] })!;
  const html = renderToStaticMarkup(createElement(Languages, { d, onPut: () => {} }));
  assert.match(html, /Deutsch can&#x27;t be added: the page “Delivery” already uses the address \/de\//);
});

test("day names are written the way each language does", () => {
  const d = L.addLanguage(D.revive({ version: 1, sections: [{ kind: "prices", id: "prices-1", title: "Sun", items: [{ title: "Monday", price: "Tue – Fri" }, { title: "Saturday", price: "Closed" }] }] })!, "fr");
  const [s] = L.translate(d, "fr").sections;
  assert.equal(s.items[0].title, "Lundi");
  assert.equal(s.items[0].price, "Mar. – Ven.");
  assert.equal(s.title, "Sun", "one short word alone may not be a day");
  assert.deepEqual(L.missingWords(d, "fr").filter((w) => /day|–|Sun/.test(w)), ["Sun"]);
  assert.equal(L.translate(L.setWord(d, "fr", "Monday", "Le lundi"), "fr").sections[0].items[0].title, "Le lundi", "your own words win");
  const es = L.addLanguage({ ...d, lang: "es", langs: undefined, sections: D.revive({ version: 1, sections: [{ kind: "prices", id: "p", items: [{ title: "Lunes" }] }] })!.sections }, "en");
  assert.equal(L.translate(es, "en").sections[0].items[0].title, "Monday");
});
