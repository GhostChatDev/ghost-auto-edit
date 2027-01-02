---
name: ghost-auto-edit
description: Edits photos and videos into a finished film on this computer, from one sentence or from an exact list of shots: cuts on the beat, crops, titles, moving cards (name, price, quote, points, countdown, chart), six looks, transitions, captions, colours, music, effects and a voice made by math. Has a handbook on editing, motion and titles. Also writes a film as a HyperFrames project. Makes 3D films and narrated stories for children from people with moves (.glb, made with Comet Kit): they stand together in a low poly place, with a moving camera, and a voice tells the story with feeling. Use when someone has clips, photos or such heroes and wants a video, reel, short, promo or trailer, or wants a film made here changed. Not for making pictures or footage that do not exist.
---

# Ghost Auto Edit

It edits what is there: photos and videos in, one MP4 out. Nothing is uploaded. It needs Node 22, a Chrome or Chromium, and ffmpeg.

```bash
node studio.mjs                       # the tools
node studio.mjs help make_film        # the keys of one
node studio.mjs make_film '{"files":["a.mp4","b.jpg"],"out":"film.mp4","prompt":"Promo for Reels, 15 seconds. Title \"New bags\"."}'
```

As an MCP server: `node mcp.mjs` (`AUTO_EDIT_FOLDER` is where films go).

## The way to a good film

1. `look_at_clips` with every file. **Look at its picture.** Know what each clip shows before you plan.
2. Decide in one line: who is it for, what is the one thing they should remember, where is it shown.
   Reels, Shorts, TikTok: `upright`. YouTube, a page: `wide`. A feed: `square`.
3. Not sure how? `handbook` lists short guides; read the one or two that fit: `{"read":"short-video-people-finish"}`, `{"read":"ads-and-product-videos"}`,
   `{"read":"titles-and-text-motion"}`.
4. `make_film` with a prompt in plain words. The studio finds the cuts. For your own cut, give `shots`:
   `[{"clip":2,"from":1.3,"seconds":1.5},{"clip":1,"seconds":1,"zoom":1.4}]`.
5. **Look at the picture of its shots.** Ask: does the first shot stop a thumb? Is every shot about the one thing?
   Is anything cut off, dark, shown twice, or hidden by words?
6. `change_film` for the weakest thing, one or two changes at a time. Look again. Two or three rounds are usual.
7. `check_film` before you hand it over, and say what you looked at and what you could not hear.

## Somebody talks: the whole edit by itself

One raw clip of a person who speaks becomes a finished short: pauses, ums and failed takes out, captions word by word with the strong
words in green, zooms on them, a title from what is said, cards for prices and numbers, music under the voice, effects, clean and steady.

1. `listen {"file":"talk.mp4"}` shows what is said, word by word. The first time it fetches the listener (64 MB, free); it works on this computer and sends nothing.
2. `make_film {"files":["talk.mp4","broll.mp4"],"out":"short.mp4","prompt":"Edit it for me, 45 seconds."}`. It listens by itself.
   Silent clips and photos are laid over long stretches by themselves.
3. Look at its picture, and read the captions in the `.film.json` under `said`: names are often heard wrong. Give them right in `said` with `change_film`.
4. Is the title the strongest line? `change_film {"wants":{"words":"Do you know this mistake?"}}`. Use only what is said or what the person told you: no invented numbers.
5. More than that, such as a graphic behind the person: `to_hyperframes`, then `handbook {"read":"captions-overlay"}` and `{"parts":"..."}`.

If the answer says nothing could be listened to, only the pauses are cut: tell the person so. Words you know better go in as `transcripts` (`listen` with `out` writes such a file).

## 3D films and stories (`make_3d_film`)

For people or heroes from Comet Kit this is the tool: a film in which they stand together in a place, with shadows, a moving camera and a voice.
You are the director: you write the story, plan every shot and give the exact plan. HyperFrames draws it.

1. **Story first.** One wish, one trouble, one turn, a quiet end. Six to ten shots, 30 to 60 seconds. Tell only what the pictures can show:
   the people, what they hold, the place, walking, standing, striking. If the story needs a balloon, give a person a balloon.
