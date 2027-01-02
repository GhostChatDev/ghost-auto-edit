// The film as a HyperFrames project in one .zip: to go on with it on a computer, by hand or with an AI such as Ghost Code.
import { fontOf, lostIn, page, SETUP, spots } from "#src/edit/hyperframes.ts";
import { lookOf } from "#src/edit/looks.ts";
import type { Film } from "#src/edit/make.ts";
import type { Clip } from "#src/edit/open.ts";
import type { Tune } from "#src/edit/own-song.ts";
import { wav } from "#src/edit/music/sound.mjs";
import { cardsOf, clipSound, track } from "#src/edit/track.ts";
import { zip } from "#src/edit/zip.ts";
import { helpers } from "./helpers.ts";

const LETTERS = import.meta.glob(["../../node_modules/@fontsource/{archivo-black,baloo-2,fraunces,inter,source-serif-4,space-grotesk}/files/*-latin-{400,600,700,800}-normal.woff2"], { query: "?url", import: "default" }) as Record<string, () => Promise<string>>;
const got = async (address: string) => { if (address.startsWith("data:")) return new Blob([Uint8Array.from(atob(address.slice(address.indexOf(",") + 1)), (c) => c.charCodeAt(0))]); const r = await fetch(address); if (!r.ok) throw new Error("A part of the project didn't arrive. Check the connection and try again."); return r.blob(); };

export async function projectOf(film: Film, clips: Clip[], tunes: Tune[], signal: AbortSignal): Promise<{ file: Blob; lost: string[] }> {
  const { plan, wants } = film, used = [...new Set(plan.shots.map((s) => s.item))], of = (id: number) => clips.find((c) => c.id === id)!;
  // In a project a clip is called by its place in the list, in the film by its own number.
  const list = used.map(of), place = (id: number) => used.indexOf(id) + 1, names = list.map((c, i) => `clip-${i + 1}${/\.\w+$/.exec(c.file!.name)?.[0].toLowerCase() ?? (c.kind === "photo" ? ".jpg" : ".mp4")}`);
  const mine = { ...plan, shots: plan.shots.map((s) => ({ ...s, item: place(s.item), two: undefined })) }, m = { plan: mine, wants, said: film.said, width: film.width, height: film.height };
  const own = wants.sound === "music" && wants.style !== "talk" ? undefined : await clipSound(plan, clips, () => false, wants.clean), { speak } = await helpers();
  const voice = wants.say.trim() && speak ? await speak(wants.say, wants.speaker) : undefined;
  const sound = wav(await track(plan, wants, clips, own, voice?.wave.length ? voice : undefined, signal, cardsOf(plan, wants).placed, { tune: tunes.find((t) => t.id === wants.tune) }));
  const letters = Object.entries(LETTERS).find(([at]) => at.endsWith(`/${fontOf(lookOf(wants.style, wants.look))[1]}.woff2`))![1], { default: cards } = await import("../../studio/page/cards.ts?worker&url");
  const lost = lostIn({ plan, wants }), text = (s: string) => new Blob([s], { type: "text/plain" });
  const read = `A film of Ghost Auto Edit as a HyperFrames project.\n\nLook at it: open a terminal in this folder and run\n  npx hyperframes preview\nMake the video:\n  npx hyperframes render\nIt needs Node 22, Chrome and ffmpeg, and the internet once.\n\nOr give this folder to Ghost Code and say what should change.\nThe colours of the style and the changes between shots are not in it.\n${lost.map((l) => `${l}\n`).join("")}`;
  const file = await zip([
    { name: "index.html", data: text(page(m, names, spots(mine, wants.style, list, film.width, film.height))) }, { name: "hyperframes.json", data: text(SETUP) }, { name: "READ-ME.txt", data: text(read) },
    { name: "assets/sound.wav", data: new Blob([sound as Uint8Array<ArrayBuffer>]) }, { name: "assets/words.woff2", data: await got(await letters()) }, { name: "assets/cards.js", data: await got(cards) }, ...list.map((c, i) => ({ name: `assets/${names[i]}`, data: c.file! })),
  ], signal);
  return { file, lost };
}
