// A film of this studio as a HyperFrames project: one HTML page with every shot as its own clip, the words as text that can be
// changed, the moving cards drawn as in the film, and the sound as it was mixed. The cut is the same; the styles' colours and the
// changes between shots are left to whoever goes on with it.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { STYLES, captionLines, cardsOf, endAt, lookOf, titleFor } from './engine/brain.mjs';

const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const FONT = { '"Archivo Black"': 'archivo-black-latin-400-normal', '"Fraunces"': 'fraunces-latin-600-normal', '"Baloo 2"': 'baloo-2-latin-700-normal', '"Space Grotesk"': 'space-grotesk-latin-700-normal', '"Inter"': 'inter-latin-800-normal', '"Source Serif 4"': 'source-serif-4-latin-700-normal' };
export const fontOf = (look) => Object.entries(FONT).find(([name]) => look.font.startsWith(name));
const r3 = (x) => +x.toFixed(3);

// As large as the look has it, and smaller until the longest word and all lines fit into the place of the title.
const sizeOf = (texts, look, W, H) => {
  const wide = /Black/.test(look.font) ? (look.caps ? 0.86 : 0.72) : look.caps ? 0.76 : 0.64, room = W * 0.8, high = H * (H > W * 1.5 ? 0.4 : 0.5);
  const fits = (px) => texts.every((t) => { let lines = 1, x = 0; for (const word of t.trim().split(/\s+/)) { const w = word.length * wide * px; if (w > room) return false; if (x && x + w + px * 0.3 > room) { lines++; x = w; } else x += (x ? px * 0.3 : 0) + w; } return lines * px * 1.12 <= high; });
  let px = Math.round(Math.min(W, H) * look.size);
  while (px > 18 && !fits(px)) px = Math.floor(px * 0.96);
  return px;
};
export function page(m, names, places) {
  const { plan, wants, said = [], width: W, height: H } = m, look = lookOf(wants.style, wants.look), dressed = wants.look !== 'style', font = fontOf(look)[0], middle = STYLES[wants.style].words.place === 'middle', { placed } = cardsOf(plan, wants), fps = plan.fps, tall = H > W * 1.5, px = sizeOf([wants.words, wants.end], look, W, H), ends = wants.end.trim() ? endAt(plan) : Infinity, moves = [];
  const shots = plan.shots.map((s, i) => {
    const p = places[i], id = `shot-${i + 1}`, a = r3(s.start / fps), long = r3((s.start + s.frames) / fps - a), at = `data-start="${a}" data-duration="${long}" data-track-index="0"`, src = `assets/${names[s.item - 1]}`, [first, ...then] = p.at;
    moves.push(`tl.set("#${id}-in", { x: ${first.x}, y: ${first.y}, scale: ${first.scale} }, ${a});`);
    for (const [n, to] of then.entries()) { const from = n ? then[n - 1] : first, d = r3(to.t - from.t); if (d > 0 && (to.x !== from.x || to.y !== from.y || to.scale !== from.scale)) moves.push(`tl.fromTo("#${id}-in", { x: ${from.x}, y: ${from.y}, scale: ${from.scale} }, { x: ${to.x}, y: ${to.y}, scale: ${to.scale}, duration: ${d}, ease: "${then.length > 1 && (!n || plan.shots[i].punch) ? 'power3.out' : 'none'}", immediateRender: false }, ${r3(a + from.t)});`); }
    const size = `width="${p.width}" height="${p.height}" style="width:${p.width}px;height:${p.height}px"`;
    return p.kind === 'photo'
      ? `      <div class="move" id="${id}-in"><img id="${id}" class="clip" ${at} src="${src}" alt="" ${size} /></div>`
      : `      <div class="move" id="${id}-in"><video id="${id}" class="clip" ${at} data-media-start="${r3(s.from)}" src="${src}" muted playsinline ${size}></video></div>`;
  });
  const until = r3(titleFor(plan, wants)), text = [];
  if (wants.words.trim()) { text.push(`      <h1 id="title" class="clip title" data-start="0" data-duration="${until}" data-track-index="1"><span>${esc(wants.words.trim())}</span></h1>`); moves.push(`tl.from("#title span", { y: ${Math.round(px * 0.5)}, opacity: 0, duration: 0.35, ease: "power3.out" }, 0.1);`); }
  if (ends < Infinity) { text.push(`      <div id="end" class="clip end" data-start="${r3(ends)}" data-duration="${r3(plan.seconds - ends)}" data-track-index="2"><span>${esc(wants.end.trim())}</span></div>`); moves.push(`tl.from("#end", { backgroundColor: "${dressed ? `${look.panel}00` : 'rgba(8,6,14,0)'}", duration: 0.35 }, ${r3(ends)});`, `tl.from("#end span", { y: ${Math.round(px * 0.5)}, opacity: 0, duration: 0.35, ease: "power3.out" }, ${r3(ends + 0.1)});`); }
  for (const [n, l] of (wants.captions ? captionLines(said, plan.seconds) : []).entries()) if (l.at < ends && (wants.auto || !(wants.words.trim() && l.at < until))) { l.words.forEach((w, k) => { if (w.at > l.at + 0.01 || k) moves.push(`tl.fromTo("#word-${n + 1}-${k + 1}", { scale: 1.1 }, { scale: 1, duration: ${r3(Math.max(0.01, Math.min(0.16, Math.min(l.to, ends) - w.at - 0.01)))}, immediateRender: false }, ${r3(w.at)});`); }); text.push(`      <p id="caption-${n + 1}" class="clip caption" data-start="${r3(l.at)}" data-duration="${r3(Math.min(l.to, ends) - l.at)}" data-track-index="3"><span>${l.words.map((w, k) => `<b id="word-${n + 1}-${k + 1}"${w.key ? ' class="strong"' : ''}>${esc(w.text)}</b>`).join(' ')}</span></p>`); }
  const canvas = placed.length || wants.confetti ? `\n      <canvas id="cards" class="clip cards" data-start="0" data-duration="${r3(plan.seconds)}" data-track-index="4" width="${W}" height="${H}"></canvas>` : '';
  if (canvas) moves.push(`const draw = window.overlay(document.getElementById("cards"), ${JSON.stringify({ look, placed, captions: wants.captions && said.length > 0, above: wants.auto, confetti: wants.confetti ? endAt(plan) : null, seed: wants.seed }).replace(/</g, '\\u003c')});`, `tl.to({ t: 0 }, { t: 1, duration: ${r3(plan.seconds)}, ease: "none", onUpdate: () => draw(tl.time()) }, 0);`, 'draw(0);');
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=${W}, height=${H}" />
    <title>${esc(wants.words.trim() || 'A film')}</title>
    <script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>${canvas ? '\n    <script src="assets/cards.js"></script>' : ''}
    <style>
      @font-face { font-family: ${font}; font-weight: ${look.weight}; src: url("assets/words.woff2") format("woff2"); }
      * { margin: 0; padding: 0; box-sizing: border-box; }
      body { background: #000; }
      #root { position: relative; width: ${W}px; height: ${H}px; overflow: hidden; background: #000; color: #fff; font-family: ${font}, sans-serif; font-weight: ${look.weight}; }
      .move { position: absolute; left: 0; top: 0; transform-origin: 0 0;${wants.colour || wants.light ? ` filter: saturate(${r3(1 + wants.colour)}) brightness(${r3(1 + wants.light * 0.3)});` : ''} }
      .move > * { display: block; max-width: none; }
      .end span { text-wrap: balance; }
      .title, .end, .caption { position: absolute; display: grid; text-align: center; font-size: ${px}px; line-height: 1.12; }
      .title { left: ${Math.round(W * 0.1)}px; width: ${Math.round(W * 0.8)}px; ${wants.auto ? `top: ${Math.round(H * (tall ? 0.15 : 0.07))}px; place-items: start start; text-align: left;` : middle ? `top: ${Math.round(H * (tall ? 0.15 : 0.1))}px; height: ${Math.round(H * (tall ? 0.6 : 0.8))}px; place-items: center;` : `top: ${Math.round(H * (tall ? 0.34 : 0.38))}px; height: ${Math.round(H * (tall ? 0.4 : 0.5))}px; place-items: end start; text-align: left;`}${look.caps ? ' text-transform: uppercase;' : ''} }
      .title span { text-wrap: balance; ${look.bar ? `background: ${look.bar}; color: ${look.on}; padding: 0.1em 0.2em; -webkit-box-decoration-break: clone; box-decoration-break: clone;` : `color: ${look.on}; text-shadow: 0 0 ${look.glow ? `0.4em ${look.accent}` : '0.5em rgba(0,0,0,.7)'};`} }
      .end { inset: 0; place-items: center; padding: 10%; background-color: ${dressed ? `${look.panel}db; color: ${look.ink}` : 'rgba(8,6,14,.62)'};${look.caps ? ' text-transform: uppercase;' : ''} }
      .cards { position: absolute; inset: 0; }
      .caption b { display: inline-block; font-weight: inherit; }
      .caption .strong { color: ${wants.look === 'style' ? '#4dffa6' : look.accent}; }
      .caption { left: 10%; width: 80%; top: ${Math.round(H * (tall ? 0.6 : 0.78))}px; height: ${Math.round(H * 0.12)}px; place-items: end center; font-size: ${Math.round(Math.min(W, H) * 0.06)}px; text-shadow: 0 0 0.3em #000, 0 0 0.15em #000; }
    </style>
  </head>
  <body>
    <div id="root" data-composition-id="main" data-start="0" data-duration="${r3(plan.seconds)}" data-width="${W}" data-height="${H}">
${shots.join('\n')}
${text.join('\n')}${canvas}
      <audio id="sound" data-start="0" data-duration="${r3(plan.seconds)}" data-track-index="9" data-volume="1" src="assets/sound.wav"></audio>
    </div>
    <script>
      window.__timelines = window.__timelines || {};
      const tl = gsap.timeline({ paused: true });
      ${moves.join('\n      ')}
      window.__timelines["main"] = tl;
    </script>
  </body>
</html>
`;
}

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
  writeFileSync(join(to, 'hyperframes.json'), `${JSON.stringify({ paths: { blocks: 'compositions', components: 'compositions/components', assets: 'assets' } }, null, 2)}\n`);
  const lost = m.plan.shots.some((s) => s.speed) || m.wants.steady || m.plan.shots.some((s) => s.steady), twins = m.plan.shots.some((s) => s.two);
  return `${twins ? 'Mind: the second clip of a shot (side by side, corner, green screen) is not in the project: only the first is.\n' : ''}${lost ? 'Mind: slow motion, other speeds and steadying are not in the project: those shots run as they were filmed.\n' : ''}Wrote a HyperFrames project: ${to}/index.html, ${m.plan.shots.length} shots, ${m.plan.seconds.toFixed(1)} s. The words are plain text in it; the cut, the moving cards and the sound are the film's. The style's colours and the changes between shots are not in it: handbook {"parts":"transition"} finds ready ones.\nCheck it: cd '${to.replaceAll("'", "'\\''")}' && npx hyperframes lint\nMake the video: npx hyperframes render (needs Node 22, Chrome and ffmpeg, and the internet once for gsap).`;
}
