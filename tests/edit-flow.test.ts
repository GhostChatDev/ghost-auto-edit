// The way through the app: a way back and a way out on every screen, settings that stay, and nothing lost without asking.
import assert from "node:assert/strict";
import { test } from "node:test";
import { FRESH, revive, startOf } from "../src/app/settings.ts";
import { mixDown } from "../src/edit/mix.ts";
import { WANTS } from "../src/edit/wants.ts";
import { ask } from "../src/edit/ask.ts";
import { clip, site } from "./edit-site.ts";

test("what was kept on the device is checked before it is used", () => {
  for (const raw of [null, 7, "x", [], { last: 3, end: 5, quick: "yes" }]) assert.deepEqual(revive(raw), FRESH, JSON.stringify(raw));
  const kept = revive({ end: "ana-bakes.com", quick: true, last: { style: "travel", shape: "round", seconds: 30, words: "Old title", loud: 9 } });
  assert.deepEqual(kept, { ...FRESH, remember: true, end: "ana-bakes.com", quick: true, last: { style: "travel", seconds: 30 } });
  assert.deepEqual(startOf(kept), { ...WANTS, style: "travel", seconds: 30, end: "ana-bakes.com" }); assert.deepEqual(startOf({ ...kept, remember: false }), { ...WANTS, end: "ana-bakes.com" });
});
test("the music quieter and louder, and nothing breaks", () => {
  const wave = Float64Array.from({ length: 22_050 }, (_, i) => 0.3 * Math.sin(i / 20)), top = (loud: number) => mixDown({ seconds: 0.5, music: { L: wave, R: wave }, loud }).L.reduce((a, x) => Math.max(a, Math.abs(x)), 0);
  assert.ok(top(-1) < top(0) * 0.6 && top(1) > top(0) * 1.3 && top(1) < 0.9, `${top(-1)} ${top(0)} ${top(1)}`);
});
test("quieter and louder music in plain words, and \"up to\" is no loudness", () => {
  for (const t of ["Quieter music", "lower the music", "the music is too loud", "make the music much quieter", "the music a little bit quieter", "turn the music down"]) assert.equal(ask(t).wants.loud, -1, t);
  for (const t of ["Louder music", "turn up the music", "the music is too quiet"]) assert.equal(ask(t).wants.loud, 1, t);
  for (const t of ["Travel video with music up to 30 seconds", "No music", "Music video"]) assert.equal(ask(t).wants.loud, undefined, t);
});
test("three steps, back, out and settings", { timeout: 200_000 }, async (t) => {
  await site(t, async (p, url) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), title = () => p.locator("h1").innerText(), START = "Your clips in. A film out.", pick = async () => { await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "square.webm", "turned.jpg"].map(clip)); await p.getByText("3 clips ready").waitFor(); };
    await t.test("settings: words for every film and a quick picture", async () => {
      await btn("Settings").click(); await p.getByLabel("Words at the end of every film").fill("ana-bakes.com"); await p.locator("summary", { hasText: /^Picture/ }).click(); await btn("Quick").click(); await btn("Done").click(); assert.equal(await p.getByRole("dialog").count(), 0);
    });
    await t.test("one step back each time, with the button and with the phone's own Back; out only after asking", async () => {
      await pick(); await btn("Choose style").click(); assert.equal(await p.getByLabel("Words at the end").inputValue(), "ana-bakes.com"); await p.getByRole("button", { name: /^Travel/ }).click();
      await btn("Back to the clips").click(); assert.equal(await title(), "3 clips ready"); await btn("Choose style").click(); await p.goBack(); assert.equal(await title(), "3 clips ready");
      await p.goBack(); await p.getByRole("dialog", { name: "Leave this film?" }).waitFor(); await p.goBack(); assert.equal(await p.getByRole("dialog").count(), 0); assert.equal(await title(), "3 clips ready");
      await btn("Leave this film").click(); await btn("Leave").click(); await p.getByRole("heading", { name: START }).waitFor(); assert.equal(p.url(), url);
    });
    await t.test("out while the film is being made: it stops, and nothing of it comes later", async () => {
      await pick(); await btn("Make my film").click(); await btn("Stop").waitFor(); await btn("Leave this film").click(); await btn("Leave").click(); await p.getByRole("heading", { name: START }).waitFor(); await p.waitForTimeout(1_500); assert.equal(await title(), START); assert.equal(await p.locator(".ae-wrong").count(), 0);
    });
    await t.test("a quick film is made, the way to the style and back keeps it, and a saved one is left without asking", async () => {
      await pick(); await btn("Choose style").click(); await btn("Square").click(); await p.getByRole("button", { name: /^Travel/ }).click(); await btn("Make my film").click(); await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 110_000 });
      assert.match((await p.locator(".ae-result dl").textContent())!, /720 x 720.*All passed/);
      await p.goBack(); assert.equal(await title(), "How should it look?"); await btn("Film").click(); assert.equal(await title(), "Your film is ready");
      await btn("New film").click(); await p.getByText("Save your film first").waitFor(); await btn("Stay here").click();
      await Promise.all([p.waitForEvent("download"), btn("Save").click()]); await p.getByText("on its way").waitFor(); await btn("New film").click(); await p.getByRole("heading", { name: START }).waitFor();
    });
    await t.test("the next film starts with the last style, also after the page was closed", async () => {
      await p.reload(); await pick(); await p.getByText("Travel, square, up to 15 s").waitFor(); await btn("Choose style").click(); assert.equal(await p.getByLabel("Words at the end").inputValue(), "ana-bakes.com"); assert.equal(await p.getByLabel("Words at the start").inputValue(), "");
    });
    await t.test("on the start screen a setting counts at once; taking out the last clip is a fresh start", async () => {
      await btn("Leave this film").click(); await btn("Leave").click(); await btn("Settings").click(); await p.locator("summary", { hasText: "How a new film starts" }).click(); await p.getByRole("switch", { name: "Start with my last style" }).click(); await btn("Done").click(); await pick(); await p.getByText("Promo, upright, up to 15 s").waitFor();
      await btn("Choose style").click(); await p.getByLabel("Say what you want").fill("Travel, wide"); await btn("Use this prompt").click(); await btn("Back to the clips").click();
      for (let n = 3; n; n--) await p.getByRole("button", { name: /^Take out/ }).first().click();
      await p.getByRole("heading", { name: START }).waitFor(); assert.equal(await p.evaluate(() => document.activeElement?.tagName), "H1"); await pick(); await p.getByText("Promo, upright, up to 15 s").waitFor(); await btn("Choose style").click(); assert.equal(await p.getByLabel("Say what you want").inputValue(), "");
    });
    await t.test("leaving while the examples open: they don't come back", async () => {
      await btn("Leave this film").click(); await btn("Leave").click(); await btn("Try with examples").click(); await btn("Leave this film").click(); await btn("Leave").click(); await p.waitForTimeout(3_000); assert.equal(await title(), START);
      await pick(); assert.equal(await btn("Make my film").isDisabled(), false);
    });
  });
});
// Films in two browsers would only wait for each other, so this is one run through a film's life.
test("nothing of a film is lost without a word", { timeout: 280_000 }, async (t) => {
  await site(t, async (p) => {
    const btn = (name: string) => p.getByRole("button", { name, exact: true }), title = () => p.locator("h1").innerText(), sheet = p.getByRole("dialog"), picture = () => p.locator("summary", { hasText: /^Picture/ }).click(), ready = async () => { await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 110_000 }); };
    await btn("Settings").click(); await picture(); await btn("Quick").click(); await btn("Done").click(); await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "square.webm", "turned.jpg"].map(clip)); await p.getByText("3 clips ready").waitFor(); await btn("Choose style").click(); await btn("Square").click(); await btn("Make my film").click(); await ready();
    await t.test("new choices wait in Style while the film is looked at, and the prompt box tells the truth", async () => {
      await btn("Back to the style").click(); await p.getByLabel("Say what you want").fill("Travel, wide"); await btn("Use this prompt").click(); await btn("Film").click(); await p.getByText("Your new choices wait in Style").waitFor(); assert.equal(await p.locator(".ae-bar").getByText("Your changes").count(), 0);
      await btn("Back to the style").click(); await p.getByText("Travel, wide, up to 15 s").waitFor(); assert.equal(await p.getByLabel("Say what you want").inputValue(), "Travel, wide"); await btn("Film").click();
    });
    await t.test("words typed in the settings become a change, and the finer picture is offered", async () => {
      await btn("Settings").click(); await p.getByLabel("Words at the end of every film").fill("ana-bakes.com"); await picture(); await btn("Best").click(); await btn("Done").click(); await btn("Make the changes").waitFor(); await btn("Make it again in Best").waitFor(); await btn("Forget them").click(); await btn("Save").waitFor();
      await btn("Settings").click(); await picture(); await btn("Quick").click(); await btn("Done").click(); assert.equal(await p.getByRole("button", { name: /Make it again/ }).count(), 0);
    });
    await t.test("leaving while another version is made still offers the one that is there; the sheet keeps the focus", async () => {
      await btn("Another version").click(); await btn("Leave this film").click(); await sheet.getByText("The film being made stops. Save your film first").waitFor(); await sheet.getByRole("button", { name: "Save" }).waitFor();
      await ready(); assert.ok(await sheet.evaluate((e) => e.contains(document.activeElement))); await p.keyboard.press("Escape"); assert.equal(await sheet.count(), 0); assert.equal(await p.evaluate(() => document.activeElement?.tagName), "H1");
    });
    await t.test("the one before stays over a look at the style, and each film is saved for itself", async () => {
      await btn("Back to the style").click(); await btn("Film").click(); await Promise.all([p.waitForEvent("download"), btn("Save").click()]); await btn("New film").click(); await sheet.getByText("the one before it isn't").waitFor(); await btn("Stay here").click();
      await btn("The one before").click(); await Promise.all([p.waitForEvent("download"), btn("Save").click()]); await btn("The one before").click();
    });
    await t.test("without one of its clips the film can still be watched and saved", async () => {
      await btn("Another version").click(); await ready(); await btn("Clips").click(); await p.getByRole("button", { name: /^Take out/ }).first().click(); await p.getByText("2 clips ready").waitFor(); await btn("Back to my film").click();
      assert.equal(await title(), "Your film is ready"); await p.getByText("A clip of this film was taken out").waitFor(); assert.equal(await btn("Shots").count(), 0); await btn("Save").waitFor();
      await btn("New film").click(); await sheet.getByText("Save your film first").waitFor(); await btn("Leave").click(); await p.getByRole("heading", { name: "Your clips in. A film out." }).waitFor();
    });
  });
});
