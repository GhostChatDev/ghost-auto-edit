// npm run ffmpeg : puts ffmpeg (the program itself, built to run in a browser) into public/ffmpeg/, so the app can open clips
// that a phone or browser can't. It is fetched by a person's phone only when such a clip is picked. Git leaves the folder out.
// Mind: this build of ffmpeg is free under the GPL. Its licence goes along with it; whoever wants to hand out the app without
// it leaves this step out, and the app works as before, without such clips.
import { createHash } from "node:crypto";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const root = join(import.meta.dirname, ".."), from = join(root, "node_modules/@ffmpeg/core/dist/esm"), to = join(root, "public/ffmpeg");
const { version } = JSON.parse(readFileSync(join(root, "node_modules/@ffmpeg/core/package.json"), "utf8")) as { version: string };
mkdirSync(to, { recursive: true });
const files = ["ffmpeg-core.js", "ffmpeg-core.wasm"].map((name) => { copyFileSync(join(from, name), join(to, name)); return { name, sha256: createHash("sha256").update(readFileSync(join(to, name))).digest("hex") }; });
writeFileSync(join(to, "LICENCE.txt"), `ffmpeg-core ${version} is FFmpeg (https://ffmpeg.org) with x264 and other libraries, built for the browser by the project\nffmpeg.wasm (https://github.com/ffmpegwasm/ffmpeg.wasm, where its source and how it is built are). It is free software under\nthe GNU General Public License, version 2 or later: https://www.gnu.org/licenses/old-licenses/gpl-2.0.html\nIt is a program of its own beside the app, unchanged, and comes without any warranty.\n`);
writeFileSync(join(to, "list.json"), `${JSON.stringify({ version, files })}\n`);
console.log(`ffmpeg ${version} is in public/ffmpeg.`);
