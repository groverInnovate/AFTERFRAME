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

- The README illustration comes from [the walkthrough artwork](../src/guide/art.ts). The guide synthesizes its [audio example](../src/guide/experiment.ts) locally. The [paper theatre fixtures](../fixtures/make.py) are procedural.
- [Aziz et al., Crowdsourced Audio Enhancement](https://shiranaziz.github.io/crowdsourced_audio_enhancement/) supplied the public examples for a [local matching experiment](internet-test.md). Those recordings are excluded from the repository and deployment.

Third-party works retain their own terms. This repository does not grant a general redistribution licence for original code.
