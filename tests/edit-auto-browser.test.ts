// One button, in the finished app: a messy clip of somebody talking goes in, an edited film comes out.
import assert from "node:assert/strict";
import { join } from "node:path";
import { test } from "node:test";
import { missing } from "./ai-site.ts";
import { clip, site } from "./edit-site.ts";

test("Edit it for me", { timeout: 240_000 }, async (t) => {
  if (missing(t)) return;
  await site(t, async (p) => {
    const make = async () => { await p.getByRole("button", { name: "Edit it for me" }).click(); await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 180_000 }); return { told: (await p.locator(".ae-result dl").textContent())!, wrong: await p.locator(".ae-wrong").allInnerTexts() }; };
    await t.test("pauses and the failed start go; the words that stay are the captions, with a title and a price", async () => {
      await p.locator("input[type=file]").setInputFiles(join(import.meta.dirname, "ai-clips/talking.mp4"));
      const { told, wrong } = await make(), seconds = await p.locator("video").evaluate((v: HTMLVideoElement) => v.duration);
      assert.match(told, /All passed/); assert.deepEqual(wrong, []);
      assert.ok(seconds > 7 && seconds < 11, `${seconds} s of about 14`);
      await p.getByRole("radio", { name: "Captions" }).or(p.getByRole("button", { name: "Captions" })).or(p.getByText("Captions", { exact: true })).first().click();
      const said = (await p.locator(".ae-cut input[type=text]:visible, .ae-cut textarea:visible").evaluateAll((all) => all.map((x) => (x as HTMLInputElement).value))).join(" ").toLowerCase();
      assert.match(said, /do you know this mistake/); assert.match(said, /12/); assert.doesNotMatch(said, /\bu+m\b/);
      assert.equal(said.split("people").length, 2, `said once: ${said}`);
    });
    await t.test("nobody talks: a film all the same, and it is said", async () => {
      await p.getByRole("button", { name: "New film" }).click();
      await p.getByRole("button", { name: "Leave", exact: true }).click();
      await p.locator("input[type=file]").setInputFiles(["sideways.mp4", "fast60.mov"].map(clip));
      await p.getByText("2 clips ready").waitFor();
      const { told, wrong } = await make();
      assert.match(told, /All passed/); assert.match(wrong.join(" "), /Nobody speaks/);
    });
  });
});
