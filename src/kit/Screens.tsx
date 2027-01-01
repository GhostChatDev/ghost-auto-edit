import { useState, type ReactNode } from "react";
import { Art, Bell, Calendar, Finder, PhotoButton, Row, Thread, Welcome, type Line } from "../components/index.ts";
import { Button } from "../components/Button.tsx";
import { addDays, show, today } from "../lib/dates.ts";
import { find } from "../lib/find.ts";
import type { Notice } from "../lib/notices.ts";
import { TEMPLATES } from "../catalog/templates.ts";

// Whole app screens to try: everything here works, and nothing is saved.
const Part = ({ name, title, text, children }: { name: string; title: string; text: string; children: ReactNode }) => <section><div><h2>{title}</h2><p className="muted">{text} In code: <code>{name}</code></p></div>{children}</section>;

export function Screens() {
  const [step, setStep] = useState(0), [day, setDay] = useState(today());
  const [words, setWords] = useState(""), [kind, setKind] = useState("");
  const [lines, setLines] = useState<Line[]>(() => [{ id: "1", who: "Kim", mine: false, text: "Shall we eat outside?", at: Date.now() - 200_000 }, { id: "2", who: "You", mine: true, text: "Yes! I'll bring the bread.", at: Date.now() - 100_000 }]);
  const [notices, setNotices] = useState<Notice[]>(() => [{ id: "a", title: "Dentist in 30 minutes", text: "9:15, Mill Lane", at: Date.now() - 60_000 }]);
  const [photo, setPhoto] = useState("");
  const hits = find(TEMPLATES, { words, text: (t) => `${t.name} ${t.use} ${t.oneLine}`, only: { kind } });
  return (
    <>
      <div className="kit-intro"><div><h1>App screens</h1><p className="muted">Screens many apps need. Try them here; import them from <code>#src/components/index.ts</code>. Accounts have their own page.</p></div></div>
      <div className="kit-screens">
        <Part name="Welcome" title="Welcome steps" text="What the app does, the first time someone opens it.">
          <div className="kit-welcome"><Welcome key={step} onDone={() => setStep(step + 1)} steps={[{ title: "Everything in one place", text: "Say what the app is for, in one line people understand.", picture: <Art name="hills" /> }, { title: "Yours alone", text: "Say what happens with their data.", picture: <Art name="vase" /> }, { title: "Ready?", text: "One button, and they're in.", picture: <Art name="cup" /> }]} /></div></Part>
        <Part name="Finder and find()" title="Search with filters" text="Words in any order; accents and capitals don't matter.">
          <Finder what="templates" words={words} onWords={setWords} count={hits.length} filters={[{ id: "kind", label: "Kind", value: kind, options: [["", "All kinds"], ["website", "Websites"], ["app", "Apps"], ["game", "Games"]] }]} onFilter={(_, v) => setKind(v)} />
          <ul className="rows">{hits.slice(0, 4).map((t) => <Row key={t.id} title={t.name} note={t.use} />)}</ul></Part>
        <Part name="Calendar" title="Calendar" text="A day to choose, with a dot where something is planned. Arrow keys work too.">
          <Calendar value={day} onPick={setDay} marks={(d) => (d === addDays(today(), 2) || d === addDays(today(), 5) ? 1 : 0)} /><p role="status">Chosen: {show(day)}</p></Part>
        <Part name="Thread" title="Chat" text="A conversation. For people to really talk to each other, start with the chat template.">
          <Thread label="Practice conversation" lines={lines} onSend={(text) => (setLines([...lines, { id: String(lines.length + 1), who: "You", mine: true, text, at: Date.now() }]), true)} onRemove={(id) => setLines(lines.filter((l) => l.id !== id))} /></Part>
        <Part name="Bell and useNotices()" title="Notices and reminders" text="In a phone app reminders also come when the app is closed.">
          <div className="do"><Bell notices={notices} onChange={setNotices} /><Button onClick={() => setNotices([{ id: String(Date.now()), title: "Something new", text: "You pressed the button", at: Date.now() }, ...notices])}>Make a notice</Button></div></Part>
        <Part name="PhotoButton" title="Photo" text="Opens the camera or the photos on a phone. The picture is made small.">
          <PhotoButton onPhoto={setPhoto} />{photo ? <img src={photo} alt="The photo you chose" width={240} /> : null}</Part>
      </div>
    </>
  );
}
