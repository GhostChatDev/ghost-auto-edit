// The handbook that lies beside this file: guides by name, their other files, and the ready parts of HyperFrames by word.
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HOME = join(dirname(fileURLToPath(import.meta.url)), 'handbook');
const all = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? all(join(d, e.name)) : [join(d, e.name)]));
const guides = () => readdirSync(HOME, { withFileTypes: true }).filter((e) => e.isDirectory() && e.name !== 'licences').map((e) => e.name);

export function handbook({ read, file, parts }, no) {
  if (parts !== undefined) {
    const words = parts.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean).map((w) => w.replace(/s$/, ''));
    if (!words.length) no('Say a word to look for, like "transition".');
    const points = ([name, , says, tags]) => words.reduce((a, w) => a + (name.includes(w) ? 3 : tags.includes(w) ? 2 : says.toLowerCase().includes(w) ? 1 : 0), 0);
    const found = JSON.parse(readFileSync(join(HOME, 'parts.json'), 'utf8')).map((p) => [points(p), p]).filter(([n]) => n).sort((a, b) => b[0] - a[0]);
    return found.length ? [...found.slice(0, 25).map(([, [name, kind, says]]) => `${name} (${kind}): ${says}`), ...(found.length > 25 ? [`and ${found.length - 25} more; add a word`] : []), 'Into a HyperFrames project: npx hyperframes add <name>'].join('\n') : 'No part by that word.';
  }
  if (!read) return readFileSync(join(HOME, 'INDEX.md'), 'utf8');
  if (!guides().includes(read)) no(`There is no guide "${read}". There are: ${guides().join(', ')}.`);
  const home = join(HOME, read), files = all(home).map((f) => relative(home, f)).sort(), want = file ?? (existsSync(join(home, 'SKILL.md')) ? 'SKILL.md' : 'format.md');
  if (!files.includes(want)) no(`${read} has no file "${want}". It has: ${files.join(', ')}.`);
  if (statSync(join(home, want)).size > 60_000) return `${join(home, want)} is too long to show; open it there.`;
  const rest = files.filter((f) => f !== want);
  return `${readFileSync(join(home, want), 'utf8').trim()}\n\n---\nIn ${home}${rest.length ? `\nAlso there: ${rest.join(', ')}` : ''}`;
}
