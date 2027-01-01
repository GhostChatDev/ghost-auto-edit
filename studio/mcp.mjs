#!/usr/bin/env node
// The same tools for an app that speaks MCP (stdin and stdout):   node mcp.mjs       env AUTO_EDIT_FOLDER=<where films go>
import { mkdirSync, readFileSync } from 'node:fs';
import { ready } from './ready.mjs';

const { TOOLS, use } = await ready();
console.log = console.info = console.debug = console.error; // stdout belongs to the protocol
if (process.env.AUTO_EDIT_FOLDER) { mkdirSync(process.env.AUTO_EDIT_FOLDER, { recursive: true }); process.chdir(process.env.AUTO_EDIT_FOLDER); }
const VERSIONS = ['2024-11-05', '2025-03-26', '2025-06-18', '2025-11-25'], open = new Map();
const send = (m) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...m })}\n`);
const ABOUT = 'Edits photos and videos on this computer into a finished film; nothing is uploaded. Begin with look_at_clips and look at its picture, then make_film, look at the picture of its shots, and change_film until it is good. For people or heroes made with Comet Kit (.glb), and for stories told by a voice, use make_3d_film: plan every shot, look at its preview, then make it.';

let last = Promise.resolve(); // one film at a time: each takes a whole Chrome
const inTurn = (job) => { const now = last.then(job); last = now.catch(() => {}); return now; };
async function call(params, signal) {
  let n = 0;
  const token = params._meta?.progressToken, progress = (message) => { if (token !== undefined && !signal.aborted) send({ method: 'notifications/progress', params: { progressToken: token, progress: ++n, message } }); };
  const go = () => use(params.name, params.arguments ?? {}, { signal, progress }), a = TOOLS.find((t) => t.name === params.name)?.long ? await inTurn(go) : await go();
  return { content: [{ type: 'text', text: a.text }, ...a.pictures.map((p) => ({ type: 'image', data: readFileSync(p).toString('base64'), mimeType: 'image/jpeg' }))], isError: !a.ok };
}
async function handle(line) {
  let m;
  try { m = JSON.parse(line); } catch { return send({ id: null, error: { code: -32700, message: 'Parse error' } }); }
  const { id, method, params = {} } = m ?? {};
  if (id === undefined) { if (method === 'notifications/cancelled') open.get(params.requestId)?.abort(); return; }
  if (method === 'initialize') return send({ id, result: { protocolVersion: VERSIONS.includes(params.protocolVersion) ? params.protocolVersion : VERSIONS.at(-1), capabilities: { tools: {} }, serverInfo: { name: 'ghost-auto-edit', version: '1.0.0' }, instructions: ABOUT } });
  if (method === 'ping') return send({ id, result: {} });
  if (method === 'tools/list') return send({ id, result: { tools: TOOLS.map((t) => ({ name: t.name, description: t.says, inputSchema: t.args })) } });
  if (method !== 'tools/call') return send({ id, error: { code: -32601, message: `Method not found: ${method}` } });
  const stop = new AbortController();
  open.set(id, stop);
  try { const result = await call(params, stop.signal); if (!stop.signal.aborted) send({ id, result }); } catch (e) { if (!stop.signal.aborted) send({ id, error: { code: -32603, message: e?.message ?? String(e) } }); } finally { open.delete(id); }
}
let rest = '';
const busy = new Set(), end = () => Promise.allSettled([...busy]).then(() => process.stdout.write('', () => process.exit(0)));
process.stdin.setEncoding('utf8');
process.stdin.on('data', (part) => { const lines = (rest + part).split('\n'); rest = lines.pop(); for (const l of lines) if (l.trim()) { const one = handle(l).finally(() => busy.delete(one)); busy.add(one); } });
process.stdin.on('end', () => { for (const s of open.values()) s.abort(); void end(); });
process.on('SIGTERM', () => { for (const s of open.values()) s.abort(); void end(); });
