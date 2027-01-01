import { useEffect, type ReactNode } from "react";
import { addressOf, dirOf, mainOf, nameOf, translate, whereIn, wordsIn } from "./languages.ts";
import { SayContext, useSay } from "./say.ts";
import { Accordion, Art, ARTS, type ArtName } from "#src/components/index.ts";
import { Picture } from "#src/components/Art.tsx";
import { Go, usePath, type Page } from "#src/lib/site.tsx";
import { Marquee, Reveal, Tilt } from "#src/motion/index.tsx";
import { styleOf } from "#src/catalog/styles.ts";
import { tintCss } from "#src/catalog/tint.ts";
import { useLive } from "#src/online/content.ts";
import { goodLink, goodPay, revive, srcOf, view, type Art as Pic, type Design, type Section } from "./design.ts";
import { Band, Contact, FindUs, Grid, Hero, Logos, LongText, Newsletter, People, Plan, PriceList, Reviews, Site, Slides, Steps, Video } from "./index.tsx";

// Draws a website made in the studio (src/app/site.json). Same sections as the ready templates.
const pic = (p: Pic | null, first = false): ReactNode => (!p ? null : p.src ? <Picture src={srcOf(p.src, import.meta.env.BASE_URL)} alt={p.alt} first={first} /> : ARTS.includes(p.art as ArtName) ? <Art name={p.art as ArtName} alt={p.alt || undefined} /> : null);
const codesOf = (d: Design) => [mainOf(d), ...(d.langs ?? []).map((l) => l.code)];
// Every page once for each language, with its own address and words.
export const pagesOf = (d: Design): Page[] => codesOf(d).flatMap((code) => {
  const t = translate(d, code);
  return ["", ...t.pages.map((p) => p.path)].map((path): Page => {
    const p = t.pages.find((x) => x.path === path);
    return {
      path: addressOf(d, code, path), title: p ? `${p.name} · ${t.name}` : t.name, description: p?.description || t.description,
      ...(d.lang || d.langs ? { lang: code, dir: dirOf(code) } : {}),
      ...(d.langs ? { others: codesOf(d).map((c) => ({ lang: c, path: addressOf(d, c, path) })) } : {}),
    };
  });
});

