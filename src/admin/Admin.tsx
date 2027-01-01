import { useEffect, useState } from "react";
import { Account, Button, Choice, EmptyState, Sheet, Trouble, Waiting, useToast } from "../components/index.ts";
import { getService, openAccount, useAccount } from "../online/account.ts";
import { hasAccounts } from "../online/config.ts";
import { DRAFT_FRAME, draftKey, type Editable } from "../online/content.ts";
import { savePublicPhoto } from "../online/photos.ts";
import { noWords, uploadPictures, type Post, type Thing } from "../online/shapes.ts";
import type { Version } from "../online/service.ts";
import * as D from "../web/design.ts";
import { BlogEditor, ShopEditor, SiteEditor } from "./Editor.tsx";
import { Messages } from "./Messages.tsx";
import { Reports } from "./Reports.tsx";
import * as mine from "../app/index.tsx";
import "../studio/studio.css";
import "./admin.css";

// The admin page (/#/admin, ADMIN.md). The database decides who may change anything, not this page.
const siteFile = Object.values(import.meta.glob<unknown>("../app/site.json", { eager: true, import: "default" })).map(D.revive)[0] ?? null;
const what: Editable | null = (mine as { editable?: Editable }).editable ?? (siteFile ? { key: "site", built: siteFile, revive: D.revive } : null);

export default function Admin() {
  const a = useAccount();
  const [is, setIs] = useState<"asking" | "yes" | "no" | "wrong">("asking"), [again, setAgain] = useState(0);
  const [hasChat, setHasChat] = useState(false);
  const [tab, setTab] = useState<"website" | "messages" | "reports">(what ? "website" : "messages");
  useEffect(() => { if (hasAccounts) void getService().catch(() => setIs("wrong")); }, []);
  useEffect(() => {
    if (!a.who) return;
    setIs("asking");
    void getService().then(async (s) => {
      const y = await s.admin.is();
      if (y) setHasChat(await s.admin.reports().then(() => true, (e: Error) => e.message !== "PGRST205"));
      setIs(y ? "yes" : "no");
    }, () => setIs("wrong"));
  }, [a.who?.id, again]);
  const body = !hasAccounts ? <EmptyState title="Not connected yet" text="The admin page needs your Supabase project. The steps are in ADMIN.md." />
    : is === "wrong" ? <Trouble title="Couldn't check your access" text="The service didn't answer, or admin.sql isn't run yet (ADMIN.md)." onAgain={() => setAgain(again + 1)} />
    : !a.ready ? <Waiting what="Loading" />
    : !a.who ? <EmptyState title="Sign in first" text="Only the website's admins can change things here." action={<Button kind="primary" onClick={openAccount}>Sign in</Button>} />
    : is === "asking" ? <Waiting what="Checking your account" />
    : is === "no" ? <EmptyState title="This account isn't an admin" text={`${a.who.email} can't change this website. The owner adds admins in Supabase (ADMIN.md).`} action={<Button onClick={openAccount}>Your account</Button>} />
    : (
      <>
        {what || hasChat ? <Choice label="Part" options={[...(what ? [["website", "Website"] as const] : []), ["messages", "Messages"] as const, ...(hasChat ? [["reports", "Reports"] as const] : [])]} value={tab} onChange={setTab} /> : null}
        {/* The editor stays in place while messages or reports are read, so an unsaved draft is not lost. */}
        {what ? <div hidden={tab !== "website"} className="admin-pane"><Content what={what} /></div> : null}
        {tab === "messages" ? <Messages /> : tab === "reports" && hasChat ? <Reports /> : null}
      </>
    );
  return (
    <div className="app admin">
      <header className="topbar"><a className="wordmark" href="#/admin">Admin</a><div className="topbar-actions">{a.who ? <Button kind="ghost" onClick={openAccount}>Account</Button> : null}<a className="btn btn-ghost" href={import.meta.env.BASE_URL}>Open the website</a></div></header>
      <main><h1 className="visually-hidden">Admin</h1>{body}</main>
      <Account />
    </div>
  );
}

// A new post's address comes from its title, the first time it is saved.
function named(data: unknown): unknown {
  const posts = (data as { posts?: Post[] }).posts;
  if (!posts) return data;
  const taken = new Set(posts.map((p) => p.id));
  return { posts: posts.map((p) => {
    if (!p.id.startsWith("new-") || !D.slug(p.title)) return p;
    let id = D.slug(p.title);
    for (let n = 2; taken.has(id); n++) id = `${D.slug(p.title)}-${n}`;
    taken.add(id);
    return { ...p, id };
  }) };
}

