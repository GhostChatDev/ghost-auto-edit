// The website parts that aren't screens: the contact form, the basket, and the pages the build writes.
import { test } from "node:test";
import assert from "node:assert/strict";
import { letter, problems } from "../src/web/letter.ts";
import * as S from "../src/templates/shop/logic.ts";
import { pageHtml } from "../scripts/after-build.ts";

test("contact form: says what's missing, and writes a safe letter", () => {
  assert.deepEqual(Object.keys(problems({ name: "", email: "sam@", message: "" })), ["name", "email", "message"]);
  const l = { name: "Sam", email: "sam@example.com", message: "Hi & bye?\nTwo people" };
  assert.deepEqual(problems(l), {});
  const url = new URL(letter("a@example.com", "Table", l));
  assert.equal(url.pathname, "a@example.com");
  assert.equal(url.searchParams.get("subject"), "Table: Sam");
  assert.equal(url.searchParams.get("body"), "Hi & bye?\nTwo people\n\nSam\nsam@example.com");
});

test("basket: exact sums, sensible limits, broken data ignored", () => {
  const all = [{ id: "a", name: "Cup", cents: 1010 }, { id: "b", name: "Lamp", cents: 2020 }];
  let b = S.put(S.put({}, "a", 3), "b", 99);
  assert.deepEqual(b, { a: 3, b: S.MOST });
  assert.equal(S.total(b, all), 3030 + 18180);
  b = S.put(b, "b", 0);
  assert.deepEqual([S.count(b), S.lines(b, all).length], [3, 1]);
  assert.deepEqual(S.revive({ a: 2, b: -1, c: "x", d: 1.5 }), { a: 2 });
  assert.match(decodeURIComponent(S.order("o@example.com", b, all)), /3 x Cup: €30.30\n\nTotal: €30.30/);
});

test("built pages: own title, description and preview, with everything escaped", () => {
  const shell = '<head><title>x</title><meta name="description" content="y" /></head><body><div id="root"></div></body>';
  const p = { path: "/a/", title: 'Bread & "butter"', description: "Costs $1 <now>" };
  const html = pageHtml(shell, p, "<h1>$& Hi</h1>", "Café", "https://example.com/shop/");
  assert.match(html, /<title>Bread &#38; &#34;butter&#34;<\/title>/);
  assert.match(html, /name="description" content="Costs \$1 &#60;now&#62;"/);
  assert.match(html, /<div id="root"><h1>\$& Hi<\/h1><\/div>/);
  assert.match(html, /rel="canonical" href="https:\/\/example.com\/shop\/a\/"/);
  assert.match(html, /og:image" content="https:\/\/example.com\/shop\/share.png"/);
  assert.doesNotMatch(pageHtml(shell, p, "", "Café"), /canonical|og:url/, "no address, no made-up address");
});
