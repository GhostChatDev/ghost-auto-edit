// The models work beside the page, in a worker, so it never freezes. One job at a time: a phone has little memory. A few
// seconds after the last job everything is thrown away, which gives the memory back at once.
import { models } from "./ready.ts";
import type { Ask, Said } from "./worker.ts";

const REST = 10_000;
type Job = { ask: Ask; give: Transferable[]; signal?: AbortSignal; onPart?: (part: number) => void; done: (x: any) => void; fail: (e: unknown) => void };
const waiting: Job[] = [];
let worker: Worker | undefined, now: Job | undefined, rest = 0;

// Started from a little piece of this page (a blob), not from its address: then the page's rule "no other address" holds
// for the worker too. A worker from an address has no rule of its own.
async function start(): Promise<Worker> {
  const { default: address } = await import("./worker.ts?worker&url");
  const url = URL.createObjectURL(new Blob([`import ${JSON.stringify(new URL(address, document.baseURI).href)};postMessage({hello:1})`], { type: "text/javascript" }));
  const w = new Worker(url, { type: "module" });
  try {
    await new Promise<void>((ok, no) => { w.onmessage = () => ok(); w.onerror = (e) => no(new Error(`The small AI couldn't start. ${e.message ?? ""}`.trim())); });
    return w;
  } catch (e) { w.terminate(); throw e; } finally { URL.revokeObjectURL(url); }
}

// Gives the memory back now. A job that is running stops.
export function aiRest(): void { clearTimeout(rest); worker?.terminate(); worker = undefined; }

async function next(): Promise<void> {
  if (now) return;
  const job = waiting.shift();
  clearTimeout(rest);
  if (!job) { if (worker) rest = window.setTimeout(aiRest, REST); return; }
  now = job;
  let stop = () => {};
  try {
    job.signal?.throwIfAborted();
    job.done(await new Promise((ok, no) => {
      stop = () => { aiRest(); no(job.signal!.reason); }; // the model can't be stopped in the middle; its worker can
      job.signal?.addEventListener("abort", stop);
      (async () => {
        const w = worker ?? await start();
        if (job.signal?.aborted) return w.terminate();
        worker = w;
        w.onerror = (e) => { aiRest(); no(new Error(`The small AI stopped. ${e.message ?? ""}`.trim())); };
        w.onmessage = ({ data }: MessageEvent<Said>) => { if ("part" in data) job.onPart?.(data.part); else if ("bad" in data) { aiRest(); no(new Error(data.bad)); } else ok(data.out); };
        w.postMessage(job.ask, job.give);
      })().catch(no);
    }));
  } catch (e) { job.fail(e); } finally { job.signal?.removeEventListener("abort", stop); now = undefined; void next(); }
}
type Kind<K> = Omit<Extract<Ask, { job: K }>, "job" | "from">;
export const run = <T>(job: Ask["job"], what: Kind<"words"> | Kind<"faces">, give: Transferable[], o: Pick<Job, "signal" | "onPart"> = {}): Promise<T> =>
  new Promise<T>((done, fail) => { waiting.push({ ask: { job, from: models(), ...what } as Ask, give, ...o, done, fail }); void next(); });
