import { useContext, useEffect, useState } from "react";
import { Art, Picture, type ArtName } from "#src/components/index.ts";
import { Reveal } from "#src/motion/index.tsx";
import { Band, Site } from "#src/web/index.tsx";
import { Go, SiteContext, type Page } from "#src/lib/site.tsx";
import { useLive, type Editable } from "#src/online/content.ts";
import { reviveBlog, type Post } from "#src/online/shapes.ts";
import { srcOf } from "#src/web/design.ts";

// A blog or magazine. Add a post to POSTS (newest first) and it gets its own page, its own title and its place in the list.
// Or write posts on the admin page (ADMIN.md): those have an address like /#post-name until you add them here.
const NAME = "Slow Weekend";
const POSTS: Post[] = [
  { id: "the-first-hill", title: "The first hill is the hardest, so start with a small one", day: "14 May", art: "hills", line: "How to begin walking when you'd rather not.", text: ["Every walking book begins with boots. Begin with twenty minutes instead. Go out of your door, turn left, and come back when the time is half gone.", "## Pick a hill you can see", "A hill you can see from your window is worth ten in a guidebook. You already know the way, and you'll look at it differently on Monday.", "## Stop before you're tired", "The walk you'll repeat is the one that ended a little too early. Save the view for next week."] },
  { id: "two-loaves", title: "Two loaves, one bowl, no plan", day: "2 May", art: "plate", line: "Bread for people who forget about bread.", text: ["Mix flour, water, salt and very little yeast before you go to bed. That's the whole trick: time does the work you were going to do.", "## In the morning", "Shape it badly. Bake it hot, in a pot with a lid. It'll look better than you deserve."] },
  { id: "a-lamp-in-the-corner", title: "Turn off the big light", day: "20 April", art: "lamp", line: "One small lamp changes a whole evening.", text: ["Rooms feel tired because they're lit like offices. Put one lamp in the darkest corner, low down, and switch off the ceiling.", "## What changes", "People sit closer. Voices drop. You go to bed when you're sleepy, and not when the film ends."] },
  { id: "read-badly", title: "Read badly, but every day", day: "6 April", art: "book", line: "Ten pages is a good evening.", text: ["Give up on books you don't like. Read the end first if you want to. Nobody is marking this.", "## Ten pages", "Ten pages a night is around twenty books a year. That's more than most people who say that they love reading."] },
];
export const pages: Page[] = [{ path: "/", title: `${NAME}: small things worth doing`, description: "Short pieces about walking, cooking, reading and doing less." }, ...POSTS.map((p) => ({ path: `/${p.id}/`, title: `${p.title} | ${NAME}`, description: p.line }))];
const BUILT = { posts: POSTS };
export const editable: Editable = { key: "blog", built: BUILT, revive: reviveBlog };

const to = (p: Post) => (POSTS.some((b) => b.id === p.id) ? `/${p.id}/` : `#${p.id}`);
const picture = (p: Post) => (p.src ? <Picture src={srcOf(p.src, import.meta.env.BASE_URL)} alt={p.alt ?? ""} /> : <Art name={p.art as ArtName} />);

export default function Blog() {
  const { path, preview } = useContext(SiteContext);
  const { posts } = useLive("blog", BUILT, reviveBlog, !preview);
  const [hash, setHash] = useState("");
  useEffect(() => {
    const read = () => setHash(location.hash.slice(1));
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const post = posts.find((p) => p.id === hash) ?? posts.find((p) => path === `/${p.id}/`);
  const added = post && post.id === hash;
  useEffect(() => { if (added) scrollTo(0, 0); }, [added, hash]);
  const [first, ...rest] = posts;
  return (
    <Site name={NAME} links={[["All pieces", "/"]]} foot={<p>{NAME}. Sample writing: replace it with yours.</p>}>
      {post ? (
        <article className="article">
          <div className="read-bar" aria-hidden="true" />
          <header><h1 className="enter">{post.title}</h1><p>{post.line} <time>{post.day}</time></p></header>
          <div className="article-art">{picture(post)}</div>
          <div className="read">{post.text.map((t, i) => (t.startsWith("## ") ? <h2 key={i}>{t.slice(3)}</h2> : <p key={i}>{t}</p>))}</div>
          <nav className="read" aria-label="More to read"><h2>Read next</h2>{posts.filter((p) => p !== post).slice(0, 2).map((p) => <p key={p.id}><Go to={to(p)}>{p.title}</Go></p>)}</nav>
        </article>
      ) : (
        <>
          <section className="cover"><Go to={to(first)}><div className="cover-art">{picture(first)}</div><div className="cover-words"><h1 className="enter">{first.title}</h1><p>{first.line}</p><time>{first.day}</time></div></Go></section>
          <Band title="Earlier"><ul className="posts">{rest.map((p) => <Reveal key={p.id} as="li"><Go to={to(p)}><span className="post-art">{picture(p)}</span><span><strong>{p.title}</strong><span>{p.line}</span><time>{p.day}</time></span></Go></Reveal>)}</ul></Band>
        </>
      )}
    </Site>
  );
}
