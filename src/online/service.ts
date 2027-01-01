import { createClient, type User } from "@supabase/supabase-js";
import type { Saves } from "./sync.ts";
import { authRedirect, homeAddress, isPhone } from "../lib/where.ts";
import { phoneAuth } from "../lib/phone.ts";
import { removeWithPhotos } from "./remove.ts";
import { ONLINE } from "./config.ts";
import { checkProviderEnabled, finishOAuth, hasPendingAuth, moveSession, PENDING_KEY, startOAuth, type Provider } from "./oauth.ts";

export type { Provider };

// The only file that knows which service is used. Another service? Write these same functions for it.
export type Person = { id: string; email: string; name: string };
export type Service = {
  watch(on: (who: Person | null, what: "" | "new-password") => void): void;
  signUp(email: string, password: string, name: string): Promise<"in" | "mail">;
  signIn(email: string, password: string): Promise<void>;
  signInWithProvider(provider: Provider): Promise<void>;
  finishOAuth(url: string): Promise<void>;
  signOut(): Promise<void>;
  forgot(email: string): Promise<void>;
  setPassword(password: string): Promise<void>;
  rename(name: string): Promise<void>;
  remove(): Promise<void>;
  saves: (owner: string) => Saves;
  rooms: Rooms;
  admin: Admin;
  photos: Photos;
  pushClient(): import("./push.ts").PushClient;
  bookingNotice(name: string, at: number): Promise<void>;
};
// The admin page (supabase/admin.sql). The database refuses everyone who isn't an admin.
export type Version = { version: number; data: unknown; saved_at: string };
export type Sent = { id: number; sent_at: string; about: string; name: string; email: string; message: string; done: boolean };
export type Report = { id: number; room: string | null; room_name: string; message_id: number | null; author: string | null; author_name: string; text: string; reporter: string | null; reason: string; done: boolean; created_at: string };
export type Admin = {
  is(): Promise<boolean>;
  saved(key: string): Promise<{ data: unknown; version: number } | null>;
  publish(key: string, data: unknown, seen: number): Promise<number>;
  unpublish(key: string): Promise<void>;
  versions(key: string): Promise<Version[]>;
  letters(before?: number): Promise<Sent[]>; // 200 at a time, newest first; `before` gives the older ones
  mark(id: number, done: boolean): Promise<void>;
  erase(id: number): Promise<void>;
  reports(before?: number): Promise<Report[]>;
  markReport(id: number, done: boolean): Promise<void>;
  dropReport(id: number): Promise<void>;
  removeMessage(id: number): Promise<void>;
  removePerson(id: number): Promise<void>;
};
// Photos (supabase/photos.sql).
export type Bucket = "public-photos" | "private-photos";
export type Photos = {
  add(bucket: Bucket, path: string, photo: Blob): Promise<void>;
  publicAddress(path: string): string;
  privateAddress(path: string): Promise<string>; // works for one hour
  remove(path: string): Promise<void>; // a private one
};
// Chat (supabase/chat.sql + supabase/chat-safety.sql). Rooms are private; people come in with the invite code.
export type Room = { id: string; name: string; code: string; owner: string | null };
export type Words = { id: number; person: string; name: string; text: string; sent_at: string };
export type Rooms = {
  mine(): Promise<Room[]>;
  make(name: string, me: string): Promise<string>;
  join(code: string, me: string): Promise<string>;
  leave(room: string): Promise<void>;
  people(room: string): Promise<{ person: string; name: string }[]>;
  read(room: string): Promise<Words[]>; // the newest 200, oldest first
  say(room: string, text: string): Promise<void>;
  unsay(id: number): Promise<void>;
  resetInvite(room: string): Promise<string>;
  kick(room: string, person: string): Promise<void>;
  block(person: string): Promise<void>;
  unblock(person: string): Promise<void>;
  blocked(): Promise<string[]>;
  report(messageId: number, reason: string): Promise<void>;
};
// Every problem leaves here as a short code; words.ts turns it into a sentence.
export class Trouble extends Error {}
type Err = { code?: string; status?: number; name?: string; message?: string } | null;
const ok = <T extends { error: Err }>(r: T): T => {
  if (!r.error) return r;
  const net = r.error.name === "AuthRetryableFetchError" || /fetch|network|load failed/i.test(r.error.message ?? "");
  throw new Trouble(net ? "offline" : (r.error.code ?? "unknown"));
};

