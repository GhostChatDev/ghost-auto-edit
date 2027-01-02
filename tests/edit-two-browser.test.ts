// Two clips in one picture, by tapping in the finished app: for the whole film, then for one shot.
import assert from "node:assert/strict";
import { test } from "node:test";
import { clip, site } from "./edit-site.ts";

test("green screen and split screen by tapping", { timeout: 240_000 }, async (t) => {
  await site(t, async (p) => {
    const ready = () => p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 180_000 });
    await p.locator("input[type=file]").setInputFiles(["green.mp4", "square.webm", "fast60.mov"].map(clip));
    await p.getByText("3 clips ready").waitFor();
    await p.getByRole("button", { name: "Choose style" }).click();
    await p.getByText("Two clips in one picture").click();
    await p.getByLabel("How", { exact: true }).selectOption("Green screen");
    assert.match((await p.getByText(/must be filmed before a green/).innerText()), /blue screen/);
    await p.getByLabel("Clip behind the person").selectOption("Clip 2");
    await p.getByRole("button", { name: "Make my film" }).click(); await ready();
    assert.match((await p.locator(".ae-result dl").textContent())!, /All passed/);
    await p.getByText("Shots", { exact: true }).first().click();
    const rows = p.locator(".ae-shot"), all = await rows.allInnerTexts();
    assert.ok(all.some((x) => /clip 1.*with clip 2/s.test(x)) && all.every((x) => !/, clip 2 from/.test(x)), all.join(" | "));
    const n = all.findIndex((x) => /clip 3/.test(x) && !/with clip/.test(x)); assert.ok(n >= 0, all.join(" | "));
    await rows.nth(n).click();
    const two = p.getByRole("combobox", { name: /^Two clips/ });
    await two.selectOption("Green screen"); await p.getByRole("alert").getByText(/no green or blue screen/).waitFor();
    await two.selectOption("Side by side"); await p.getByRole("combobox", { name: /^Second clip/ }).selectOption("Clip 2");
    assert.match(await rows.nth(n).innerText(), /with clip 2/);
    await two.selectOption("In the corner"); await p.getByRole("combobox", { name: /^Corner/ }).selectOption("Bottom left");
    await two.selectOption("No, only this one"); assert.doesNotMatch(await rows.nth(n).innerText(), /with clip/);
    await two.selectOption("Side by side");
    await p.getByRole("button", { name: "Make the changes" }).click(); await ready();
    assert.match((await p.locator(".ae-result dl").textContent())!, /All passed/);
  });
});
