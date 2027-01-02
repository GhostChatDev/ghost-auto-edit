import { useState, type ReactNode } from "react";
import { ImagePlus, Undo2, X } from "lucide-react";
import { Button } from "#src/components/Button.tsx";
import { Choice, Field, Switch } from "#src/components/parts.tsx";
import { Sheet } from "#src/components/Sheet.tsx";
import type { MarkPlace } from "#src/edit/mark.ts";
import { currentTheme, setTheme, type Theme } from "#src/lib/theme.ts";
import { logoOf } from "./mark.ts";
import type { Kept } from "./settings.ts";

const PLACES: [MarkPlace, string][] = [["top left", "Top left"], ["top right", "Top right"], ["bottom left", "Bottom left"], ["bottom right", "Bottom right"]];
const Group = ({ title, now, open, children }: { title: string; now: string; open?: boolean; children: ReactNode }) => <details className="ae-more ae-group" open={open}><summary><span>{title}</span><b>{now}</b></summary><div className="ae-setup">{children}</div></details>;

// Settings hold for every film. What is only for one film stands in the step Style.
export function Settings({ kept, set, hears, saved, onForget, onClose }: { kept: Kept; set: (k: Partial<Kept>) => void; hears: boolean; saved: boolean; onForget: () => void; onClose: () => void }) {
  const [theme, paint] = useState<Theme>(currentTheme), [wrong, setWrong] = useState(""), [sure, setSure] = useState(false);
  const logo = async (f: File) => { try { set({ logo: await logoOf(f) }); setWrong(""); } catch { setWrong("This picture can't be opened. A PNG or JPG works."); } };
  return (
    <Sheet title="Settings" onClose={onClose} actions={<Button kind="primary" onClick={onClose}>Done</Button>}>
      <div className="ae-groups">
        <Group open title="Your name in every film" now={kept.mark.trim() || (kept.logo ? "Logo" : kept.end.trim() || "None")}>
          <Field label="Words at the end of every film" hint="Your shop, your name or your page. You can still change them in each film." maxLength={60} placeholder="ana-bakes.com" value={kept.end} onChange={(e) => set({ end: e.target.value })} />
          <Field label="Name in the corner" hint="Small, through the whole film." maxLength={30} placeholder="@anabakes" value={kept.mark} onChange={(e) => set({ mark: e.target.value })} />
          <div className="ae-part"><span>Logo in the corner</span>
            {kept.logo ? <div className="ae-song"><img className="ae-logo" src={kept.logo} alt="Your logo" /><button type="button" aria-label="Take out the logo" onClick={() => set({ logo: "" })}><X size={18} aria-hidden="true" /></button></div>
              : <label className="btn btn-quiet ae-pick"><ImagePlus size={18} aria-hidden="true" /> Pick a picture<input type="file" accept="image/*" onChange={(e) => { const got = e.target.files?.[0]; e.target.value = ""; if (got) void logo(got); }} /></label>}
            {wrong ? <p className="ae-wrong" role="alert">{wrong}</p> : null}</div>
          {kept.mark.trim() || kept.logo ? <Field as="select" label="Which corner" value={kept.markAt} onChange={(e) => set({ markAt: e.target.value as MarkPlace })}>{PLACES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Field> : null}
        </Group>
        <Group title="Picture" now={`${kept.quick ? "Quick" : "Best"}, ${kept.fps}`}>
          <div className="ae-part"><span aria-hidden="true">Sharpness</span><Choice label="Picture" options={[["best", "Best"], ["quick", "Quick"]] as const} value={kept.quick ? "quick" : "best"} onChange={(v) => set({ quick: v === "quick" })} />
            <p className="muted">{kept.quick ? "720p: made faster, a smaller file." : "1080p: the sharpest. Choose Quick if your phone is slow."}</p></div>
          <div className="ae-part"><span aria-hidden="true">Pictures a second</span><Choice label="Pictures a second" options={[["24", "24"], ["30", "30"], ["60", "60"]] as const} value={`${kept.fps}` as "24" | "30" | "60"} onChange={(v) => set({ fps: Number(v) as Kept["fps"] })} />
            <p className="muted">{kept.fps === 24 ? "Like in the cinema." : kept.fps === 30 ? "Right for most films." : "The smoothest, but it takes about twice as long."} It counts from the next film or version.</p></div>
        </Group>
        <Group title="How a new film starts" now={kept.remember ? "My last style" : "Fresh"}>
          <div><Switch label="Start with my last style" on={kept.remember} onChange={(remember) => set({ remember })} /><p className="muted">A new film starts with the style, shape, length and sound of the one before.</p></div>
          <div><Switch label="Captions on from the start" on={kept.captions} onChange={(captions) => set({ captions })} /><p className="muted">{hears ? "What is said stands on the picture." : "Here they need a voice-over: this page can't listen to your clips."}</p></div>
          <div><Switch label="Tell me when it's done" on={kept.ring} onChange={(ring) => set({ ring })} /><p className="muted">Three soft notes, and a short shake where the phone can.</p></div>
        </Group>
        <Group title="Saving and sharing" now={kept.file.trim() || "auto-edit"}>
          <Field label="Name of the saved file" hint="A number comes after it." maxLength={40} placeholder="auto-edit" value={kept.file} onChange={(e) => set({ file: e.target.value })} />
          <Field as="textarea" label="Words for every post" hint="Your hashtags or your link. They wait in Share." rows={2} maxLength={300} placeholder="#homemade #bakery" value={kept.post} onChange={(e) => set({ post: e.target.value })} />
        </Group>
        <Group title="This app" now={theme === "dark" ? "Dark" : "Light"}>
          <div className="ae-part"><span aria-hidden="true">Screen</span><Choice<Theme> label="Screen" options={[["dark", "Dark"], ["light", "Light"]]} value={theme} onChange={(t) => { setTheme(t); paint(t); }} /></div>
          <div className="ae-part"><span>Everything as it was at first</span>{sure ? <div className="do"><Button onClick={() => setSure(false)}>Keep them</Button><Button kind="danger" onClick={() => { onForget(); setSure(false); }}>Forget them</Button></div> : <div className="do"><Button onClick={() => setSure(true)}><Undo2 size={18} aria-hidden="true" /> Forget my settings</Button></div>}</div>
          <ol className="ae-how"><li><strong>Clips.</strong> Pick photos and videos. They stay on this device.</li><li><strong>Style.</strong> Choose how it looks, or leave it as it is.</li><li><strong>Film.</strong> Watch it, change what you like, save or share it.</li></ol>
        </Group>
      </div>
      {saved ? null : <p className="ae-wrong">This page can't keep your settings. They hold until you close it.</p>}
    </Sheet>
  );
}
