import { useId, useState } from "react";
import { ArrowDown, ArrowUp, ImagePlus, Plus, Trash2 } from "lucide-react";
import { Art, ARTS, Button, Field } from "../components/index.ts";
import { drop, goodLink, goodPay, item, KINDS, LAYOUTS, MOST, shift, srcOf, TONES, type Art as Pic, type Design, type Item, type Section } from "../web/design.ts";
import { shrink } from "../online/photos.ts";
import { videoOf } from "../web/outside.ts";

// The form for one section, made from what KINDS says it has. `key` names the field, so typing in it is one Undo step.
type Put = (c: Partial<Section>, key?: string) => void;
const cut = { maxLength: MOST.text };

export function PictureField({ label, value, onChange }: { label: string; value: Pic | null; onChange: (p: Pic | null, key?: string) => void }) {
  const [wrong, setWrong] = useState("");
  const id = useId();
  const take = async (f?: File) => {
    if (!f) return;
    try {
      onChange({ art: "", src: await shrink(f), alt: value?.src ? value.alt : "" });
      setWrong("");
    } catch {
      setWrong("This file couldn't be opened as a picture. Use a JPG, PNG or WebP.");
    }
  };
  return (
    <fieldset className="st-pics">
      <legend>{label}</legend>
      <div className="st-art">
        {ARTS.map((a) => <button key={a} type="button" aria-label={`Drawing: ${a}`} aria-pressed={!value?.src && value?.art === a} onClick={() => onChange({ art: a, alt: "" })}><Art name={a} /></button>)}
        <button type="button" aria-pressed={!value} onClick={() => onChange(null)}>None</button>
        <label htmlFor={id} className={value?.src ? "is-on" : ""}>{value?.src ? <img src={srcOf(value.src, import.meta.env.BASE_URL)} alt="" /> : <ImagePlus size={20} aria-hidden="true" />}<span className="visually-hidden">Use your own picture</span><input id={id} type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => (void take(e.target.files?.[0]), (e.target.value = ""))} /></label>
      </div>
      {wrong ? <p className="is-error" role="alert">{wrong}</p> : null}
      {value ? <Field label="What it shows" hint="Read out to people who can't see it" maxLength={200} value={value.alt} onChange={(e) => onChange({ ...value, alt: e.target.value }, "alt")} /> : null}
    </fieldset>
  );
}

function ButtonField({ n, words, to, design, self, onPut }: { n: string; words: string; to: string; design: Design; self: string; onPut: (words: string, to: string, key?: string) => void }) {
  const places = [...design.sections.filter((s) => s.id !== self && s.kind !== "strip" && s.kind !== "hero").map((s) => [`#${s.id}`, `This page: ${s.title || KINDS[s.kind].name}`] as const), ["/", "Page: Home"] as const, ...design.pages.map((p) => [`/${p.path}/`, `Page: ${p.name}`] as const)];
  const place = places.some(([v]) => v === to);
  const [own, setOwn] = useState(!place && Boolean(to));
  return (
    <div className="st-pair">
      <Field label={`${n}: words`} maxLength={60} value={words} placeholder="No button" onChange={(e) => onPut(e.target.value, to, `${n}w`)} />
      {words ? <Field as="select" label={`${n}: goes to`} value={place ? to : own ? "own" : ""} onChange={(e) => (setOwn(e.target.value === "own"), onPut(words, e.target.value === "own" ? "" : e.target.value))}><option value="">Choose</option>{places.map(([v, t]) => <option key={v} value={v}>{t}</option>)}<option value="own">A web address, email or phone</option></Field> : null}
      {words && own && !place ? <Field label={`${n}: address`} value={to} placeholder="example.com, you@example.com or 555 0142" onChange={(e) => onPut(words, e.target.value, `${n}t`)} error={to && !goodLink(to) ? "Write a web address, an email or a phone number." : undefined} /> : null}
    </div>
  );
}

