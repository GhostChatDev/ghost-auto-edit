// Small sounds made by the browser itself, so there are no sound files to load or license. Quiet, short, and off when
// the person turns sound off.
let ctx: AudioContext | null = null;
const KEY = "game:sound";
export const soundOn = () => { try { return localStorage.getItem(KEY) !== "off"; } catch { return true; } };
export const setSound = (on: boolean) => { try { localStorage.setItem(KEY, on ? "on" : "off"); } catch { /* for this visit only */ } };

export function note(hz: number, ms = 90, type: OscillatorType = "triangle", wait = 0) {
  if (!soundOn()) return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    const t = ctx.currentTime + wait / 1000, o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type;
    o.frequency.value = hz;
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + ms / 1000);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + ms / 1000);
  } catch {
    /* no sound here: the game still plays */
  }
}
export const chime = () => [523, 659, 784].forEach((hz, n) => note(hz, 220, "sine", n * 110));
export const lose = () => [330, 247, 165].forEach((hz, n) => note(hz, 180, "triangle", n * 120));
