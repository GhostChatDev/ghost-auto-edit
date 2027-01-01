import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Pause, Play, Volume2, VolumeX } from "lucide-react";
import { Button } from "#src/components/index.ts";
import { APP } from "#src/app.config.ts";
import { burst } from "#src/motion/index.tsx";
import { chime, lose, setSound, soundOn } from "./sound.ts";

// The game kit: a steady clock, one set of controls for keys, fingers and gamepads, a best score, pause and sound.
// A game gives its rules as plain functions (start, step) and a drawing; see src/templates/runner.
export type Input = { left: boolean; right: boolean; go: boolean; hit: boolean; at: number | null }; // go: held; hit: just pressed; at: finger or mouse, in board units
export type Colours = Record<"bg" | "ink" | "primary" | "accent" | "sage" | "surface" | "muted" | "accent-soft", string>;
export type Rules<S> = { w: number; h: number; start: () => S; step: (s: S, i: Input, dt: number) => S; score: (s: S) => number; over: (s: S) => boolean; draw: (g: CanvasRenderingContext2D, s: S, c: Colours) => void };
export const STEP = 1 / 60;

const NAMES = ["bg", "ink", "primary", "accent", "sage", "surface", "muted", "accent-soft"] as const;
const colours = () => { const css = getComputedStyle(document.documentElement); return Object.fromEntries(NAMES.map((n) => [n, css.getPropertyValue(`--${n}`).trim()])) as Colours; };

export function useBest(id: string) {
  const [best, setBest] = useState(() => { try { return Number(localStorage.getItem(`best:${id}`)) || 0; } catch { return 0; } });
  const keep = useCallback((n: number) => {
    if (n <= best) return false;
    setBest(n);
    try { localStorage.setItem(`best:${id}`, String(n)); } catch { /* for this visit only */ }
    return true;
  }, [best, id]);
  return [best, keep] as const;
}

// The frame around every game: name, score, best, sound and pause.
export function GameFrame({ name, score, best, paused, onPause, shape = 0.75, children, pad }: { name: string; score: number; best: number; paused?: boolean; onPause?: () => void; shape?: number; children: ReactNode; pad?: ReactNode }) {
  const [sound, setS] = useState(soundOn);
  return (
    <main className="game">
      <header className="game-bar">
        <h1 className="wordmark">{name}</h1>
        <p className="game-num"><small>Score</small><strong>{score}</strong></p><p className="game-num"><small>Best</small><strong>{Math.max(best, score)}</strong></p>
        <Button kind="ghost" icon aria-label={sound ? "Turn sound off" : "Turn sound on"} onClick={() => (setSound(!sound), setS(!sound))}>{sound ? <Volume2 size={20} aria-hidden="true" /> : <VolumeX size={20} aria-hidden="true" />}</Button>
        {onPause ? <Button kind="ghost" icon aria-label={paused ? "Carry on" : "Pause"} onClick={onPause}>{paused ? <Play size={20} aria-hidden="true" /> : <Pause size={20} aria-hidden="true" />}</Button> : null}
      </header>
      <div className="game-stage"><div className="game-board" style={{ "--shape": shape } as React.CSSProperties}>{children}</div></div>
      {pad}
      {APP.showKit ? <p style={{ textAlign: "center", padding: 8 }}><a href="#/kit" style={{ color: "var(--ink)", display: "inline-block", padding: 10 }}>Open the kit</a></p> : null}
    </main>
  );
}

export const GameCard = ({ title, text, button, onGo }: { title: string; text: string; button: string; onGo: () => void }) => <div className="game-over" role="status"><h2>{title}</h2><p>{text}</p><Button kind="primary" onClick={onGo}>{button}</Button></div>;

