import { useCallback, useEffect, useState, type FormEvent } from "react";
import { MessageCircle, Plus } from "lucide-react";
import { AppShell, Button, EmptyState, Field, Row, Sheet, Thread, Trouble, useToast, Waiting, type Line } from "#src/components/index.ts";
import { shareText } from "#src/lib/phone.ts";
import { useStored } from "#src/lib/stored.ts";
import { homeAddress } from "#src/lib/where.ts";
import { getService, openAccount, useAccount } from "#src/online/account.ts";
import { hasAccounts } from "#src/online/config.ts";
import { sayWhy } from "#src/online/words.ts";
import { codeIn, invite, linesOf, ownerName, revive, roomFromHash, sayRoomOpen, type Room } from "./logic.ts";

// Private rooms for people who have the invite code. Without a service it is a practice room only you can see.
const NAME = "Round Table";
const SCREENS = [{ id: "rooms", name: "Rooms", icon: MessageCircle }] as const;

export default function Chat() { return hasAccounts ? <Rooms /> : <Practice />; }

function Practice() {
  const { value: lines, set, saved } = useStored<Line[]>("chat:practice", revive);
  const add = (text: string, who = "You") => ({ id: `${Date.now()}-${lines.length}-${text.length}`, who, mine: who === "You", text, at: Date.now() });
  return (
    <AppShell name={NAME} screens={SCREENS} at="rooms" onGo={() => undefined} saved={saved} data={lines} onDelete={() => set([])}>
      <h1>Practice room</h1><p className="muted">Only you can see this. To talk with other people, connect accounts and chat (ONLINE.md).</p>
      {lines.length ? null : <EmptyState title="Say something" text="Write a line below to see how a room looks." action={<Button onClick={() => set([add("Shall we eat outside on Saturday?", "Kim (sample)"), add("Yes! I'll bring the bread."), add("Then I'll bring a lemon cake and the big blanket.", "Sam (sample)")])}>Try with examples</Button>} />}
      <Thread label="Practice room" lines={lines} onSend={(t) => (set([...lines, add(t)]), true)} onRemove={(id) => set(lines.filter((l) => l.id !== id))} />
    </AppShell>
  );
}

function Rooms() {
  const { who, ready } = useAccount();
  const [rooms, setRooms] = useState<Room[] | null>(null), [at, setAt] = useState(""), [wrong, setWrong] = useState(""), [adding, setAdding] = useState(false);
  const [close] = useState(() => () => setAdding(false));
  const { say, toast } = useToast();
  const load = useCallback(async () => {
    try { setRooms(await (await getService()).rooms.mine()); setWrong(""); } catch (e) { setWrong(sayWhy((e as Error).message)); }
  }, []);
  const updateRoom = useCallback((next: Room) => setRooms((rs) => rs && rs.map((x) => (x.id === next.id ? next : x))), []);
  const id = who?.id;
  useEffect(() => { void getService().catch((e) => setWrong(sayWhy((e as Error).message))); }, []);
  useEffect(() => { setRooms(null); setAt(""); if (id) void load(); }, [id, load]);
  // A tapped message opens its room, once the rooms are here. The address is cleaned so the next tap works too.
  const [wanted, setWanted] = useState(() => roomFromHash(location.hash));
  useEffect(() => {
    const look = () => { const r = roomFromHash(location.hash); if (r) setWanted(r); };
    addEventListener("hashchange", look);
    return () => removeEventListener("hashchange", look);
  }, []);
  useEffect(() => {
    if (!wanted || !rooms) return;
    if (rooms.some((r) => r.id === wanted)) setAt(wanted);
    setWanted("");
    history.replaceState(null, "", location.pathname + location.search);
  }, [wanted, rooms]);
  const room = rooms?.find((r) => r.id === at);
  const removed = useCallback((rid: string, name: string) => {
    setRooms((rs) => rs && rs.filter((x) => x.id !== rid));
    setAt("");
    say(`You are no longer in ${name}.`);
  }, [say]);
  const share = async (r: Room) => {
    const done = await shareText(invite(r, homeAddress()));
    if (done !== "shared") say(done === "copied" ? "Invite copied. Send it to someone you trust." : `The code is ${r.code}`);
  };
  const leave = async (r: Room) => { try { await (await getService()).rooms.leave(r.id); setAt(""); await load(); say(`You left ${r.name}`); } catch (e) { say(sayWhy((e as Error).message)); } };
  return (
    <AppShell name={NAME} screens={SCREENS} at="rooms" onGo={() => undefined} data={rooms ?? []} onDelete={() => say("Rooms are shared. Leave a room, or delete your account, to take yourself out.")} action={who ? <Button kind="primary" onClick={() => setAdding(true)}><Plus size={18} aria-hidden="true" /> Room</Button> : undefined}>
      {wrong && !rooms ? <Trouble title="The rooms didn't load" text={wrong} onAgain={() => (setWrong(""), void load())} />
        : !ready ? <Waiting what="your rooms" />
        : !who ? <EmptyState title="Sign in to talk" text="Rooms are private: only people with the invite can read them." action={<Button kind="primary" onClick={openAccount}>Sign in</Button>} />
        : !rooms ? <Waiting what="your rooms" />
        : room ? <OneRoom key={room.id} room={room} me={who.id} onBack={() => setAt("")} onShare={() => void share(room)} onLeave={() => void leave(room)} onRoom={updateRoom} onRemoved={() => removed(room.id, room.name)} say={say} />
        : <><h1>Rooms</h1>{rooms.length ? <ul className="rows">{rooms.map((r) => <Row key={r.id} title={r.name} onOpen={() => setAt(r.id)} />)}</ul> : <EmptyState title="No rooms yet" text="Make one and send the invite, or join with a code someone sent you." action={<Button kind="primary" onClick={() => setAdding(true)}>Make or join a room</Button>} />}</>}
      {adding && who ? <AddRoom name={who.name ?? ""} onClose={close} onDone={(r) => (setAdding(false), void load().then(() => setAt(r)))} /> : null}
      {toast}
    </AppShell>
  );
}

