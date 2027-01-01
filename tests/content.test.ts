// What visitors see: the saved words when the service answers, the built ones in every other case.
import { test } from "node:test";
import assert from "node:assert/strict";
import { fetchLive } from "../src/online/fetch-live.ts";
import { goodSrc } from "../src/web/design.ts";

const way = { url: "https://stand-in.example", key: "sb_publishable_sample" };
const revive = (v: unknown) => (typeof (v as { n?: unknown })?.n === "number" ? (v as { n: number }) : null);
const answers = (status: number, body: unknown) => (async () => new Response(JSON.stringify(body), { status })) as typeof fetch;

test("saved words are asked for and checked", async () => {
  let asked = "";
  const web = (async (u: string) => ((asked = u), new Response('[{"data":{"n":2}}]'))) as typeof fetch;
  assert.deepEqual(await fetchLive("shop", revive, way, web), { n: 2 });
  assert.equal(asked, "https://stand-in.example/rest/v1/content?key=eq.shop&select=data");
});

test("nothing connected, nothing saved, broken or down: the built version stays", async () => {
  const never = (async () => { throw new Error("asked"); }) as typeof fetch;
  assert.equal(await fetchLive("shop", revive, { url: "", key: "" }, never), null);
  assert.equal(await fetchLive("shop", revive, way, never), null);
  for (const [s, b] of [[200, []], [500, {}], [404, {}], [200, [{ data: { n: "x" } }]], [200, "junk"]] as const) assert.equal(await fetchLive("shop", revive, way, answers(s, b)), null);
});

test("a picture may come from the public photos, and from nowhere else online", () => {
  assert.ok(goodSrc("https://abc.supabase.co/storage/v1/object/public/public-photos/a1-b2.webp"));
  assert.ok(goodSrc("http://127.0.0.1:54321/storage/v1/object/public/public-photos/a1.jpg"));
  assert.ok(!goodSrc("https://elsewhere.example/a.webp"));
  assert.ok(!goodSrc("https://abc.supabase.co/storage/v1/object/public/private-photos/a.webp"));
  assert.ok(!goodSrc('https://x.co/storage/v1/object/public/public-photos/a.webp" onerror="x'));
});
