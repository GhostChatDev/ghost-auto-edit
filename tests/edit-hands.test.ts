// What was made by hand lives on: cards go with their shots, mended captions come back, and a new cut says what it could not keep.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, site } from "./edit-site.ts";

type Page = Parameters<Parameters<typeof site>[1]>[0];
const clips = async (p: Page) => { await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "square.webm", "turned.jpg"].map(clip)); await p.getByText("3 clips ready").waitFor(); await p.getByRole("button", { name: "Choose style" }).click(); };
const hands = (p: Page) => {
  const ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 110_000 }), tab = (name: RegExp) => p.getByRole("group", { name: "Ways to change it" }).getByRole("button", { name }).click(), say = async (t: string) => { await tab(/Say it/); await p.getByLabel("Change something").fill(t); await p.getByRole("button", { name: "Change it" }).click(); await ready(); };
  const where = () => p.locator(".ae-cards").getByLabel("Where").evaluateAll((all) => all.map((x) => (x as HTMLSelectElement).value));
  return { ready, say, where, tab };
};
const VOICE = 'Square, 15 seconds. Voice-over: "Hello there. This is my shop." With captions.';

test("cards made by hand", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const { ready, say, where } = hands(p);
    await t.test("a card is added by hand, with an example in it, and a wrong one says why", async () => {
      await clips(p);
      await p.locator("summary", { hasText: "Moving cards" }).click(); await p.getByRole("group", { name: "Add a card" }).getByRole("button", { name: "Price" }).click();
      await p.locator(".ae-cards").getByLabel("Price", { exact: true }).fill(" "); await p.locator(".ae-cards .ae-wrong").waitFor();
      await p.locator(".ae-cards").getByLabel("Price", { exact: true }).fill("$12"); await p.locator(".ae-cards").getByLabel("Where").selectOption("3"); assert.equal(await p.locator(".ae-cards .ae-wrong").count(), 0);
    });
    await t.test("its shot moves and the card goes along", async () => {
      await p.getByRole("button", { name: "Square", exact: true }).click();
      await p.getByRole("button", { name: "Make my film" }).click(); await ready(); await say("Take out shot 1."); assert.deepEqual(await where(), ["2"]);
    });
    await t.test("a shot made by hand is not in a film cut anew, and the page says so", async () => {
      await say("Shot 2 should be 2 seconds long."); await say("Trip style."); await p.locator(".ae-wrong", { hasText: /by hand|single shots|cut anew/i }).first().waitFor({ timeout: 5_000 });
    });
  });
});

test("captions made by hand", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const { ready, say, tab } = hands(p);
    const line = () => p.locator(".ae-lines input").first(), make = async () => { await p.getByRole("button", { name: "Make the changes" }).click(); await ready(); };
    await t.test("a caption mended by hand comes back after captions were off, and stays in another version", async () => {
      await clips(p); await p.getByLabel("Say what you want").fill(VOICE); await p.getByRole("button", { name: "Make my film" }).click(); await ready();
      await tab(/Captions/); await line().fill("Hi there, friend."); await line().press("Enter"); await make(); assert.equal(await line().inputValue(), "Hi there, friend.");
      await say("No captions."); assert.equal(await line().count(), 0);
      await say("With captions."); assert.equal(await line().inputValue(), "Hi there, friend.");
      await p.getByRole("button", { name: "Another version" }).click(); await ready(); assert.equal(await line().inputValue(), "Hi there, friend.");
    });
  });
});
