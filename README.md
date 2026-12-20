# AFTERFRAME
[Open AFTERFRAME](https://afterframe-mumbai.vercel.app) · Public hackathon prototype

Find a second view of the same moment by matching sound across videos. You can start without an account. Your original stays on your device. Use recordings you have permission to process and share. Avoid sensitive footage during the prototype.

## Try it across two devices

1. On the computer, choose a video with clear sound. Mark 3–15 seconds around the moment. Select **Create a guest link**.
2. Enter a display name and event. Choose **Create link & request an edit**. Keep this tab open. Show the private QR code or share the link directly with a guest. Anyone with the link can access the request details and sound fingerprint.
3. On the guest phone, open the invitation in a browser and tap **Check my videos**. Choose up to ten candidate videos. Review the matched interval and prepare the exact MP4 preview. A match can be wrong, especially with repeated music.
4. To enable Studio, the guest must allow editing before sharing. Saving alone permits no editing. Only the approved excerpt goes to private S3 in Mumbai. The host never receives the guest gallery.
5. The first edit-approved arrival opens Studio automatically. Compare **Original** and **Suggested cut**, change shots or sound, update the preview and save an MP4. Save before going back to include more arrivals. A guest can withdraw from the receipt tab. The host can close uploads and delete the request. Downloads cannot be recalled.

## Technical walkthrough

Open [How it works](https://afterframe-mumbai.vercel.app/how-it-works.html) for a four-scene tour. The [presentation notes](docs/walkthrough.md) include a 65-second route and the distinction between measured signals and simulated examples. The workspace header opens the guide in a separate tab. **Check this device** runs a local H.264 and AAC round trip with generated data.

## Local development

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
Run `npm run pitch` for the self-contained HTML presentation in `build/AFTERFRAME.html`. The 41-second opening stops for the demo. Press **U** after How it works to reach the 47-second [use cases and narration](pitch/README.md).


## Try the built app
After generating fixtures, run `npm run build && npm run demo` and open http://localhost:4173. Use the Vite preview process for its memory service. Static files alone cannot accept requests.

For an offline comparison select `public/house.mp4`, keep the central eight seconds and choose **Check on this device**. Select `public/guard.mp4` and `public/stage.mp4`. The first is a negative control. For a local invitation use **Open guest view**. A localhost invitation works only on this computer. Generated and licensed videos stay outside published builds.

## Checks
With dev on 5173 run `npm run test:integration`, `npm run test:privacy` and `npm run test:e2e`. With preview on 4173 run `AF_URL=http://localhost:4173 npm run test:e2e`, `node tests/timing.mjs`, and `node tests/record.mjs` for a silent viewport recording in build/walkthrough.webm. For optional compatibility probes install Playwright browsers with `npx playwright install chromium firefox webkit` then run `node tests/matrix.mjs`. New captures go to test-results. Reviewed snapshots are in output/playwright.

[Cloud boundaries](docs/cloud.md) · [Outstanding release gates](docs/release.md)

After building, run `npm run test:expiry` for an isolated two-profile test with a simulated server clock.

## Phones and cloud development
Use the HTTPS link above and keep your invitation and receipt in the same browser. Recent browsers with H.264 and AAC encoding are required for guest export. Use short SDR recordings with sound. Incompatible devices may match but fail to encode. In that case move the permitted recordings to desktop Chrome for on-device comparison. There is no signed native app.

With the dev server open, run `npm run test:internet` for the [external performance test](docs/internet-test.md). `npm run test:device` uses desktop Chrome and Playwright WebKit. `npm run test:cloud` intercepts HTTP locally. `npm run test:infra` packages Lambda code and checks templates offline. See [AWS operations](docs/cloud.md) before deployment.

## Additional checks
Use `npm run test:mobile` in the active Python environment with the development server running to generate format variants, exercise cancellation, and inspect partial coverage. It requires Chrome with HEVC decoding. The inputs are synthetic. Use `npm run bench:field` for the offline scoring smoke test or see [the field protocol](docs/validation.md) for a private manifest. The larger field target is still open.

## Recover a moment
For local use, confirm editing rights and select **Recover this moment**. Studio can recommend keeping the original when a switch would not improve the shot. Use the camera selector to override the suggestion. See [recovery design and limits](docs/recovery.md). The [licensed festival pair](https://commons.wikimedia.org/wiki/File:Garba_dance_during_Navaratri_festival_in_Mehsana_Gujarat_India.ogv) with a simulated obstruction remains an offline regression fixture.

The filmstrip follows the current render. Choose a landscape, portrait or square MP4, then update the preview before saving. Fit preserves the full picture with bars where needed. Center crop fills the frame and can cut off faces near the edges. Higher output resolution cannot restore detail missing from a recording. Changes, cue labels and edit history stay in memory for this session.

Run `node tests/journey.mjs` for responsive intake, zoom and selection. Run `node tests/tool.mjs` for synthetic multi-device recovery and `node tests/encoder.mjs` for WebKit and Chrome AAC timing. Install the Playwright WebKit browser first. `npm run test:studio` checks decoded output and offline interactions. `npm run test:group` checks editing permissions and withdrawal across three browser profiles. The former embedded stories and concert review are retired from the workspace.