function Items({ s, onPut }: { s: Section; onPut: Put }) {
  const k = KINDS[s.kind].item!;
  const set = (n: number, c: Partial<Item>, key?: string) => onPut({ items: s.items.map((x, i) => (i === n ? { ...x, ...c } : x)) }, key && `i${n}${key}`);
  return (
    <div className="st-items">
      {s.items.map((x, n) => (
        <fieldset key={n} className="st-item">
          <legend>{k.name} {n + 1}</legend>
          <div className="st-tools">
            <Button kind="ghost" icon aria-label={`Move ${k.name.toLowerCase()} ${n + 1} up`} disabled={!n} onClick={() => onPut({ items: shift(s.items, n, -1) })}><ArrowUp size={18} aria-hidden="true" /></Button>
            <Button kind="ghost" icon aria-label={`Move ${k.name.toLowerCase()} ${n + 1} down`} disabled={n === s.items.length - 1} onClick={() => onPut({ items: shift(s.items, n, 1) })}><ArrowDown size={18} aria-hidden="true" /></Button>
            <Button kind="ghost" icon aria-label={`Remove ${k.name.toLowerCase()} ${n + 1}`} onClick={() => onPut({ items: drop(s.items, n) })}><Trash2 size={18} aria-hidden="true" /></Button>
          </div>
          <Field label={k.title} value={x.title} {...cut} onChange={(e) => set(n, { title: e.target.value }, "a")} />
          {k.price ? <Field label={k.price} maxLength={60} value={x.price} onChange={(e) => set(n, { price: e.target.value }, "b")} /> : null}
          {k.text ? <Field as={k.long ? "textarea" : "input"} label={k.text} value={x.text} {...cut} onChange={(e: { target: { value: string } }) => set(n, { text: e.target.value }, "c")} /> : null}
          {k.pay ? <Field label="Payment link, if you have one" hint="From Stripe: people pay for this with a card (PAY.md)" type="url" maxLength={500} placeholder="https://buy.stripe.com/..." value={x.pay ?? ""} onChange={(e) => set(n, { pay: e.target.value }, "d")} error={x.pay && !goodPay(x.pay) ? "Copy the whole link. It starts with https://" : undefined} /> : null}
          {k.picture ? <PictureField label="Picture" value={x.picture} onChange={(p, key) => set(n, { picture: p }, key)} /> : null}
        </fieldset>))}
      <Button disabled={s.items.length >= MOST.items} onClick={() => onPut({ items: [...s.items, item(k.picture ? { picture: { art: "hills", alt: "" } } : {})] })}><Plus size={18} aria-hidden="true" /> {k.name}</Button>
      {s.kind === "plans" ? <p className="muted">The second choice stands out.</p> : null}
    </div>
  );
}

export function SectionFields({ s, design, onPut }: { s: Section; design: Design; onPut: Put }) {
  const k = KINDS[s.kind], has = (p: (typeof k.has)[number]) => k.has.includes(p);
  const plainButton = s.kind === "contact" || s.kind === "goods" || s.kind === "newsletter";
  return (
    <div className="st-fields">
      {has("title") ? <Field as="textarea" rows={2} label="Heading" {...cut} value={s.title} onChange={(e) => onPut({ title: e.target.value.replace(/\n/g, " ") }, "title")} /> : null}
      {has("text") ? <Field as="textarea" rows={3} label="Text" {...cut} value={s.text} onChange={(e) => onPut({ text: e.target.value }, "text")} /> : null}
      {has("long") ? <Field as="textarea" rows={16} label="Text" maxLength={MOST.long} hint="## starts a heading, - a line in a list, an empty line a new paragraph" value={s.text} onChange={(e) => onPut({ text: e.target.value }, "text")} /> : null}
      {has("place") ? <Field as="textarea" rows={3} label="Address" hint="Write it as on an envelope" {...cut} value={s.text} onChange={(e) => onPut({ text: e.target.value }, "text")} /> : null}
      {has("video") ? <Field label="Address of the video" hint="From YouTube or Vimeo, or your own file: put it in public/videos and write videos/name.mp4" maxLength={500} value={s.to} onChange={(e) => onPut({ to: e.target.value }, "to")} error={s.to && !videoOf(s.to) ? "Copy the address from YouTube or Vimeo, or write videos/name.mp4." : undefined} /> : null}
      {s.kind === "reviews" || s.kind === "logos" ? <p className="muted">Only real ones, used with their OK. It stays hidden while it's empty.</p> : null}
      {has("button") && plainButton ? <Field label="Words on the button" maxLength={60} value={s.button} onChange={(e) => onPut({ button: e.target.value }, "button")} hint="It goes to the email in Details, or where your forms go (ONLINE.md)" /> : null}
      {has("button") && !plainButton ? <ButtonField key={`${s.id}1`} n={has("button2") ? "Main button" : "Button"} words={s.button} to={s.to} design={design} self={s.id} onPut={(button, to, key) => onPut({ button, to }, key)} /> : null}
      {has("button2") ? <ButtonField key={`${s.id}2`} n="Second button" words={s.button2} to={s.to2} design={design} self={s.id} onPut={(button2, to2, key) => onPut({ button2, to2 }, key)} /> : null}
      {has("layout") ? <Field as="select" label="Shape" value={s.layout} onChange={(e) => onPut({ layout: e.target.value })}>{LAYOUTS.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Field> : null}
      {has("picture") && !(s.kind === "hero" && s.layout === "type") ? <PictureField label="Picture" value={s.picture} onChange={(picture, key) => onPut({ picture }, key)} /> : null}
      {has("items") ? <Items s={s} onPut={onPut} /> : null}
      {has("tone") ? <Field as="select" label="Background" value={s.tone} onChange={(e) => onPut({ tone: e.target.value as Section["tone"] })}>{TONES.map(([v, t]) => <option key={v} value={v}>{t}</option>)}</Field> : null}
      {has("menu") ? <Field label="Name in the menu" hint="Leave empty to keep it out of the menu" maxLength={40} value={s.menu} onChange={(e) => onPut({ menu: e.target.value }, "menu")} /> : null}
    </div>
  );
}
