# Run AFTERFRAME

[Back to the project](../README.md) · [AWS and Vercel operations](cloud.md)

## Start locally

Use Node.js 22.22.3, npm 10.9.8 and desktop Chrome for the tested path. The development server includes an in-memory API. You need no AWS account, credentials or environment file.

```sh
git clone https://github.com/groverInnovate/AFTERFRAME.git
cd AFTERFRAME
npm ci
npm run dev
```

Open [localhost:5173](http://localhost:5173/). Choose a recording, mark 3–15 seconds with clear sound and select **Check on this device**. Pick a second recording of the same event. Compare the matched angle, confirm your editing rights and select **Recover this moment**.

For the invitation flow, create a guest link and choose **Open guest view** in another tab. A localhost invitation works on this computer only. Keep both tabs open. Restarting the server clears local requests. For a real phone, use the [hosted app](https://afterframe-mumbai.vercel.app/) with non-sensitive recordings you have permission to share.

## Try it without family footage

These commands use Python 3.12 on macOS or Linux. Run them from the repo root in a second terminal.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
npm run fixtures:generate
```

Select `public/house.mp4` as the original. Keep the default eight seconds. Select `public/guard.mp4` and `public/stage.mp4` on the guest side. Only the stage recording should match. Preview the excerpt and allow editing to open Studio on the host.

## Verify changes

Run the browser checks with the development server on port 5173 and the generated fixtures in place. Chrome must support the required codecs. Keep the Python environment active for fixture generation.

| Command | What it checks |
| --- | --- |
| `npm run check` | Lint, TypeScript, unit tests and production build |
| `npm run test:infra` | Local CloudFormation synthesis and assertions without provisioning |
| `node tests/journey.mjs` | Selection, zoom, preview and invitation on three screen sizes |
| `npm run test:e2e` | Local matching, sharing, recovery and the guest workflow |
| `npm run test:studio` | Camera choices, soundtrack, trimming and MP4 export |
| `npm run test:group` | Editing permission and withdrawal across browser sessions |
| `npm run test:guide` | Interactive architecture, audio and six viewport sizes |
| `npm run bench:match` | Synthetic matching and negative controls. Regenerates `docs/peaks.svg` |

For optional browser checks, install WebKit with `npx playwright install webkit`. Run `AF_WEBKIT=1 npm run test:guide`. The [field protocol](validation.md) explains how to test independent recordings. The [internet benchmark](internet-test.md) downloads external media and is separate from the default tests.

## Preview and pitch

- Run `npm run build && npm run demo` and open [localhost:4173](http://localhost:4173/). Vite preview supplies the local API. Serving the static files alone won’t support invitations.
- Run `npm run pitch` and open `build/AFTERFRAME.html` offline. Press **U** for use cases and **N** for [speaker notes](../pitch/README.md).
- Local development and the [hosted Mumbai setup](cloud.md) use different storage adapters. The public build is staged with `npm run build:public`. This command does not publish it.

## Code map

| Concern | Entry points |
| --- | --- |
| Host, guest and invitation UI | [main.ts](../src/main.ts), [intake.ts](../src/intake.ts), [invitation.ts](../src/invitation.ts) |
| Media and matching | [media.ts](../src/media.ts), [dsp.ts](../src/dsp.ts), [signal.ts](../src/signal.ts) |
| Editing | [studio.ts](../src/studio.ts), [compose.ts](../src/compose.ts), [director.ts](../src/director.ts) |
| Shared schemas and local API | [contract.ts](../src/contract.ts), [service.ts](../src/service.ts) |
| Hosted API | [relay.ts](../infra/relay.ts), [cloud.ts](../src/cloud.ts), [aws.ts](../src/aws.ts) |
| Technical walkthrough | [guide/main.ts](../src/guide/main.ts) |
