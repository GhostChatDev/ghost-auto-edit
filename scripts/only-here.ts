import type { Plugin } from "vite";

// The promise "nothing is uploaded", kept by the browser itself: the finished page may not ask or send to any other
// address ('wasm-unsafe-eval' lets the small AI run, which comes with the page). Only in the build; `npm run dev` needs its own connection to reload the page.
export const RULE = "default-src 'self'; script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; media-src 'self' blob:; font-src 'self' data:; connect-src 'self' blob: data:; worker-src 'self' blob:; form-action 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'";
export const onlyHere = (): Plugin => ({
  name: "only-here", apply: "build",
  transformIndexHtml: () => [{ tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: RULE }, injectTo: "head-prepend" }],
});
