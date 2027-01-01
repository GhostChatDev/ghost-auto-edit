import { useCallback, useEffect, useState } from "react";
import { Button, EmptyState, Sheet, Trouble, Waiting } from "../components/index.ts";
import { getService } from "../online/account.ts";
import type { Report } from "../online/service.ts";

// What people reported in chat: the newest 200.
export function Reports() {
  const [list, setList] = useState<Report[] | "loading" | "wrong">("loading");
  const [ask, setAsk] = useState<{ r: Report; kind: "message" | "person" | "delete" } | null>(null), [wrong, setWrong] = useState("");
  const [more, setMore] = useState(false);
  const load = useCallback(() => {
    setList("loading");
    void getService().then((s) => s.admin.reports()).then((l) => (setList(l), setMore(l.length === 200)), () => setList("wrong"));
  }, []);
  useEffect(load, [load]);
  const older = async () => {
    if (!Array.isArray(list)) return;
    try {
      const next = await (await getService()).admin.reports(list.at(-1)?.id);
      setList((l) => (Array.isArray(l) ? [...l, ...next.filter((x) => !l.some((y) => y.id === x.id))] : l));
      setMore(next.length === 200);
      setWrong("");
    } catch { setWrong("The older reports couldn't be read. Try again."); }
  };
  const [close] = useState(() => () => setAsk(null));
  const change = async (work: (s: Awaited<ReturnType<typeof getService>>) => Promise<void>, next: (l: Report[]) => Report[]) => {
    try {
      await work(await getService());
      setList((l) => (Array.isArray(l) ? next(l) : l));
      setWrong("");
    } catch { setWrong("That didn't work. Check your connection and try again."); }
  };
  const done = (id: number) => (l: Report[]) => l.map((x) => (x.id === id ? { ...x, done: true } : x));
  if (list === "loading") return <Waiting what="Loading reports" />;
  if (list === "wrong") return <Trouble title="Couldn't load" text="The reports couldn't be read. Check your connection and try again." onAgain={load} />;
  if (!list.length && !more) return <EmptyState title="No reports yet" text="Messages people report in chat show here." />;
  return (
    <>
      {wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}
      <ul className="rows">
        {list.map((r) => (
          <li key={r.id} className="card box-pad">
            <p><strong>{r.room_name || "Deleted room"}</strong>{r.done ? " · done" : ""}</p>
            <p className="muted">{r.author_name} · {new Date(r.created_at).toLocaleString()}</p>
            <p className="admin-words">{r.text}</p>
            {r.reason ? <p className="muted">Reason: {r.reason}</p> : null}
            <div className="do">
              {!r.done && r.message_id !== null ? <Button onClick={() => setAsk({ r, kind: "message" })}>Remove message</Button> : null}
              {!r.done && r.room !== null && r.author !== null ? <Button onClick={() => setAsk({ r, kind: "person" })}>Remove from room</Button> : null}
              <Button onClick={() => void change((s) => s.admin.markReport(r.id, !r.done), (l) => l.map((x) => (x.id === r.id ? { ...x, done: !r.done } : x)))}>{r.done ? "Not done yet" : "Mark as done"}</Button>
              <Button kind="ghost" aria-label={`Delete the report about ${r.author_name}`} onClick={() => setAsk({ r, kind: "delete" })}>Delete</Button>
            </div>
          </li>
        ))}
      </ul>
      {more ? <Button onClick={() => void older()}>Show older reports</Button> : null}
      {ask ? (
        <Sheet
          title={ask.kind === "message" ? "Remove this message?" : ask.kind === "person" ? "Remove this person from the room?" : "Delete this report?"}
          onClose={close}
          actions={<>
            <Button onClick={close}>Cancel</Button>
            {ask.kind === "message" ? <Button kind="danger" onClick={() => (close(), void change((s) => s.admin.removeMessage(ask.r.id), done(ask.r.id)))}>Remove message</Button> : null}
            {ask.kind === "person" ? <Button kind="danger" onClick={() => (close(), void change((s) => s.admin.removePerson(ask.r.id), done(ask.r.id)))}>Remove from room</Button> : null}
            {ask.kind === "delete" ? <Button kind="danger" onClick={() => (close(), void change((s) => s.admin.dropReport(ask.r.id), (l) => l.filter((x) => x.id !== ask.r.id)))}>Delete for good</Button> : null}
          </>}
        >
          {ask.kind === "message" ? <p>“{ask.r.text}” It can't be brought back. This report will be marked done.</p> : null}
          {ask.kind === "person" ? <p>{ask.r.author_name} will be removed from {ask.r.room_name || "this room"} and can't rejoin it. This report will be marked done.</p> : null}
          {ask.kind === "delete" ? <p>This report can't be brought back.</p> : null}
        </Sheet>
      ) : null}
    </>
  );
}
