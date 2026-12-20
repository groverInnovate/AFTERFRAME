# Eight seconds at a sangeet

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

## Presenting

Run `npm run pitch` after `npm ci` to make `build/AFTERFRAME.html`. Open the file in a browser. It works offline with no additional files. During development, use `/pitch/` on the Vite server.

- **N** shows or closes the timed script. **F** toggles full screen. **H** hides or restores the controls.
- **Space** or **→** advances. **←** goes back. **Home** resets to the first slide. On a touchscreen, swipe either way.
- **P** starts or pauses timed advance. Manual navigation stops the timer. **S** toggles a quiet instrumental accompaniment. Narration is yours to deliver.
- Run `node tests/pitch.mjs` after building for the offline browser checks. These require Chrome and Playwright WebKit.

## Credits

This is a fictional wedding story. The four pictures are AI-generated illustrations of fictional people. The waveform alignment and blocked view are visual explanations. The optional music is synthesized locally from the original score in `score.js`. No family recordings or cloud requests are involved. Instrument Serif and Instrument Sans are bundled under the SIL Open Font License, included in the standalone file.
