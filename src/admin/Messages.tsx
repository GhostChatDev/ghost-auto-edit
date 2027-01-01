import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState, Sheet, Trouble, Waiting } from "../components/index.ts";
import { getService } from "../online/account.ts";
import type { Sent } from "../online/service.ts";

// What visitors sent through your forms: the newest 200.
export function Messages() {
  const [list, setList] = useState<Sent[] | "loading" | "wrong">("loading");
  const [ask, setAsk] = useState<Sent | null>(null), [wrong, setWrong] = useState("");
  const [more, setMore] = useState(false);
  const load = useCallback(() => {
    setList("loading");
    void getService().then((s) => s.admin.letters()).then((l) => (setList(l), setMore(l.length === 200)), () => setList("wrong"));
  }, []);
  useEffect(load, [load]);
  const older = async () => {
    if (!Array.isArray(list)) return;
    try {
      const next = await (await getService()).admin.letters(list.at(-1)?.id);
      setList((l) => (Array.isArray(l) ? [...l, ...next.filter((x) => !l.some((y) => y.id === x.id))] : l));
      setMore(next.length === 200);
      setWrong("");
    } catch { setWrong("The older messages couldn't be read. Try again."); }
  };
  const [close] = useState(() => () => setAsk(null));
  const change = async (work: (s: Awaited<ReturnType<typeof getService>>) => Promise<void>, next: (l: Sent[]) => Sent[]) => {
    try {
      await work(await getService());
      setList((l) => (Array.isArray(l) ? next(l) : l));
      setWrong("");
    } catch { setWrong("That didn't work. Check your connection and try again."); }
  };
  if (list === "loading") return <Waiting what="Loading messages" />;
  if (list === "wrong") return <Trouble title="Couldn't load" text="The messages couldn't be read. Check your connection and try again." onAgain={load} />;
  if (!list.length && !more) return <EmptyState title="No messages yet" text="What visitors send with your forms shows here." />;
  return (
    <>
      {wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}
      <ul className="rows">
        {list.map((m) => (
          <li key={m.id} className="card box-pad">
            <p><strong>{m.about || "Message"}</strong>{m.done ? " · done" : ""}</p>
            <p className="muted">{m.name} · <a href={`mailto:${m.email}`}>{m.email}</a> · {new Date(m.sent_at).toLocaleString()}</p>
            <p className="admin-words">{m.message}</p>
            <div className="do">
              <Button onClick={() => void change((s) => s.admin.mark(m.id, !m.done), (l) => l.map((x) => (x.id === m.id ? { ...x, done: !m.done } : x)))}>{m.done ? "Not done yet" : "Mark as done"}</Button>
              <Button kind="ghost" aria-label={`Delete the message from ${m.name}`} onClick={() => setAsk(m)}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
      {more ? <Button onClick={() => void older()}>Show older messages</Button> : null}
      {ask ? <Sheet title="Delete this message?" onClose={close} actions={<><Button onClick={close}>Keep it</Button><Button kind="danger" onClick={() => (close(), void change((s) => s.admin.erase(ask.id), (l) => l.filter((x) => x.id !== ask.id)))}>Delete for good</Button></>}><p>From {ask.name}. It can't be brought back.</p></Sheet> : null}
    </>
  );
}
