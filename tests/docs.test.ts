// The guides stay true: every file, command and template they name exists, and every skill can be found.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { TEMPLATES } from "../src/catalog/templates.ts";

const skills = readdirSync("skills");
const guides = [...readdirSync(".").filter((f) => f.endsWith(".md")), ...skills.map((s) => `skills/${s}/SKILL.md`)];
const read = (f: string) => readFileSync(f, "utf8");

test("every link, picture and command in the guides exists", () => {
  const scripts = JSON.parse(read("package.json")).scripts;
  for (const f of guides) {
    const s = read(f);
    for (const [, to] of s.matchAll(/(?:\]\(|src=")((?!https?:|#)[^)"]+)/g)) assert.ok(existsSync(to), `${f} points to ${to}`);
    for (const [, name] of s.matchAll(/npm run (?:-s )?([a-z][a-z-]*)/g)) assert.ok(scripts[name], `${f} says npm run ${name}`);
    for (const [, id] of s.matchAll(/--template ([a-z]+)/g)) assert.ok(TEMPLATES.some((t) => t.id === id), `${f} names template ${id}`);
  }
});

test("every skill says what it does and when to use it, and AGENTS.md names it", () => {
  for (const s of skills) {
    const m = read(`skills/${s}/SKILL.md`).match(/^---\nname: (.+)\ndescription: "([^"]+)"\n---\n/);
    assert.ok(m, `${s} has a name and a description`);
    assert.equal(m[1], s);
    assert.match(m[2], /Use (this )?(when|for|after)/, `${s} says when`);
    assert.match(read("AGENTS.md"), new RegExp(`\\b${s}\\b`));
  }
  assert.deepEqual(readdirSync(".claude/skills").sort(), skills.sort());
});

test("TEMPLATES.md is up to date, and every template has its picture", () => {
  for (const t of TEMPLATES) assert.ok(existsSync(`src/kit/shots/${t.id}.webp`), `npm run shots -- --only ${t.id}`);
  assert.equal(execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", "scripts/templates-md.ts"], { encoding: "utf8" }), read("TEMPLATES.md"), "run: npm run -s templates > TEMPLATES.md");
});
