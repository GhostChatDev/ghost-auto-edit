import { useEffect, useState, type ReactNode } from "react";
import { Hand, ArrowDown, ArrowUp, Minus, Plus, RefreshCw, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { clock, type Change } from "#src/edit/change.ts";
import type { Clip } from "#src/edit/open.ts";
import { still } from "#src/edit/open.ts";
import type { Plan, Shot } from "#src/edit/plan.ts";
import { HOW_IDS, HOWS, PLACES, type How, type Place } from "#src/edit/two.ts";
import { SPEED_IDS, SPEEDS, uses, type Speed } from "#src/edit/speed.ts";

// Every shot of the film, by number. Tap one and its tools open; nothing is made again until the person says so.
const keyOf = (s: Shot) => `${s.item}@${s.from.toFixed(2)}`;
export function Shots({ plan, clips, steady, onChange }: { plan: Plan; clips: Clip[]; steady: boolean; onChange: (c: Change, follow?: number) => number | null }) {
  const [on, setOn] = useState(-1), [seen, setSeen] = useState<Record<string, string>>({});
  useEffect(() => {
    let off = false;
    void (async () => { for (const s of plan.shots) { const c = clips.find((x) => x.id === s.item), key = keyOf(s); if (!c || c.kind === "photo" || off) continue; const url = await still(c, s.from + uses(s.frames / plan.fps, s.speed) / 2).catch(() => ""); if (off) return; if (url) setSeen((v) => (v[key] ? v : { ...v, [key]: url })); } })();
    return () => { off = true; };
  }, [plan, clips]);
  // After a move the tools stay with the shot that was moved.
  const go = (c: Change, follow = on) => { const n = onChange(c, follow); if (n !== null) setOn(n); };
  return (
    <ol className="ae-shots">
      {plan.shots.map((s, n) => {
        const c = clips.find((x) => x.id === s.item)!, shot = n + 1, long = s.frames / plan.fps;
        return (
          <li key={n} className={on === n ? "is-on" : undefined}>
            <button type="button" className="ae-shot" aria-expanded={on === n} onClick={() => setOn(on === n ? -1 : n)}>
              <img src={seen[keyOf(s)] ?? c.thumb} alt="" /><strong>Shot {shot}</strong><span>{long.toFixed(1)} s, clip {clips.indexOf(c) + 1}{c.kind === "video" ? ` from ${clock(s.from)}` : ""}{s.speed ? `, ${SPEEDS[s.speed].name.toLowerCase()}` : ""}{s.two ? `, with clip ${clips.findIndex((x) => x.id === s.two!.item) + 1}` : ""}</span>
            </button>
            {on === n ? <div className="ae-tools">
              <Tool label="Earlier" off={!n} onClick={() => go({ do: "swap", shot, with: shot - 1 }, n - 1)}><ArrowUp size={18} /></Tool>
              <Tool label="Later" off={shot === plan.shots.length} onClick={() => go({ do: "swap", shot, with: shot + 1 }, n + 1)}><ArrowDown size={18} /></Tool>
              <Tool label="Shorter" onClick={() => go({ do: "length", shot, by: -0.5 })}><Minus size={18} /></Tool>
              <Tool label="Longer" onClick={() => go({ do: "length", shot, by: 0.5 })}><Plus size={18} /></Tool>
              <Tool label={(s.zoom ?? 1) > 1.05 ? "Wider" : "Closer"} onClick={() => go({ do: "zoom", shot, zoom: (s.zoom ?? 1) > 1.05 ? 1 : 1.3 })}>{(s.zoom ?? 1) > 1.05 ? <ZoomOut size={18} /> : <ZoomIn size={18} />}</Tool>
              {c.kind === "video" ? <Tool label="Other moment" onClick={() => go({ do: "moment", shot })}><RefreshCw size={18} /></Tool> : null}
              {c.kind === "video" ? <Tool label={(s.steady ?? steady) ? "Steady off" : "Steady"} onClick={() => go({ do: "steady", shot, on: !(s.steady ?? steady) })}><Hand size={18} /></Tool> : null}
              <Tool label="Take out" off={plan.shots.length < 2} onClick={() => go({ do: "out", shot }, -1)}><Trash2 size={18} /></Tool>
              {c.kind === "video" ? <label className="ae-speed">Speed<select value={s.speed ?? "normal"} onChange={(e) => go({ do: "speed", shot, speed: e.target.value as Speed | "normal" })}><option value="normal">As filmed</option>{SPEED_IDS.map((id) => <option key={id} value={id}>{SPEEDS[id].name}</option>)}</select></label> : null}
              {clips.length > 1 ? <Second s={s} c={c} clips={clips} shot={shot} go={go} /> : null}
              <div className="ae-others" role="group" aria-label={`Show another clip in shot ${shot}`}>{clips.map((x, i) => <button key={x.id} type="button" aria-pressed={x === c} aria-label={`Clip ${i + 1}, ${x.name}`} onClick={() => go({ do: "clip", shot, clip: i + 1 })}><img src={x.thumb} alt="" /><b>{i + 1}</b></button>)}</div>
            </div> : null}
          </li>
        );
      })}
    </ol>
  );
}
// A second clip in the same picture: how, which one, and for a corner where.
function Second({ s, c, clips, shot, go }: { s: Shot; c: Clip; clips: Clip[]; shot: number; go: (c: Change) => void }) {
  const now = s.two && clips.findIndex((x) => x.id === s.two!.item) + 1, first = now || clips.findIndex((x) => x !== c) + 1, place = s.two?.place;
  const put = (how: How, clip: number, at?: Place) => go({ do: "pair", shot, clip, how, ...(how === "corner" && at ? { place: at } : {}), ...(s.two && clip === now ? { from: s.two.from } : {}) });
  return (
    <>
      <label className="ae-speed">Two clips<select value={s.two?.how ?? ""} onChange={(e) => (e.target.value ? put(e.target.value as How, first, place) : go({ do: "single", shot }))}><option value="">No, only this one</option>{HOW_IDS.map((h) => <option key={h} value={h}>{HOWS[h]}</option>)}</select></label>
      {s.two && clips.length > 2 ? <label className="ae-speed">Second clip<select value={now} onChange={(e) => put(s.two!.how, +e.target.value, place)}>{clips.map((x, i) => (x === c ? null : <option key={x.id} value={i + 1}>Clip {i + 1}</option>))}</select></label> : null}
      {s.two?.how === "corner" && !s.two.small ? <label className="ae-speed">Corner<select value={place ?? ""} onChange={(e) => put("corner", first, (e.target.value || undefined) as Place | undefined)}><option value="">Where it fits</option>{PLACES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</select></label> : null}
    </>
  );
}
const Tool = ({ label, off, onClick, children }: { label: string; off?: boolean; onClick: () => void; children: ReactNode }) => <button type="button" className="btn btn-quiet" disabled={off} onClick={onClick}><span aria-hidden="true">{children}</span>{label}</button>;
