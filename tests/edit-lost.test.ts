// Cards and captions that once got lost on the way: added to a finished film, a clip taken out, another prompt, a detour over the clips.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, site } from "./edit-site.ts";

type Page = Parameters<Parameters<typeof site>[1]>[0];
const tools = (p: Page) => {
  const ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 110_000 }), cards = p.locator(".ae-cards");
  return {
    ready, pick: async (names: string[]) => { await p.locator("input[type=file]").setInputFiles(names.map(clip)); await p.getByText(`${names.length} clips ready`).waitFor(); await p.getByRole("button", { name: "Choose style" }).click(); await p.getByRole("button", { name: "Square", exact: true }).click(); },
    make: async () => { await p.getByRole("button", { name: "Make my film" }).click(); await ready(); }, tab: (name: RegExp) => p.getByRole("group", { name: "Ways to change it" }).getByRole("button", { name }).click(), say: async (t: string) => { await p.getByRole("group", { name: "Ways to change it" }).getByRole("button", { name: "Say it" }).click(); await p.getByLabel("Change something").fill(t); await p.getByRole("button", { name: "Change it" }).click(); await ready(); },
    seen: async () => (await cards.locator("li").count() ? cards.locator("li").evaluateAll((all) => all.map((x) => `${x.querySelector("strong")!.textContent} ${x.querySelector("input")?.value} ${(x.querySelector("select:last-of-type") as HTMLSelectElement).value}`)) : []),
    shows: async (n: number) => /clip (\d+)/.exec(await p.locator(".ae-shot span").nth(n - 1).innerText())![1],
  };
};
test("a card for a finished film stays, and keeps its clip when the film is cut anew", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const { pick, make, say, seen, shows, ready, tab } = tools(p);
    await pick(["sideways.mp4", "square.webm", "turned.jpg", "fast60.mov"]); await make();
    await say('Price "$12" for "Blue mug"'); const [card] = await seen(); assert.match(card, /^Price \$12 [1-9]/, "it was lost once");
    await tab(/Cards/); await p.locator(".ae-cards").getByLabel("Where").selectOption("3"); const item = await shows(3);
    await tab(/Shots/); await p.locator(".ae-shot").nth(0).click(); await p.locator(".ae-tools").getByRole("button", { name: "Take out" }).click(); assert.deepEqual(await seen(), ["Price $12 2"]);
    await say("Trip style."); const shot = Number((await seen())[0].split(" ")[2]); assert.equal(await shows(shot), item, "the card is on the clip it was put on");
    await p.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Clips" }).click();
    for (const name of ["turned.jpg", "fast60.mov"]) await p.getByRole("button", { name: `Take out ${name}` }).click();
    await make(); assert.match((await seen())[0], /^Price \$12 [1-9]/); assert.equal(await p.locator(".ae-wrong", { hasText: "there is no shot" }).count(), 0); await ready();
  });
});
test("another ready prompt takes its cards with it, and a caption mended comes along over the clips", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const { pick, make, seen, tab } = tools(p), line = () => p.locator(".ae-lines input").first();
    await pick(["sideways.mp4", "square.webm", "turned.jpg"]); await p.getByRole("button", { name: "Price and points" }).click(); await p.getByRole("button", { name: "Square", exact: true }).click(); await make(); assert.ok((await seen()).length >= 2);
    await p.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Style" }).click(); await p.getByLabel("Say what you want").fill('Square, 15 seconds. Voice-over: "Hello there. This is my shop." With captions.'); await p.getByRole("button", { name: "Use this prompt" }).click(); await make();
    assert.deepEqual(await seen(), [], "the cards of the prompt before are gone");
    await tab(/Captions/); await line().fill("Hi there, friend."); await line().press("Enter");
    await p.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Style" }).click(); await p.getByRole("radio", { name: /Travel/ }).or(p.getByRole("button", { name: /^Travel/ })).first().click(); await make(); assert.equal(await line().inputValue(), "Hi there, friend.");
  });
});
