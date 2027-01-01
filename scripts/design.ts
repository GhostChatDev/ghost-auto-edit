// Saves a website from the studio (/#/studio) as your project. Used by the "Make this my website" button while
// `npm run dev` is running, and by: npm run new -- --from my-site.json
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Plugin } from "vite";
import { styleOf } from "../src/catalog/styles.ts";
import { templateOf } from "../src/catalog/templates.ts";
import { templateBrief } from "../src/catalog/pick.ts";
import { revive, type Art, type Design } from "../src/web/design.ts";
import { icons } from "./icons.ts";
import { isStarter, writeProject } from "./write.ts";

export const INDEX = `import { Built, pagesOf } from "#src/web/built.tsx";
import { revive } from "#src/web/design.ts";
import saved from "./site.json";

// Your website, made in the studio (/#/studio). Everything on it is in site.json: change it there, or in the studio.
// Need more than the studio can do? Write your own page here instead, with the sections from #src/web/index.tsx.
const design = revive(saved)!;
export const pages = pagesOf(design);
export default function Website() {
  return <Built design={design} />;
}
`;

// Pictures added in the studio travel inside the design; in the project they are ordinary files in public/pictures.
export function unpack(d: Design): { design: Design; files: [name: string, data: Buffer][] } {
  const files = new Map<string, Buffer>();
  const one = <T extends Art | null>(p: T): T => {
    const m = p?.src?.match(/^data:image\/(webp|png|jpeg);base64,(.+)$/);
    if (!p || !m) return p;
    const data = Buffer.from(m[2], "base64"), name = `${createHash("sha256").update(data).digest("hex").slice(0, 16)}.${m[1] === "jpeg" ? "jpg" : m[1]}`;
    files.set(name, data);
    return { ...p, src: `pictures/${name}` };
  };
  const all = (xs: Design["sections"]) => xs.map((s) => ({ ...s, picture: one(s.picture), items: s.items.map((i) => ({ ...i, picture: one(i.picture) })) }));
  return { design: { ...d, sections: all(d.sections), pages: d.pages.map((p) => ({ ...p, sections: all(p.sections) })) }, files: [...files] };
}

// Is src/app this same website, saved from the studio before and not changed by hand since?
export function sameSite(dir: string, id: string): boolean {
  const app = join(dir, "src/app");
  try {
    return readdirSync(app).sort().join() === "index.tsx,site.json" && readFileSync(join(app, "index.tsx"), "utf8") === INDEX && JSON.parse(readFileSync(join(app, "site.json"), "utf8")).id === id;
  } catch {
    return false;
  }
}

export async function saveDesign(dir: string, raw: unknown, replace = false): Promise<{ ok: boolean; text: string }> {
  const read = revive(raw);
  if (!read || !read.sections.length) return { ok: false, text: "This file isn't a website from the studio. Nothing was changed." };
  if (!isStarter(dir) && !sameSite(dir, read.id) && !replace) return { ok: false, text: "src/app already holds another project. Nothing was changed. To start over and lose what is in src/app, download this website and run: npm run new -- --from <file> --replace (save your work in git first)." };
  const { design: d, files } = unpack(read), style = styleOf(d.style), t = templateOf(d.template) ?? templateOf("launch")!;
  const app = join(dir, "src/app");
  if (files.length) mkdirSync(join(dir, "public/pictures"), { recursive: true });
  for (const [name, data] of files) writeFileSync(join(dir, "public/pictures", name), data);
  if (replace) for (const f of readdirSync(app)) (await import("node:fs")).rmSync(join(app, f), { recursive: true });
  const again = existsSync(join(app, "site.json"));
  writeFileSync(join(app, "site.json"), `${JSON.stringify(d, null, 2)}\n`);
  writeFileSync(join(app, "index.tsx"), INDEX);
  writeProject(dir, { name: d.name, oneLine: d.description || t.oneLine, idea: t.id, template: t.id, style });
  if (!again) writeFileSync(join(dir, "PRODUCT.md"), templateBrief({ ...t, oneLine: d.description || t.oneLine, edit: "change it in the studio, or in src/app/site.json" }, d.name, style).replaceAll("src/app/index.tsx", "src/app/site.json"));
  const own = d.colour ? { ...style, light: { ...style.light, primary: d.colour } } : style;
  try {
    if (!again) await icons(dir, own, "website"); // later saves leave your icons alone
  } catch {
    return { ok: true, text: `${d.name} is saved in src/app. The icons were not made: run npm run icons.` };
  }
  return { ok: true, text: `${d.name} is now your project. It's saved in src/app.` };
}

// While `npm run dev` is running, the studio page may save here. Only this computer, and only this page, can ask.
export function studio(): Plugin {
  return {
    name: "studio-save",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__studio/save", (req, res) => {
        const say = (status: number, body: object) => (res.writeHead(status, { "Content-Type": "application/json" }), res.end(JSON.stringify(body)));
        const host = req.headers.host ?? "";
        if (req.method !== "POST" || !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(host) || req.headers.origin !== `http://${host}` || !req.headers["content-type"]?.startsWith("application/json"))
          return void say(403, { ok: false, text: "Only the studio on this computer can save here." });
        const parts: Buffer[] = [];
        let size = 0;
        req.on("data", (c: Buffer) => { size += c.length; if (size <= 30e6) parts.push(c); });
        req.on("end", async () => {
          if (size > 30e6) return say(413, { ok: false, text: "The pictures are too large together. Use fewer or smaller ones." });
          try {
            say(200, await saveDesign(server.config.root, JSON.parse(Buffer.concat(parts).toString("utf8"))));
          } catch (e) {
            say(500, { ok: false, text: `It couldn't be saved: ${e instanceof Error ? e.message : "unknown problem"}` });
          }
        });
      });
    },
  };
}
