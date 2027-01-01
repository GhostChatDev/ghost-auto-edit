// npm run templates -s > TEMPLATES.md : the ready templates as a document, with their pictures.
import { KINDS, TEMPLATES } from "../src/catalog/templates.ts";
import { styleOf } from "../src/catalog/styles.ts";

const out = ["# The templates", "", `${TEMPLATES.length} finished projects. Everything in them works. Try one: \`npm run dev\`, then \`/#/kit\`. Start one:`, "", "```bash", 'npm run new -- --template cafe --name "My Café" --style warm', "```", "", "It copies the template into `src/app/`, which is yours to change, and writes the name, colours, icons and PRODUCT.md. Leave out `--style` to get the look in the picture. Every template works in all 12 styles.", ""];
for (const [k, name] of KINDS) {
  out.push(`## ${name}`, "");
  for (const t of TEMPLATES.filter((x) => x.kind === k))
    out.push(`### ${t.name} (\`${t.id}\`)`, "", `<img src="src/kit/shots/${t.id}.webp" alt="${t.name}" width="480">`, "", `**For:** ${t.use}. ${t.oneLine}`, "", `- **Has:** ${t.parts.join(", ")}`, `- **Main action:** ${t.main}`, `- **Change first:** ${t.edit}`, `- **In the picture:** ${styleOf(t.style).name} (\`${t.style}\`)`, "");
}
out.push("## Make your own", "", "Put a folder in `src/templates/<id>/` with an `index.tsx` (and `logic.ts` for the rules), and add a line to `src/catalog/templates.ts`. Then `npm test`, `npm run build`, `npm run shots -- --only <id>` and `npm run -s templates > TEMPLATES.md`.");
process.stdout.write(`${out.join("\n")}\n`);
