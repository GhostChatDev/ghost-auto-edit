import { Music, X } from "lucide-react";
import { Choice, Field, Switch } from "#src/components/parts.tsx";
import { lookOf, LOOK_IDS, LOOKS as LOOKS_BY, type LookId } from "#src/edit/looks.ts";
import { JOIN_IDS, JOINS, LENGTHS, STYLE_IDS, STYLES } from "#src/edit/styles.ts";
import { Cards } from "./Cards.tsx";
import { HOW_IDS, HOWS, PLACES, type How, type Place } from "#src/edit/two.ts";
import type { Speaker, Wants } from "#src/edit/wants.ts";

// Everything a film can be told by hand. The prompt box sets the same things, so what it did can be seen here.
const SHAPES = [["upright", "Upright"], ["square", "Square"], ["wide", "Wide"]] as const;
const SOUNDS = [["music", "Music"], ["both", "Music and clips"], ["clips", "Only clips"]] as const;
const WHO = [["her", "Woman"], ["him", "Man"], ["robot", "Robot"]] as const;
const SPEEDS = [["", "As filmed"], ["slow", "Slow motion"], ["ramp", "Speed ramps"]] as const;
const LOUD = [["-1", "Quieter"], ["0", "Normal"], ["1", "Louder"]] as const;
type Num = "pace" | "light" | "warm" | "colour";
const LOOKS: { key: Num; label: string; options: [number, string][] }[] = [
  { key: "pace", label: "Cuts", options: [[-1, "Slower"], [0, "As the style"], [1, "Faster"]] },
  { key: "light", label: "Light", options: [[-0.6, "Darker"], [0, "As it is"], [0.6, "Brighter"]] },
  { key: "warm", label: "Warmth", options: [[-0.7, "Cooler"], [0, "As it is"], [0.7, "Warmer"]] },
  { key: "colour", label: "Colour", options: [[-1, "Black and white"], [-0.45, "Less"], [0, "As it is"], [0.7, "More"]] },
];

