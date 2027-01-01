import { useState } from "react";
import { Button } from "#src/components/index.ts";
import { Site } from "#src/web/index.tsx";
import { Go, usePath, type Page } from "#src/lib/site.tsx";

// Help pages for a product. Each entry in DOCS is a page; "$ " lines become commands with a Copy button.
const NAME = "Kettle";
const DOCS: { id: string; title: string; line: string; text: string[] }[] = [
  { id: "", title: "Start in five minutes", line: "Install Kettle and boil your first page.", text: ["You need a computer with Node. That's all.", "## Install", "$ npm install kettle", "## Make a page", "$ npx kettle new hello", "Open the folder it made. The file called page.md is your page: change a word, save it, and look at the browser."] },
  { id: "write", title: "Write a page", line: "Headings, lists and pictures.", text: ["A page is plain text. Leave an empty line between paragraphs.", "## Headings", "Start a line with two hash signs. Kettle builds the contents list from your headings.", "## Pictures", "Put the picture in the same folder and write its name. Always say what's in it, for people who can't see it."] },
  { id: "publish", title: "Put it online", line: "One command, any host.", text: ["Kettle makes plain files, so every host can serve them.", "$ npx kettle build", "Upload the folder called out. If a link is broken, the command says which one and stops."] },
  { id: "problems", title: "When it goes wrong", line: "The three things that usually happen.", text: ["## The page is empty", "Check that the file ends in .md.", "## The command isn't found", "Close the terminal and open it again.", "## Pictures don't show", "The name has to match exactly, capitals too."] },
];
const at = (id: string) => (id ? `/${id}/` : "/");
export const pages: Page[] = DOCS.map((d) => ({ path: at(d.id), title: `${d.title} | ${NAME} help`, description: d.line }));

function Command({ text }: { text: string }) {
  const [said, setSaid] = useState("Copy");
  const copy = () => navigator.clipboard.writeText(text).then(() => setSaid("Copied"), () => setSaid("Select it to copy"));
  return <div className="code"><code>{text}</code><Button onClick={copy}><span aria-live="polite">{said}</span></Button></div>;
}

export default function Docs() {
  const path = usePath();
  const n = Math.max(0, DOCS.findIndex((d) => at(d.id) === path));
  const d = DOCS[n], next = DOCS[n + 1];
  return (
    <Site name={`${NAME} help`} links={[]} foot={<p>{NAME}. Sample help pages: write your own in their place.</p>}>
      <div className="docs">
        <nav aria-label="Help pages"><ul>{DOCS.map((x) => <li key={x.id}><Go to={at(x.id)} aria-current={x === d ? "page" : undefined}>{x.title}</Go></li>)}</ul></nav>
        <article className="read"><h1>{d.title}</h1><p className="lead">{d.line}</p>{d.text.map((t) => (t.startsWith("## ") ? <h2 key={t}>{t.slice(3)}</h2> : t.startsWith("$ ") ? <Command key={t} text={t.slice(2)} /> : <p key={t}>{t}</p>))}{next ? <p className="next"><Go className="btn btn-primary" to={at(next.id)}>Next: {next.title}</Go></p> : null}</article>
      </div>
    </Site>
  );
}
