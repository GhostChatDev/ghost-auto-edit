// Builds the studio for an AI: dist/studio (the command, the MCP server and the engine as one page) and its packed copy.
//   npm run studio            builds it      npm run studio -- --pack    also writes dist/ghost-auto-edit.tgz and says its SHA-256
//   npm run studio -- --to NEW_FOLDER    builds it there
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { build } from "vite";

const root = join(import.meta.dirname, ".."), to = process.argv.indexOf("--to"), out = to > 0 ? process.argv[to + 1] : join(root, "dist/studio"), from = join(root, "studio");
if (to > 0 && existsSync(out)) throw new Error(`${out} is there already. Give a new folder.`);
rmSync(out, { recursive: true, force: true });
await build({ configFile: join(from, "vite.config.ts"), logLevel: "error", build: { outDir: join(out, "engine") } });
for (const name of ["brain", "voice", "ear"]) await build({ configFile: false, root, logLevel: "error", publicDir: false, resolve: { alias: {} }, build: { target: "node22", ssr: join(from, `page/${name}.ts`), outDir: join(out, "engine"), emptyOutDir: false, minify: false, rollupOptions: { output: { entryFileNames: `${name}.mjs`, inlineDynamicImports: true } } }, ssr: { noExternal: true } });
await build({ configFile: false, root, logLevel: "error", publicDir: false, build: { lib: { entry: join(from, "page/cards.ts"), formats: ["iife"], name: "cards", fileName: () => "cards.js" }, outDir: join(out, "engine"), emptyOutDir: false } });
await build({ configFile: false, root, logLevel: "error", publicDir: false, build: { lib: { entry: join(from, "page/scene3d.ts"), formats: ["iife"], name: "scene3d", fileName: () => "scene3d.js" }, outDir: join(out, "engine"), emptyOutDir: false } });
mkdirSync(out, { recursive: true });
for (const f of ["studio.mjs", "mcp.mjs", "ready.mjs", "tools.mjs", "chrome.mjs", "ffmpeg.mjs", "hyperframes.mjs", "film3d.mjs", "listen.mjs", "handbook.mjs", "SKILL.md"]) cpSync(join(from, f), join(out, f));
cpSync(join(from, "handbook"), join(out, "handbook"), { recursive: true });
for (const f of ["archivo-black/files/archivo-black-latin-400-normal", "baloo-2/files/baloo-2-latin-700-normal", "inter/files/inter-latin-800-normal", "source-serif-4/files/source-serif-4-latin-700-normal", "fraunces/files/fraunces-latin-600-normal", "space-grotesk/files/space-grotesk-latin-700-normal"]) cpSync(join(root, "node_modules/@fontsource", `${f}.woff2`), join(out, "engine/fonts", `${f.split("/")[2]}.woff2`)); // for HyperFrames projects
cpSync(join(root, "CREDITS.md"), join(out, "NOTICE.md")); // whose work is in it
if (process.argv.includes("--pack")) {
  const tgz = join(root, "dist/ghost-auto-edit.tgz");
  execFileSync("bash", ["-c", 'set -o pipefail; tar --sort=name --mtime=@0 --owner=0 --group=0 --numeric-owner --transform "s,^\\.,ghost-auto-edit," -cf - -C "$1" . | gzip -9n > "$2"', "-", out, tgz]);
  console.log(`${tgz}\n${createHash("sha256").update(readFileSync(tgz)).digest("hex")}`);
}
