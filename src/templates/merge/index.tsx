import { useCallback, useEffect, useRef, useState } from "react";
import { GameCard, GameFrame, useBest } from "#src/game/index.tsx";
import { lose, note } from "#src/game/sound.ts";
import { Button } from "#src/components/index.ts";
import { slide, drop, start, stuck, type Way } from "./logic.ts";

// Slide the tiles; two of the same become one. The rules are in logic.ts.
const KEYS: Record<string, Way> = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };

export default function Merge() {
  const [g, setG] = useState(() => ({ board: start(), score: 0 }));
  const [best, keep] = useBest("merge");
  const from = useRef<[number, number] | null>(null);
  const over = stuck(g.board);
  const go = useCallback((way: Way) => {
    const r = slide(g.board, way);
    if (!r.moved) return;
    const next = { board: drop(r.board), score: g.score + r.gained };
    if (r.gained) note(260 + Math.log2(r.gained) * 40, 90);
    if (stuck(next.board)) (lose(), keep(next.score));
    setG(next);
  }, [g, keep]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => { const w = KEYS[e.key]; if (w) (e.preventDefault(), go(w)); };
    addEventListener("keydown", on);
    return () => removeEventListener("keydown", on);
  }, [go]);
  const lift = (e: React.PointerEvent) => {
    if (!from.current) return;
    const [x, y] = [e.clientX - from.current[0], e.clientY - from.current[1]];
    from.current = null;
    if (Math.max(Math.abs(x), Math.abs(y)) > 24) go(Math.abs(x) > Math.abs(y) ? (x > 0 ? "right" : "left") : y > 0 ? "down" : "up");
  };
  const tone = (n: number) => (n === 0 ? "" : n < 16 ? "tile-low" : n < 128 ? "tile-mid" : "tile-high");
  return (
    <GameFrame name="Merge" score={g.score} best={best} shape={1} pad={<div className="pad">{(["left", "up", "down", "right"] as const).map((w) => <Button key={w} onClick={() => go(w)}>{w[0].toUpperCase() + w.slice(1)}</Button>)}</div>}>
      <div className="tiles" style={{ gridTemplateColumns: "repeat(4, 1fr)" }} role="group" aria-label="Board. Use the arrow keys to slide the tiles." onPointerDown={(e) => (from.current = [e.clientX, e.clientY])} onPointerUp={lift}>
        {g.board.map((n, k) => <div key={`${k}-${n}`} className={`tile ${tone(n)}${n ? " pop" : ""}`}>{n || ""}</div>)}
      </div>
      <p style={{ textAlign: "center", paddingTop: 12 }}>Slide with arrows or a swipe. Two of the same become one.</p>
      {over ? <GameCard title="No more moves" text={`You scored ${g.score}.`} button="Play again" onGo={() => setG({ board: start(), score: 0 })} /> : null}
    </GameFrame>
  );
}