2. **People:** Comet Kit's `make_person` (`get_guide {"kind":"person"}` first), low poly, one clear colour each. `"body":"child"` for children. At most four.
3. **Song:** `make_song`, slow and soft for a story (tempo 80, mood lofi), up to 45 s. It steps back by itself while somebody speaks.
4. **Plan**, then `"preview": true`. It takes about ten seconds and says how long each shot became. **Look at the picture.** Mend the plan and look again.
5. The same without `preview` makes the film: about 4 times its length on two or three processors, often longer. The answer may say `running`: do what `next` says until it is done.

```json
{"people":["mia.glb","leo.glb"],"place":"meadow","shape":"wide","music":"song.wav","out":"story.mp4","preview":true,"shots":[
 {"who":[{"person":1,"move":"idle"},{"person":2,"move":"idle"}],"seconds":2.5,"camera":"back","words":"The red balloon"},
 {"who":[{"person":2,"move":"walk"}],"seconds":3,"camera":"front","say":[{"text":"Once upon a time, a boy named Leo had a big, *red* balloon.","feeling":"warm"}]},
 {"who":[{"person":2,"move":"idle"},{"person":1,"move":"idle"}],"facing":"each other","seconds":3,"camera":"round","say":[{"text":"Why are you sad?","voice":"boy","feeling":"curious"},{"text":"I wish I had a friend.","voice":"child","feeling":"sad"}]},
 {"who":[{"person":1,"move":"idle"},{"person":2,"move":"idle"}],"place":"night","seconds":3,"camera":"back","words":"Good night","say":[{"text":"Good night, Leo.","feeling":"sleepy"}]}]}
```

- **Voices:** `her` or `him` tells the story; `child`, `boy`, `giant`, `mouse` speak for somebody in it. Show who speaks, `close` or `front`. Their lips do not move.
- **Feelings:** warm, happy, excited, curious, sad, scared, angry, sleepy, whisper. Change them with the story: that is what makes it alive.
  A word between `*stars*` gets weight. Short sentences; commas and full stops make the pauses. English only.
- The voice is made by math, without any recording. It has feeling and is clear, but it is not a person: say so when you hand the film over, and that you can't hear it yourself.
- **For small children:** plain words, kind people, no fear that is not resolved within a shot or two, no fast flashes (`hits` flash the picture: leave them out).
- **A duel or a trailer:** `facing` "each other", move `strike`, and `hits` about 0.6 s after a strike begins; places valley, city, snow.
- A name it says wrong: write it as it sounds (`Lee-oh`), or take another; names such as Mia, Leo, Emma, Noah, Lily and Max are known.
- To change a film, change the plan: it stands in the `.film.json` under `scene`. `folder` keeps the HyperFrames project.
- The first time HyperFrames is fetched from npm (about 130 MB). Its usage numbers are switched off.

## 3D heroes as clips (`make_film`)

Give the `.glb` of a hero or person with moves in `files`, like a video. It is drawn in the film's shape on a plain colour, move after move, without sound.

1. `look_at_clips {"files":["ninja.glb"],"moves":["walk","strike","win"]}` says when each move is: `walk 0-2.4 s, strike 2.4-4.8 s`, and every move the hero has.
   Without `moves` it shows up to five. At most 8; a name it doesn't have is said.
2. Plan the shots by those times and give `make_film` the **same** `moves`:
   `{"files":["ninja.glb"],"moves":["walk","strike","win"],"out":"film.mp4","shots":[{"clip":1,"from":0.2,"seconds":1.5},{"clip":1,"from":2.5,"seconds":1.5}]}`
3. `moves` counts for all heroes in the film. `change_film` remembers them; for other moves make the film again.

Each hero takes about 20 seconds to draw on a computer without a graphics card. A `.glb` without moves (a thing, a house) and sprite sheets of Comet Kit can't be used yet:
for a thing give its preview picture as a photo.

## Own songs and sounds (Comet Kit)