// A game drawn on a canvas. The rules always move in equal steps, so it plays the same on a slow phone and a fast screen.
export function CanvasGame<S>({ id, name, how, rules, pad }: { id: string; name: string; how: string; rules: Rules<S>; pad: { left?: string; right?: string; go?: string } }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const game = useRef<S>(rules.start());
  const input = useRef<Input>({ left: false, right: false, go: false, hit: false, at: null });
  const [mode, setMode] = useState<"ready" | "play" | "pause" | "over">("ready");
  const [score, setScore] = useState(0);
  const [record, setRecord] = useState(false);
  const [best, keep] = useBest(id);

  const begin = useCallback(() => { game.current = rules.start(); input.current = { left: false, right: false, go: false, hit: false, at: null }; setScore(0); setMode("play"); }, [rules]);
  const press = useCallback((k: "left" | "right" | "go", down: boolean) => { const i = input.current; if (k === "go" && down && !i.go) i.hit = true; i[k] = down; }, []);

  // Drawing: once whenever the mode changes, and on every frame while playing.
  useEffect(() => {
    const el = canvas.current!, g = el.getContext("2d")!;
    let c = colours();
    const paint = () => {
      const scale = Math.min(3, devicePixelRatio || 1) * (el.clientWidth / rules.w || 1);
      const [w, h] = [Math.round(rules.w * scale), Math.round(rules.h * scale)];
      if (el.width !== w || el.height !== h) (el.width = w), (el.height = h);
      g.setTransform(scale, 0, 0, scale, 0, 0);
      g.clearRect(0, 0, rules.w, rules.h);
      rules.draw(g, game.current, c);
    };
    paint();
    const again = () => requestAnimationFrame(() => (c = colours(), paint()));
    const eye = new MutationObserver(again);
    eye.observe(document.documentElement, { attributes: true });
    addEventListener("resize", again);
    let frame = 0, last = performance.now(), rest = 0;
    const loop = (t: number) => {
      rest = Math.min(0.1, rest + (t - last) / 1000); // after a long pause, carry on from here instead of jumping
      last = t;
      const p = navigator.getGamepads?.().find(Boolean);
      while (rest >= STEP) {
        const i = { ...input.current };
        if (p) { const x = p.axes[0] ?? 0; i.left ||= x < -0.4 || Boolean(p.buttons[14]?.pressed); i.right ||= x > 0.4 || Boolean(p.buttons[15]?.pressed); if (p.buttons[0]?.pressed) i.go = i.hit = true; }
        game.current = rules.step(game.current, i, STEP);
        input.current.hit = false;
        rest -= STEP;
        if (rules.over(game.current)) break;
      }
      setScore(rules.score(game.current));
      paint();
      if (rules.over(game.current)) {
        const won = keep(rules.score(game.current));
        setRecord(won);
        (won ? chime : lose)();
        if (won) burst(el);
        return setMode("over");
      }
      frame = requestAnimationFrame(loop);
    };
    if (mode === "play") frame = requestAnimationFrame(loop);
    return () => (cancelAnimationFrame(frame), eye.disconnect(), removeEventListener("resize", again));
  }, [mode, rules, keep]);

  useEffect(() => {
    const MAP: Record<string, "left" | "right" | "go"> = { ArrowLeft: "left", a: "left", ArrowRight: "right", d: "right", " ": "go", ArrowUp: "go", w: "go" };
    const key = (down: boolean) => (e: KeyboardEvent) => {
      const k = MAP[e.key];
      if ((e.key === "p" || e.key === "Escape") && down) setMode((m) => (m === "play" ? "pause" : m === "pause" ? "play" : m));
      if (!k || mode !== "play" || (e.target as Element).closest?.("button, a")) return;
      e.preventDefault();
      press(k, down);
    };
    const [on, off] = [key(true), key(false)];
    const away = () => document.hidden && setMode((m) => (m === "play" ? "pause" : m));
    addEventListener("keydown", on); addEventListener("keyup", off); document.addEventListener("visibilitychange", away);
    return () => (removeEventListener("keydown", on), removeEventListener("keyup", off), document.removeEventListener("visibilitychange", away));
  }, [mode, press]);

  const point = (e: React.PointerEvent) => { const r = canvas.current!.getBoundingClientRect(); input.current.at = ((e.clientX - r.left) / r.width) * rules.w; };
  const start = () => { begin(); canvas.current?.focus(); };
  const hold = (k: "left" | "right" | "go", text: string) => <Button key={k} onPointerDown={(e) => (e.currentTarget.setPointerCapture(e.pointerId), press(k, true))} onPointerUp={() => press(k, false)} onPointerCancel={() => press(k, false)} onKeyDown={(e) => (e.key === " " || e.key === "Enter") && press(k, true)} onKeyUp={() => press(k, false)}>{text}</Button>;
  return (
    <GameFrame name={name} score={score} best={best} shape={rules.w / rules.h} paused={mode === "pause"} onPause={mode === "play" || mode === "pause" ? () => setMode(mode === "play" ? "pause" : "play") : undefined}
      pad={<div className="pad">{(["left", "right", "go"] as const).map((k) => (pad[k] ? hold(k, pad[k]!) : null))}</div>}>
      <canvas ref={canvas} tabIndex={0} role="img" style={{ aspectRatio: `${rules.w} / ${rules.h}` }} aria-label={`${name}. ${how}`} onPointerDown={(e) => (point(e), press("go", true))} onPointerMove={point} onPointerUp={() => press("go", false)} onPointerLeave={() => press("go", false)} />
      {mode === "ready" ? <GameCard title={name} text={how} button="Play" onGo={start} /> : mode === "pause" ? <GameCard title="Paused" text="Take your time." button="Carry on" onGo={() => setMode("play")} /> : mode === "over" ? <GameCard title={record ? "A new best!" : "Game over"} text={`You scored ${score}.`} button="Play again" onGo={start} /> : null}
    </GameFrame>
  );
}
// A rounded box, the shape most things in these games are made of.
export const box = (g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); };
export const ball = (g: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => { g.fillStyle = fill; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); };
