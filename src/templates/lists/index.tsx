import { useCallback, useMemo, useRef, useState, type FormEvent } from "react";
import { Check, Moon, Palette, Pencil, Plus, Search, Sun, Trash2, UserRound, X } from "lucide-react";
import { APP } from "#src/app.config.ts";
import { Button } from "#src/components/Button.tsx";
import { EmptyState } from "#src/components/EmptyState.tsx";
import { Sheet } from "#src/components/Sheet.tsx";
import { Toast } from "#src/components/Toast.tsx";
import * as L from "./logic.ts";
import { Account } from "#src/components/Account.tsx";
import { hasAccounts } from "#src/online/config.ts";
import { openAccount, useSaved } from "#src/online/account.ts";
import { currentTheme, setTheme, type Theme } from "#src/lib/theme.ts";

type Ask = { kind: "new" } | { kind: "rename"; id: string; name: string } | { kind: "delete"; id: string; name: string };
type Note = { text: string; undo?: L.State };

export default function Lists() {
  const { value: state, set: setState, saved } = useSaved("app:lists", L.revive);
  const [ask, setAsk] = useState<Ask | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const [query, setQuery] = useState<string | null>(null);
  const [theme, setThemeState] = useState<Theme>(currentTheme);

  const open = state.lists.find((l) => l.id === state.open) ?? null;
  // A change that removes something can be undone from the toast.
  const change = (next: L.State, text?: string) => {
    if (text) setNote({ text, undo: state });
    setState(next);
  };
  const flipTheme = () => {
    const t = theme === "dark" ? "light" : "dark";
    setTheme(t);
    setThemeState(t);
  };
  const hits = useMemo(() => (query ? L.search(state, query) : []), [state, query]);
  const closeNote = useCallback(() => setNote(null), []);
  const closeAsk = useCallback(() => setAsk(null), []);

  return (
    <div className="app">
      <header className="topbar">
        <a className="wordmark" href="#/" aria-label={`${APP.name}, home`}>
          {APP.name}
          <span aria-hidden="true">.</span>
        </a>
        <div className="topbar-actions">
          <Button kind="ghost" icon aria-label="Search" aria-pressed={query !== null} onClick={() => setQuery((q) => (q === null ? "" : null))}>
            <Search size={20} aria-hidden="true" />
          </Button>
          {hasAccounts ? <Button kind="ghost" icon aria-label="Account" onClick={openAccount}><UserRound size={20} aria-hidden="true" /></Button> : null}
          {APP.showKit ? (
            <a className="btn btn-ghost btn-icon" href="#/kit" aria-label="Open the kit: styles and app ideas" title="Styles and app ideas">
              <Palette size={20} aria-hidden="true" />
            </a>
          ) : null}
          <Button kind="ghost" icon aria-label={theme === "dark" ? "Light mode" : "Dark mode"} onClick={flipTheme}>
            {theme === "dark" ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
          </Button>
          <Button kind="primary" aria-label="New list" onClick={() => setAsk({ kind: "new" })}>
            <Plus size={18} aria-hidden="true" /> <span className="hide-small">New list</span>
          </Button>
        </div>
      </header>

      <Account />
      {!saved ? <p className="banner" role="alert">This browser isn't saving right now (a private window, or it's full). Your lists last until you close the tab.</p> : null}

      {query !== null ? (
        <div className="searchbar">
          <Search size={18} aria-hidden="true" />
          <input className="input" autoFocus type="search" placeholder="Search every list" aria-label="Search every list" value={query} onChange={(e) => setQuery(e.target.value)} onKeyDown={(e) => e.key === "Escape" && setQuery(null)} />
          <Button kind="ghost" icon aria-label="Close search" onClick={() => setQuery(null)}>
            <X size={18} aria-hidden="true" />
          </Button>
        </div>
      ) : null}

      <div className="layout">
        {state.lists.length ? (
          <nav className="rail" aria-label="Your lists">
            <p className="eyebrow">Your lists</p>
            <ul>
              {state.lists.map((l) => {
                const p = L.progress(l);
                return (
                  <li key={l.id}>
                    <button type="button" className={`rail-item${l.id === state.open ? " is-open" : ""}`} aria-current={l.id === state.open ? "page" : undefined} onClick={() => (setState({ ...state, open: l.id }), setQuery(null))}>
                      <span className="rail-name">{l.name}</span>
                      <span className="rail-count">{p.total ? `${p.done}/${p.total}` : "empty"}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </nav>
        ) : null}

        <main className="panel">
          <h1 className="visually-hidden">{APP.name}</h1>
          {query !== null && query.trim() ? (
            <SearchResults hits={hits} query={query} onOpen={(id) => (setState({ ...state, open: id }), setQuery(null))} />
          ) : !open ? (
            <EmptyState title="Make your first list" text={`Shopping, packing, things to do this week. ${hasAccounts ? "Sign in to have them on all your devices." : "Everything stays on this device."}`} action={<div className="do"><Button kind="primary" onClick={() => setAsk({ kind: "new" })}>New list</Button><Button onClick={() => setState(L.examples())}>Try with examples</Button></div>} />
          ) : (
            <ListView
              list={open}
              onAdd={(t) => setState(L.addItem(state, open.id, t))}
              onToggle={(id) => setState(L.toggleItem(state, open.id, id))}
              onRemove={(id) => change(L.removeItem(state, open.id, id), "Item removed")}
              onClearDone={() => change(L.clearDone(state, open.id), "Done items cleared")}
              onRename={() => setAsk({ kind: "rename", id: open.id, name: open.name })}
              onDelete={() => setAsk({ kind: "delete", id: open.id, name: open.name })}
            />
          )}
        </main>
      </div>

      {ask?.kind === "new" || ask?.kind === "rename" ? (
        <NameSheet
          title={ask.kind === "new" ? "New list" : "Rename list"}
          start={ask.kind === "rename" ? ask.name : ""}
          button={ask.kind === "new" ? "Create" : "Save"}
          onClose={closeAsk}
          onSave={(name) => (setState(ask.kind === "new" ? L.addList(state, name) : L.renameList(state, ask.id, name)), setAsk(null))}
        />
      ) : null}
      {ask?.kind === "delete" ? (
        <Sheet
          title="Delete this list?"
          onClose={closeAsk}
          actions={
            <>
              <Button onClick={closeAsk}>Keep it</Button>
              <Button kind="danger" onClick={() => (change(L.removeList(state, ask.id), `“${ask.name}” deleted`), setAsk(null))}>
                <Trash2 size={18} aria-hidden="true" /> Delete
              </Button>
            </>
          }
        >
          <p>“{ask.name}” and everything in it will be removed. You can undo this for a few seconds.</p>
        </Sheet>
      ) : null}
      {note ? <Toast text={note.text} onUndo={note.undo ? () => setState(note.undo!) : undefined} onDone={closeNote} /> : null}
    </div>
  );
}

function ListView(p: { list: L.List; onAdd: (t: string) => void; onToggle: (id: string) => void; onRemove: (id: string) => void; onClearDone: () => void; onRename: () => void; onDelete: () => void }) {
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const { done, total } = L.progress(p.list);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    p.onAdd(text);
    setText("");
    input.current?.focus();
  };
  return (
    <section className="card list" aria-labelledby="list-title">
      <div className="list-head">
        <div>
          <h1 id="list-title">{p.list.name}</h1>
          <p className="muted">{total ? `${done} of ${total} done` : "Nothing here yet"}</p>
        </div>
        <div className="list-tools">
          <Button kind="ghost" icon aria-label="Rename list" onClick={p.onRename}>
            <Pencil size={18} aria-hidden="true" />
          </Button>
          <Button kind="ghost" icon aria-label="Delete list" onClick={p.onDelete}>
            <Trash2 size={18} aria-hidden="true" />
          </Button>
        </div>
      </div>
      {total ? (
        <div className="meter" role="progressbar" aria-label="Done" aria-valuemin={0} aria-valuemax={total} aria-valuenow={done}>
          <span style={{ width: `${(done / total) * 100}%` }} />
        </div>
      ) : null}
      <form className="add" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="new-item">Add an item</label>
        <input id="new-item" ref={input} className="input" placeholder="Add an item" maxLength={L.MAX_ITEM} value={text} onChange={(e) => setText(e.target.value)} />
        <Button kind="primary" type="submit" disabled={!text.trim()}>
          Add
        </Button>
      </form>
      {total ? (
        <ul className="items">
          {L.sorted(p.list.items).map((x) => (
            <li key={x.id} className={x.done ? "is-done" : undefined}>
              <button type="button" className="tick" role="checkbox" aria-checked={x.done} aria-label={x.text} onClick={() => p.onToggle(x.id)}>
                <span className="box">{x.done ? <Check size={16} aria-hidden="true" /> : null}</span>
                <span className="text">{x.text}</span>
              </button>
              <Button kind="ghost" icon aria-label={`Remove ${x.text}`} onClick={() => p.onRemove(x.id)}>
                <X size={18} aria-hidden="true" />
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="hint">Type above and press Enter. Tap an item to tick it off.</p>
      )}
      {done ? (
        <div className="list-foot">
          <Button onClick={p.onClearDone}>Clear done ({done})</Button>
        </div>
      ) : null}
    </section>
  );
}

function SearchResults({ hits, query, onOpen }: { hits: { list: L.List; item: L.Item }[]; query: string; onOpen: (id: string) => void }) {
  if (!hits.length) return <EmptyState title="Nothing found" text={`No item has “${query.trim()}”. Try fewer or other words.`} />;
  return (
    <section className="card list" aria-label="Search results">
      <p className="muted">{hits.length === 1 ? "1 item" : `${hits.length} items`}</p>
      <ul className="items">
        {hits.map(({ list, item }) => (
          <li key={item.id}>
            <button type="button" className="hit" onClick={() => onOpen(list.id)}>
              <span className="text">{item.text}</span>
              <small>{list.name}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

function NameSheet({ title, start, button, onClose, onSave }: { title: string; start: string; button: string; onClose: () => void; onSave: (name: string) => void }) {
  const [name, setName] = useState(start);
  const ok = name.trim().length > 0;
  return (
    <Sheet
      title={title}
      onClose={onClose}
      actions={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button kind="primary" type="submit" form="name-form" disabled={!ok}>
            {button}
          </Button>
        </>
      }
    >
      <form id="name-form" className="field" onSubmit={(e) => (e.preventDefault(), ok && onSave(name))}>
        <label htmlFor="list-name">Name</label>
        <input id="list-name" className="input" autoFocus maxLength={L.MAX_NAME} placeholder="Weekend shopping" value={name} onChange={(e) => setName(e.target.value)} />
        <small>Up to {L.MAX_NAME} characters.</small>
      </form>
    </Sheet>
  );
}
