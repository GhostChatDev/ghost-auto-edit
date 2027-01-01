// The tools. In the project's own folder the engine isn't built: then the built copy in dist/studio does the work, and with none there it is said how to build it.
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath, pathToFileURL } from 'node:url';

export async function ready(here = dirname(fileURLToPath(import.meta.url))) {
  const root = resolve(here, '..'), from = [here, join(root, 'dist/studio')].find((d) => existsSync(join(d, 'engine/brain.mjs')));
  if (from) return import(pathToFileURL(join(from, 'tools.mjs')));
  const text = `Ghost Auto Edit isn't built yet: this is its source. Run once in ${root}: npm install && npm run studio. Then call the same command again.`;
  if (/mcp\.mjs$/.test(process.argv[1] ?? '')) { // over MCP the first question gets it as its answer
    let id = null; for await (const line of createInterface({ input: process.stdin })) { try { id = JSON.parse(line).id ?? null; } catch { /* not a question */ } break; }
    process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', id, error: { code: -32000, message: text } })}\n`);
  } else process.stdout.write(`${JSON.stringify({ ok: false, text })}\n`);
  process.stderr.write(`${text}\n`);
  process.exit(2);
}
