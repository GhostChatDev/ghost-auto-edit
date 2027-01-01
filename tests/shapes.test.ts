// What the admin page saves: shop and blog shapes, and pictures uploaded on Save with words to say what they show.
import { test } from "node:test";
import assert from "node:assert/strict";
import { noWords, reviveBlog, reviveShop, uploadPictures } from "../src/online/shapes.ts";

const thing = { id: "cup", name: "Sample Cup", cents: 100, line: "Sample text", art: "cup" };

test("a shop is taken whole or not at all", () => {
  assert.deepEqual(reviveShop({ things: [thing] }), { things: [thing] });
  for (const bad of [null, {}, { things: [{ ...thing, cents: 1.5 }] }, { things: [{ ...thing, cents: 0 }] }, { things: [{ ...thing, name: " " }] }, { things: [thing, thing] }]) assert.equal(reviveShop(bad), null, JSON.stringify(bad));
  assert.equal(reviveShop({ things: [{ ...thing, src: "https://elsewhere.example/a.png" }] })!.things[0].src, undefined);
});

test("a blog needs at least one post, each with a title and its own address", () => {
  const post = { id: "one", title: "Sample title", day: "1 May", art: "hills", line: "", text: ["Sample"] };
  assert.deepEqual(reviveBlog({ posts: [post] }), { posts: [post] });
  for (const bad of [{ posts: [] }, { posts: [post, post] }, { posts: [{ ...post, title: "" }] }, { posts: [{ ...post, id: "No Good" }] }]) assert.equal(reviveBlog(bad), null, JSON.stringify(bad));
});

test("new pictures are uploaded once on save, and must say what they show", async () => {
  const src = "data:image/webp;base64,AAAA", draft = { a: [{ src, alt: "A cup" }, { src, alt: "" }], b: { src: "pictures/x.webp", alt: "x" } };
  assert.equal(noWords(draft), 1);
  let sent = 0;
  const out = await uploadPictures(draft, async () => `https://abc.supabase.co/storage/v1/object/public/public-photos/n${++sent}.webp`);
  assert.equal(sent, 1);
  assert.match(out.a[0].src, /n1\.webp$/);
  assert.equal(out.a[1].src, out.a[0].src);
  assert.equal(out.b.src, "pictures/x.webp");
  assert.equal(draft.a[0].src, src, "the draft stays as it was");
});
