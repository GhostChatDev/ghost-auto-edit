import { useState, type ReactNode } from "react";
import { Moon, Settings, Sun, UserRound, type LucideIcon } from "lucide-react";
import { APP } from "../app.config.ts";
import { saveFile } from "../lib/phone.ts";
import { currentTheme, setTheme } from "../lib/theme.ts";
import { changeScreen } from "../motion/index.tsx";
import { openAccount } from "../online/account.ts";
import { hasAccounts } from "../online/config.ts";
import { Account } from "./Account.tsx";
import { Button } from "./Button.tsx";
import { PushChoices } from "./PushChoices.tsx";
import { Sheet } from "./Sheet.tsx";

export type Screen = { id: string; name: string; icon: LucideIcon };

// The frame of an app: name on top, screens at the bottom on a phone and at the side on a wide screen, and settings with
// light or dark, "Save a copy" and "Delete everything" (the promises in PRODUCT.md).
export function AppShell<T extends string>({ name, screens, at, onGo, action, saved = true, data, onDelete, children }: {
  name: string; screens: readonly (Screen & { id: T })[]; at: T; onGo: (id: T) => void; action?: ReactNode; saved?: boolean; data: unknown; onDelete: () => void; children: ReactNode;
}) {
  const [settings, setSettings] = useState<null | "open" | "delete">(null);
  const [dark, setDark] = useState(currentTheme() === "dark");
  const close = useCloser(setSettings);
  const flip = () => (setTheme(dark ? "light" : "dark"), setDark(!dark));
  const copy = () => void saveFile(`${name.toLowerCase().replace(/\W+/g, "-")}.json`, JSON.stringify(data, null, 2));
  return (
    <div className="app shell">
      <header className="topbar">
        <a className="wordmark" href="#/">{name}<span aria-hidden="true">.</span></a>
        <div className="topbar-actions">
          <Button kind="ghost" icon aria-label="Settings" onClick={() => setSettings("open")}><Settings size={20} aria-hidden="true" /></Button>
          {action}
        </div>
      </header>
      <Account />
      {!saved ? <p className="banner" role="alert">This browser isn't saving right now (a private window, or it's full). What you add lasts until you close the tab.</p> : null}
      <div className="shell-body">
        {screens.length > 1 ? (
          <nav className="dock" aria-label="Screens">
            {screens.map((s) => <button key={s.id} type="button" aria-current={s.id === at ? "page" : undefined} onClick={() => changeScreen(() => onGo(s.id))}><s.icon size={22} aria-hidden="true" /><span>{s.name}</span></button>)}
          </nav>
        ) : null}
        <main className="screen">{children}</main>
      </div>
      {settings === "open" ? (
        <Sheet title="Settings" onClose={close}>
          {hasAccounts ? <Button onClick={() => (close(), openAccount())}><UserRound size={18} aria-hidden="true" /> Account</Button> : null}
          <PushChoices />
          <Button onClick={flip}>{dark ? <Sun size={18} aria-hidden="true" /> : <Moon size={18} aria-hidden="true" />} {dark ? "Use light mode" : "Use dark mode"}</Button>
          <Button onClick={copy}>Save a copy of my data</Button>
          <Button kind="danger" onClick={() => setSettings("delete")}>Delete everything</Button>
          <p className="muted">{hasAccounts ? `${name} keeps everything on this device, and in your account when you are signed in.` : `${name} keeps everything on this device.`} {APP.showKit ? <a href="#/kit">Open the kit</a> : null}</p>
        </Sheet>
      ) : null}
      {settings === "delete" ? (
        <Sheet title="Delete everything?" onClose={close} actions={<><Button onClick={close}>Keep it</Button><Button kind="danger" onClick={() => (onDelete(), close())}>Delete everything</Button></>}>
          <p>All you've added to {name} on this device{hasAccounts ? ", and in your account if you're signed in," : ""} will be gone. This can't be undone, so save a copy first if you might want it.</p>
        </Sheet>
      ) : null}
    </div>
  );
}
const useCloser = (set: (v: null) => void) => useState(() => () => set(null))[0];
