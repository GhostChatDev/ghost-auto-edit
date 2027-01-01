import { useState, type ReactNode } from "react";
import { RotateCcw } from "lucide-react";
import { Button } from "../components/Button.tsx";
import { burst, changeScreen, CountUp, DrawTick, lessMotion, Marquee, Skeleton, step, Tilt } from "../motion/index.tsx";

// Every movement in the kit, playable, with the code to use it.
export function Motion({ onCopy }: { onCopy: (text: string, what: string) => void }) {
  const [n, setN] = useState<Record<string, number>>({});
  const play = (k: string) => setN({ ...n, [k]: (n[k] ?? 0) + 1 });
  const one = (id: string, name: string, when: string, code: string, show: ReactNode, again = true) => (
    <li className="card motion"><div className="motion-show" key={n[id] ?? 0}>{show}</div><h2>{name}</h2><p>{when}</p><div className="do">{again ? <Button onClick={() => play(id)} aria-label={`Play ${name}`}><RotateCcw size={16} aria-hidden="true" /> Play</Button> : null}<Button kind="ghost" onClick={() => onCopy(code, name)} aria-label={`Copy code: ${name}`}>Copy code</Button></div></li>
  );
  const bar = (w: number, i: number) => <span key={i} className="enter motion-bar" style={{ ...step(i), width: `${w}%` }} />;
  return (
    <>
      <div className="kit-intro"><div>
        <h1>Movement</h1>
        <p className="muted">Each style has its own: calm, snappy, bouncy or still. Try a style, then come back and play these again. {lessMotion() ? "Your device asks for less motion, so these stay still." : "They stay still for people who ask their device for less motion."}</p>
      </div></div>
      <ul className="motion-grid">
        {one("enter", "Arrive", "The first things on a screen, one after another.", '<div className="enter" style={step(1)}>...</div>', <>{[80, 60, 70].map(bar)}</>)}
        {one("reveal", "Reveal", "A picture or a section, when it is scrolled to. Not on every block.", '<Reveal how="wipe"><Art name="hills" /></Reveal>', <span className="motion-wipe" />)}
        {one("pop", "Pop", "A tick, a badge, a new tile.", '<span className="pop">...</span>', <span className="pop"><DrawTick size={72} /></span>)}
        {one("count", "Count up", "A number that matters, once.", "<CountUp to={1280} />", <strong className="motion-num"><CountUp to={1280} /></strong>)}
        {one("burst", "Burst", "A real win: a new best, everything done.", "burst(event.currentTarget)", <Button kind="primary" onClick={(e) => burst(e.currentTarget)}>Finish</Button>, false)}
        {one("shake", "Shake", "A wrong answer. Say what is wrong in words, too.", '<p className="shake">...</p>', <span className="shake motion-chip">Not quite</span>)}
        {one("tilt", "Lean", "One special card, for a mouse only.", "<Tilt>...</Tilt>", <Tilt><span className="card motion-card">Hover me</span></Tilt>, false)}
        {one("row", "Moving row", "Names on a poster. It stops under the pointer.", "<Marquee>...</Marquee>", <Marquee seconds={16}>{["Friday", "Saturday", "Sunday", "Doors at seven"].map((x) => <strong key={x}>{x}</strong>)}</Marquee>, false)}
        {one("load", "Loading", "The shape of what is coming, instead of a spinner.", '<Skeleton w="60%" />', <span className="motion-load"><Skeleton w="70%" h={20} /><Skeleton /><Skeleton w="85%" /></span>, false)}
        {one("screen", "Change screen", "From a list to one thing, and back.", "changeScreen(() => setOpen(id))", <Button onClick={() => changeScreen(() => play("side"))}>{(n.side ?? 0) % 2 ? "Screen two" : "Screen one"}</Button>, false)}
      </ul>
    </>
  );
}
