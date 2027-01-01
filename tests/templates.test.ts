// The ready templates are complete, and `npm run new` turns one into a project without losing anything.
import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { STYLES } from "../src/catalog/styles.ts";
import { TEMPLATES } from "../src/catalog/templates.ts";
import { shortName } from "../scripts/write.ts";

const root = new URL("..", import.meta.url).pathname;
const read = (f: string) => readFileSync(join(root, f), "utf8");

test("every template has a folder, every folder a template, and all words are filled in", () => {
  assert.deepEqual(readdirSync(join(root, "src/templates")).sort(), TEMPLATES.map((t) => t.id).sort());
  for (const t of TEMPLATES) {
    assert.ok(STYLES.some((s) => s.id === t.style), `${t.id}: style ${t.style} exists`);
    assert.ok(t.name && t.oneLine.endsWith(".") && t.use && t.main && t.edit && t.parts.length > 1, t.id);
    if (t.kind === "website") assert.match(read(`src/templates/${t.id}/index.tsx`), /export const pages: Page\[\]/, `${t.id} says which pages it has`);
    else assert.ok(existsSync(join(root, `src/templates/${t.id}/logic.ts`)), `${t.id} keeps its rules in logic.ts`);
  }
  for (const kind of ["website", "app", "game"]) assert.ok(TEMPLATES.filter((t) => t.kind === kind).length >= 5, kind);
});

test("templates use only token colours and never load anything from another site", () => {
  const files = (d: string): string[] => readdirSync(join(root, d), { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : [`${d}/${f.name}`]));
  for (const f of [...files("src/templates"), ...files("src/web"), ...files("src/game"), ...files("src/components"), ...files("src/motion")]) {
    const s = read(f).replace(/href="#[^"]*"/g, "");
    assert.doesNotMatch(s, /#[0-9a-f]{6}\b|rgba?\(|hsla?\(/i, `${f}: a colour outside the tokens`);
    assert.doesNotMatch(s, /<(script|iframe)|src="https?:|@import url/i, `${f}: loads something from outside`);
  }
});

const project = () => {
  const dir = mkdtempSync(join(tmpdir(), "kit-new-"));
  for (const f of ["PRODUCT.md", "index.html", "public", "src/app.config.ts", "src/app", "src/styles/tokens.css"]) cpSync(join(root, f), join(dir, f), { recursive: true });
  writeFileSync(join(dir, "src/app/index.tsx"), 'export { default } from "#src/templates/lists/index.tsx";\n');
  for (const f of readdirSync(join(dir, "src/app"))) if (f !== "index.tsx") rmSync(join(dir, "src/app", f));
  const run = (...a: string[]) => spawnSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(root, "scripts/new.ts"), ...a, "--dir", dir], { encoding: "utf8" });
  return { dir, run, read: (f: string) => readFileSync(join(dir, f), "utf8"), done: () => rmSync(dir, { recursive: true, force: true }) };
};

test("`npm run new` makes the template your project, with your name and look", () => {
  const p = project();
  try {
    const r = p.run("--template", "cafe", "--name", 'Bo\'s "Bread"', "--style", "ocean");
    assert.equal(r.status, 0, r.stderr);
    assert.match(p.read("src/app/index.tsx"), /const NAME = "Bo's \\"Bread\\"";/);
    assert.match(p.read("src/app.config.ts"), /style: "ocean",\n {2}template: "cafe",/);
    assert.match(p.read("src/styles/tokens.css"), /Fresh Ocean/);
    assert.match(p.read("PRODUCT.md"), /^# Bo's "Bread"\n[\s\S]*## Promises/);
    assert.match(p.read("public/favicon.svg"), /#0E7490/);
    assert.equal(JSON.parse(p.read("public/manifest.webmanifest")).name, 'Bo\'s "Bread"');
  } finally { p.done(); }
});

test("`npm run new` never writes over your work unless you say so", () => {
  const p = project();
  try {
    assert.equal(p.run("--template", "runner").status, 0);
    writeFileSync(join(p.dir, "src/app/mine.ts"), "// my work");
    const no = p.run("--template", "cafe");
    assert.equal(no.status, 1);
    assert.match(no.stderr, /Nothing was changed/);
    assert.ok(existsSync(join(p.dir, "src/app/mine.ts")));
    assert.match(p.read("src/app.config.ts"), /template: "runner"/);
    assert.equal(p.run("--template", "cafe", "--replace").status, 0);
    assert.ok(!existsSync(join(p.dir, "src/app/mine.ts")));
  } finally { p.done(); }
});

test("a wrong template or style is refused with the real ones", () => {
  const p = project();
  try {
    assert.match(p.run("--template", "nope").stderr, /No template “nope”[\s\S]*cafe/);
    assert.match(p.run("--template", "cafe", "--style", "nope").stderr, /No style “nope”. Styles: warm/);
  } finally { p.done(); }
});

test("the short name under the icon is whole words", () => {
  assert.deepEqual(["Subscription Tracker", "Penny", "Week Plan", "My Little Café"].map(shortName), ["Subscription", "Penny", "Week Plan", "My Little"]);
});
