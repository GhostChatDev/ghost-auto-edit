import { useCallback, useEffect, useState } from "react";
import { Button } from "./Button.tsx";

// A short message at the bottom, with Undo when something was removed. It goes by itself after a few seconds.
export function Toast({ text, onUndo, onDone, ms = 5000 }: { text: string; onUndo?: () => void; onDone: () => void; ms?: number }) {
  useEffect(() => {
    const t = setTimeout(onDone, ms);
    return () => clearTimeout(t);
  }, [onDone, ms]);
  return (
    <div className="toast" role="status" aria-live="polite">
      <span>{text}</span>
      {onUndo ? (
        <Button onClick={() => (onUndo(), onDone())}>Undo</Button>
      ) : null}
    </div>
  );
}

// One message at a time: say("Removed", undo) shows it; put {toast} at the end of the screen.
export function useToast() {
  const [note, setNote] = useState<{ text: string; undo?: () => void; n: number } | null>(null);
  const done = useCallback(() => setNote(null), []);
  const say = useCallback((text: string, undo?: () => void) => setNote((x) => ({ text, undo, n: (x?.n ?? 0) + 1 })), []);
  return { say, toast: note ? <Toast key={note.n} text={note.text} onUndo={note.undo} onDone={done} /> : null };
}
