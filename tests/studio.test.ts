// The studio's rules: a website as data, its changes, undo, your own colour, and saving it as your project.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as T from "../src/catalog/tint.ts";
import * as D from "../src/web/design.ts";
import { STARTS, startFrom } from "../src/studio/starts.ts";
import { STYLES } from "../src/catalog/styles.ts";
import { ratio } from "../src/catalog/contrast.ts";

test("every start is a whole website: one first screen, links that work, nothing lost when saved and read", () => {
  for (const id of [...STARTS, null]) {
    const d = startFrom(id, "x");
    assert.deepEqual(D.revive(JSON.parse(JSON.stringify(d))), d, String(id));
    assert.equal(d.sections.filter((s) => s.kind === "hero").length, 1);
    const ids = d.sections.map((s) => `#${s.id}`);
    for (const s of d.sections) for (const to of [s.to, s.to2]) if (to.startsWith("#")) assert.ok(ids.includes(to), `${id}: ${to}`);
  }
});

test("a broken or hostile file becomes a safe design, or nothing", () => {
  for (const bad of [null, 4, "x", [], {}, { version: 2, sections: [] }]) assert.equal(D.revive(bad), null);
  const d = D.revive({ version: 1, name: 5, colour: "red;}", style: "nope", sections: [{ kind: "hero", id: "<b>", tone: "x", items: "no", picture: { src: "https://evil.example/a.png", art: "cup" } }, { kind: "constructor" }, null, { kind: "words", id: "a" }, { kind: "words", id: "a" }] })!;
  assert.deepEqual([d.name, d.colour, d.style], ["My website", null, "warm"]);
  assert.deepEqual(d.sections.map((s) => s.id), ["hero-1", "a", "words-1"]);
  assert.deepEqual(d.sections[0].picture, { art: "cup", alt: "" });
});

test("links: places, addresses, emails and phones work; scripts never do", () => {
  assert.deepEqual(["#menu", "example.com/a", "https://a.b/c", "me@site.com", "+31 6 12 34 56 78", "javascript:alert(1)", "JAVASCRIPT:x", "data:text/html,x", "//evil", "hello", ""].map(D.goodLink),
    ["#menu", "https://example.com/a", "https://a.b/c", "mailto:me@site.com", "tel:+31612345678", "", "", "", "", "", ""]);
});

test("sections: add after, copy, move, change, and never the same id", () => {
  let d = startFrom("cafe", "x");
  d = D.add(d, "questions", "menu");
  assert.deepEqual(d.sections.slice(1, 3).map((s) => s.id), ["menu", "questions-1"]);
  d = D.copy(D.add(d, "questions"), "questions-1");
  assert.equal(new Set(d.sections.map((s) => s.id)).size, d.sections.length);
  assert.deepEqual(D.shift([1, 2, 3], 0, -1), [1, 2, 3]);
  assert.deepEqual(D.shift([1, 2, 3], 0, 1), [2, 1, 3]);
  assert.equal(D.change(d, "menu", { title: "Food" }).sections[1].title, "Food");
  for (const k of Object.keys(D.KINDS) as D.Kind[]) assert.ok(D.add(d, k).sections.length === d.sections.length + 1, k);
});

test("undo: typing in one field is one step, and redo brings it back", () => {
  const d = startFrom("cafe", "x");
  let p = D.begin(d);
  for (const name of ["B", "Bo", "Bo's"]) p = D.put(p, { ...p.now, name }, "name");
  p = D.put(p, { ...p.now, style: "bold" });
  assert.equal(p.back.length, 2);
  p = D.undo(p);
  assert.deepEqual([p.now.name, p.now.style], ["Bo's", "warm"]);
  p = D.undo(D.undo(p));
  assert.equal(p.now, d);
  assert.equal(D.redo(p).now.name, "Bo's");
});

