import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button, Field } from "../components/index.ts";
import { PictureField, SectionFields } from "../studio/Fields.tsx";
import { Languages } from "../studio/Languages.tsx";
import { toTranslate } from "../web/languages.ts";
import type { Post, Thing } from "../online/shapes.ts";
import * as D from "../web/design.ts";

// The forms: a studio website, a shop's products, or a blog's posts. Nothing is saved here: it only changes the draft.
type Said = (text: string, undo?: () => void) => void;

export function SiteEditor({ design, onChange }: { design: D.Design; onChange: (d: D.Design) => void }) {
  const [page, setPage] = useState(""), [at, setAt] = useState("");
  const d = D.view(design, page), s = d.sections.find((x) => x.id === at) ?? d.sections[0];
  const details = (key: "name" | "description" | "email" | "foot", label: string, most: number) => <Field label={label} maxLength={most} value={design[key]} onChange={(e) => onChange({ ...design, [key]: e.target.value })} />;
  return (
    <div className="form">
      {details("name", "Name", 80)}{details("description", "In one line", 300)}{details("email", "Your email (visitors can see it)", 120)}{details("foot", "Bottom of the page", 300)}
      {design.pages.length ? <Field as="select" label="Page" value={page} onChange={(e) => (setPage(e.target.value), setAt(""))}><option value="">Home</option>{design.pages.map((p) => <option key={p.path} value={p.path}>{p.name}</option>)}</Field> : null}
      {s ? (
        <>
          <Field as="select" label="Section" value={s.id} onChange={(e) => setAt(e.target.value)}>{d.sections.map((x) => <option key={x.id} value={x.id}>{D.KINDS[x.kind].name}{x.title ? `: ${x.title}` : ""}</option>)}</Field>
          <SectionFields key={s.id} s={s} design={d} onPut={(c) => onChange(D.within(design, page, (v) => D.change(v, s.id, c)))} />
        </>
      ) : <p className="muted">This page has no sections.</p>}
      {toTranslate(design).length ? <Languages d={design} onPut={onChange} /> : null}
    </div>
  );
}

// Typed as 12.50 or 12,50; kept in cents. Something else gives 0, and Save says so.
function Price({ cents, onChange }: { cents: number; onChange: (c: number) => void }) {
  const [typed, setTyped] = useState(cents ? (cents / 100).toFixed(2) : "");
  const read = (v: string) => (/^\d{1,7}([.,]\d{1,2})?$/.test(v.trim()) ? Math.round(Number(v.trim().replace(",", ".")) * 100) : 0);
  return <Field label="Price" inputMode="decimal" value={typed} error={read(typed) ? undefined : "Write a price, like 12.50"} onChange={(e) => (setTyped(e.target.value), onChange(read(e.target.value)))} />;
}

// Ids only have to be different. A new post gets its address from its title when you save (Admin.tsx).
const freeId = (start: string) => `${start}-${Date.now().toString(36)}`;

export function ShopEditor({ things, onChange, say }: { things: Thing[]; onChange: (t: Thing[]) => void; say: Said }) {
  const set = (id: string, c: Partial<Thing>) => onChange(things.map((t) => (t.id === id ? { ...t, ...c } : t)));
  return (
    <div className="form">
      {things.map((t) => (
        <fieldset key={t.id} className="card box-pad">
          <legend className="visually-hidden">{t.name || "New product"}</legend>
          <Field label="Name" maxLength={200} value={t.name} onChange={(e) => set(t.id, { name: e.target.value })} />
          <Price cents={t.cents} onChange={(cents) => set(t.id, { cents })} />
          <Field label="One line" maxLength={300} value={t.line} onChange={(e) => set(t.id, { line: e.target.value })} />
          <PictureField label="Picture" value={{ art: t.art, src: t.src, alt: t.alt ?? "" }} onChange={(p) => set(t.id, { art: p?.art ?? "", src: p?.src, alt: p?.alt })} />
          <Button kind="ghost" onClick={() => (onChange(things.filter((x) => x.id !== t.id)), say(`${t.name || "Product"} removed`, () => onChange(things)))}><Trash2 size={18} aria-hidden="true" /> Remove {t.name || "product"}</Button>
        </fieldset>
      ))}
      <Button onClick={() => onChange([...things, { id: freeId("thing"), name: "", cents: 0, line: "", art: "vase" }])}><Plus size={18} aria-hidden="true" /> Add a product</Button>
    </div>
  );
}

export function BlogEditor({ posts, onChange, say }: { posts: Post[]; onChange: (p: Post[]) => void; say: Said }) {
  const [at, setAt] = useState("");
  const p = posts.find((x) => x.id === at) ?? posts[0];
  const set = (c: Partial<Post>) => onChange(posts.map((x) => (x === p ? { ...x, ...c } : x)));
  const add = () => {
    const post: Post = { id: freeId("new"), title: "New post", day: new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long" }), art: "book", line: "", text: [""] };
    onChange([post, ...posts]);
    setAt(post.id);
  };
  return (
    <div className="form">
      <Button onClick={add}><Plus size={18} aria-hidden="true" /> Write a new post</Button>
      <Field as="select" label="Post" value={p.id} onChange={(e) => setAt(e.target.value)}>{posts.map((x) => <option key={x.id} value={x.id}>{x.title || "No title"}</option>)}</Field>
      <Field label="Title" maxLength={200} value={p.title} onChange={(e) => set({ title: e.target.value })} />
      <Field label="Day" maxLength={40} value={p.day} onChange={(e) => set({ day: e.target.value })} />
      <Field label="Short line" maxLength={300} value={p.line} onChange={(e) => set({ line: e.target.value })} />
      <Field as="textarea" rows={12} label="Text" hint="An empty line starts a new paragraph. Start a line with ## for a heading." value={p.text.join("\n\n")} onChange={(e) => set({ text: e.target.value.split("\n\n") })} />
      <PictureField key={p.id} label="Picture" value={{ art: p.art, src: p.src, alt: p.alt ?? "" }} onChange={(x) => set({ art: x?.art ?? "", src: x?.src, alt: x?.alt })} />
      {posts.length > 1 ? <Button kind="ghost" onClick={() => (onChange(posts.filter((x) => x !== p)), say(`${p.title || "Post"} removed`, () => onChange(posts)))}><Trash2 size={18} aria-hidden="true" /> Remove this post</Button> : null}
    </div>
  );
}
