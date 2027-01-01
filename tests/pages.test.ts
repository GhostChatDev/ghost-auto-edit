// Websites with many pages: adding, moving and renaming pages, links between them, and nothing made up.
import { test } from "node:test";
import assert from "node:assert/strict";
import * as D from "../src/web/design.ts";
import { videoOf, mapOf } from "../src/web/outside.ts";
import { startFrom } from "../src/studio/starts.ts";
import { unpack } from "../scripts/design.ts";

const start = () => ({ ...startFrom("cafe", "x"), email: "me@bakery.com" });

test("an old website of one page still opens, and pages survive being saved", () => {
  const { pages: _, ...old } = start();
  assert.deepEqual(D.revive(old)!.pages, []);
  let d = start();
  for (const k of D.PAGES.map((p) => p.id)) d = D.addPage(d, k).design;
  assert.deepEqual(D.revive(JSON.parse(JSON.stringify(d))), d);
});
test("every ready page has its own address, sections with their own ids, and a place in a menu", () => {
  let d = start();
  for (const p of D.PAGES) {
    const r = D.addPage(d, p.id);
    d = r.design;
    const page = d.pages.find((x) => x.path === r.path)!;
    assert.match(page.path, /^[a-z0-9]+(-[a-z0-9]+)*$/);
    assert.equal(new Set(page.sections.map((s) => s.id)).size, page.sections.length, p.id);
    assert.ok(page.sections.filter((s) => s.kind === "hero" || s.kind === "text").length >= 1, `${p.id} has a main heading`);
  }
  assert.equal(new Set(d.pages.map((p) => p.path)).size, D.PAGES.length);
  assert.equal(D.addPage(d, "about").path, "about-2");
  assert.equal(d.pages.find((p) => p.path === "privacy")!.place, "foot");
});
test("changes on one page leave the others alone", () => {
  const { design, path } = D.addPage(start(), "about");
  const next = D.within(design, path, (d) => D.add(d, "questions"));
  assert.equal(D.view(next, path).sections.length, D.view(design, path).sections.length + 1);
  assert.deepEqual(next.sections, design.sections);
  assert.equal(D.within(design, "", (d) => D.add(d, "questions")).sections.length, design.sections.length + 1);
  assert.equal(D.view(design, "gone").sections, design.sections, "a page that was removed shows the first one");
});
test("renaming a page's address takes every link along, and a removed page is reported", () => {
  let { design: d } = D.addPage(start(), "about");
  d = D.change(d, "start", { button2: "About us", to2: "/about/" });
  assert.deepEqual(D.missing(d).filter((m) => /About us/.test(m.text)), []);
  d = D.changePage(d, "about", { path: "Our Story!" });
  assert.equal(d.pages[0].path, "our-story");
  assert.equal(d.sections[0].to2, "/our-story/");
  assert.match(D.missing({ ...d, pages: [] }).map((m) => m.text).join(), /“About us”.*doesn't go anywhere/);
  const two = D.addPage(d, "about").design;
  assert.equal(D.changePage(two, "about", { path: "our-story" }).pages[1].path, "our-story-2", "never the same address twice");
});
test("page links are safe: only pages of this website", () => {
  assert.deepEqual(["/about/", "/", "/about", "//evil.example/", "/a/../b/", "/\\evil/"].map(D.goodLink), ["/about/", "/", "", "", "", ""]);
});
test("nothing is made up: reviews and logos start empty, and words in [brackets] still have to be filled in", () => {
  for (const k of ["reviews", "logos"] as const) {
    const d = D.add(start(), k);
    assert.deepEqual(d.sections.at(-1)!.items, []);
    assert.match(D.missing(d).map((m) => m.text).join(), /real/);
  }
  const { design, path } = D.addPage(start(), "privacy");
  const m = D.missing(design).find((x) => x.page === path)!;
  assert.match(m.text, /\[/);
});
test("videos and maps: known addresses only, and never loaded before someone asks", () => {
  assert.deepEqual(videoOf("https://www.youtube.com/watch?v=dQw4w9WgXcQ&t=3"), { from: "YouTube", open: "https://www.youtube.com/watch?v=dQw4w9WgXcQ" });
  assert.equal(videoOf("https://youtu.be/dQw4w9WgXcQ")!.from, "YouTube");
  assert.equal(videoOf("vimeo.com/76979871")!.open, "https://vimeo.com/76979871");
  assert.deepEqual(videoOf("https://a.example/film.mp4"), { from: "a.example", file: "https://a.example/film.mp4" });
  assert.deepEqual(videoOf("videos/our-film.mp4"), { from: "", file: "videos/our-film.mp4" });
  for (const bad of ["", "https://evil.example/watch?v=dQw4w9WgXcQ", "javascript:alert(1)", "https://youtube.com.evil.example/watch?v=dQw4w9WgXcQ"]) assert.equal(videoOf(bad), null, bad);
  assert.equal(mapOf("4 Harbour Street & Co"), "https://www.google.com/maps/search/?api=1&query=4%20Harbour%20Street%20%26%20Co");
});
test("pictures on every page become files when the website is saved", () => {
  const { design, path } = D.addPage(start(), "about");
  const src = "data:image/png;base64,iVBORw0KGgo=";
  const d = D.within(design, path, (x) => D.change(x, x.sections[0].id, { picture: { art: "", src, alt: "Us" } }));
  const { design: out, files } = unpack(d);
  assert.equal(files.length, 1);
  assert.match(out.pages[0].sections[0].picture!.src!, /^pictures\//);
});
