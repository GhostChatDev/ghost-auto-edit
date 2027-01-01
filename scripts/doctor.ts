// npm run doctor : is everything here that the kit needs? Says what is missing and the command that fixes it.
import { existsSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { APP } from "../src/app.config.ts";

const rows: [string, boolean, string][] = [];
const [major, minor] = process.versions.node.split(".").map(Number);
rows.push([`Node ${process.versions.node}`, major > 22 || (major === 22 && minor >= 12), "Install Node 22.12 or newer from nodejs.org"]);
rows.push(["git", spawnSync("git", ["--version"]).status === 0, "Install git from git-scm.com"]);
const pkg = JSON.parse(readFileSync("package.json", "utf8"));
const missing = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }).filter((d) => !existsSync(`node_modules/${d}/package.json`));
rows.push([missing.length ? `Packages (missing: ${missing.join(", ")})` : "Packages", !missing.length, "npm install"]);
let browser = false;
try {
  const { chromium } = await import("playwright");
  await (await chromium.launch()).close();
  browser = true;
} catch { /* said below */ }
rows.push(["Browser for npm run check and npm run shots", browser, "npx playwright install chromium"]);
rows.push(["Icons", ["favicon.svg", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "share.png"].every((f) => existsSync(`public/${f}`)), "npm run icons"]);
for (const [name, ok, fix] of rows) console.log(`${ok ? "OK     " : "MISSING"}  ${name}${ok ? "" : `\n         Fix: ${fix}`}`);
console.log(`\nYour project: ${APP.name} (template: ${APP.template}, style: ${APP.style}). The kit is ${APP.showKit ? "on: set showKit to false before you ship" : "off, ready to ship"}.`);
process.exit(rows.every(([, ok]) => ok) ? 0 : 1);
