# Credits and licences

## Code and tools

AFTERFRAME was built for [Winter Hacks](https://www.wemakedevs.org/aws/winter). OpenAI Codex assisted with development, tests and documentation. The matcher and editor run in the browser. They do not generate replacement footage.

| Component | Use | Licence |
| --- | --- | --- |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | Reading, trimming and writing media | MPL-2.0 |
| [fft.js](https://github.com/indutny/fft.js) | Audio frequency analysis | MIT |
| [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) | Guest QR codes | MIT |
| [GSAP](https://gsap.com/) | Walkthrough animation | [GSAP standard licence](https://gsap.com/standard-license/) |
| [Zod](https://github.com/colinhacks/zod) | Request validation | MIT |
| [AWS SDK for JavaScript v3](https://github.com/aws/aws-sdk-js-v3) | Lambda, DynamoDB and S3 operations | Apache-2.0 |
| [Fontsource](https://fontsource.org/) | Instrument Sans, Instrument Serif, IBM Plex Mono and Outfit | SIL OFL 1.1 |

Build and test tools include TypeScript, Vite, esbuild, Biome, Playwright, jsQR, NumPy, Pillow and imageio-ffmpeg. See [npm lockfile](../package-lock.json), [Python requirements](../requirements.txt) and the installed packages for exact versions and notices. The repository does not bundle an FFmpeg binary.

## Media

- The [opening and closing slides](../pitch/README.md) use fictional scenes created with OpenAI image generation. See [closing prompts](../pitch/art/credits.md). The music comes from the [original browser score](../pitch/score.js).
- The README illustration comes from [the walkthrough artwork](../src/guide/art.ts). The guide synthesizes its [audio example](../src/guide/experiment.ts) locally. The [paper theatre fixtures](../fixtures/make.py) are procedural.
- [Garba dance during Navaratri festival in Mehsana Gujarat India](https://commons.wikimedia.org/wiki/File:Garba_dance_during_Navaratri_festival_in_Mehsana_Gujarat_India.ogv) by Nizil Shah, October 2019, via Wikimedia Commons. The two adaptations in `fixtures/garba-*.mp4` are distributed under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Both were cropped in time, resized and transcoded to H.264/AAC. The stage excerpt starts at 0.75 s and the house excerpt at 2 s. The house version adds an obstruction from 3–6 s and filters the audio. These are test inputs derived from one recording. Retain this attribution, modification notice and licence with adaptations.
- [Aziz et al., Crowdsourced Audio Enhancement](https://shiranaziz.github.io/crowdsourced_audio_enhancement/) supplied the public examples for a [local matching experiment](internet-test.md). Those recordings are excluded from the repository and deployment.

Third-party works retain their own terms. This repository does not grant a general redistribution licence for original code.
