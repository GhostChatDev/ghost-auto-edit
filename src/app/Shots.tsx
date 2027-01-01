import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Minus, Plus, RefreshCw, Trash2, ZoomIn, ZoomOut } from "lucide-react";
import { clock, type Change } from "#src/edit/change.ts";
import type { Clip } from "#src/edit/open.ts";
import { still } from "#src/edit/open.ts";
import type { Plan, Shot } from "#src/edit/plan.ts";

// Every shot of the film, by number. Tap one and its tools open; nothing is made again until the person says so.
const keyOf = (s: Shot) => `${s.item}@${s.from.toFixed(2)}`;
export function Shots({ plan, clips, onChange }: { plan: Plan; clips: Clip[]; onChange: (c: Change, follow?: number) => number | null }) {
  const [on, setOn] = useState(-1), [seen, setSeen] = useState<Record<string, string>>({});
  useEffect(() => {
    let off = false;
    void (async () => { for (const s of plan.shots) { const c = clips.find((x) => x.id === s.item), key = keyOf(s); if (!c || c.kind === "photo" || off) continue; const url = await still(c, s.from + s.frames / plan.fps / 2).catch(() => ""); if (off) return; if (url) setSeen((v) => (v[key] ? v : { ...v, [key]: url })); } })();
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
              <img src={seen[keyOf(s)] ?? c.thumb} alt="" /><strong>Shot {shot}</strong><span>{long.toFixed(1)} s, clip {clips.indexOf(c) + 1}{c.kind === "video" ? ` from ${clock(s.from)}` : ""}</span>
            </button>
            {on === n ? <div className="ae-tools">
              <Tool label="Earlier" off={!n} onClick={() => go({ do: "swap", shot, with: shot - 1 }, n - 1)}><ArrowUp size={18} /></Tool>
              <Tool label="Later" off={shot === plan.shots.length} onClick={() => go({ do: "swap", shot, with: shot + 1 }, n + 1)}><ArrowDown size={18} /></Tool>
              <Tool label="Shorter" onClick={() => go({ do: "length", shot, by: -0.5 })}><Minus size={18} /></Tool>
              <Tool label="Longer" onClick={() => go({ do: "length", shot, by: 0.5 })}><Plus size={18} /></Tool>
              <Tool label={(s.zoom ?? 1) > 1.05 ? "Wider" : "Closer"} onClick={() => go({ do: "zoom", shot, zoom: (s.zoom ?? 1) > 1.05 ? 1 : 1.3 })}>{(s.zoom ?? 1) > 1.05 ? <ZoomOut size={18} /> : <ZoomIn size={18} />}</Tool>
              {c.kind === "video" ? <Tool label="Other moment" onClick={() => go({ do: "moment", shot })}><RefreshCw size={18} /></Tool> : null}
              <Tool label="Take out" off={plan.shots.length < 2} onClick={() => go({ do: "out", shot }, -1)}><Trash2 size={18} /></Tool>
              <div className="ae-others" role="group" aria-label={`Show another clip in shot ${shot}`}>{clips.map((x, i) => <button key={x.id} type="button" aria-pressed={x === c} aria-label={`Clip ${i + 1}, ${x.name}`} onClick={() => go({ do: "clip", shot, clip: i + 1 })}><img src={x.thumb} alt="" /><b>{i + 1}</b></button>)}</div>
            </div> : null}
          </li>
        );
      })}
    </ol>
  );
}
const Tool = ({ label, off, onClick, children }: { label: string; off?: boolean; onClick: () => void; children: ReactNode }) => <button type="button" className="btn btn-quiet" disabled={off} onClick={onClick}><span aria-hidden="true">{children}</span>{label}</button>;
