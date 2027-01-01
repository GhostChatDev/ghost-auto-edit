// The ideas catalog is complete: every genre and idea has what the picker and the brief need.
import { test } from "node:test";
import assert from "node:assert/strict";
import { AUDIENCES, GENRES, TWISTS, allIdeas } from "../src/catalog/genres.ts";
import { STYLES } from "../src/catalog/styles.ts";

test("15+ genres and 80+ ideas, every id unique", () => {
  assert.ok(GENRES.length >= 15, `${GENRES.length} genres`);
  assert.ok(allIdeas().length >= 80, `${allIdeas().length} ideas`);
  assert.equal(new Set(GENRES.map((g) => g.id)).size, GENRES.length, "genre ids are unique");
  const ids = allIdeas().map((x) => x.idea.id);
  assert.equal(new Set(ids).size, ids.length, `idea ids are unique: ${ids.filter((x, n) => ids.indexOf(x) !== n)}`);
});

test("every idea says what it is, its main button, 2+ screens and what it keeps", () => {
  for (const g of GENRES) {
    assert.ok(g.ideas.length >= 4 && g.name && g.emoji && g.why, g.id);
    for (const x of g.ideas) {
      assert.match(x.id, /^[a-z0-9-]+$/, `${x.id}: an id you can type`);
      assert.ok(x.name && x.oneLine.endsWith(".") && x.main, x.id);
      assert.ok(x.screens.length >= 2 && x.data.length >= 1, x.id);
      if (x.ai) assert.ok(x.ai.endsWith("."), `${x.id}: smart touch is a sentence`);
    }
  }
});

test("every genre has 2+ styles that suit it, and every style names real genres", () => {
  const ids = new Set(GENRES.map((g) => g.id));
  for (const s of STYLES) for (const g of s.bestFor) assert.ok(ids.has(g), `${s.id}: genre “${g}” exists`);
  for (const g of GENRES) assert.ok(STYLES.filter((s) => s.bestFor.includes(g.id)).length >= 2, `${g.id} has 2+ styles`);
});

test("twists and audiences: enough to mix, none repeated", () => {
  assert.ok(TWISTS.length >= 12 && AUDIENCES.length >= 12);
  assert.equal(new Set(TWISTS).size, TWISTS.length);
  assert.equal(new Set(AUDIENCES).size, AUDIENCES.length);
});

test("no idea names an AI model or company (the smart touch is a feature, not a brand)", () => {
  const text = JSON.stringify(GENRES);
  assert.doesNotMatch(text, /\b(gpt|openai|claude|anthropic|gemini|grok|llama|mistral|deepseek|chatgpt)\b/i);
});

test("IDEAS.md is up to date with the catalog (`npm run ideas -- --md > IDEAS.md`)", async () => {
  const { readFileSync } = await import("node:fs");
  const md = readFileSync(new URL("../IDEAS.md", import.meta.url), "utf8");
  for (const { idea } of allIdeas()) assert.ok(md.includes(`**${idea.name}** \`${idea.id}\``), `IDEAS.md lists ${idea.id}`);
  for (const t of TWISTS) assert.ok(md.includes(t), `IDEAS.md lists the twist “${t}”`);
});
