import { useEffect, useRef, useState } from "react";
import { ChartColumn, Pause, Play, RotateCcw, Timer as TimerIcon } from "lucide-react";
import { AppShell, Bars, Button, Choice, EmptyState, Field, Ring, Row, useToast } from "#src/components/index.ts";
import { show, today, weekOf } from "#src/lib/dates.ts";
import { newId } from "#src/lib/stored.ts";
import { useSaved } from "#src/online/account.ts";
import { chime } from "#src/game/sound.ts";
import { burst } from "#src/motion/index.tsx";
import * as F from "./logic.ts";

// One thing at a time, for a set time, and a quiet record of the week.
const NAME = "Ghost Auto Edit";
const SCREENS = [{ id: "timer", name: "Timer", icon: TimerIcon }, { id: "week", name: "This week", icon: ChartColumn }] as const;

export default function Focus() {
  const { value: xs, set, saved } = useSaved("focus:v1", F.revive);
  const [at, go] = useState<(typeof SCREENS)[number]["id"]>("timer");
  const [t, setT] = useState<F.Timer>({ kind: "ready", minutes: 25 });
  const [what, setWhat] = useState("");
  const [now, setNow] = useState(Date.now);
  const ring = useRef<HTMLDivElement>(null);
  const { say, toast } = useToast();
  useEffect(() => {
    if (t.kind !== "running") return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [t.kind]);
  useEffect(() => {
    if (!F.finished(t, now)) return;
    set([...xs, { id: newId(), what: what.trim() || "Focus", minutes: t.minutes, day: today() }]);
    setT({ kind: "ready", minutes: t.minutes });
    chime();
    burst(ring.current);
    say(`${t.minutes} minutes done. Stand up for a bit.`);
  }, [now, t, xs, what, set, say]);
  const left = F.left(t, now);
  const play = () => { const n = Date.now(); setNow(n); setT(F.start(t, n)); };
  const day = today();
  return (
    <AppShell name={NAME} screens={SCREENS} at={at} onGo={go} saved={saved} data={xs} onDelete={() => set([])}>
      {at === "timer" ? (
        <>
          <h1 className="visually-hidden">Timer</h1>
          <Field label="What are you working on?" maxLength={60} placeholder="Chapter two" value={what} onChange={(e) => setWhat(e.target.value)} />
          <div ref={ring}><Ring part={left / (t.minutes * 60_000)} size={280}><span className="time" role="timer">{F.clock(left)}</span><span className="muted">{t.kind === "paused" ? "Paused" : `${F.spell(F.minutesOn(xs, day))} today`}</span></Ring></div>
          <div className="do" style={{ justifyContent: "center" }}>
            {t.kind === "running" ? <Button onClick={() => setT(F.pause(t, Date.now()))}><Pause size={18} aria-hidden="true" /> Pause</Button> : <Button kind="primary" onClick={play}><Play size={18} aria-hidden="true" /> {t.kind === "paused" ? "Carry on" : "Start"}</Button>}
            {t.kind !== "ready" ? <Button kind="ghost" onClick={() => setT({ kind: "ready", minutes: t.minutes })}><RotateCcw size={18} aria-hidden="true" /> Start over</Button> : <Choice label="Minutes" options={[["10", "10"], ["25", "25"], ["50", "50"]] as const} value={String(t.minutes) as "25"} onChange={(m) => setT({ kind: "ready", minutes: Number(m) })} />}
          </div>
        </>
      ) : (
        <><h1>This week</h1>{xs.length ? <><section className="card box-pad"><Bars label="Minutes each day" bars={weekOf(day).map((d) => ({ name: show(d, { weekday: "short" }), value: F.minutesOn(xs, d) }))} /></section><ul className="rows">{[...xs].reverse().slice(0, 12).map((x) => <Row key={x.id} title={x.what} note={show(x.day)} end={<span>{F.spell(x.minutes)}</span>} />)}</ul></> : <EmptyState title="No sessions yet" text="Finish one and it shows up here, day by day." action={<Button kind="primary" onClick={() => go("timer")}>Go to the timer</Button>} />}</>
      )}
      {toast}
    </AppShell>
  );
}
