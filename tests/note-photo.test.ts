// A note keeps its photo and the words that say what it shows.
import assert from "node:assert/strict";
import { test } from "node:test";
import * as N from "../src/templates/notes/logic.ts";

test("notes: a photo is kept with its words, after saving and reading again", () => {
  const photo = { src: "sample-person/photo.webp", alt: "Sample photo" };
  const ns = N.setPhoto(N.save([], "a", "", 1), "a", photo, 2);
  assert.deepEqual(N.revive(JSON.parse(JSON.stringify(ns)))[0].photo, photo);
  assert.equal(N.tidy(ns).length, 1, "a note with only a photo is not thrown away");
  assert.equal(N.tidy(N.setPhoto(ns, "a", undefined, 3)).length, 0);
  assert.equal(N.revive([{ id: "a", text: "x", photo: { src: 1 } }])[0].photo, undefined);
});
