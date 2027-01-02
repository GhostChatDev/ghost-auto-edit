// "Tell me when it's done": three soft notes and a short shake. The sound is opened while the finger is still on the button, as phones ask for.
export function readyBell(): { ring: () => void; close: () => void } {
  let c: AudioContext | null = null;
  try { c = new AudioContext(); void c.resume(); } catch { /* then only the shake */ }
  return {
    ring() {
      try { navigator.vibrate?.([120, 80, 120]); } catch { /* not here */ }
      if (!c) return;
      const at = c.currentTime + 0.05;
      [659.3, 784, 1046.5].forEach((hz, i) => { const o = c!.createOscillator(), g = c!.createGain(), t = at + i * 0.16; o.frequency.value = hz; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.02); g.gain.exponentialRampToValueAtTime(0.001, t + 0.5); o.connect(g).connect(c!.destination); o.start(t); o.stop(t + 0.55); });
      setTimeout(() => void c!.close().catch(() => {}), 1_500); c = null;
    },
    close() { void c?.close().catch(() => {}); c = null; },
  };
}
