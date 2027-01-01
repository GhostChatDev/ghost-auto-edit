// What must not get lost: a hand-made change after Stop, the film when going back to the clips, choices between two prompts.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, site } from "./edit-site.ts";

test("stop, go back, other prompts", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 110_000 }), shots = () => p.locator(".ae-shot span").allInnerTexts();
    await t.test("another prompt takes back what the one before set; what was chosen by hand stays", async () => {
      await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "square.webm", "turned.jpg"].map(clip));
      await p.getByText("3 clips ready").waitFor(); await p.getByRole("button", { name: "Choose style" }).click();
      await p.getByRole("button", { name: "New product" }).click();
      assert.equal(await p.getByLabel("Words at the end").inputValue(), "Link in bio");
      await p.getByLabel("Words at the end").fill("My own end");
      await p.getByRole("button", { name: "Trip" }).click();
      assert.equal(await p.getByLabel("Words at the start").inputValue(), "Three days by the sea");
      assert.equal(await p.getByLabel("Words at the end").inputValue(), "My own end");
      await p.locator("summary", { hasText: "Voice-over and captions" }).click();
      assert.equal(await p.getByLabel("Voice-over").first().inputValue(), "", "the voice-over of the other prompt is gone");
      assert.equal(await p.getByRole("switch", { name: "Captions" }).getAttribute("aria-checked"), "false");
    });
    let was: string[] = [];
    await t.test("Stop brings the film back, and a change by hand is made in that film", async () => {
      await p.getByRole("button", { name: "Square", exact: true }).click();
      await p.getByRole("button", { name: "Make my film" }).click(); await ready();
      was = await shots();
      await p.getByRole("button", { name: "Another version" }).click();
      await p.getByRole("button", { name: "Stop", exact: true }).click(); await ready();
      assert.deepEqual(await shots(), was);
      await p.getByRole("group", { name: "Ways to change it" }).getByRole("button", { name: "Shots" }).click();
      await p.locator(".ae-shot").nth(1).click();
      await p.locator(".ae-tools").getByRole("button", { name: "Take out" }).click();
      const wanted = await shots();
      assert.equal(await p.getByRole("button", { name: "Another version" }).count(), 0, "waiting changes are not thrown away by a slip");
      await p.getByRole("button", { name: "Make the changes" }).click(); await ready();
      assert.deepEqual(await shots(), wanted);
      was = wanted;
    });
    await t.test("from the clips there is a way back to the film", async () => {
      await p.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Clips" }).click();
      await p.getByRole("button", { name: "Back to my film" }).click(); await ready();
      assert.deepEqual(await shots(), was);
    });
    await t.test("two shots named in one sentence are the two that were seen", async () => {
      await p.getByRole("group", { name: "Ways to change it" }).getByRole("button", { name: "Say it" }).click();
      await p.getByLabel("Change something").fill("Take out shot 1. Zoom in on shot 2.");
      await p.getByRole("button", { name: "Change it" }).click(); await ready();
      assert.deepEqual((await shots()).map((x) => x.replace(/^[\d.]+ s/, "").replace(/, closer.*/, "")), was.slice(1).map((x) => x.replace(/^[\d.]+ s/, "")));
    });
  });
});
