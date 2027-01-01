import { Art, type ArtName } from "#src/components/index.ts";
import { Reveal, Tilt } from "#src/motion/index.tsx";
import { Band, Contact, Hero, Site } from "#src/web/index.tsx";
import { Go, usePath, type Page } from "#src/lib/site.tsx";

// A portfolio with a page for each piece of work. Add a piece to WORK and its page appears by itself.
const NAME = "Ines Moreau";
const EMAIL = "studio@example.com";
const WORK: { id: string; name: string; kind: string; art: ArtName; line: string; story: string[] }[] = [
  { id: "night-swim", name: "Night Swim", kind: "Festival poster", art: "waves", line: "A poster you can find in the dark.", story: ["The festival starts at sunset, so the poster had to work by street light. One moon, three waves, two flat inks.", "It was printed at full size for bus stops and cut down for tickets without losing the swimmer."] },
  { id: "slow-lamp", name: "Slow Lamp", kind: "Product pictures", art: "lamp", line: "One lamp, drawn the way it lights a room.", story: ["The maker wanted to show the light more than the lamp. So the light became the largest shape in every picture.", "The same drawing runs on the box, the leaflet and the shop window."] },
  { id: "north-ridge", name: "North Ridge", kind: "Trail map", art: "hills", line: "A map that shows how steep it feels.", story: ["Walkers told us that contour lines didn't help them. Layers of colour did.", "Each ridge has its own tone, so you always know which hill you are looking at."] },
  { id: "field-notes", name: "Field Notes", kind: "Book cover", art: "book", line: "A quiet cover for a book about birdsong.", story: ["The author asked for no birds on the cover. We kept the pages open instead, and let one round shape be the song."] },
];
export const pages: Page[] = [
  { path: "/", title: `${NAME}, illustrator`, description: "Posters, maps and books in a few flat colours." },
  ...WORK.map((w) => ({ path: `/${w.id}/`, title: `${w.name}, ${w.kind.toLowerCase()} by ${NAME}`, description: w.line })),
];

export default function Portfolio() {
  const path = usePath();
  const w = WORK.find((x) => path === `/${x.id}/`);
  const next = w ? WORK[(WORK.indexOf(w) + 1) % WORK.length] : null;
  return (
    <Site name={NAME} links={[["Work", w ? "/" : "#work"], ["Write to me", "#write"]]} foot={<p>{NAME}. Sample work: put your own in its place.</p>}>
      {w && next ? (
        <>
          <Hero layout="under" title={w.name} text={`${w.kind}. ${w.line}`} art={<Art name={w.art} alt={w.line} />} />
          <Band><div className="read">{w.story.map((p) => <p key={p}>{p}</p>)}<p><Go to={`/${next.id}/`}>Next: {next.name}</Go></p></div></Band>
        </>
      ) : (
        <>
          <Hero layout="type" title="I draw posters, maps and books in a few flat colours." text="Ines Moreau, illustrator. Taking new work from March." />
          <Band id="work" wide>
            <ul className="wall">{WORK.map((x, i) => <Reveal key={x.id} as="li" i={i % 2}><Go to={`/${x.id}/`}><Tilt most={4}><Art name={x.art} /></Tilt><strong>{x.name}</strong><span>{x.kind}</span></Go></Reveal>)}</ul>
          </Band>
        </>
      )}
      <Band id="write" tone="soft" title="Have something to draw?" text="Tell me what it's for and when you need it."><Contact email={EMAIL} about="New work" /></Band>
    </Site>
  );
}