export function connect(): Service {
  // Main client stays implicit so password-reset and confirm-email links work on the website even when opened from a phone app.
  const db = createClient(ONLINE.url, ONLINE.key, { auth: { storageKey: "account", flowType: "implicit" }, db: { retry: false } });
  // Separate PKCE-only client used solely for phone OAuth so callbacks are cryptographically bound without affecting email links.
  let pkce: ReturnType<typeof createClient> | null = null;
  const oauthDb = () => (pkce ??= createClient(ONLINE.url, ONLINE.key, { auth: { storageKey: "account-oauth", flowType: "pkce", detectSessionInUrl: false, autoRefreshToken: false }, db: { retry: false } }));
  const person = (u?: User | null): Person | null => (u ? { id: u.id, email: u.email ?? "", name: String(u.user_metadata?.name ?? u.user_metadata?.full_name ?? "") } : null);
  const home = homeAddress();
  return {
    pushClient: () => db,
    bookingNotice: async (name, at) => void ok(await db.rpc("booking_push", { person_name: name, at: new Date(at).toISOString(), link: "/", zone: Intl.DateTimeFormat().resolvedOptions().timeZone })),
    watch: (on) => void db.auth.onAuthStateChange((event, s) => on(person(s?.user), event === "PASSWORD_RECOVERY" ? "new-password" : "")),
    signUp: async (email, password, name) => (ok(await db.auth.signUp({ email, password, options: { data: { name }, emailRedirectTo: home } })).data.session ? "in" : "mail"),
    signIn: async (email, password) => void ok(await db.auth.signInWithPassword({ email, password })),
    signInWithProvider: async (provider) => {
      try {
        const nativeAuth = isPhone ? await phoneAuth() : null;
        await startOAuth({
          provider,
          phone: isPhone,
          scheme: ONLINE.redirectScheme,
          hasAppPlugin: Boolean(nativeAuth),
          redirectTo: authRedirect(isPhone, ONLINE.redirectScheme),
          isEnabled: () => checkProviderEnabled(provider, ONLINE.url, ONLINE.key),
          authorize: async (p, opts) => {
            const client = isPhone ? oauthDb() : db;
            const r = await client.auth.signInWithOAuth({ provider: p, options: opts });
            return { url: r.data?.url, error: r.error };
          },
          markPending: (p) => { try { localStorage.setItem(PENDING_KEY, JSON.stringify(p)); } catch { /* storage blocked */ } },
          openUrl: async (url) => (nativeAuth ? nativeAuth.open(url) : location.assign(url)),
        });
      } catch (e) {
        throw e instanceof Trouble ? e : new Trouble((e as Error).message || "oauth_failed");
      }
    },
    finishOAuth: async (url) => finishOAuth({
      href: url,
      pending: (() => { try { return hasPendingAuth(localStorage.getItem(PENDING_KEY)); } catch { return false; } })(),
      clearPending: () => { try { localStorage.removeItem(PENDING_KEY); } catch { /* storage blocked */ } },
      exchangeCode: (code) => moveSession(code, oauthDb().auth, db.auth, () => { try { localStorage.removeItem("account-oauth"); } catch { /* storage blocked */ } }),
    }).catch((e) => { throw e instanceof Trouble ? e : new Trouble((e as Error).message || "oauth_failed"); }),
    signOut: async () => void ok(await db.auth.signOut({ scope: "local" })),
    forgot: async (email) => void ok(await db.auth.resetPasswordForEmail(email, { redirectTo: home })),
    setPassword: async (password) => void ok(await db.auth.updateUser({ password })),
    rename: async (name) => void ok(await db.auth.updateUser({ data: { name } })),
    remove: async () => {
      // Their photos go first: deleting the account doesn't delete files. No photo storage set up: nothing to remove.
      const me = (await db.auth.getUser()).data.user?.id, box = db.storage.from("private-photos");
      await removeWithPhotos(
        async () => (me ? ((await box.list(me, { limit: 1000 })).data ?? []).map((f) => `${me}/${f.name}`) : []),
        async (names) => void ok(await box.remove(names)),
        async () => void ok(await db.rpc("delete_me")),
      );
      await db.auth.signOut({ scope: "local" });
    },
    admin: {
      is: async () => ok(await db.rpc("is_admin")).data === true,
      saved: async (key) => ok(await db.from("content").select("data, version").eq("key", key).maybeSingle()).data,
      publish: async (k, d, seen) => {
        const r = await db.rpc("publish", { k, d, seen });
        if (r.error?.message.includes("changed elsewhere")) throw new Trouble("changed");
        return Number(ok(r).data);
      },
      unpublish: async (k) => void ok(await db.rpc("unpublish", { k })),
      versions: async (key) => ok(await db.from("versions").select("version, data, saved_at").eq("key", key).order("version", { ascending: false })).data!,
      letters: async (before) => {
        const all = db.from("letters").select("id, sent_at, about, name, email, message, done");
        return ok(await (before === undefined ? all : all.lt("id", before)).order("id", { ascending: false }).limit(200)).data!;
      },
      mark: async (id, done) => void ok(await db.from("letters").update({ done }).eq("id", id)),
      erase: async (id) => void ok(await db.from("letters").delete().eq("id", id)),
      reports: async (before) => {
        const all = db.from("reports").select("id, room, room_name, message_id, author, author_name, text, reporter, reason, done, created_at");
        return ok(await (before === undefined ? all : all.lt("id", before)).order("id", { ascending: false }).limit(200)).data!;
      },
      markReport: async (id, done) => void ok(await db.from("reports").update({ done }).eq("id", id)),
      dropReport: async (id) => void ok(await db.from("reports").delete().eq("id", id)),
      removeMessage: async (report_id) => void ok(await db.rpc("admin_remove_message", { report_id })),
      removePerson: async (report_id) => void ok(await db.rpc("admin_remove_person", { report_id })),
    },
    photos: {
      add: async (bucket, path, photo) => void ok(await db.storage.from(bucket).upload(path, photo, { contentType: photo.type })),
      publicAddress: (path) => db.storage.from("public-photos").getPublicUrl(path).data.publicUrl,
      privateAddress: async (path) => ok(await db.storage.from("private-photos").createSignedUrl(path, 3600)).data!.signedUrl,
      remove: async (path) => void ok(await db.storage.from("private-photos").remove([path])),
    },
    rooms: {
      mine: async () => ok(await db.from("rooms").select("id, name, code, owner").order("made_at")).data!,
      make: async (room_name, my_name) => ok(await db.rpc("make_room", { room_name, my_name })).data as string,
      join: async (invite, my_name) => {
        const r = await db.rpc("join_room", { invite, my_name });
        if (r.error?.message.includes("banned from this room")) throw new Trouble("banned");
        return ok(r).data as string;
      },
      leave: async (r) => void ok(await db.rpc("leave_room", { r })),
      people: async (room) => ok(await db.from("members").select("person, name").eq("room", room).order("name")).data!,
      read: async (room) => ok(await db.from("messages").select("id, person, name, text, sent_at").eq("room", room).order("id", { ascending: false }).limit(200)).data!.reverse(),
      say: async (r, words) => void ok(await db.rpc("say", { r, words })),
      unsay: async (id) => void ok(await db.from("messages").delete().eq("id", id)),
      resetInvite: async (r) => ok(await db.rpc("reset_invite", { r })).data as string,
      kick: async (r, target) => void ok(await db.rpc("kick_from_room", { r, target })),
      block: async (target) => void ok(await db.rpc("block_person", { target })),
      unblock: async (target) => void ok(await db.rpc("unblock_person", { target })),
      blocked: async () => (ok(await db.from("blocks").select("blocked")).data ?? []).map((b) => b.blocked as string),
      report: async (msg_id, why) => {
        const r = await db.rpc("report_message", { msg_id, why });
        if (r.error?.message.includes("no such message")) throw new Trouble("no_message");
        ok(r);
      },
    },
    saves: (owner) => ({
      get: async (app) => ok(await db.from("saves").select("data, rev").eq("owner", owner).eq("app", app).maybeSingle()).data,
      add: async (app, data) => { const r = await db.from("saves").insert({ app, data }); return r.error?.code === "23505" ? false : (ok(r), true); },
      set: async (app, data, rev) => ok(await db.from("saves").update({ data, rev: rev + 1 }).eq("owner", owner).eq("app", app).eq("rev", rev).select("rev")).data!.length > 0,
    }),
  };
}