type Loaded = { draft: unknown; saved: unknown; version: number; n: number };
function Content({ what }: { what: Editable }) {
  const [now, setNow] = useState<Loaded | "loading" | "wrong">("loading");
  const [view, setView] = useState<"edit" | "look">("edit");
  const [state, setState] = useState<{ busy?: boolean; wrong?: string }>({});
  const [older, setOlder] = useState<Version[] | null>(null), [reset, setReset] = useState(false);
  const { toast, say } = useToast();
  const load = async () => {
    setNow("loading");
    try {
      const row = await (await getService()).admin.saved(what.key);
      const data = (row && what.revive(row.data)) ?? what.built;
      setNow({ draft: data, saved: data, version: row?.version ?? 0, n: Date.now() });
      setState({});
    } catch { setNow("wrong"); }
  };
  useEffect(() => { void load(); }, [what]);
  const draft = typeof now === "object" ? now.draft : null;
  useEffect(() => {
    if (!draft) return;
    try { sessionStorage.setItem(draftKey(what.key), JSON.stringify(draft)); } catch { setState({ wrong: "The pictures are too big to preview. You can still save." }); }
  }, [draft, what.key]);
  const changed = typeof now === "object" && JSON.stringify(now.draft) !== JSON.stringify(now.saved);
  useEffect(() => {
    if (!changed) return;
    const stay = (e: BeforeUnloadEvent) => e.preventDefault();
    addEventListener("beforeunload", stay);
    return () => removeEventListener("beforeunload", stay);
  }, [changed]);
  const [closeOlder, closeReset] = useState(() => [() => setOlder(null), () => setReset(false)] as const)[0];
  if (now === "loading") return <Waiting what="Loading your website" />;
  if (now === "wrong") return <Trouble title="Couldn't load" text="What is saved couldn't be read. Check your connection and try again." onAgain={() => void load()} />;
  const change = (next: unknown) => setNow((x) => (typeof x === "object" ? { ...x, draft: next } : x));
  // Brought back from elsewhere (an earlier version): the form starts again from it.
  const open = (next: unknown) => setNow({ ...now, draft: next, n: now.n + 1 });
  const save = async () => {
    const data = named(now.draft);
    if (noWords(data)) return setState({ wrong: "Every photo needs words that say what it shows." });
    if (!what.revive(data)) return setState({ wrong: "Something is missing: every product needs a name and a price, every post a title." });
    setState({ busy: true });
    try {
      const out = await uploadPictures(data, savePublicPhoto);
      const version = await (await getService()).admin.publish(what.key, out, now.version);
      setNow({ draft: out, saved: out, version, n: now.n + 1 });
      setState({});
      say("Saved. Visitors see it now.");
    } catch (e) {
      setState({ wrong: (e as Error).message === "changed" ? "Someone saved in the meantime. Press Start again to get theirs, then make your change." : "Not saved. Your draft is still here: check your connection and try again." });
    }
  };
  const history = async () => {
    try { setOlder(await (await getService()).admin.versions(what.key)); } catch { setState({ wrong: "The earlier versions couldn't be read." }); }
  };
  const built = async () => {
    closeReset();
    try {
      await (await getService()).admin.unpublish(what.key);
      await load();
      say("Visitors see the built website again.");
    } catch { setState({ wrong: "That didn't work. Try again." }); }
  };
  const form = what.key === "site" ? <SiteEditor design={now.draft as D.Design} onChange={change} />
    : what.key === "shop" ? <ShopEditor things={(now.draft as { things: Thing[] }).things} onChange={(things) => change({ things })} say={say} />
    : <BlogEditor posts={(now.draft as { posts: Post[] }).posts} onChange={(posts) => change({ posts })} say={say} />;
  return (
    <>
      <div className="admin-bar">
        <Button kind="primary" disabled={!changed || state.busy} onClick={() => void save()}>{state.busy ? "Saving" : "Save"}</Button>
        <Button disabled={state.busy} onClick={() => void history()}>Earlier versions</Button>
        <Button kind="ghost" disabled={state.busy} onClick={() => void load()}>Start again</Button>
        {now.version ? <Button kind="ghost" disabled={state.busy} onClick={() => setReset(true)}>Show what was built</Button> : null}
        <span role="status" className="muted">{changed ? "Draft: visitors don't see this yet" : now.version ? "Saved" : "Visitors see the built website"}</span>
      </div>
      {state.wrong ? <p role="alert" className="is-wrong">{state.wrong}</p> : null}
      <Choice label="Show" options={[["edit", "Change it"], ["look", "See the draft"]] as const} value={view} onChange={setView} />
      {view === "edit" ? <fieldset key={now.n} className="admin-form" disabled={state.busy}>{form}</fieldset> : <iframe className="admin-look" name={DRAFT_FRAME} title="Your draft" src={import.meta.env.BASE_URL} />}
      {older ? <Sheet title="Earlier versions" onClose={closeOlder}>{older.length ? <ul className="rows">{older.map((v) => <li key={v.version} className="row"><div className="row-text"><strong>{new Date(v.saved_at).toLocaleString()}</strong><small>Version {v.version}</small></div><Button onClick={() => { const d = what.revive(v.data); if (d) { open(d); closeOlder(); say("It is in your draft. Press Save to use it."); } }}>Open in draft</Button></li>)}</ul> : <p>Nothing saved yet.</p>}</Sheet> : null}
      {reset ? <Sheet title="Show the built website?" onClose={closeReset} actions={<><Button onClick={closeReset}>Keep my saved one</Button><Button kind="danger" onClick={() => void built()}>Show the built one</Button></>}><p>Visitors see the website as it was built. Your saved versions stay under Earlier versions.</p></Sheet> : null}
      {state.busy ? null : toast}
    </>
  );
}
