// npm run heroes : writes the little pictures and the list of the ready 3D heroes, from the .glb files in public/heroes.
// Put a finished hero of Comet Kit in that folder, give it a name here, and run it. Needs Playwright's browser.
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "playwright";
import { createServer } from "vite";
import { movesIn } from "../src/edit/moves.ts";
import { start } from "../tests/edit-site.ts";

const ORDER: [id: string, name: string, shown: string][] = [ // shown: the move the picture is taken from
  ["monk-fighter", "Monk fighter", "guard"], ["knight", "Knight", "guard"], ["swordswoman", "Swordswoman", "guard"], ["viking", "Viking", "guard"], ["wizard", "Wizard", "idle"], ["robot", "Robot", "guard"],
  ["runner", "Runner", "walk"], ["explorer", "Explorer", "walk"], ["chef", "Chef", "idle"], ["student", "Student", "walk"], ["kid", "Balloon kid", "idle"],
];
const at = join(import.meta.dirname, "../public/heroes"), lost = readdirSync(at).filter((f) => f.endsWith(".glb") && !ORDER.some(([id]) => `${id}.glb` === f));
if (lost.length) throw new Error(`No name here for ${lost.join(", ")}.`);
const browser = await start();
if (!browser) throw new Error("No browser here: npx playwright install chromium");
const server = await createServer({ logLevel: "error", server: { port: 0 } });
await server.listen();
const list: unknown[] = [], waiting = [...ORDER.entries()];
const work = async () => {
  const page = await browser.newPage();
  await page.goto(server.resolvedUrls!.local[0]);
  for (let job = waiting.shift(); job; job = waiting.shift()) await one(page, ...job);
};
async function one(page: Page, n: number, [id, name, shown]: (typeof ORDER)[number]) {
  const all = readFileSync(join(at, `${id}.glb`)), moves = movesIn(all.buffer.slice(all.byteOffset, all.byteOffset + all.length) as ArrayBuffer);
  if (!moves) throw new Error(`${id}.glb is no 3D file.`);
  const picture = await page.evaluate(async ([id, shown, n]) => {
    const { drawn } = await import(/* @vite-ignore */ String("/src/edit/figure.ts"));
    const f = new File([await (await fetch(`/heroes/${id}.glb`)).arrayBuffer()], `${id}.glb`), { file } = await drawn(f, n, { shape: "square", moves: [shown], small: true }, () => {});
    const v = Object.assign(document.createElement("video"), { src: URL.createObjectURL(file), muted: true });
    await new Promise((ok, no) => { v.onloadeddata = ok; v.onerror = no; });
    await new Promise((ok) => { v.onseeked = ok; v.currentTime = 0.4; });
    const c = Object.assign(document.createElement("canvas"), { width: 360, height: 480 }), h = v.videoHeight, w = h * 0.75; // square, so that the head is always in it
    c.getContext("2d")!.drawImage(v, (v.videoWidth - w) / 2, 0, w, h, 0, 0, 360, 480);
    return c.toDataURL("image/webp", 0.82).split(",")[1];
  }, [id, shown, n] as const);
  writeFileSync(join(at, `${id}.webp`), Buffer.from(picture, "base64"));
  list[n] = { id, name, moves: moves.map((m) => [m.loop ? `${m.name}-loop` : m.name, +m.seconds.toFixed(3)]) };
  console.log(id, moves.length, "moves");
}
await Promise.all([1, 2, 3, 4].map(work));
writeFileSync(join(at, "list.json"), `${JSON.stringify(list)}\n`);
await browser.close(); await server.close();
process.exit(0);
