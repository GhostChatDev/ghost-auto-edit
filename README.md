# Ghost Auto Edit

Photos and videos in, a finished film out. It runs on the phone itself: nothing is uploaded, and there is no account.

**This is step 1, the phone test.** It answers one question: can your phone open its own clips, cut them and write a real video?

## What it does now
1. You pick up to 20 photos and videos.
2. It looks at each one in small pictures and measures how sharp, light and lively every moment is.
3. It picks the best moments, never the same moment twice, and puts a strong one first.
4. It cuts them on the beat of music made by code, 15 seconds in all. With little material the film is 7.5 or 3.75 seconds.
5. It writes an MP4 on the device (1080p), plays it back to check it, and gives it to you to save.

There is no AI in it. Everything above is sums (`src/edit/`).

## Try it
Node 22.12 or newer:

```bash
npm install
```

```bash
npm run dev
```

On a phone the page must come from an `https` address: phones allow video making only there.

## What a phone needs
- iPhone: iOS 26 or newer. Older ones make the film without sound.
- Android: Chrome.

## Not in it yet
The clips' own sound, captions, finding faces, styles, and the phone app for the stores. The order is in [PRODUCT.md](PRODUCT.md).

## Where things are
| Place | What |
|---|---|
| `src/edit/measure.ts` | What a picture tells in numbers |
| `src/edit/plan.ts` | Which moment, how long, in which order |
| `src/edit/frame.ts` | Crop, zoom and lines of words |
| `src/edit/song.ts`, `src/edit/music/` | The music |
| `src/edit/open.ts`, `make.ts`, `save.ts` | Reading the files, making the film, saving it |
| `src/app/` | The screen |
| `page/` | The same app as one small page, to try on a phone (`npm run page`) |
| `tests/edit-*.test.ts` | The checks. One of them makes a real film in a browser |

Built on [Ghost App Kit](KIT.md); its guides still hold.
