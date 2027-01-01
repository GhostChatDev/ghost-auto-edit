import { useState } from "react";
import { Button } from "#src/components/Button.tsx";
import { Choice, Field, Switch } from "#src/components/parts.tsx";
import { Sheet } from "#src/components/Sheet.tsx";
import { currentTheme, setTheme, type Theme } from "#src/lib/theme.ts";
import type { Kept } from "./settings.ts";

// Settings hold for every film. What is only for one film stands in the step Style.
export function Settings({ kept, set, saved, onClose }: { kept: Kept; set: (k: Partial<Kept>) => void; saved: boolean; onClose: () => void }) {
  const [theme, paint] = useState<Theme>(currentTheme);
  return (
    <Sheet title="Settings" onClose={onClose} actions={<Button kind="primary" onClick={onClose}>Done</Button>}>
      <div className="ae-setup">
        <Field label="Words at the end of every film" hint="Your shop, your name or your page. You can still change them in each film." maxLength={60} placeholder="ana-bakes.com" value={kept.end} onChange={(e) => set({ end: e.target.value })} />
        <div className="ae-part"><span aria-hidden="true">Picture</span><Choice label="Picture" options={[["best", "Best"], ["quick", "Quick"]] as const} value={kept.quick ? "quick" : "best"} onChange={(v) => set({ quick: v === "quick" })} />
          <p className="muted">{kept.quick ? "720p: made faster, a smaller file." : "1080p: the sharpest. Choose Quick if your phone is slow."}</p></div>
        <div><Switch label="Start with my last style" on={kept.remember} onChange={(remember) => set({ remember })} /><p className="muted">A new film starts with the style, shape, length and sound of the one before.</p></div>
        <div className="ae-part"><span aria-hidden="true">Screen</span><Choice<Theme> label="Screen" options={[["dark", "Dark"], ["light", "Light"]]} value={theme} onChange={(t) => { setTheme(t); paint(t); }} /></div>
        <details className="ae-more"><summary>How it works</summary>
          <ol className="ae-how"><li><strong>Clips.</strong> Pick photos and videos. They stay on this device.</li><li><strong>Style.</strong> Choose how it looks, or leave it as it is.</li><li><strong>Film.</strong> Watch it, change what you like, save it.</li></ol>
        </details>
        {saved ? null : <p className="ae-wrong">This page can't keep your settings. They hold until you close it.</p>}
      </div>
    </Sheet>
  );
}
