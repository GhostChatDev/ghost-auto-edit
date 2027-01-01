#!/usr/bin/env node
// The plain command:   node studio.mjs                      the tools, one line each
//                      node studio.mjs TOOL '{json}'        or  node studio.mjs TOOL @args.json
//                      node studio.mjs help TOOL            the keys of one tool
//                      node studio.mjs --wait JOB           goes on waiting for long work
// The answer is one line of JSON: { ok, text, pictures?, running?, next? }. Exit code: 0 good, 1 red or refused, 2 not understood.
// Long work runs on by itself after 80 s (env AUTO_EDIT_WAIT, seconds), so no command is cut off; `next` says how to get its answer.
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ready } from './ready.mjs';

const { TOOLS, list, use } = await ready();
const SELF = fileURLToPath(import.meta.url), WAIT = Number(process.env.AUTO_EDIT_WAIT ?? 80) * 1000, MOST = 1_000_000;
const JOBS = join(tmpdir(), `auto-edit-jobs-${process.getuid?.() ?? 0}`);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const quoted = (t) => (/^[\w./-]+$/.test(t) ? t : `'${t.replaceAll("'", "'\\''")}'`);
const put = (file, text) => { writeFileSync(`${file}.new`, text); renameSync(`${file}.new`, file); };
const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const say = ({ code: _, ...answer }, code) => { process.exitCode = code; process.stdout.write(`${JSON.stringify(Object.fromEntries(Object.entries({ ok: answer.ok, text: answer.text, ...answer }).filter(([, v]) => !(Array.isArray(v) && !v.length))))}\n`); };

function read(word) {
  if (word === undefined) return {};
  let text = word;
  if (word.startsWith('@')) { let s; try { s = statSync(word.slice(1)); } catch { throw new Error(`The file ${word.slice(1)} can't be read.`); } if (!s.isFile() || s.size > MOST) throw new Error(`${word.slice(1)} must be an ordinary file of at most 1 MB.`); text = readFileSync(word.slice(1), 'utf8'); }
  let data; try { data = JSON.parse(text); } catch (e) { throw new Error(`The arguments are not JSON: ${e.message}`); }
  if (typeof data !== 'object' || data === null || Array.isArray(data)) throw new Error('The arguments must be an object: {"key": value}.');
  return data;
}
/** The other process: does the work and writes down what it says. */
async function work(desk) {
  const { name, given, cwd } = JSON.parse(readFileSync(join(desk, 'job.json'), 'utf8')), stop = new AbortController();
  process.chdir(cwd);
  for (const s of ['SIGINT', 'SIGTERM']) process.once(s, () => { stop.abort(); setTimeout(() => process.exit(1), 2000).unref(); });
  put(join(desk, 'answer.json'), JSON.stringify(await use(name, given, { signal: stop.signal, progress: (t) => put(join(desk, 'progress'), String(t)) })));
}
async function wait(desk) {
  const until = Date.now() + WAIT, file = join(desk, 'answer.json');
  for (;;) {
    if (existsSync(file)) { const a = JSON.parse(readFileSync(file, 'utf8')); return say(a, a.code); }
    const { pid } = JSON.parse(readFileSync(join(desk, 'job.json'), 'utf8'));
    if (pid && !alive(pid)) { await sleep(300); if (!existsSync(file)) return say({ ok: false, text: 'The work was stopped before it was done. Call the tool again.' }, 1); continue; }
    if (Date.now() >= until) break;
    await sleep(200);
  }
  const progress = existsSync(join(desk, 'progress')) ? readFileSync(join(desk, 'progress'), 'utf8') : 'still working';
  return say({ ok: true, running: basename(desk), text: `Not done yet: ${progress}. The work goes on.`, next: `node ${quoted(SELF)} --wait ${basename(desk)}` }, 0);
}
async function main([name, word]) {
  if (!name || name === '--help' || name === 'list' || (name === 'help' && !word)) return say({ ok: true, text: `${list()}\nRun one: node ${quoted(SELF)} TOOL '{json}' (or @file.json). Its keys: node ${quoted(SELF)} help TOOL` }, 0);
  if (name === '--work') return work(word);
  if (name === '--wait') { const desk = join(JOBS, basename(word ?? '')); return word && existsSync(join(desk, 'job.json')) ? wait(desk) : say({ ok: false, text: `There is no job "${word}".` }, 2); }
  let given;
  try { given = name === 'help' && !/^[@{]/.test(word) ? { tool: word } : read(word); } catch (e) { return say({ ok: false, text: e.message }, 2); }
  if (!TOOLS.find((t) => t.name === name)?.long) { const a = await use(name, given); return say(a, a.code); }
  mkdirSync(JOBS, { recursive: true, mode: 0o700 });
  const desk = mkdtempSync(join(JOBS, 'job-')), job = { name, given, cwd: process.cwd() };
  writeFileSync(join(desk, 'job.json'), JSON.stringify(job));
  const child = spawn(process.execPath, [SELF, '--work', desk], { detached: true, stdio: 'ignore' });
  put(join(desk, 'job.json'), JSON.stringify({ ...job, pid: child.pid }));
  child.unref();
  return wait(desk);
}
await main(process.argv.slice(2));
