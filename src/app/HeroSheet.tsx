import { useEffect, useState } from "react";
import { Box, ChevronLeft, Plus } from "lucide-react";
import { Button } from "#src/components/Button.tsx";
import { Sheet } from "#src/components/Sheet.tsx";
import { isFigure, isThing, MOST_MOVES, moveOf, movesIn, pick, type Move } from "#src/edit/moves.ts";
import { heroesHere, moveName, pictureOf, plays, readyFile, type Ready } from "./heroes.ts";

// Everything Comet Kit makes. A hero: first who, then what they do; the usual moves are chosen already, so two taps are enough.
// A thing turns once around. Pictures, videos and songs go the way they always go.
type Who = { name: string; picture: string; moves: Move[]; file: () => Promise<File> };
export function HeroSheet({ onAdd, onFiles, onClose }: { onFiles: (files: File[]) => void; onAdd: (file: () => Promise<File>, name: string, moves: string[]) => void; onClose: () => void }) {
  const [all, setAll] = useState<Ready[] | null>(null), [who, setWho] = useState<Who | null>(null), [does, setDoes] = useState<string[]>([]), [wrong, setWrong] = useState("");
  useEffect(() => { void heroesHere().then(setAll); }, []);
  const choose = (w: Who) => { setWrong(""); setWho(w); setDoes(pick(w.moves).names); };
  const own = async (files: File[]) => {
    const [f] = files;
    if (files.length > 1 || !isFigure(f)) return onFiles(files);
    const moves = movesIn(await f.arrayBuffer()), name = f.name.replace(/\.glb$/i, "");
    if (!moves) return setWrong(`${f.name} can't be read. Save it in Comet Kit once more as a game model (GLB).`);
    if (isThing(moves)) return onAdd(async () => f, name, []);
    choose({ name, picture: "", moves, file: async () => f });
  };
  const turn = (m: string) => setDoes((d) => (d.includes(m) ? d.filter((x) => x !== m) : [...d, m]));
  return (
    <Sheet title={who ? who.name : "Add a 3D hero"} onClose={onClose} actions={who ? <>
      <Button onClick={() => setWho(null)}><ChevronLeft size={18} aria-hidden="true" /> Other hero</Button>
      <Button kind="primary" disabled={!does.length} onClick={() => onAdd(who.file, who.name, does)}><Plus size={18} aria-hidden="true" /> Add to my film</Button>
    </> : null}>
      {who ? <div className="ae-hero">
        {who.picture ? <img src={who.picture} alt="" /> : <span className="ae-hero-own" aria-hidden="true"><Box size={40} /></span>}
        <div><h3 id="ae-does">What should they do?</h3><p className="muted">In the order you tap, up to {MOST_MOVES}.</p></div>
        <div className="ae-moves" role="group" aria-labelledby="ae-does">{plays(who.moves).map(({ name: m }) => { const n = does.indexOf(m) + 1; return <button key={m} type="button" aria-pressed={n > 0} disabled={!n && does.length >= MOST_MOVES} onClick={() => turn(m)}>{n ? <i aria-hidden="true">{n}</i> : null}{moveName(m)}</button>; })}</div>
      </div> : <div className="ae-setup">
        {all === null ? <p className="muted" role="status">Loading the heroes</p> : all.length ? <ul className="ae-heroes">{all.map((r) => <li key={r.id}><button type="button" onClick={() => choose({ name: r.name, picture: pictureOf(r), moves: r.moves.map(([n, s]) => moveOf(n, s)), file: () => readyFile(r) })}><img src={pictureOf(r)} alt="" loading="lazy" /><span>{r.name}</span></button></li>)}</ul> : null}
        <div className="ae-part"><span id="ae-own">Your own from Comet Kit</span>
          <p className="muted" id="ae-own-how">Heroes and things as a game model (GLB), pictures and songs: save them in Comet Kit, then pick them here. They stay on this device.</p>
          {/* No list of kinds: a phone doesn't know .glb and would show the file greyed out. */}
          <label className="btn btn-quiet ae-pick"><Box size={18} aria-hidden="true" /> Pick my Comet Kit files<input type="file" multiple aria-describedby="ae-own-how" onChange={(e) => { const got = [...(e.target.files ?? [])]; e.target.value = ""; if (got.length) void own(got); }} /></label></div>
        {wrong ? <p className="ae-wrong" role="alert">{wrong}</p> : null}
      </div>}
    </Sheet>
  );
}
