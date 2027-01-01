# Design

Your app's look comes from its **style**: one of the 12 in `src/catalog/styles.ts`, chosen in the kit or with
`npm run pick -- --style <id>`. The picker writes the style into `src/styles/tokens.css` (between `@style:begin` and
`@style:end`); everything else in the app uses only those tokens. This file says what the tokens mean and the rules.

## The tokens
| Token | What it's for |
|---|---|
| `--bg`, `--surface`, `--surface-raised` | The page, cards and sheets, quiet buttons and wells |
| `--ink`, `--muted` | Text, and secondary text |
| `--border` | Lines and outlines (black in Bold, navy in Sunny) |
| `--primary`, `--on-primary`, `--primary-text` | The one main action, its label, and the primary colour used as text |
| `--accent`, `--on-accent`, `--accent-soft` | Small marks of delight (ticks, dots), the tick on them, soft highlights |
| `--sage` | Quiet fills: progress bars, selected text |
| `--danger` | Deleting and errors |
| `--font-body`, `--font-display`, `--display-weight`, `--display-case` | Reading text, headings (some styles use capitals) |
| `--radius-sm/md/lg`, `--border-w`, `--shadow`, `--btn-shadow` | Corners, outline width, card and button shadows (soft, hard, glow or none) |
| `--space-xs…xl`, `--tap` | Spacing (4 to 32), the 44 px touch size |
| `--fast`, `--calm`, `--enter`, `--rise`, `--ease`, `--spring` | How things move (MOTION.md) |

## Make your own style
Copy a style in `src/catalog/styles.ts`, give it a new `id`, change the colours, then:

```bash
npm test
```

The design test checks every text colour on every background in light and dark, and names any that's too faint.
Then `npm run pick -- --style <your id>` writes it into tokens.css. `AI-PROMPTS.md` has a prompt to have an AI design one.

## The rules
1. **One main action per screen**, in the primary colour (`btn-primary`). Everything else is quiet or ghost.
2. **The accent is for small marks only**: ticks, dots, highlights. Never for body text.
3. **Only token colours.** No hex codes in components. A new colour is a new field in the style, in both modes.
4. **Readable everywhere**: every text colour on its background passes 4.5:1 (3:1 for big marks). `tests/design.test.ts` checks every style.
5. **Fingers first**: everything pressable is at least 44 px tall.
6. **Every screen has its states**: empty (what it's for and the one thing to do), loading, error (what happened, what to do), and full.
7. **Nothing lost by accident**: anything deleted can be undone from the toast, or is asked about first.
8. **Movement comes from the style** (`--fast --calm --enter --rise --ease --spring`, MOTION.md). Never your own numbers. Respect "reduce motion" (base.css turns it off).
9. **Keyboard and screen readers**: a visible focus ring, every icon button has a label, sheets keep focus inside and give it back.
10. **No sideways scrolling** at any width.

## Type
Each style names a body font and a display font; `src/lib/fonts.ts` loads only the ones your style uses. They are
bundled with the app (`@fontsource`), so no font site is called. Body text is 16 px; labels and buttons 600 weight.

## Components
Import from `#src/components/index.ts`. Each one works with a keyboard, a finger and a screen reader.

| For | Parts |
|---|---|
| Doing | `Button` (primary, quiet, ghost, danger; `icon` needs an `aria-label`), `Switch`, `Choice`, `Stepper`, `Field` (input, select, textarea, with hint and error) |
| Showing | `Row`, `Badge`, `Avatar`, `Stat`, `Meter`, `Ring`, `Bars`, `Accordion`, `Art`, `Picture` |
| Telling | `Toast` and `useToast` (with Undo), `EmptyState`, `Waiting`, `Trouble`, `Problem` |
| Frames | `AppShell` (apps: bar, tabs, settings), `Sheet` (from the bottom on phones, a dialog on wide screens) |

**Websites** (`#src/web/index.tsx`): `Site`, `Hero`, `Band`, `Grid`, `PriceList`, `Steps`, `Plan`, `Contact`.
**Games** (`#src/game/index.tsx`): `CanvasGame`, `GameFrame`, `GameCard`, `useBest`.

## Websites that don't look like all the others
1. Say the real thing in the first line, in words only this business would use.
2. Never the same layout twice in a row. No row of three equal cards straight after the first screen.
3. Left before centre. Centre only something short that stands alone.
4. One strong picture beats six small icons.
5. Big type is a picture too: let one headline be very large.
6. Give one section a full colour (`tone="main"` or `"ink"`), and leave the rest quiet.

## Mascot
The kit has a simple drawing (a paper list with a tick). Give your app its own: a small, friendly character or
object, drawn with the token colours, shown on empty screens and at moments of success. Keep it under 3 KB as SVG.

## Review before shipping
Check at 390 px (phone), 820 px (tablet) and 1280 px (desktop), light and dark. No sideways scroll, nothing cut
off, no overlapping text, no faint labels. `design/screens/` shows how the kit and the demo should look.
