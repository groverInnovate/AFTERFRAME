# AFTERFRAME
Recover a blocked view by comparing sound. Lab prototype. Use owned test footage only.

On Node 22.22.3, npm 10.9.8 and Python 3.12 with Google Chrome installed:

```sh
npm ci
python3 -m venv .venv
source .venv/bin/activate
python3 -m pip install -r requirements.txt
npm run fixtures:generate
npm run check
npm run dev
```

Keep localhost:5173 open for the browser checks. In a second terminal:

```sh
node tests/design.mjs
node tests/trim.mjs
npm run bench:match
```

See [experiment](docs/validation.md), [design](docs/design.md), [decisions and rights](docs/decisions.md), [status](docs/STATUS.md) and [specification](docs/SPEC.md).

## Opening pitch
Run `npm run pitch` for the self-contained HTML presentation in `build/AFTERFRAME.html`. See [Eight seconds at a sangeet](pitch/README.md) for narration and controls.


## Try the built app
After generating fixtures, run `npm run build && npm run demo` and open http://localhost:4173. Use the Vite preview process for its memory service. Static files alone cannot accept requests.

1. Watch the muted reveal, drag the divider and try **Audio · Original** to switch microphones. With reduced motion, start from the paused comparison. Choose **How it works → Synchronize recordings** to measure the offset and compare both tracks. **Technical view** opens the animated architecture. **Try the demo** opens the camera player.
2. For local search, choose **Open Studio → Choose a recording** and open public/house.mp4. Leave 1–9 seconds selected. Check on this device with public/guard.mp4 (negative), then public/stage.mp4.
3. For sharing, reopen the host file, choose **What will be shared?**, add a test name and event, optionally request saving and create a link. Use **Open guest view** for a separate tab without the host session, or paste the invitation into another Chrome profile on this computer. On a shared HTTPS deployment the host can reveal a guest QR code generated locally. Anyone who sees it can use it. Use only generated files. Never tunnel or expose the dev server.
4. Check stage.mp4, inspect the encoded loop, optionally allow saving and approve. Open the approved view in the first tab. Withdraw in the guest tab, then delete in the host tab. Keep both tabs open. Refreshing the host tab requires reselecting the file. Closing a tab can lose its receipt. Stopping the server clears every room.

## Checks
With dev on 5173 run `npm run test:integration`, `npm run test:privacy` and `npm run test:e2e`. With preview on 4173 run `AF_URL=http://localhost:4173 npm run test:e2e`, `node tests/timing.mjs`, and `node tests/record.mjs` for a silent viewport recording in build/walkthrough.webm. For optional compatibility probes install Playwright browsers with `npx playwright install chromium firefox webkit` then run `node tests/matrix.mjs`. New captures go to test-results. Reviewed snapshots are in output/playwright.

[Cloud boundaries](docs/cloud.md) · [Outstanding release gates](docs/release.md)

After building, run `npm run test:expiry` for an isolated two-profile test with a simulated server clock.

## Phones and cloud development
On trusted HTTPS, open the lab URL in Chrome for Android or Safari on iPhone and use **Test this device with sample footage**. The check uses a bundled clip and does not submit it. Where supported, use Add to Home Screen. Keep private links and receipt tabs in the same browser. A localhost link points to the phone itself. There is no Android APK or signed iOS build.

With the dev server open, run `npm run test:internet` for the [external performance test](docs/internet-test.md). `npm run test:device` uses desktop Chrome and Playwright WebKit. `npm run test:cloud` intercepts HTTP locally. `npm run test:infra` packages Lambda code and checks templates offline. See [AWS operations](docs/cloud.md) before deployment.

## Additional checks
Use `npm run test:mobile` in the active Python environment with the development server running to generate format variants, exercise cancellation, and inspect partial coverage. It requires Chrome with HEVC decoding. The inputs are synthetic. Use `npm run bench:field` for the offline scoring smoke test or see [the field protocol](docs/validation.md) for a private manifest. The larger field target is still open.

## Recover a moment
With the development server running, open [the eight-second recovery demo](http://localhost:5173/#recover) in desktop Chrome. Use **Original** and **Suggested cut** to check the same instant. Expand **Find a moment** and search for “when was the camera blocked?” Add your own private notes to find people or events by the words you supply. Pick a camera lock or a different microphone, then **Update preview** and **Save MP4**. The default example uses a [licensed festival recording](https://commons.wikimedia.org/wiki/File:Garba_dance_during_Navaratri_festival_in_Mehsana_Gujarat_India.ogv) with simulated obstruction and timing difference.

For your own permitted footage, select an original, choose the interval, check videos on this device, confirm editing rights and select **Recover this moment**. For collaboration, the host must ask for editing and each guest must separately approve it. Try only synthetic clips in the development room. See [recovery design and limits](docs/recovery.md).

The filmstrip follows the current render. Choose a landscape, portrait or square MP4, then update the preview before saving. Fit preserves the full picture with bars where needed. Center crop fills the frame and can cut off faces near the edges. Higher output resolution cannot restore detail missing from a recording. Changes, cue labels and edit history stay in memory for this session.

With the development server running, `node tests/story.mjs` exercises matching, playback, reduced motion, technical view and retries. `node tests/journey.mjs` exercises the camera player and zoomable selection. `npm run test:studio` checks decoded output and offline interactions. `npm run test:group` checks editing permissions and withdrawal across three browser profiles.
