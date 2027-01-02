# Ghost Auto Edit

Photos and videos in, a finished film out. It runs on the phone or computer itself: nothing is uploaded, there is no account, and it edits photos and videos and does nothing else.

## What it does
1. You pick up to 20 photos and videos.
2. It measures how sharp, light and lively every moment is, and finds faces and speech.
3. It picks the best moments, never the same moment twice, and cuts them on the beat of its own music.
4. It writes an MP4 on the device (1080p), plays it back to check it, and gives it to you to save.

- **Six styles:** Promo, Travel, Family, Product, Music, Talking. Each has its own look, rhythm, letters and songs. Up to 60 seconds; upright, square or wide.
- **Ready prompts:** tap one, or type what you want. What stands in quotes is taken word for word, and what the app did not understand it says.
- **Exact changes:** "Shot 3 shows clip 2 from 0:04", "Swap shots 1 and 4", "Make shot 2 3 seconds". The other shots stay as they were. The same by tapping a shot.
- **Edit it for me:** one button for a clip in which somebody talks. Pauses, ums and failed takes go; captions with the strong words in green, zooms on them, a title from what is said, cards for prices and numbers, music and effects come. The small listener is Whisper on the device; all the rest is rules and sums.
- **Two clips in one picture:** side by side, one small in a corner, or one behind a person filmed before a green or blue screen. For one shot or the whole film; the first clip is the one that is heard.
- **Speed:** slow motion, fast, a ramp, backwards or a freeze, for one shot; slow motion or ramps for the whole film. 60 pictures a second look smoothest in slow motion.
- **Steady and clean:** takes the shaking of a hand out of a clip, and the noise of a fan or a street out from behind a voice. Both are sums, no AI.
- **Your own song:** pick one, or one that Comet Kit made. The app finds its beat and its best part, and cuts to it. Without one it writes the music itself.
- **Long clips:** up to 20 minutes each. Only the pictures it needs are opened, so a file of 2 GB is no trouble. Of a long talk the film takes one part, and another version the next.
- **Three steps:** Clips, Style, Film. Back goes one step back, also the phone's own Back; the X leaves, and asks first when something would be lost.
- **Comet Kit:** eleven 3D heroes are ready to tap, each with its moves (walk, strike, kick, win). Your own heroes, things, pictures and songs from Comet Kit go in the same way; a thing without moves turns once around.
- **Share:** straight to the apps on your phone, with the words for the post copied. Or save the film, or give it back to Ghost Media.
- **Ghost Media:** opened from there, the app takes clips from your library and puts the finished film back in it.
- **Old kinds of video** (AVI, WMV and such) are turned into one that opens, by ffmpeg on the device: the first minute of each.
- **On to a computer:** the film as a HyperFrames project in one .zip, for Ghost Code or by hand.
- **Settings that stay:** see the list below.
- **Sound made of math:** the music, the effects on the cuts and the voice-over (a woman's, a man's or a robot's). No recordings, no service. The voice reads English.
- **Moving cards:** a name, a price, a quote, points, a number, a countdown, a chart or a few words. Each comes in with its shot and goes again.
- **Six looks for the words** (neon, paper cut, blueprint, keynote, magazine, sports), changes between the shots (wipe, circle, zoom, whip, glow and more) and confetti.
- **Captions** of the voice-over or of what people say in the clips, to correct by hand.

## Settings
For every film, behind the wheel at the top:

| Setting | What it does |
|---|---|
| Words at the end | Your shop, name or page, in every film |
| Name in the corner, logo, which corner | Small, through the whole film |
| Best or Quick | 1080p, or 720p for slower phones |
| 24, 30 or 60 pictures a second | Like cinema, normal, or the smoothest |
| Start with my last style | A new film starts like the one before |
| Captions on from the start | What is said stands on the picture |
| Tell me when it's done | Three soft notes and a short shake |
| Name of the saved file | `auto-edit` until you change it |
| Words for every post | Hashtags or a link, waiting in Share |
| Dark or light | The app's own screen |
| Forget my settings | Everything as it was at first |

For one film, in the step Style: what kind of film, the sentence, shape, length, look, music or your own song, the clips' sound, voice-over, words at the start and the end, captions, steady, clean sound, speed.

## Is there AI in it?
The editing is sums (`src/edit/`). Two things use small AI models that live on the device and send nothing: captions of speech in the clips, and faces that should stay in the crop. Without the models the app edits all the same.

## Try it
Node 22.12 or newer. The second and third fetch the small models (64 MB) and ffmpeg (35 MB). Both can be left out: then the app doesn't hear words, or open old kinds of video.

```bash
npm install
```

```bash
npm run models
```

```bash
npm run ffmpeg
```

```bash
npm run dev
```

On a phone the page must come from an `https` address: phones allow video making only there.

## For an AI that works for you
`studio/` is the same editor as a command and as an MCP server, for Ghost Code or any other AI that may use your computer. `npm run studio` builds it into `dist/studio`. How to use it: [studio/SKILL.md](studio/SKILL.md). It can also write a film as a HyperFrames project, to go on with it there. 3D heroes and things of [Comet Kit](https://github.com/GhostChatDev/Comet-Kit) (`.glb` files) can be given to it like any video. Its handbook holds 23 short guides on editing, motion and titles, and a list of 452 ready HyperFrames parts; what came from where: [CREDITS.md](CREDITS.md).

```json
{ "mcpServers": { "ghost-auto-edit": { "command": "node", "args": ["/path/to/dist/studio/mcp.mjs"], "env": { "AUTO_EDIT_FOLDER": "/path/where/films/go" } } } }
```

## What a phone needs
- iPhone: iOS 26 or newer. Older ones make the film without sound.
- Android: Chrome.

## Not checked yet
- **No real phone has run it.** Everything was tried in Chromium on a computer. An iPhone's memory with the small models on (about 640 MB at most was measured on a computer) is the first thing to try.
- Captions: in clear speech nearly every word was right; in real English recordings about 1 word in 6 was wrong, and smaller languages do worse. So captions can be corrected.
- The voice-over is clear (about 93 of 100 words understood by a speech program) but sounds like a machine.

## Where things are
| Place | What |
|---|---|
| `src/edit/` | The editor: `measure` what a picture tells, `plan` which moment when, `change` one exact change, `ask` a sentence becomes wants and changes, `styles`, `prompts`, `paint` colours, words and joins, `make` the film |
| `src/edit/looks.ts`, `cards.ts`, `draw-cards.ts` | The looks, the cards, when they come and how they are drawn |
| `src/edit/song.ts`, `sfx.ts`, `mix.ts`, `track.ts`, `music/` | Music, effects and the mix |
| `src/voice/` | The voice made of math |
| `src/ai/`, `scripts/models.ts` | Captions and faces on the device |
| `src/app/` | The screens. `ghost-media.ts` is the link to Ghost Media |
| `src/edit/figure.ts`, `moves.ts`, `public/heroes/` | 3D figures become clips; the ready heroes (`npm run heroes` makes them anew from Comet Kit) |
| `src/rescue/`, `scripts/ffmpeg.ts` | Old kinds of video, by ffmpeg |
| `src/edit/hyperframes.ts`, `zip.ts` | The film as a project |
| `studio/` | The command, the MCP server, the HyperFrames project and the handbook (`npm run handbook` fetches it anew) |
| `page/` | The same app as one page in one file (`npm run page`), without the small models and heroes; with `HOST=claude` they lie beside it |
| `tests/edit-*`, `ai-*`, `voice-*` | The checks. Some make real films in a browser |

Built on [Ghost App Kit](KIT.md); its guides still hold.