function OneRoom({ room, me, onBack, onShare, onLeave, onRoom, onRemoved, say }: { room: Room; me: string; onBack: () => void; onShare: () => void; onLeave: () => void; onRoom: (next: Room) => void; onRemoved: () => void; say: (text: string) => void }) {
  const [lines, setLines] = useState<Line[] | null>(null), [people, setPeople] = useState<{ person: string; name: string }[]>([]), [authors, setAuthors] = useState<{ person: string; name: string }[]>([]), [blocked, setBlocked] = useState<string[]>([]);
  const [wrong, setWrong] = useState(""), [sure, setSure] = useState(false), [open, setOpen] = useState(false), [removing, setRemoving] = useState<{ person: string; name: string } | null>(null);
  const [reporting, setReporting] = useState<Line | null>(null), [reason, setReason] = useState(""), [reportWrong, setReportWrong] = useState(""), [busy, setBusy] = useState(false);
  const [close] = useState(() => () => { setSure(false); setOpen(false); setRemoving(null); setReporting(null); setReason(""); setReportWrong(""); });
  const look = useCallback(async () => {
    try {
      const s = (await getService()).rooms, [raw, nextPeople, nextBlocked, allRooms] = await Promise.all([s.read(room.id), s.people(room.id), s.blocked(), s.mine()]);
      const fresh = allRooms.find((x) => x.id === room.id);
      if (!fresh) { onRemoved(); return; }
      const next = linesOf(raw, me);
      setLines((old) => (JSON.stringify(old) === JSON.stringify(next) ? old : next));
      setPeople(nextPeople); setBlocked(nextBlocked);
      setAuthors([...new Map(raw.map((m) => [m.person, { person: m.person, name: m.name }])).values()]);
      if (fresh.code !== room.code || fresh.owner !== room.owner || fresh.name !== room.name) onRoom(fresh);
      setWrong("");
    } catch (e) { setWrong(sayWhy((e as Error).message)); }
  }, [room.id, room.code, room.owner, room.name, me, onRoom, onRemoved]);
  useEffect(() => sayRoomOpen(navigator.serviceWorker, room.id), [room.id]);
  useEffect(() => {
    void look();
    const t = setInterval(() => document.visibilityState === "visible" && void look(), 4000);
    return () => clearInterval(t);
  }, [look]);
  const owner = ownerName(people, room.owner);
  const past = authors.filter((a) => a.person !== me && !people.some((p) => p.person === a.person));
  const away = blocked.filter((id) => !people.some((p) => p.person === id) && !past.some((p) => p.person === id));
  const act = async (f: () => Promise<unknown>) => { try { await f(); } catch (e) { setWrong(sayWhy((e as Error).message)); return false; } await look(); return true; };
  const toggle = (p: { person: string; name: string }) => act(async () => { const s = (await getService()).rooms; await (blocked.includes(p.person) ? s.unblock(p.person) : s.block(p.person)); });
  const reset = async () => {
    setBusy(true);
    try { const next = await (await getService()).rooms.resetInvite(room.id); onRoom({ ...room, code: next }); setWrong(""); say("New invite created. The old code no longer works."); }
    catch (e) { setWrong(sayWhy((e as Error).message)); }
    finally { setBusy(false); }
  };
  const remove = async () => {
    const p = removing;
    if (!p) return;
    if (await act(async () => (await getService()).rooms.kick(room.id, p.person))) { setRemoving(null); say(`${p.name} was removed and can no longer rejoin.`); }
  };
  const report = async (e: FormEvent) => {
    e.preventDefault();
    if (!reporting) return;
    const why = reason.trim();
    if (!why) { setReportWrong("Write a reason for the report."); return; }
    setBusy(true);
    try { await (await getService()).rooms.report(Number(reporting.id), why); close(); say("Message reported. Admins can review it."); }
    catch (x) { setReportWrong(sayWhy((x as Error).message)); }
    finally { setBusy(false); }
  };
  return (
    <>
      <div className="split"><div><h1>{room.name}</h1>{people.length ? <p className="muted">People: {people.map((p) => p.name).join(", ")}{room.owner === me ? " · Run by you" : owner ? ` · Run by ${owner}` : ""}</p> : null}</div><div className="do"><Button onClick={onBack}>All rooms</Button><Button onClick={() => setOpen(true)}>People</Button><Button kind="primary" onClick={onShare}>Invite</Button><Button onClick={() => setSure(true)}>Leave</Button></div></div>
      {wrong && !open ? <p role="alert" className="is-wrong">{wrong}</p> : null}
      {lines ? <Thread label={room.name} lines={lines} onSend={(t) => act(async () => (await getService()).rooms.say(room.id, t))} onRemove={(id) => void act(async () => (await getService()).rooms.unsay(Number(id)))} onReport={(line) => { setReporting(line); setReason(""); setReportWrong(""); }} /> : wrong ? null : <Waiting what="the conversation" />}
      {sure ? <Sheet title={`Leave ${room.name}?`} onClose={close} actions={<><Button onClick={close}>Stay</Button><Button kind="danger" onClick={onLeave}>Leave</Button></>}><p>You need the invite to come back. What you wrote stays for the others; when the last person leaves, the room is deleted.</p></Sheet> : null}
      {open ? <Sheet title={`People in ${room.name}`} onClose={close}>
        {room.owner === me ? <Button kind="primary" disabled={busy} onClick={() => void reset()}>New invite</Button> : null}
        <p className="muted">Blocking hides words both ways.</p>
        {wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}
        <ul className="rows">{people.map((p) => <Row key={p.person} title={p.name} note={p.person === room.owner ? "Owner" : p.person === me ? "You" : undefined} end={<div className="do">{p.person !== me ? <Button aria-label={`${blocked.includes(p.person) ? "Unblock" : "Block"} ${p.name}`} onClick={() => void toggle(p)}>{blocked.includes(p.person) ? "Unblock" : "Block"}</Button> : null}{room.owner === me && p.person !== me ? <Button kind="danger" aria-label={`Remove ${p.name}`} onClick={() => setRemoving(p)}>Remove</Button> : null}</div>} />)}{past.map((p) => <Row key={p.person} title={p.name} note="Left" end={<Button aria-label={`${blocked.includes(p.person) ? "Unblock" : "Block"} ${p.name}`} onClick={() => void toggle(p)}>{blocked.includes(p.person) ? "Unblock" : "Block"}</Button>} />)}{away.map((id) => <Row key={id} title="Blocked person" end={<Button aria-label="Unblock blocked person" onClick={() => void act(async () => (await getService()).rooms.unblock(id))}>Unblock</Button>} />)}</ul>
        {removing ? <div className="form"><p>Remove {removing.name} and stop them rejoining?</p><div className="do"><Button onClick={() => setRemoving(null)}>Keep</Button><Button kind="danger" onClick={() => void remove()}>Remove</Button></div></div> : null}
      </Sheet> : null}
      {reporting ? <Sheet title="Report message" onClose={close}><p><strong>{reporting.who}</strong> wrote:</p><p>“{reporting.text}”</p><form className="form" onSubmit={(e) => void report(e)} noValidate><Field as="textarea" rows={3} label="Why are you reporting this?" maxLength={500} value={reason} onChange={(e) => { setReason(e.target.value); setReportWrong(""); }} error={reportWrong || undefined} /><Button kind="primary" type="submit" disabled={busy}>Submit report</Button></form></Sheet> : null}
    </>
  );
}

