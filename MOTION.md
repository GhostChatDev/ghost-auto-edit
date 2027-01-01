# Movement

See every movement, play it, and copy its code: `npm run dev`, then open `/#/kit/motion`.

## The idea
Movement tells people something: this arrived, this changed, this worked. It is quick, it never makes anyone wait, and it takes its character from the style.

| Token | What it is | calm | snappy | bouncy | still |
|---|---|---|---|---|---|
| `--fast` | a press, a hover | 160 ms | 100 ms | 160 ms | 60 ms |
| `--calm` | a sheet, a toast, a tick | 280 ms | 180 ms | 300 ms | 100 ms |
| `--enter` | arriving on the screen | 640 ms | 360 ms | 560 ms | 160 ms |
| `--rise` | how far it comes from | 18 px | 14 px | 26 px | 0 |
| `--ease`, `--spring` | the two curves | soft | quick | overshoots | in steps |

They are set in `MOTIONS` in `src/catalog/css.ts`; each style says which one it uses (`motion`).

## What to use when
| When | Use |
|---|---|
| The first things on a screen | `className="enter"`, one after another with `style={step(1)}` |
| A picture or section further down | `<Reveal>`, `<Reveal how="wipe">`, `<Reveal how="grow">` |
| Ticked, added, new | `className="pop"`, `<DrawTick />` |
| A number that matters | `<CountUp to={1280} />` |
| A real win | `burst(element)` |
| A wrong answer | `className="shake"`, and say it in words |
| From a list to one thing | `changeScreen(() => setOpen(id))` |
| Waiting | `<Skeleton />` |
| One special card | `<Tilt>` |
| Names passing by | `<Marquee>` |
| A picture that drifts while you scroll | `className="drift"` |
| How far you have read | `<div className="read-bar" />` |

```tsx
import { Reveal, CountUp, burst, changeScreen, step } from "#src/motion/index.tsx";
```

## The rules
1. **Tokens, not numbers.** The style decides how fast and how far.
2. **Only `transform`, `opacity` and `clip-path`.** The rest makes phones stutter.
3. **One big moment per screen.** If everything moves, nothing is special.
4. **Never in the way:** people can press, type and scroll while something moves.
5. **Less motion:** when a device asks for it, everything is there and nothing moves. `base.css` and `lessMotion()` do this.
6. **Nothing flashes** more than three times a second.

## Games
Games move in equal steps of 1/60 second (`src/game/index.tsx`). What makes them feel good is in each `draw`: squash on landing, stretch in the air, a sound at the same moment.

## Need more?
Long timelines, dragging with physics, 3D: see "Add when you need it" in TOOLS.md. Most things don't need it.