export type Song = { name: string; longer: boolean; opening: boolean; wrong: string; pick: (f: File) => void; drop: () => void };
export function Setup({ wants, set, hears, song, clips }: { clips: number; wants: Wants; set: (w: Partial<Wants>) => void; hears: boolean; song: Song }) {
  const talk = wants.style === "talk", sound = talk && wants.sound === "music" ? "both" : wants.sound;
  return (
    <div className="ae-setup">
      <div className="ae-styles" role="group" aria-label="Style">
        {STYLE_IDS.map((id) => <button key={id} type="button" aria-pressed={wants.style === id} onClick={() => set({ style: id })}><strong style={{ fontFamily: STYLES[id].words.font, fontWeight: STYLES[id].words.weight }}>{STYLES[id].name}</strong><small>{STYLES[id].says}</small></button>)}
      </div>
      <Part label="Shape"><Choice label="Shape" options={SHAPES} value={wants.shape} onChange={(shape) => set({ shape })} /></Part>
      <Part label="Longest"><Choice label="Longest" options={LENGTHS.map((l) => [String(l), `${l} s`] as const)} value={String(wants.seconds)} onChange={(l) => set({ seconds: Number(l) })} /></Part>
      <Field label="Words at the start" maxLength={60} placeholder="A day by the sea" value={wants.words} onChange={(e) => set({ words: e.target.value })} />
      <Field label="Words at the end" maxLength={60} placeholder="Order now" value={wants.end} onChange={(e) => set({ end: e.target.value })} />
      <div className="ae-groups">
        <Group title="Look of the words" now={lookName(wants.look)}>
          <div className="ae-looks" role="group" aria-label="Look of the words">{LOOK_IDS.map((id) => { const k = lookOf(wants.style, id); return <button key={id} type="button" aria-pressed={wants.look === id} title={id === "style" ? "As the style has it" : k.says} style={{ background: k.panel, color: k.ink, fontFamily: k.font, fontWeight: k.weight }} onClick={() => set({ look: id })}><i aria-hidden="true" style={{ background: k.accent }} />{lookName(id)}</button>; })}</div>
        </Group>
        <Group title="Moving cards" now={wants.cards.length ? String(wants.cards.length) : "None"}>
          <Cards cards={wants.cards} set={(cards) => set({ cards })} />
          <Switch label="Confetti at the end" on={wants.confetti} onChange={(confetti) => set({ confetti })} />
        </Group>
        <Group title="Voice-over and captions" now={[wants.say.trim() ? "Voice" : "", wants.captions ? "captions" : ""].filter(Boolean).join(" and ").replace(/^c/, "C") || "Off"}>
          <Field as="textarea" rows={2} label="Voice-over" hint="Type it and the app says it. The voice is made by math, so it sounds a little like a computer." maxLength={400} placeholder="Look what just came in." value={wants.say} onChange={(e) => set({ say: e.target.value })} />
          {wants.say.trim() ? <Part label="Who speaks"><Choice<Speaker> label="Who speaks" options={WHO} value={wants.speaker} onChange={(speaker) => set({ speaker })} /></Part> : null}
          <Switch label="Captions" on={wants.captions} onChange={(captions) => set({ captions })} />
          {wants.captions && !hears ? <p className="muted">Here captions show the words of your voice-over. Words spoken in the clips can't be read on this device yet.</p> : null}
        </Group>
        <Group title="Music and sound" now={song.name && sound !== "clips" ? "My own song" : SOUNDS.find(([v]) => v === sound)![1]}>
          <Part label="Sound"><Choice<Wants["sound"]> label="Sound" options={talk ? SOUNDS.slice(1) : SOUNDS} value={sound} onChange={(v) => set({ sound: v })} /></Part>
          {sound === "clips" ? null : <div className="ae-part"><span id="ae-song">Song</span>
            {song.name ? <div className="ae-song"><strong>{song.name}</strong><button type="button" aria-label={`Take out ${song.name}`} onClick={song.drop}><X size={18} aria-hidden="true" /></button></div>
              : <label className="btn btn-quiet ae-pick"><Music size={18} aria-hidden="true" /> {song.opening ? "Opening your song" : "Use my own song"}<input type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg,.flac" disabled={song.opening} onChange={(e) => { const got = e.target.files?.[0]; e.target.value = ""; if (got) song.pick(got); }} /></label>}
            {song.wrong ? <p className="ae-wrong" role="alert">{song.wrong}</p> : <p className="muted">{song.name ? `The app finds ${song.longer ? "the best part of its first five minutes" : "its best part"} and cuts on its beat.` : "Without one the app writes the music. Use a song you made or may use."}</p>}</div>}
          {sound === "clips" ? null : <Part label="Music"><Choice label="Music" options={LOUD} value={String(wants.loud)} onChange={(v) => set({ loud: Number(v) as Wants["loud"] })} /></Part>}
          {sound === "music" ? null : <Switch label="Take the noise out of the clips" on={wants.clean} onChange={(clean) => set({ clean })} />}
          <Switch label="Sound effects on the cuts" on={wants.effects} onChange={(effects) => set({ effects })} />
        </Group>
        {clips > 1 ? <Group title="Two clips in one picture" now={wants.pair ? HOWS[wants.pair.how] : "No"}>
          <Field as="select" label="How" value={wants.pair?.how ?? ""} onChange={(e) => set({ pair: e.target.value ? { with: 2, clip: 0, ...wants.pair, how: e.target.value as How } : null })}><option value="">One clip at a time</option>{HOW_IDS.map((h) => <option key={h} value={h}>{HOWS[h]}</option>)}</Field>
          {wants.pair ? <Field as="select" label={wants.pair.how === "behind" ? "Clip behind the person" : "Second clip"} value={wants.pair.with} onChange={(e) => set({ pair: { ...wants.pair!, with: Number(e.target.value), clip: 0 } })}>{Array.from({ length: clips }, (_, i) => <option key={i} value={i + 1}>Clip {i + 1}</option>)}</Field> : null}
          {wants.pair?.how === "corner" ? <Field as="select" label="Corner" value={wants.pair.place ?? ""} onChange={(e) => set({ pair: { ...wants.pair!, place: (e.target.value || undefined) as Place | undefined } })}><option value="">Where it fits</option>{PLACES.map((p) => <option key={p} value={p}>{p[0].toUpperCase() + p.slice(1)}</option>)}</Field> : null}
          <p className="muted">{wants.pair?.how === "behind" ? "The person must be filmed before a green or blue screen." : "The second clip is seen together with the others, not as a shot of its own."}</p>
        </Group> : null}
        <Group title="Cuts and colours" now={wants.join === "style" && !wants.inTurn && !wants.speed && !wants.steady && LOOKS.every((l) => !wants[l.key]) ? "As the style" : "Changed"}>
          <Switch label="Keep my order" on={wants.inTurn} onChange={(inTurn) => set({ inTurn })} />
          <Switch label="Steady shaky clips" on={wants.steady} onChange={(steady) => set({ steady })} />
          {talk ? null : <Part label="Speed"><Choice<Wants["speed"]> label="Speed" options={SPEEDS} value={wants.speed} onChange={(speed) => set({ speed })} /></Part>}
          <Field as="select" label="Between the shots" value={wants.join} onChange={(e) => set({ join: e.target.value as Wants["join"] })}><option value="style">As the style</option>{JOIN_IDS.map((j) => <option key={j} value={j}>{JOINS[j].name}</option>)}</Field>
          {LOOKS.map((l) => <Part key={l.key} label={l.label}><Choice label={l.label} options={l.options.map(([v, t]) => [String(v), t] as const)} value={String(wants[l.key])} onChange={(v) => set({ [l.key]: Number(v) })} /></Part>)}
        </Group>
      </div>
    </div>
  );
}
const lookName = (id: LookId) => (id === "style" ? "As the style" : LOOKS_BY[id].name);
// What is chosen stands beside the name, so nothing has to be opened to know it.
const Group = ({ title, now, children }: { title: string; now: string; children: React.ReactNode }) => <details className="ae-more ae-group"><summary><span>{title}</span><b>{now}</b></summary><div className="ae-setup">{children}</div></details>;
const Part = ({ label, children }: { label: string; children: React.ReactNode }) => <div className="ae-part"><span aria-hidden="true">{label}</span>{children}</div>;
