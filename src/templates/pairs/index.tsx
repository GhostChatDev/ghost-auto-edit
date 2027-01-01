import { useEffect, useRef, useState } from "react";
import { Art, type ArtName } from "#src/components/index.ts";
import { GameCard, GameFrame, useBest } from "#src/game/index.tsx";
import { chime, note } from "#src/game/sound.ts";
import { burst } from "#src/motion/index.tsx";
import * as P from "./logic.ts";

// Find the pairs. The pictures are the kit's own; use any eight.
const KINDS: ArtName[] = ["cup", "lamp", "vase", "hills", "waves", "plate", "book", "stage"];
const SAY: Record<string, string> = { cup: "Cup", lamp: "Lamp", vase: "Vase", hills: "Hills", waves: "Waves", plate: "Plate", book: "Book", stage: "Stage" };

export default function Pairs() {
  const [s, setS] = useState(() => P.start(KINDS));
  const [best, keep] = useBest("pairs");
  const board = useRef<HTMLDivElement>(null);
  const done = P.won(s);
  useEffect(() => {
    if (s.up.length < 2) return;
    const t = setTimeout(() => setS(P.hide), 900);
    return () => clearTimeout(t);
  }, [s]);
  const turn = (n: number) => {
    const next = P.turn(s, n);
    if (next === s) return;
    note(next.found.length > s.found.length ? 660 : 330, 90);
    if (P.won(next)) (chime(), burst(board.current), keep(P.score(next)));
    setS(next);
  };
  return (
    <GameFrame name="Pairs" score={P.score(s)} best={best} shape={1}>
      <div ref={board} className="tiles" style={{ gridTemplateColumns: "repeat(4, 1fr)" }} role="group" aria-label="Cards">
        {s.cards.map((c, n) => { const found = s.found.includes(n), up = found || s.up.includes(n); return <button key={n} type="button" className="tile pair" data-up={up} data-done={found} disabled={found} aria-label={up ? `${SAY[c]}${found ? ", found" : ""}` : `Card ${n + 1}, face down`} onClick={() => turn(n)}>{up ? <Art name={c as ArtName} className="pop" /> : null}</button>; })}
      </div>
      <p style={{ textAlign: "center", paddingTop: 12 }} role="status">{done ? "" : `${s.found.length / 2} of ${KINDS.length} found, ${s.tries} tries`}</p>
      {done ? <GameCard title="All found!" text={`It took you ${s.tries} tries.`} button="Play again" onGo={() => setS(P.start(KINDS))} /> : null}
    </GameFrame>
  );
}
