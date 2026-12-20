# Presenting AFTERFRAME

**Opening → live recovery → [How it works](../docs/walkthrough.md) → use cases**

Keep this deck open while showing the app. Timed playback stops at the opening title. Return to the same deck and press **U** after the technical walkthrough. Use **P** to play the ending or step through it manually. **N** shows notes for the current half.

## Eight seconds at a sangeet

A 41-second illustrated opening for AFTERFRAME. Speak directly to the viewer. Let the question on the fourth slide hang for a beat before answering it. On the sixth, soften your voice for Dadaji’s line. Give the last slide a quiet second.

### 0:00 · The invitation

Imagine it’s December in Delhi. At your sister’s sangeet, she takes Dadaji’s hand.

### 0:05 · His favourite song

He hasn’t danced in years. Then his favourite song comes on. He gets up.

### 0:10 · The blocked view

You hit record. Someone steps in front of you. You hear your sister laugh, but you miss the next eight seconds.

### 0:18 · The match

Your cousin heard it too. AFTERFRAME matches the sound both phones heard. She chooses to share just those eight seconds.

### 0:26 · The twirl

He gave her a twirl. That laugh is still from your phone.

### 0:31 · The next morning

The next morning, Dadaji has one request. “Ek baar aur?”

### 0:36 · AFTERFRAME

AFTERFRAME. Your camera missed it. Your sound didn’t.

## Use cases · 47 seconds

The audio is the search query. The guest checks the match and decides what leaves the phone. These examples show what becomes possible when the editor can ask for a precise moment before collecting footage.

### 0:00 · Navratri

“I’m always behind the camera. I send one link. My friends pick their clips, and their phones find the same cheer.”

### 0:09 · Tabla

“My recording caught the tabla phrase. A classmate filmed the teacher’s hands. We can line up the exact stroke I’m struggling with.”

### 0:18 · Wedding films

“The videographer got the toast. A guest caught the bride laughing. The editor requests that line and gets a synced cutaway with permission, without collecting everybody’s footage.”

### 0:31 · Graduation

“My graduation video is perfect. But when they called my name, I was looking at the stage. What did Mum do?”

Pause as her face appears. This is the reason to ask for another view even if the original clip is technically perfect.

### 0:41 · Close

“With AFTERFRAME, I can ask for those eight seconds. You decide what to share.”

## If time is tight

For a 30-second close, press **U**, advance twice and start speaking at Wedding films. Press **P** to run the remaining three slides. To rehearse the second half directly, append `#use-cases` to the same file URL.

## If the judges ask

- **Is this ordinary multicamera sync?** Sync helps once an editor has the files. Here the editor can find the shot before receiving the file. Imagine four one-minute recordings on a guest’s phone. Sharing an eight-second excerpt leaves the other 232 seconds on that phone. This is an example of video duration, not a performance benchmark.
- **How would a coach use it?** A cricket coach can compare a delivery from behind the bowler with a teammate’s side view of the same ball. A distinctive appeal or call in both recordings helps separate it from other deliveries. This needs a real overlapping view. The app cannot adjudicate a call.
- **What if the music repeats?** Select a passage that includes an announcement, unusual fill or shout. A repeated backing track alone can be ambiguous. Matching finds the time. People verify who and what are in the frame and grant editing permission separately.

## Controls

Run `npm run pitch` after `npm ci` to make `build/AFTERFRAME.html`. Open the file in a browser. It works offline with no additional files. During development, use `/pitch/` on the Vite server.

- **N** shows or closes the timed script. **F** toggles full screen. **H** hides or restores the controls.
- **Space** or **→** advances. **←** goes back. **Home** resets to the first slide. On a touchscreen, swipe either way.
- **P** starts or pauses timed advance. Manual navigation stops the timer. **S** toggles a quiet instrumental accompaniment. Narration is yours to deliver.
- Run `node tests/pitch.mjs` after building for the offline browser checks. These require Chrome and Playwright WebKit.

## Credits

This is a fictional wedding story. The opening and independent closing examples use AI-generated illustrations of fictional people. See the [closing artwork and prompts](art/credits.md). The waveform alignment and blocked view are visual explanations. The optional music is synthesized locally from the original score in `score.js`. No family recordings or cloud requests are involved. Instrument Serif and Instrument Sans are bundled under the SIL Open Font License, included in the standalone file.
