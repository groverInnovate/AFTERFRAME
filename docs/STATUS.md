# Public hackathon prototype

The [live workspace](https://afterframe-mumbai.vercel.app) opens directly to video selection. The app no longer ships video files. See [operations and rollback](cloud.md).

The original stays local. The browser plots sound as it reads the recording, then lets the host select the interval. The public Vercel bridge supports link and QR invitations with private per-room authorization in Mumbai. A guest searches selected recordings, reviews the encoded excerpt and separately grants saving or editing. The first editable arrival in an automatic request opens Studio. Additional arrivals are announced without overwriting the edit. Withdrawal stops the active edit at the next check.

Verification on 20 December 2026 included 18 passing unit tests, type checking, production build, infrastructure assertions, offline trimming and composition, simulated expiry, intercepted QR and transfer checks, and visual inspection at mobile and desktop sizes. A live Chrome host with separate Chrome and WebKit touch guests passed matching one positive among two inputs, denial of host results to the guest, exactly one direct PUT and GET per run, automatic three-shot composition, withdrawal and deletion. Only generated clips were sent.

A WebKit AAC priming packet initially started at −65.3 ms. Dropping whole padding packets before the selected sound brought the start to −44 ms and passed the unchanged 60 ms validator. The eight-second test ended at 8.02 s. Physical iPhone and Android export, independent event benchmarks, production privacy review and distributed quotas remain open.

## Technical walkthrough

The current [guide](https://afterframe-mumbai.vercel.app/how-it-works.html) is a separate Vite entry and opens in a fresh tab. Fingerprint, consent, infrastructure and privacy details are available on demand. This version includes an animated SVG wedding scene, 56-band signal inspection, live offset search and rejection examples, an interactive map of the deployed Mumbai architecture, a permission simulator, a live shot planner and an illustrative comparison of video time. Request creation and guest approval stay in the workspace.

The guide passed Chromium and WebKit checks across six sizes from 320 to 1440 pixels. The matcher test verifies the measured 1.25 s offset and ambiguous and insufficient decisions. The local device check generates, trims and decodes a short MP4 without asking for camera access. A regression check caught a delayed mono font request after going offline. The intake page now uses the font immediately and bundles the device check upfront.

## Reproducible checks

The matching, playback timing and Studio checks use generated recordings from [the fixture generator](../fixtures/make.py). Follow the [setup instructions](setup.md) to regenerate them. The Studio check verifies a three-shot cut, continuous audio, manual edits and MP4 export. The [field protocol](validation.md) covers the separate question of accuracy on independent recordings.
