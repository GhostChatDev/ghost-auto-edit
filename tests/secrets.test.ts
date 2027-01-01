// Secrets never live in this project: no .env file, no key file, and no API key or token written in any file.
// They belong in the host's settings (Vercel, Netlify...) or a .env.local that git ignores, never in the code.
// This test reads every file git would keep and fails at once if one slips in.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

const SKIP = new Set(["node_modules", "dist", ".git"]);
const COPIES = new Set(["android/app/src/main/assets/public", "ios/App/App/public"]); // copies of dist in a phone app: git ignores them too
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((n) => (SKIP.has(n) || COPIES.has(join(dir, n)) ? [] : statSync(join(dir, n)).isDirectory() ? files(join(dir, n)) : [join(dir, n)]));
const ALL = files(".").map((f) => f.replace(/^\.\//, ""));

// Secret files by name. .env.example is the one allowed: names only, no values.
export const SECRET_FILE = /(^|\/)(\.env(\..+)?|.*\.(pem|key|p12|pfx|jks|keystore)|id_(rsa|ed25519)|credentials\.json|service-account.*\.json)$/i;
// Keys and tokens by shape: OpenAI-style and Anthropic keys, GitHub, Stripe, AWS, Google, Slack, private keys.
export const SECRET_TEXT = /(sk-(ant-|proj-)?[A-Za-z0-9_-]{20,}|gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,}|[sr]k_(live|test)_[A-Za-z0-9]{20,}|whsec_[A-Za-z0-9]{20,}|sb_secret_[A-Za-z0-9_-]{20,}|AKIA[0-9A-Z]{16}|AIza[0-9A-Za-z_-]{35}|xox[abp]-[A-Za-z0-9-]{20,}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/;

test("no secret file is in the project (.env, keys, credentials)", () => {
  const bad = ALL.filter((f) => SECRET_FILE.test(f) && !/(^|\/)\.env\.example$/.test(f));
  assert.deepEqual(bad, [], `secret files must not be in the project: ${bad.join(", ")}. Put the values in the host's settings or a .env.local (git ignores it).`);
});

test("no API key or token is written in any file", () => {
  const bad = ALL.filter((f) => !/\.(png|jpe?g|webp|gif|ico|woff2?)$/i.test(f) && SECRET_TEXT.test(readFileSync(f, "utf8")));
  assert.deepEqual(bad, [], `a key or token is written in: ${bad.join(", ")}. Take it out, and make a new key: one that was in a file is no longer secret.`);
});

test("git ignores .env files and key files, so they are never saved", () => {
  const ignore = readFileSync(".gitignore", "utf8").split("\n").map((l) => l.trim());
  for (const line of [".env", ".env.*", "*.pem", "*.key"]) assert.ok(ignore.includes(line), `.gitignore has ${line}`);
  assert.ok(ignore.includes("!.env.example"), "only .env.example is kept");
});

test("the checks themselves catch what they should", () => {
  for (const f of [".env", ".env.local", "server/.env.production", "keys/app.pem", "id_rsa", "credentials.json"]) assert.match(f, SECRET_FILE);
  for (const f of [".env.example", "src/env.ts", "README.md"]) assert.ok(!SECRET_FILE.test(f) || f === ".env.example", f);
  assert.match("const k = 'sk-ant-" + "a".repeat(30) + "'", SECRET_TEXT);
  assert.match("token=ghp_" + "b".repeat(36), SECRET_TEXT);
  assert.doesNotMatch("Use import.meta.env.VITE_API_URL here", SECRET_TEXT);
});
