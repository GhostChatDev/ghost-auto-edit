import { useEffect, useRef, useState } from "react";
import { Copy, Download, FolderCode, Images, Share2 } from "lucide-react";
import { Button } from "#src/components/Button.tsx";
import { Field } from "#src/components/parts.tsx";
import { Sheet } from "#src/components/Sheet.tsx";
import type { Clip } from "#src/edit/open.ts";
import type { Tune } from "#src/edit/own-song.ts";
import { saveFilm } from "#src/edit/save.ts";
import type { Kept } from "./settings.ts";
import { canShare, postOf, shareFilm } from "./share.ts";
import type { Done } from "./useFilm.ts";

const PLACES = [["TikTok", "https://www.tiktok.com/upload"], ["Instagram", "https://www.instagram.com/"], ["YouTube", "https://www.youtube.com/upload"], ["Facebook", "https://www.facebook.com/reels/create"]];

// Where a film goes from here: to the apps on the phone, into Ghost Media, or on as a project.
export function ShareSheet({ done, clips, tunes, whole, kept, media, name, onSaved, onSave, onClose }: { done: Done; clips: Clip[]; tunes: Tune[]; whole: boolean; kept: Kept; media: ((film: Blob, name: string) => Promise<boolean>) | null; name: string; onSaved: () => void; onSave: () => void; onClose: () => void }) {
  const { film } = done, [words, setWords] = useState(() => postOf(film.wants, kept.post)), [told, setTold] = useState(""), [wrong, setWrong] = useState(""), [busy, setBusy] = useState<"media" | "project" | null>(null);
  const may = canShare(film.blob, name), stop = useRef(new AbortController());
  useEffect(() => { const c = (stop.current = new AbortController()); return () => c.abort(); }, []);
  const copy = () => navigator.clipboard.writeText(words).then(() => true, () => false);
  const share = async () => {
    setWrong("");
    const copied = words.trim() ? copy() : Promise.resolve(false), r = await shareFilm(film.blob, name); // both while the finger's press still counts
    if (r === "failed") setWrong("This page isn't allowed to share. Save the film, then post it from your gallery."); else if (r === "shared") { onSaved(); setTold((await copied) ? "Shared. Your words are copied: paste them in the post." : "Shared."); }
  };
  const give = async () => { setBusy("media"); setWrong(""); const ok = await media!(film.blob, name); setBusy(null); if (ok) { onSaved(); setTold("It is in your Ghost Media library."); } else setWrong("Ghost Media didn't take it. Save the film instead."); };
  const project = async () => {
    const c = stop.current;
    setBusy("project"); setWrong(""); setTold("");
    try {
      const { projectOf } = await import("./project.ts"), { file, lost } = await projectOf(film, clips, tunes, c.signal), r = await saveFilm(file, name.replace(/\.mp4$/, "-hyperframes.zip"));
      if (r === "saved") setTold(["The project is on its way to this device.", ...lost].join(" ")); else if (r === "failed") setWrong("This page isn't allowed to save files.");
    } catch (e) { if (!c.signal.aborted) setWrong(`The project couldn't be made. ${(e as Error).message}`); } finally { if (!c.signal.aborted) setBusy(null); }
  };
  return (
    <Sheet title="Share your film" onClose={onClose} actions={may ? <Button kind="primary" onClick={() => void share()}><Share2 size={18} aria-hidden="true" /> Share the film</Button> : <Button kind="primary" onClick={onSave}><Download size={18} aria-hidden="true" /> Save the film</Button>}>
      <div className="ae-setup">
        <Field as="textarea" label="Words for the post" rows={3} maxLength={600} hint={may ? "They are copied when you share, ready to paste." : "Save the film, copy the words, then open the app you post in."} value={words} onChange={(e) => setWords(e.target.value)} />
        <div className="do"><Button disabled={!words.trim()} onClick={() => void copy().then((ok) => (ok ? setTold("Copied.") : setWrong("Copying didn't work here. Press long on the words instead.")))}><Copy size={18} aria-hidden="true" /> Copy the words</Button></div>
        {may ? null : <div className="ae-part"><span id="ae-places">Post it on</span><div className="do" role="group" aria-labelledby="ae-places">{PLACES.map(([n, at]) => <a key={n} className="btn btn-quiet" href={at} target="_blank" rel="noreferrer noopener">{n}</a>)}</div></div>}
        {media ? <div className="ae-part"><span>Ghost Media</span><div className="do"><Button disabled={busy !== null} onClick={() => void give()}><Images size={18} aria-hidden="true" /> {busy === "media" ? "Putting it there" : "Put it in my library"}</Button></div></div> : null}
        {whole ? <details className="ae-more"><summary>Go on with it on a computer</summary><div className="ae-setup"><p className="muted">A HyperFrames project: every shot, word and sound on its own, as a .zip with your clips in it. Give it to Ghost Code, or open it yourself.</p><div className="do"><Button disabled={busy !== null} onClick={() => void project()}><FolderCode size={18} aria-hidden="true" /> {busy === "project" ? "Packing it" : "Save as a project"}</Button></div></div></details> : null}
        <p role="status">{told}</p>
        {wrong ? <p className="ae-wrong" role="alert">{wrong}</p> : null}
      </div>
    </Sheet>
  );
}
