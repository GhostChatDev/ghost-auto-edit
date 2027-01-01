import { useState } from "react";
import { Trash2 } from "lucide-react";
import { Button, Field } from "../components/index.ts";
import type { Design } from "../web/design.ts";
import * as L from "../web/languages.ts";

// Under Details: which languages the website has, and the words still to translate. A person types them.
export function Languages({ d, onPut }: { d: Design; onPut: (next: Design, key?: string) => void }) {
  const [picked, setPicked] = useState("");
  const [all, setAll] = useState(false);
  const has = L.toTranslate(d), main = L.mainOf(d);
  const code = has.includes(picked) ? picked : has[0];
  const left = code ? L.missingWords(d, code) : [];
  // The list stays as it was while you type, so a box doesn't vanish after its first letter.
  const [waiting, setWaiting] = useState<{ code: string; words: string[] }>({ code: "", words: [] });
  if (code && waiting.code !== code) setWaiting({ code, words: left });
  const shown = code ? L.wordsOf(d, code).filter((w) => all || waiting.words.includes(w) || left.includes(w)) : [];
  const kept = L.LANGUAGES.some(([c]) => !L.canBeMain(d, c));
  // A page at /de/ and Deutsch at /de/ can't both be there.
  const taken = L.LANGUAGES.flatMap(([c, name]) => {
    const page = c === main || has.includes(c) ? undefined : d.pages.find((p) => p.path === c);
    return page ? [{ c, name, page: page.name }] : [];
  });
  return (
    <div className="st-fields">
      <h3>Languages</h3>
      <Field as="select" label="Your words are written in" value={main} onChange={(e) => onPut(L.setMain(d, e.target.value))}>
        {L.LANGUAGES.filter(([c]) => L.canBeMain(d, c)).map(([c, name]) => <option key={c} value={c}>{name}</option>)}
      </Field>
      {kept ? <p className="muted">A language you have translated into is not in this list. Remove it first to choose it.</p> : null}
      <Field as="select" label="Add a language" value="" onChange={(e) => { setPicked(e.target.value); onPut(L.addLanguage(d, e.target.value)); }}>
        <option value="">Choose one</option>
        {L.LANGUAGES.filter(([c]) => c !== main && !d.langs?.some((l) => l.code === c) && !taken.some((t) => t.c === c)).map(([c, name]) => <option key={c} value={c}>{name}</option>)}
      </Field>
      {taken.map((t) => <p key={t.c} className="muted">{t.name} can't be added: the page “{t.page}” already uses the address /{t.c}/. Give that page another address first.</p>)}
      {code ? (
        <>
          <Field as="select" label="Translate into" value={code} onChange={(e) => setPicked(e.target.value)}>
            {has.map((c) => <option key={c} value={c}>{L.nameOf(c)}{c === main ? " (buttons and forms)" : ""}</option>)}
          </Field>
          <p role="status">{left.length ? `${left.length} still to translate.` : "Everything is translated."} Ask someone who speaks {L.nameOf(code)} to check it.</p>
          <Button onClick={() => (setAll(!all), setWaiting({ code, words: left }))}>{all ? "Show only missing words" : "Show all words"}</Button>
          {shown.map((w) => <Field key={`${code}:${w}`} as="textarea" rows={2} label={w} maxLength={4000} lang={code} dir={L.dirOf(code)} value={L.wordsIn(d, code)[w] ?? ""} onChange={(e) => onPut(L.setWord(d, code, w, e.target.value), `word:${code}:${w}`)} />)}
          {code !== main ? (
            <>
              <Button kind="ghost" onClick={() => onPut(L.removeLanguage(d, code))}><Trash2 size={18} aria-hidden="true" /> Remove {L.nameOf(code)}</Button>
              <p className="muted">Removed one by mistake? Press Undo at the top.</p>
            </>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
