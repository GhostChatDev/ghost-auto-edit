// A film from a typed prompt, then exact changes: by a sentence, and by tapping a shot. In a real browser.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, site } from "./edit-site.ts";

test("prompt, film, exact changes", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 110_000 }), about = async () => (await p.locator(".ae-result dl").textContent())!, shots = () => p.locator(".ae-shot span").allInnerTexts();
    await t.test("a ready prompt fills in the choices, and can be typed over", async () => {
      await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "fast60.mov", "square.webm", "turned.jpg"].map(clip));
      await p.getByText("4 clips ready").waitFor();
      await p.getByRole("button", { name: "Choose style" }).click();
      await p.getByRole("button", { name: "New product" }).click();
      assert.equal(await p.getByLabel("Words at the start").inputValue(), "New in the shop");
      assert.equal(await p.getByRole("button", { name: /^Product/ }).getAttribute("aria-pressed"), "true");
      assert.equal(await p.getByRole("button", { name: "Square", exact: true }).getAttribute("aria-pressed"), "true");
      await p.getByLabel("Say what you want").fill('Music video, square, no effects. Title "Go". Start with clip 4. With a purple dinosaur.');
      await p.getByRole("button", { name: "Use this prompt" }).click();
      await p.getByText(/Not understood:.*purple dinosaur/).waitFor();
      await p.getByText("Clip 4 opens the film").waitFor();
      await p.getByRole("button", { name: "Make my film" }).click();
      await ready();
      assert.match(await about(), /1080 x 1080.*All passed/);
      assert.match((await shots())[0], /clip 4/);
    });
    let was: string[] = [];
    await t.test("a sentence changes one shot and leaves the others", async () => {
      was = await shots();
      await p.getByLabel("Change something").fill("Use clip 1 from 0:02 in shot 2. Make it brighter.");
      await p.getByRole("button", { name: "Change it" }).click();
      await ready();
      const now = await shots();
      assert.match(now[1], /clip 1 from 0:02\.0/);
      assert.deepEqual(now.filter((_, i) => i !== 1), was.filter((_, i) => i !== 1));
      assert.match(await about(), /All passed/);
      was = now;
    });
    await t.test("a shot that isn't there is said, and nothing is made", async () => {
      await p.getByLabel("Change something").fill("Take out shot 99");
      await p.getByRole("button", { name: "Change it" }).click();
      await p.getByText("There is no shot 99").waitFor();
      assert.deepEqual(await shots(), was);
    });
    await t.test("tapping: move, take out, forget; then make the changes, and back to the one before", async () => {
      await p.getByRole("group", { name: "Ways to change it" }).getByRole("button", { name: "Shots" }).click();
      await p.locator(".ae-shot").nth(0).click();
      await p.getByRole("button", { name: "Later" }).click();
      assert.deepEqual((await shots()).slice(0, 2).map((x) => x.replace(/^[\d.]+ s/, "")), [was[1], was[0]].map((x) => x.replace(/^[\d.]+ s/, "")));
      assert.equal(await p.locator(".ae-shot").nth(1).getAttribute("aria-expanded"), "true", "the tools stay with the shot");
      await p.getByRole("button", { name: "Forget them" }).click();
      assert.deepEqual(await shots(), was);
      await p.locator(".ae-tools").getByRole("button", { name: "Take out" }).click(); // the tools are still open at shot 2
      await p.getByRole("button", { name: "Make the changes" }).click();
      await ready();
      assert.equal((await shots()).length, was.length - 1);
      await p.getByRole("button", { name: "The one before" }).click();
      assert.deepEqual(await shots(), was);
    });
  });
});