test("your own colour stays readable in every style, light and dark", () => {
  for (const c of ["#FFFF00", "#000000", "#FFFFFF", "#FF0000", "#7F7F7F", "#3366FF", "#00CC88", "#E91E63"])
    for (const s of STYLES) for (const m of ["light", "dark"] as const) {
      const v = T.tint(c, s, m), at = `${c} in ${s.id} ${m}`;
      assert.ok(ratio(v["--on-primary"], v["--primary"]) >= 4.5, `${at}: words on the button`);
      for (const b of [s[m].bg, s[m].surface, s[m].raised]) assert.ok(ratio(v["--primary-text"], b) >= 4.5, `${at}: as text`);
      assert.ok(ratio(v["--primary"], s[m].bg) >= 3, `${at}: the button on the page`);
    }
  assert.equal(T.tintCss(null, STYLES[0]), "");
});

test("before it goes online, the studio says what is still missing", () => {
  const d = startFrom("cafe", "x");
  assert.match(D.missing(d).map((m) => m.text).join(), /real email/);
  const ok = { ...d, email: "me@bakery.com" };
  assert.deepEqual(D.missing(ok), []);
  assert.match(D.missing({ ...ok, sections: ok.sections.filter((s) => s.id !== "book") })[0].text, /“Book a table”.*doesn't go anywhere/);
});

test("saving: becomes your project, saves again over itself, and never over other work", async () => {
  const { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } = await import("node:fs");
  const { join } = await import("node:path");
  const { tmpdir } = await import("node:os");
  const { saveDesign } = await import("../scripts/design.ts");
  const dir = mkdtempSync(join(tmpdir(), "studio-")), root = new URL("..", import.meta.url).pathname;
  try {
    for (const f of ["PRODUCT.md", "index.html", "public", "src/app.config.ts", "src/styles/tokens.css"]) cpSync(join(root, f), join(dir, f), { recursive: true });
    cpSync(join(root, "src/templates/lists/index.tsx"), join(dir, "src/app/index.tsx"), { recursive: true });
    writeFileSync(join(dir, "src/app/index.tsx"), 'export { default } from "#src/templates/lists/index.tsx";\n');
    const png = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";
    let d = { ...startFrom("cafe", "one"), name: "Hearth & Co", style: "ocean" };
    d = D.change(d, "bread", { picture: { art: "", src: png, alt: "Bread" } });
    assert.equal((await saveDesign(dir, d)).ok, true);
    const read = (f: string) => readFileSync(join(dir, f), "utf8");
    const site = D.revive(JSON.parse(read("src/app/site.json")))!;
    assert.match(site.sections[2].picture!.src!, /^pictures\/[0-9a-f]{16}\.png$/);
    assert.ok(existsSync(join(dir, "public", site.sections[2].picture!.src!)));
    assert.match(read("src/app.config.ts"), /name: "Hearth & Co"[\s\S]*style: "ocean"/);
    assert.match(read("PRODUCT.md"), /^# Hearth & Co/);

    writeFileSync(join(dir, "PRODUCT.md"), "my own notes");
    assert.equal((await saveDesign(dir, { ...d, name: "Hearth" })).ok, true, "the same website saves again");
    assert.equal(read("PRODUCT.md"), "my own notes", "notes are left alone");
    const other = await saveDesign(dir, startFrom("event", "two"));
    assert.ok(!other.ok && /Nothing was changed/.test(other.text));
    writeFileSync(join(dir, "src/app/index.tsx"), "// changed by hand");
    assert.equal((await saveDesign(dir, d)).ok, false, "work done by hand is not overwritten");
    assert.equal(JSON.parse(read("src/app/site.json")).name, "Hearth");
    assert.equal((await saveDesign(dir, startFrom("event", "two"), true)).ok, true);
    assert.deepEqual(readdirSync(join(dir, "src/app")).sort(), ["index.tsx", "site.json"]);
    assert.equal((await saveDesign(dir, { nope: 1 })).ok, false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
