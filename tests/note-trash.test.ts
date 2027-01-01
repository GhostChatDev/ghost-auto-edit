// A photo taken off a note is deleted online, but not while it is back on a note.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Note } from "../src/templates/notes/logic.ts";
import { bin, sweep } from "../src/templates/notes/trash.ts";

const note = (src: string): Note => ({ id: src, text: "", pinned: false, at: 1, photo: { src, alt: "Sample" } });
const box = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) };
};

test("notes: removed photos are deleted once, undone ones are kept", async () => {
  const b = box(), gone: string[] = [];
  bin(b, [note("me/a.webp"), note("me/back.webp"), note("data:image/webp;base64,AA")]);
  const run = () => sweep(b, () => [note("me/back.webp")], async (p) => void gone.push(p), "me");
  await run();
  await run();
  assert.deepEqual(gone, ["me/a.webp"]);
});

test("notes: a failed removal is tried again, and only by its owner", async () => {
  const b = box(), gone: string[] = [];
  bin(b, [note("me/a.webp")]);
  await sweep(b, () => [], async () => { throw new Error("offline"); }, "me");
  await sweep(b, () => [], async (p) => void gone.push(p), "other");
  assert.equal(gone.length, 0);
  await sweep(b, () => [], async (p) => void gone.push(p), "me");
  assert.deepEqual(gone, ["me/a.webp"]);
});