- `music`: a sound file for under the film, `{"files":[...],"music":"song.wav","out":"film.mp4"}`. The best part of its first five minutes is found and the cuts fall on its beat, so the film
  may be up to a bar shorter than asked. A cut given in `shots` or changed by hand stays as it is. "Another song" in `change_film` takes another part of it; `"music":""` goes back to the studio's own.
- `sounds`: single sounds where you want them, `[{"file":"coin.wav","at":2.5,"loud":0.8}]`. Put them on a cut: the list of shots gives the seconds. They keep their second when the film is cut anew; what comes after its end is said.
  A recorded voice gets `"speaks":true`, then the music steps back.
- Comet Kit makes both: `make_song` (`{"recipe":{"kind":"music","tempo":104,"mood":"neon","length":30}}`) and `make_sound`. It has no speaking voice; that is `say` here.
- Only songs the person made or may use.

## Planning like an editor

- **First shot:** the strongest picture or the result, not the beginning. Words on it within a second.
- **One idea a shot.** Short shots for energy (0.7 to 1.5 s), long ones for feeling (2 to 4 s). Change the length on purpose.
- **Never the same clip twice in a row.** Go from wide to close and back.
- **Cut on movement and on the beat.** The studio puts cuts on the beat; your own `shots` are kept as you wrote them.
- **Words:** at most six at once. Title at the start, one thing to do at the end.
- **Cards:** one for each thing that must be remembered: who it is, what it costs, why it is good. Two or three in a film, each in the shot that shows it.
- **One look** for everything written, and one kind of change between shots. The styles choose both well by themselves.
- **Sound:** people who speak come first; the music steps back by itself. Turn clip sound off when it is only wind.
- **Length:** 10 to 20 s for an advert, up to 60 s for a story. Shorter is nearly always better.

## Words the prompt understands

`prompts` lists ready ones; `understand` says what a sentence would do without making anything. Exact changes name the shot and the time:
`Use clip 3 from 0:05 in shot 2.` `Shot 4 lasts 2 seconds.` `Take out shot 5.` `Shot 1 closer.` `Swap shots 2 and 3.` `Black and white.`
Time and hands: `Shot 2 in slow motion.` `Speed ramp in shot 3.` `Play shot 2 backwards.` `Freeze shot 4.` `Steady the shaky clips.` `Remove the background noise.`
Cards, looks and changes between shots: `Name "Ana, baker" in shot 2.` `Price "$12" for "Blue mug" in shot 3.` `Quote "Best bread" by "Ben".` `Points "Light, Strong, Dry inside".` `Countdown from 3.` `Chart "Orders" "Mon 3, Tue 5".` `Words "Made by hand" in shot 4.` `Neon look.` `Whip transitions.` `Confetti at the end.` `No cards.`
A card goes along when its shot moves. Without a shot it goes where it fits. To change one: `Change the price in shot 3 to "$15".` `Put the quote in shot 4.` `Remove the price card in shot 3.`
Captions come from the voice-over (`say`), or from words you give with their times (`said`): this studio does not listen to the clips.
Several changes in one sentence all mean the shot numbers you see now. `Without clip 3`, `start with clip 2` stay so for every later version.
What it did not understand is said in the answer: put it in other words, or use `wants` and `shots`.

## HyperFrames

`to_hyperframes` writes a made film as a HyperFrames project, one HTML page with every shot as its own clip, the words as text and the
moving cards drawn as in the film.
Use it when the person wants to go on with motion, overlays or a layout this studio does not have. First read
`handbook {"read":"hyperframes"}`, then `{"read":"motion-doctrine"}`; `{"parts":"transition"}` finds ready parts, `npx hyperframes add <name>` puts one in.
Then `npx hyperframes lint` and `npx hyperframes render`. The styles' colours and the changes between shots are not carried over; cut, crops,
words, cards and sound are. HyperFrames sends its maker usage numbers; `HYPERFRAMES_NO_TELEMETRY=1` before the command turns that off.

## Rules

- Only the person's own photos and videos. Never change or delete them: a film is always a new file.
- The voice is made by math and sounds like a machine. Say so, and never offer it as a person's voice.
- Checks measure length, black pictures and sound. They do not tell whether it is a good film: looking does.
