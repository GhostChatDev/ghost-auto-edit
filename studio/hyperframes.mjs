// A film of this studio as a HyperFrames project in a folder. The page itself is written by src/edit/hyperframes.ts, as in the app.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SETUP, fontOf, lookOf, lostIn, page } from './engine/brain.mjs';
export { fontOf, page };

/** Writes the project. The clips are copied in, so the folder can go anywhere. */
export function project(m, files, places, to, { copy }) {
  if (readdirSync(to).some((n) => n !== 'assets') || readdirSync(join(to, 'assets')).some((n) => n !== 'sound.wav')) throw Object.assign(new Error(`${to} is not empty. Give a new folder.`), { code: 'FULL' });
  if (!existsSync(join(to, 'assets'))) mkdirSync(join(to, 'assets'), { recursive: true });
  const names = files.map((f, i) => `clip-${i + 1}${extname(f).toLowerCase()}`);
  for (const i of new Set(m.plan.shots.map((s) => s.item - 1))) copy(files[i], join(to, 'assets', names[i]));
  const ours = (f) => fileURLToPath(new URL(`./engine/${f}`, import.meta.url));
  copy(ours(`fonts/${fontOf(lookOf(m.wants.style, m.wants.look))[1]}.woff2`), join(to, 'assets/words.woff2'));
  copy(ours('cards.js'), join(to, 'assets/cards.js'));
  writeFileSync(join(to, 'index.html'), page(m, names, places));
  writeFileSync(join(to, 'hyperframes.json'), SETUP);
  return `${lostIn(m).map((l) => `Mind: ${l[0].toLowerCase()}${l.slice(1)}\n`).join('')}Wrote a HyperFrames project: ${to}/index.html, ${m.plan.shots.length} shots, ${m.plan.seconds.toFixed(1)} s. The words are plain text in it; the cut, the moving cards and the sound are the film's. The style's colours and the changes between shots are not in it: handbook {"parts":"transition"} finds ready ones.\nCheck it: cd '${to.replaceAll("'", "'\\''")}' && npx hyperframes lint\nMake the video: npx hyperframes render (needs Node 22, Chrome and ffmpeg, and the internet once for gsap).`;
}
