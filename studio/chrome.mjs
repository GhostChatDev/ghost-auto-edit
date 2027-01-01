// Opens the engine in a Chrome without a window and talks to it over two pipes: no port is opened, nothing is installed.
import { spawn } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs';
import { homedir, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const inside = (folder) => { try { return readdirSync(folder).sort().reverse().map((n) => join(folder, n)); } catch { return []; } };
const builds = (folder) => inside(folder).flatMap((d) => ['chrome-linux64/chrome', 'chrome-linux/chrome', 'chrome-headless-shell-linux64/chrome-headless-shell', 'chrome-linux/headless_shell', 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing', 'chrome-mac/Chromium.app/Contents/MacOS/Chromium', 'chrome-win64/chrome.exe'].map((p) => join(d, p)));

/** Every Chrome there may be on this computer, the whole one before the small one. */
export function chromes(env = process.env) {
  const home = homedir(), browsers = [env.PLAYWRIGHT_BROWSERS_PATH, '/opt/pw-browsers', '/opt/ghost-check/browsers', '/opt/ghost-check', join(home, '.cache/ms-playwright'), join(home, 'Library/Caches/ms-playwright'), join(home, 'AppData/Local/ms-playwright')].filter(Boolean);
  const all = [env.CHROME_PATH, ...browsers.flatMap(builds), '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].filter((p) => p && existsSync(p));
  return [...new Set(all)].sort((a, b) => /headless.shell/.test(a) - /headless.shell/.test(b));
}

export async function openPage(file, { told = () => {}, signal } = {}) {
  const program = chromes()[0];
  if (!program) throw new Error('No Chrome was found. Install Google Chrome, or say where it is with the environment variable CHROME_PATH.');
  const profile = mkdtempSync(join(tmpdir(), 'auto-edit-'));
  const args = ['--headless', '--remote-debugging-pipe', `--user-data-dir=${profile}`, '--no-first-run', '--no-default-browser-check', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--disable-extensions', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--hide-scrollbars', '--mute-audio', '--autoplay-policy=no-user-gesture-required', '--disable-dev-shm-usage', ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), 'about:blank'];
  const child = spawn(program, args, { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const waiting = new Map(), events = new Map();
  let rest = '', n = 0, dead = null, said = '', why = '';
  child.stderr.on('data', (d) => { said += d; why ||= /FATAL:[^\n]*?\] ([^\n]+)/.exec(said)?.[1] ?? ''; said = said.slice(-2000); }); // why: what it died of, before the long list of where
  const end = (why) => { dead ??= new Error(why); for (const w of waiting.values()) w.no(dead); waiting.clear(); };
  child.on('error', (e) => end(`Chrome didn't start: ${e.message}`));
  child.on('exit', () => end(/No usable sandbox/.test(why) ? 'Chrome stopped: this computer does not let it switch on its own protection (the sandbox). Install Google Chrome from its package, or allow unprivileged user namespaces.' : `Chrome stopped.${why ? ` It said: ${why.slice(0, 300)}` : said ? ` It said: ${said.trim().split('\n').slice(-3).join(' ')}` : ''}`));
  child.stdio[3].on('error', () => {});
  child.stdio[4].setEncoding('utf8');
  child.stdio[4].on('data', (d) => {
    const parts = (rest + d).split('\0');
    rest = parts.pop();
    for (const p of parts) {
      const m = JSON.parse(p), w = waiting.get(m.id);
      if (w) { waiting.delete(m.id); if (m.error) w.no(new Error(m.error.message)); else w.ok(m.result); } else events.get(m.method)?.(m.params);
    }
  });
  const ask = (method, params = {}, sessionId) => new Promise((ok, no) => { if (dead) return no(dead); const id = ++n; waiting.set(id, { ok, no }); child.stdio[3].write(`${JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) })}\0`); });
  const close = async () => {
    signal?.removeEventListener('abort', close);
    child.kill('SIGKILL'); end('The work was stopped.');
    for (let i = 0; i < 20; i++) try { rmSync(profile, { recursive: true, force: true }); break; } catch { await new Promise((r) => setTimeout(r, 100)); }
  };
  if (signal?.aborted) { await close(); throw new Error('The work was stopped.'); }
  signal?.addEventListener('abort', close, { once: true });
  try {
    const { targetId } = await ask('Target.createTarget', { url: 'about:blank' }), { sessionId } = await ask('Target.attachToTarget', { targetId, flatten: true }), page = (m, p) => ask(m, p, sessionId);
    events.set('Runtime.bindingCalled', (p) => told(p.payload));
    events.set('Inspector.targetCrashed', () => end('The engine ran out of memory. Use fewer or shorter clips.'));
    await page('Runtime.enable'); await page('Inspector.enable'); await page('Page.enable'); await page('Runtime.addBinding', { name: 'told' });
    await page('Page.navigate', { url: pathToFileURL(file).href });
    /** Runs a function of the page's `edit` and gives back what it gives. */
    const run = async (name, ...given) => {
      const r = await page('Runtime.evaluate', { expression: name.includes('(') ? name : `edit.${name}(${given.map((g) => JSON.stringify(g) ?? 'undefined').join(',')})`, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description?.split('\n')[0].replace(/^Error: /, '') ?? r.exceptionDetails.text);
      return r.result.value;
    };
    for (let i = 0; !(await run('Boolean(window.ready)').catch(() => false)); i++) { if (dead) throw dead; if (i > 200) throw new Error('The engine did not start in this Chrome.'); await new Promise((r) => setTimeout(r, 100)); }
    const give = async (files) => { const { root } = await page('DOM.getDocument'), { nodeId } = await page('DOM.querySelector', { nodeId: root.nodeId, selector: '#files' }); await page('DOM.setFileInputFiles', { nodeId, files }); };
    return { run, give, close, program };
  } catch (e) { await close(); throw dead && !/stopped\./.test(dead.message) ? dead : e; }
}
