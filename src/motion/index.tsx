import { useEffect, useRef, useState, type CSSProperties, type ElementType, type PointerEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";

// Ready movements (MOTION.md says when to use which). They take their speed and curve from the style, and stay still for
// people who ask for less motion.
export const lessMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const step = (i: number) => ({ "--i": i }) as CSSProperties;

// Arrives when it is scrolled to. Already on screen when the page opens? Then it just stays.
export function Reveal({ children, how = "rise", i = 0, as: Tag = "div", className, id }: { children: ReactNode; how?: "rise" | "wipe" | "grow"; i?: number; as?: ElementType; className?: string; id?: string }) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current!;
    if (lessMotion() || !("IntersectionObserver" in window) || el.getBoundingClientRect().top < innerHeight) return;
    el.dataset.reveal = "wait";
    const eye = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return;
      el.dataset.reveal = "in";
      eye.disconnect();
    }, { rootMargin: "0px 0px -10% 0px" });
    eye.observe(el);
    return () => (eye.disconnect(), void (el.dataset.reveal = "in"));
  }, []);
  return <Tag ref={ref} id={id} className={className} data-reveal="in" data-how={how} style={step(i)}>{children}</Tag>;
}

// Counts up to a number, and moves to the next one when it changes. Screen readers get only the real number.
export function CountUp({ to, format = String, ms = 700 }: { to: number; format?: (n: number) => string; ms?: number }) {
  const [now, setNow] = useState(to);
  const from = useRef<number | null>(null);
  useEffect(() => {
    const start = from.current ?? 0;
    from.current = to;
    if (lessMotion()) return setNow(to);
    let frame = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / ms));
      setNow(k === 1 ? to : Math.round(start + (to - start) * (1 - (1 - k) ** 3)));
      if (k < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, ms]);
  return <><span aria-hidden="true">{format(now)}</span><span className="visually-hidden">{format(to)}</span></>;
}

// A row that keeps sliding by. The second copy is only there to fill the gap, so it is hidden from screen readers.
export function Marquee({ children, seconds = 30 }: { children: ReactNode; seconds?: number }) {
  return (
    <div className="marquee" style={{ "--marquee": `${seconds}s` } as CSSProperties}>
      <div className="marquee-track"><div>{children}</div><div aria-hidden="true" inert>{children}</div></div>
    </div>
  );
}

// Leans towards the pointer. Fingers don't hover, so phones just see the card.
export function Tilt({ children, className = "", most = 7 }: { children: ReactNode; className?: string; most?: number }) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    if (e.pointerType !== "mouse" || lessMotion()) return;
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.transform = `perspective(800px) rotateX(${((e.clientY - r.top) / r.height - 0.5) * -most}deg) rotateY(${((e.clientX - r.left) / r.width - 0.5) * most}deg)`;
  };
  return <div className={`tilt ${className}`} onPointerMove={move} onPointerLeave={(e) => (e.currentTarget.style.transform = "")}>{children}</div>;
}

export function DrawTick({ size = 64 }: { size?: number }) {
  return (
    <svg className="draw-tick" width={size} height={size} viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="30" fill="var(--accent)" />
      <path d="m19 33 9 9 17-19" pathLength={1} fill="none" stroke="var(--on-accent)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export const Skeleton = ({ w = "100%", h = 16 }: { w?: number | string; h?: number }) => <span className="skeleton" style={{ width: w, height: h }} aria-hidden="true" />;

// A burst of paper in the style's colours, from the middle of an element. For real wins only.
export function burst(from: Element | null, many = 22) {
  if (!from || lessMotion()) return;
  const r = from.getBoundingClientRect();
  for (let n = 0; n < many; n++) {
    const bit = document.createElement("i");
    bit.className = "burst";
    Object.assign(bit.style, { left: `${r.left + r.width / 2}px`, top: `${r.top + r.height / 2}px`, background: `var(--${["primary", "accent", "sage"][n % 3]})`, borderRadius: n % 2 ? "50%" : "2px" });
    document.body.append(bit);
    const a = (n / many) * Math.PI * 2, far = 70 + Math.random() * 90;
    const [x, y] = [Math.cos(a) * far, Math.sin(a) * far];
    bit.animate([{ transform: "none", opacity: 1 }, { transform: `translate(${x}px, ${y - 40}px) rotate(200deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${x * 1.2}px, ${y + 80}px) rotate(420deg)`, opacity: 0 }], { duration: 900, easing: "cubic-bezier(.1,.7,.4,1)" }).finished.then(() => bit.remove(), () => bit.remove());
  }
}

// Fades from one screen to the next where the browser can; elsewhere it simply changes.
export function changeScreen(change: () => void) {
  if (lessMotion() || !document.startViewTransition) return change();
  document.startViewTransition(() => flushSync(change));
}
