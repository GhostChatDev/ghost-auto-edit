// Product photos in a real browser: cut out of their background, and several things on the same white ground.
import assert from "node:assert/strict";
import { test } from "node:test";
import type { Page } from "playwright";
import { site } from "./edit-site.ts";

// A drawn product: a block of one colour, or a round thing, on white or on nothing.
const product = async (p: Page, name: string, colour: string, at: [number, number], round: boolean, ground: string | null) => {
  const b64 = await p.evaluate(([colour, x, y, round, ground]) => {
    const c = Object.assign(document.createElement("canvas"), { width: 900, height: 1200 }), g = c.getContext("2d")!;
    if (ground) { g.fillStyle = ground as string; g.fillRect(0, 0, 900, 1200); }
    g.fillStyle = colour as string;
    g.beginPath(); if (round) g.arc(x as number, y as number, 190, 0, 7); else g.rect((x as number) - 150, (y as number) - 200, 300, 400); g.fill();
    return c.toDataURL("image/png").split(",")[1];
  }, [colour, at[0], at[1], round, ground] as const);
  return { name, mimeType: "image/png", buffer: Buffer.from(b64, "base64") };
};

test("product photos", { timeout: 150_000 }, async (t) => {
  await site(t, async (p) => {
    const film = async () => {
      await p.getByRole("button", { name: "Square" }).click();
      await p.getByRole("button", { name: "Make my film" }).click();
      await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 100_000 });
      assert.match((await p.locator(".ae-result dl").textContent())!, /All passed/);
    };
    await t.test("a see-through picture leaves nothing of the one before", async () => {
      await p.locator("input[type=file]").setInputFiles([await product(p, "a.png", "#d01010", [300, 400], false, null), await product(p, "b.png", "#10a020", [600, 800], true, null), await product(p, "c.png", "#1030d0", [300, 800], false, null)]);
      await p.getByText("3 clips ready").waitFor();
      await p.getByRole("button", { name: "Choose style" }).click();
      await p.getByLabel("Words at the start").fill("New in the shop");
      await film();
      const seen = await p.evaluate(async () => {
        const v = document.querySelector("video")!, c = Object.assign(document.createElement("canvas"), { width: 54, height: 54 }), g = c.getContext("2d", { willReadFrequently: true })!, out: string[] = [];
        v.pause();
        for (let s = 3.6; s < v.duration; s += 0.55) {
          await new Promise((r) => { v.addEventListener("seeked", r, { once: true }); v.currentTime = s; });
          g.drawImage(v, 0, 0, 54, 54);
          const d = g.getImageData(0, 0, 54, 54).data, n = { r: 0, g: 0, b: 0, dark: 0 };
          for (let i = 0; i < d.length; i += 4) { const [r, k, b] = [d[i], d[i + 1], d[i + 2]]; if (r > k + 90 && r > b + 90) n.r++; else if (k > r + 90 && k > b + 60) n.g++; else if (b > r + 90 && b > k + 90) n.b++; else if (r + k + b < 300) n.dark++; }
          out.push(`${n.r > 20 ? "r" : ""}${n.g > 20 ? "g" : ""}${n.b > 20 ? "b" : ""}${n.dark > 60 ? " dark" : ""}`);
        }
        return out;
      });
      assert.ok(seen.length > 5);
      assert.deepEqual(seen.filter((x) => x.length !== 1), [], `one product at a time: ${seen.join(", ")}`);
      assert.equal(new Set(seen).size, 3, seen.join(", "));
    });
    await t.test("five things on the same white ground are all in the film", async () => {
      await p.getByRole("navigation", { name: "Steps" }).getByRole("button", { name: "Clips" }).click();
      while (await p.getByRole("button", { name: /^Take out/ }).count()) await p.getByRole("button", { name: /^Take out/ }).first().click();
      const many = [["#d01010", false], ["#d01010", true], ["#1030d0", true], ["#222222", false], ["#e0a000", true]] as const;
      await p.locator("input[type=file]").setInputFiles(await Promise.all(many.map(([c, r], i) => product(p, `${i}.png`, c, [450, 600], r, "#ffffff"))));
      await p.getByText("5 clips ready").waitFor();
      await p.getByRole("button", { name: "Make my film" }).click();
      await p.getByRole("heading", { name: "Your film is ready" }).waitFor({ timeout: 100_000 });
      assert.equal(await p.getByText(/in it: nearly the same/).count(), 0);
    });
  });
});
