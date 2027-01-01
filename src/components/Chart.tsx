import { useState, type KeyboardEvent } from "react";
import { ticks } from "../lib/chart.ts";

// One line over time. Point at it, or use the arrow keys, to read a value. Every number is in the table under it too.
export type Point = { name: string; value: number };
export function LineChart({ label, points, format = String, names = 5 }: { label: string; points: readonly Point[]; format?: (n: number) => string; names?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const side = ticks(Math.max(0, ...points.map((p) => p.value)), Math.min(0, ...points.map((p) => p.value)));
  const low = side[0], all = side[side.length - 1] - low || 1, last = Math.max(1, points.length - 1);
  const x = (i: number) => (i / last) * 100, y = (v: number) => 100 - ((v - low) / all) * 100;
  const line = points.map((p, i) => `${i ? "L" : "M"}${x(i)} ${y(p.value)}`).join("");
  const shown = Array.from({ length: Math.min(names, points.length) }, (_, i, a = Math.min(names, points.length) - 1) => Math.round((i / Math.max(1, a)) * last));
  const key = (e: KeyboardEvent) => {
    const to = { ArrowLeft: (at ?? points.length) - 1, ArrowRight: (at ?? -1) + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    setAt(Math.max(0, Math.min(points.length - 1, to)));
  };
  const p = at === null ? null : points[at];
  return (
    <figure className="chart">
      <div className="chart-box">
        <div className="chart-side" aria-hidden="true">{side.map((t) => <span key={t} style={{ top: `${y(t)}%` }}>{format(t)}</span>)}</div>
        <div className="chart-plot" role="slider" tabIndex={0} aria-label={`${label}. Arrow keys read each value.`} aria-valuemin={0} aria-valuemax={points.length - 1} aria-valuenow={at ?? points.length - 1} aria-valuetext={((q) => (q ? `${q.name}: ${format(q.value)}` : "Nothing yet"))(points[at ?? points.length - 1])}
          onKeyDown={key} onBlur={() => setAt(null)} onPointerLeave={() => setAt(null)} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setAt(Math.max(0, Math.min(points.length - 1, Math.round(((e.clientX - r.left) / r.width) * last)))); }}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
            {side.map((t) => <path key={t} className={t ? "chart-grid" : "chart-zero"} d={`M0 ${y(t)}H100`} />)}
            {points.length > 1 ? <><path className="chart-area" d={`${line}L100 ${y(0)}L0 ${y(0)}Z`} /><path className="chart-line" d={line} /></> : null}
          </svg>
          {p ? <><i className="chart-at" style={{ left: `${x(at!)}%` }} /><b className="chart-dot" style={{ left: `${x(at!)}%`, top: `${y(p.value)}%` }} /><span className={`chart-tip${x(at!) > 50 ? " is-left" : ""}`} style={{ left: `${x(at!)}%` }}><strong>{format(p.value)}</strong>{p.name}</span></> : null}
        </div>
        <div className="chart-names" aria-hidden="true">{[...new Set(shown)].map((i) => <span key={i} style={{ left: `${x(i)}%` }}>{points[i].name}</span>)}</div>
      </div>
      <Numbers label={label} points={points} format={format} />
    </figure>
  );
}
// Which is the most: long names fit, and each bar carries its own number.
export function RankBars({ label, points, format = String }: { label: string; points: readonly Point[]; format?: (n: number) => string }) {
  const most = Math.max(1, ...points.map((p) => p.value));
  return <ul className="ranks" aria-label={label}>{points.map((p) => <li key={p.name}><span>{p.name}</span><strong>{format(p.value)}</strong><i aria-hidden="true"><b style={{ width: `${Math.max(0, p.value / most) * 100}%` }} /></i></li>)}</ul>;
}
const Numbers = ({ label, points, format }: { label: string; points: readonly Point[]; format: (n: number) => string }) => (
  <details className="chart-table"><summary>Show the numbers</summary><div tabIndex={0} role="region" aria-label={`${label}, as a table`}><table><tbody>{points.map((p) => <tr key={p.name}><th scope="row">{p.name}</th><td>{format(p.value)}</td></tr>)}</tbody></table></div></details>
);
