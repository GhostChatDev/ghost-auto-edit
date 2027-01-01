// The picker: the same seed gives the same pick, what you name is kept, and the brief and the files it writes are right.
import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { cpSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { GENRES } from "../src/catalog/genres.ts";
import { brief, command, pick, random } from "../src/catalog/pick.ts";
import { STYLES } from "../src/catalog/styles.ts";

test("the same seed always gives the same pick; another seed usually doesn't", () => {
  assert.deepEqual(pick({ seed: 42 }).ids, pick({ seed: 42 }).ids);
  const seen = new Set(Array.from({ length: 30 }, (_, n) => pick({ seed: n }).ids.idea));
  assert.ok(seen.size > 10, `30 seeds gave ${seen.size} different ideas`);
  const r = random(1);
  for (let n = 0; n < 1000; n++) {
    const x = r();
    assert.ok(x >= 0 && x < 1);
  }
});

test("what you name is kept; the rest is chosen to fit", () => {
  const a = pick({ idea: "budget", style: "luxe", twist: 3, audience: 5, seed: 9 });
  assert.deepEqual(a.ids, { genre: "money", idea: "budget", style: "luxe", twist: 3, audience: 5 });
  for (let seed = 0; seed < 40; seed++) {
    const g = pick({ genre: "kids", seed });
    assert.equal(g.genre.id, "kids");
    assert.ok(g.style.bestFor.includes("kids"), `seed ${seed}: ${g.style.id} suits kids`);
    const s = pick({ style: "neon", seed });
    assert.ok(STYLES.find((x) => x.id === "neon")!.bestFor.includes(s.genre.id), `seed ${seed}: neon leans to its genres`);
  }
});

test("a name that doesn't exist is refused with the list of real ones", () => {
  assert.throws(() => pick({ style: "nope" }), /No style “nope”\. Styles: warm/);
  assert.throws(() => pick({ genre: "nope" }), /No genre “nope”/);
  assert.throws(() => pick({ idea: "nope" }), /No idea “nope”/);
  assert.throws(() => pick({ idea: "budget", genre: "kids" }), /No idea “budget” in kids/);
  assert.throws(() => pick({ twist: 999 }), /Twist must be/);
});

test("the brief has every section, and its command makes the same pick again", () => {
  for (const g of GENRES) {
    const p = pick({ genre: g.id, seed: 3 });
    const md = brief(p);
    for (const h of ["## Who it's for", "## The one thing it does best", "## What makes it different", "## Screens", "## What it keeps", "## Look and feel", "## Done means", "## Not in version 1"])
      assert.ok(md.includes(h), `${g.id}: ${h}`);
    assert.ok(md.startsWith(`# ${p.idea.name}\n`) && md.includes(`**${p.idea.main}.**`));
    const args = command(p).split(" ").slice(4);
    const again = Object.fromEntries(args.reduce<[string, string][]>((acc, a, n) => (n % 2 ? acc : [...acc, [a.slice(2), args[n + 1]]]), []));
    assert.deepEqual(pick({ idea: again.idea, style: again.style, twist: Number(again.twist), audience: Number(again.audience) }).ids, p.ids);
  }
});

test("`npm run pick` writes the brief, the config, the colours, the title and the manifest", () => {
  const root = new URL("..", import.meta.url).pathname;
  const dir = mkdtempSync(join(tmpdir(), "kit-pick-"));
  try {
    for (const f of ["src/app.config.ts", "src/styles/tokens.css", "index.html", "public/manifest.webmanifest"]) cpSync(join(root, f), join(dir, f));
    const out = execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(root, "scripts/pick.ts"), "--idea", "split", "--style", "neon", "--twist", "0", "--audience", "1", "--dir", dir], { encoding: "utf8" });
    assert.match(out, /Split Bills/);
    const read = (f: string) => readFileSync(join(dir, f), "utf8");
    assert.match(read("PRODUCT.md"), /^# Split Bills\n/);
    assert.match(read("PRODUCT.md"), /Midnight Neon/);
    assert.match(read("src/app.config.ts"), /name: "Split Bills",\n\s+idea: "split",\n\s+style: "neon",/);
    assert.match(read("src/styles/tokens.css"), /Style: Midnight Neon \(neon\)[\s\S]*--bg: #0A0718;/);
    assert.match(read("src/styles/tokens.css"), /--space-md: 16px;/, "the spacing tokens are kept");
    assert.match(read("index.html"), /<title>Split Bills<\/title>/);
    assert.match(read("index.html"), /content="#F4F2FF" media="\(prefers-color-scheme: light\)"/);
    assert.equal(JSON.parse(read("public/manifest.webmanifest")).name, "Split Bills");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

// Runs the real command on a copy of the project's files.
const copyOf = () => {
  const root = new URL("..", import.meta.url).pathname;
  const dir = mkdtempSync(join(tmpdir(), "kit-pick-"));
  for (const f of ["PRODUCT.md", "src/app.config.ts", "src/styles/tokens.css", "index.html", "public/manifest.webmanifest"]) cpSync(join(root, f), join(dir, f));
  const run = (...args: string[]) => execFileSync(process.execPath, ["--experimental-strip-types", "--no-warnings", join(root, "scripts/pick.ts"), ...args, "--dir", dir], { encoding: "utf8" });
  return { run, read: (f: string) => readFileSync(join(dir, f), "utf8"), done: () => rmSync(dir, { recursive: true, force: true }) };
};

test("naming only a style changes only the look: the app's name, idea and brief stay", () => {
  const c = copyOf();
  try {
    c.run("--idea", "budget", "--style", "warm", "--twist", "0", "--audience", "1");
    const before = c.read("PRODUCT.md");
    c.run("--style", "ocean");
    assert.match(c.read("src/app.config.ts"), /name: "Simple Budget",\n\s+idea: "budget",\n\s+style: "ocean"/);
    assert.match(c.read("src/styles/tokens.css"), /Style: Fresh Ocean/);
    assert.match(c.read("index.html"), /<title>Simple Budget<\/title>/);
    const after = c.read("PRODUCT.md");
    assert.match(after, /Style: \*\*Fresh Ocean\*\* \(`ocean`\)/);
    const rest = (md: string) => md.split("\n").filter((l) => !/Style:|Fonts:|Pick again/.test(l)).join("\n");
    assert.equal(rest(after), rest(before), "only the look changed in the brief");
  } finally {
    c.done();
  }
});

test("every brief keeps the promises AGENTS.md points to", () => {
  const md = brief(pick({ seed: 5 }));
  assert.match(md, /## Promises \(never break these\)/);
  assert.match(md, /Nothing leaves the device unless the person asks/);
});