function AddRoom({ name, onClose, onDone }: { name: string; onClose: () => void; onDone: (id: string) => void }) {
  const [f, setF] = useState({ me: name, room: "", code: "" }), [wrong, setWrong] = useState(""), [busy, setBusy] = useState(false);
  const go = (join: boolean) => async (e: FormEvent) => {
    e.preventDefault();
    const code = codeIn(f.code);
    if (!f.me.trim() || (join ? !code : !f.room.trim())) return setWrong(!f.me.trim() ? "Write the name other people will see." : join ? "Paste the invite, or its code of 12 letters and numbers." : "Give the room a name.");
    setBusy(true);
    try { const s = (await getService()).rooms; onDone(join ? await s.join(code, f.me) : await s.make(f.room, f.me)); } catch (x) { setWrong(sayWhy((x as Error).message)); setBusy(false); }
  };
  const put = (k: keyof typeof f) => (e: { target: { value: string } }) => (setWrong(""), setF({ ...f, [k]: e.target.value }));
  return (
    <Sheet title="Make or join a room" onClose={onClose}>
      <div className="form"><Field label="Your name in the room" maxLength={40} autoComplete="nickname" value={f.me} onChange={put("me")} />{wrong ? <p role="alert" className="is-wrong">{wrong}</p> : null}</div>
      <form className="form" onSubmit={go(false)} noValidate><Field label="Name of the new room" maxLength={80} value={f.room} onChange={put("room")} /><Button kind="primary" type="submit" disabled={busy}>Make the room</Button></form>
      <form className="form" onSubmit={go(true)} noValidate><Field label="Or paste an invite" value={f.code} onChange={put("code")} /><Button type="submit" disabled={busy}>Join</Button></form>
    </Sheet>
  );
}