function Part({ s, d, top }: { s: Section; d: Design; top: boolean }) {
  const say = useSay();
  if ((s.kind === "reviews" || s.kind === "logos") && !s.items.length) return null; // nothing real yet: nothing shown
  const to = goodLink(s.to), to2 = goodLink(s.to2), band = { id: s.id, title: s.title || undefined, text: s.text || undefined, tone: s.tone };
  switch (s.kind) {
    case "hero": return <Hero title={s.title} text={s.text} tone={s.tone} layout={s.layout as "split"} art={s.layout === "type" ? null : pic(s.picture, true)} actions={([[s.button, to], [s.button2, to2]] as const).filter(([b, t]) => b && t)} />;
    case "words": return <section id={s.id} tabIndex={-1} className={`duo tone-${s.tone}`}>{s.picture ? <Reveal how="wipe" className="duo-art">{pic(s.picture)}</Reveal> : null}<div className="duo-words"><h2>{s.title}</h2>{s.text.split(/\n+/).map((p, i) => <p key={i}>{p}</p>)}{s.button && to ? <Go className="btn btn-quiet" to={to}>{s.button}</Go> : null}</div></section>;
    case "prices": { const half = s.items.length > 5 ? Math.ceil(s.items.length / 2) : s.items.length; return <Band {...band}><Grid min={320}>{[s.items.slice(0, half), s.items.slice(half)].filter((x) => x.length).map((x, i) => <Reveal key={i} i={i}><PriceList items={x.map((o) => [o.title, o.price, o.text] as const)} /></Reveal>)}</Grid></Band>; }
    case "steps": return <Band {...band}><Steps items={s.items.map((o) => [o.title, o.text] as const)} /></Band>;
    case "points": return <Band {...band}><div className="points points-plain">{s.items.map((o, i) => <Reveal key={i} i={i} className="point"><h3>{o.title}</h3><p>{o.text}</p></Reveal>)}</div></Band>;
    case "plans": return <Band {...band}><Grid>{s.items.map((o, i) => <Reveal key={i} i={i}><Plan name={o.title} price={o.price} per="" points={o.text.split("\n").filter((l) => l.trim())} to={to || (goodLink(d.email) || "#content")} best={s.items.length > 1 && i === 1} /></Reveal>)}</Grid></Band>;
    case "questions": return <Band {...band}><Accordion items={s.items.map((o) => [o.title, o.text] as const)} /></Band>;
    case "gallery": return <Band {...band} wide><ul className="wall">{s.items.map((o, i) => <Reveal key={i} as="li" i={i % 2}><div className="wall-one"><Tilt most={4}>{pic(o.picture)}</Tilt><strong>{o.title}</strong><span>{o.text}</span></div></Reveal>)}</ul></Band>;
    case "goods": return <Band {...band} wide><ul className="goods">{s.items.map((o, i) => <Reveal key={i} as="li" i={i % 3}><Tilt most={5}>{pic(o.picture)}</Tilt><div className="good"><div><h3>{o.title}</h3><p>{o.text}</p></div><strong>{o.price}</strong></div><div className="good-pay">{goodPay(o.pay) ? <a className="btn btn-primary" href={goodPay(o.pay)} aria-label={`${say("Buy")} ${o.title}`}>{say("Buy")}</a> : null}{s.button && goodLink(d.email) ? <a className="btn btn-quiet" href={`${goodLink(d.email)}?subject=${encodeURIComponent(`${say("Order")}: ${o.title}`)}&body=${encodeURIComponent(`${say("I'd like to order")}: ${o.title} (${o.price}).\n\n${say("How many:")}\n${say("My address:")}\n`)}`} aria-label={`${s.button}: ${o.title}`}>{s.button}</a> : null}</div></Reveal>)}</ul></Band>;
    case "times": return <Band {...band}><ol className="times">{s.items.map((o, i) => <li key={i}><time>{o.price}</time><strong>{o.title}</strong><span>{o.text}</span></li>)}</ol></Band>;
    case "strip": return <div className={`strip tone-${s.tone}`}>{s.items.length ? <Marquee seconds={Math.max(12, s.items.length * 5)}>{s.items.map((o, i) => <b key={i}>{o.title}</b>)}</Marquee> : null}</div>;
    case "text": { const H = top ? "h1" : "h2"; return <section id={s.id} tabIndex={-1} className={`tone-${s.tone}`}><div className="read long"><H>{s.title}</H><LongText text={s.text} /></div></section>; }
    case "reviews": return <Band {...band}><Reviews items={s.items.map((o) => ({ who: o.title, from: o.price, text: o.text }))} /></Band>;
    case "team": return <Band {...band}><People items={s.items.map((o) => ({ name: o.title, does: o.price, text: o.text, picture: pic(o.picture) }))} /></Band>;
    case "logos": return <Band {...band}><Logos items={s.items.map((o) => ({ name: o.title, picture: o.picture ? pic({ ...o.picture, alt: o.picture.alt || o.title }) : undefined }))} /></Band>;
    case "video": return <Band {...band}><Video key={s.to} to={s.to} title={s.title || say("Video")} picture={pic(s.picture)} /></Band>;
    case "map": return <Band {...band} text={undefined}><FindUs place={s.text} picture={pic(s.picture)} /></Band>;
    case "newsletter": return <Band {...band}><Newsletter email={d.email} button={s.button || undefined} /></Band>;
    case "slides": return <Band {...band} wide><Slides label={s.title || say("Photos")} items={s.items.map((o) => ({ text: o.title, picture: pic(o.picture) }))} /></Band>;
    case "contact": return <Band {...band}><Contact email={d.email} about={s.title || "Message"} button={s.button || "Send"} /></Band>;
  }
}

// `live`: show what was saved on the admin page. The studio turns it off: it shows what you are editing.
export function Built({ design: built, live = true }: { design: Design; live?: boolean }) {
  const design = useLive("site", built, revive, live);
  const { code, page: path } = whereIn(design, usePath());
  const shown = translate(design, code), d = view(shown, path);
  const at = (place: string) => d.pages.filter((p) => p.place === place).map((p) => [p.name, addressOf(design, code, p.path)] as const);
  const languages = design.langs ? codesOf(design).map((c) => ({ code: c, name: nameOf(c), to: addressOf(design, c, path), current: c === code })) : undefined;
  const marked = Boolean(design.lang || design.langs), words = wordsIn(design, code);
  useEffect(() => {
    if (!marked) return;
    document.documentElement.lang = code;
    document.documentElement.dir = dirOf(code);
  }, [code, marked]);
  // The main button is the first page's; a place on that page is only offered there.
  const first = shown.sections.find((s) => s.kind === "hero"), own = path ? undefined : first;
  const hero = d.sections.find((s) => s.kind === "hero"), css = tintCss(d.colour, styleOf(d.style));
  const lead = own ?? (first && !first.to.startsWith("#") ? first : hero);
  const main = lead && lead.button && goodLink(lead.to) ? ([lead.button, goodLink(lead.to)] as const) : undefined;
  return (
    <SayContext.Provider value={words}>
      {css ? <style>{css}</style> : null}
      <Site name={d.name} home={addressOf(design, code, "")} languages={languages} links={[...d.sections.filter((s) => s.menu).map((s) => [s.menu, `#${s.id}`] as const), ...at("top")]} action={main} foot={<><p>{d.foot || d.name}</p>{at("foot").length ? <nav aria-label={words["More"]?.trim() || "More"}>{at("foot").map(([t, to]) => <Go key={to} to={to}>{t}</Go>)}</nav> : null}</>}>
        {d.sections.map((s, i) => <div key={s.id} data-part={s.id}><Part s={s} d={d} top={!i && s.kind === "text"} /></div>)}
      </Site>
    </SayContext.Provider>
  );
}
