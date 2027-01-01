import { clock } from "#src/edit/change.ts";
import { captionLines, type Line, type Word } from "#src/edit/words.ts";

// What was heard, line by line, to put right by hand: the small AI mishears names, and real speech more than clear speech.
export function Captions({ words, onLine }: { words: Word[]; onLine: (line: Line, text: string) => void }) {
  return (
    <details className="ae-more"><summary>Correct the captions</summary>
      <ul className="ae-lines">
        {captionLines(words).map((l) => { const text = l.words.map((w) => w.text).join(" "); return (
          <li key={`${l.at} ${text}`}><label><span>{clock(l.at)}</span><input className="input" type="text" defaultValue={text} maxLength={80} aria-label={`Caption at ${clock(l.at)}`} onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }} onBlur={(e) => { if (e.currentTarget.value.trim() !== text) onLine(l, e.currentTarget.value); }} /></label></li>
        ); })}
      </ul>
      <p className="muted">Empty a line to take it out.</p>
    </details>
  );
}
