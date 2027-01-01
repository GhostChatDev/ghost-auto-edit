// Are the models there? They come with this app (npm run models puts them in public/models), never from another address.
export const models = () => new URL(`${import.meta.env.BASE_URL}models/`, document.baseURI).href;

// The page's own rule can forbid programs like these, and an old browser doesn't know them: then there is no small AI either.
const allowed = () => { try { return !!new WebAssembly.Module(Uint8Array.of(0, 97, 115, 109, 1, 0, 0, 0)); } catch { return false; } };

let known: Promise<boolean> | undefined;
export const aiReady = (): Promise<boolean> => (known ??= (async () => {
  if (!/^https?:/.test(document.baseURI) || !allowed()) return false;
  try {
    const r = await fetch(`${models()}list.json`, { cache: "no-cache" });
    if (!r.ok) return false;
    return Array.isArray((await r.json().catch(() => null))?.files); // some hosts answer every address with the page
  } catch { known = undefined; return false; } // no connection: ask again next time
})());
