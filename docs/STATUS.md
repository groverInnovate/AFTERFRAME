# Lab prototype
Phase 0 • empty isolated writable volume, Git initialized, Apple Silicon Mac, Chrome, no connected mobile device, AWS CLI absent. npm ci and npm run check are local gates. No billing. Next test keyboard reveal on 360px.

Phase 1 after e8b748e • node tests/design.mjs and npm run check passed. Chrome 360×740, output/playwright. Fixed missing UTF-8 after first capture. Both sketches keep 324×259 visible. Choose named buttons (Tab twice, Enter) for one-tap selection and clear source, retain drag (Tab, End) for continuous comparison. Both reachable below footage. Comprehension untested. Next test guard frames at clip boundaries.

CI correction • first two remote runs failed at Biome because Git omitted empty src. Track the directory explicitly. Local passing checks alone were insufficient.

Phase 2 after 0207595 • npm run check, node tests/trim.mjs, npm run bench:match and python fixtures/reference.py passed. Prebundle deps to prevent first import triggering Vite reload. Chrome Mac, generated 960×640 24 fps H.264/AAC 10 and 11.25 s. 8 s anchor starts at 1 s. One cold DSP run 12.5 ms excluding decode. Signed error 0 ms (P50/P95 0, n=1), residual 0. Dense NumPy also 2250 ms. Loudness tied, equal-start baseline −1250 ms. See peaks.svg.

|Truth|candidate|ambiguous|insufficient|
|---|---|---|---|
|shift + noise|1|0|0|
|reversed|0|0|1|
|2% stretch|0|1|0|

Guard test decoded 93 frames, red max 3, peak audio 0. 3.9 s selection muxed as 3.924 s with padding. Keep permission on selection only. No evidence of guard leakage here. Other codecs, real devices, generalization and exact presentation padding unresolved. Proceed only in lab. Next test offline file selection with zero requests.

Phase 3 after a69e239 • npm run check and node tests/local.mjs passed in Mac Chrome. Offline host house plus guard/stage guest selection issued zero HTTP requests after load. Sample and local views in output/playwright. Fixed wrapping on phone timecode. Linux runner refused AAC/AVC output, moved CI browser checks to macOS. Synthetic pair only, no field claim. Next test scoped grant lifecycle.

Phase 4 after e17c2b8 • npm run test:integration and npm run check. Loopback HTTP test with synthetic MP4 exercises two independent requests, scoped access, strict approval, changed retry, checksum mismatch, replay, idempotent completion, withdrawal, close, delete and simulated expiry. In-memory Node adapter only. No persistent objects, cloud or untrusted media isolation. Next test compare preview and transfer in separate browser contexts.

Phase 5 after 065640b • node tests/share.mjs passed in separate Chrome profiles at 390×844. Invalidated same-tab fragment navigation bug by reloading new invitations. Preview = staged request body = owner download by SHA-256. No HTTP requests between invitation readiness and approval. Offline retry, no-match, withdrawal during playback, deletion and reopened dead link passed. Receipt stored per tab. No phone attached. Next check production preview and engine matrix.

Phase 6 after c08d5dc • npm run infra:synth produced local storage-only CloudFormation draft, no AWS calls. AF_URL=http://localhost:4173 npm run test:e2e passed. No account, budget, phone or live purge evidence. Cloud gate open. Next test browser compatibility and playback timing.

Phase 7 after f6f9010 • Chrome 159.0.8154.59 on Mac. AF_URL=http://localhost:4173 npm run test:e2e passed with preview CSP, alternate candidate, decline and wrong-original recovery. node tests/timing.mjs, 10 warm switches at 390×844, max 66.3 ms click to second RAF, max 17.93 ms media clock difference. Not measured display latency. node tests/record.mjs produced silent walkthrough. node tests/matrix.mjs Chromium 160 and WebKit 27.2 sample matched, Firefox failed at profile creation. Build warns 619 KB JS before gzip. CI c08d5dc passed on macOS. No external spend. Open gates in release.md. Next test independent three-phone take per validation.md.

Final lab regression • 2233c35 clean local clone npm ci, fixture generation, npm run check (6/6) and npm run infra:synth passed. Follow-up npm run test:expiry advances the disposable HTTP server clock while consent is open. Initially retained a retry button, fixed and passed with zero bytes staged. Added malformed upload and late staging rejection. npm run check and AF_URL=http://localhost:4173 node tests/share.mjs passed again. Reviewed silent local recording build/Afterframe.mp4. Remote workflow last confirmed green on c08d5dc, later runs queued at handoff. Next test independent three-phone capture with consent. Release remains blocked on field, cloud and security evidence.

Public performance development set • node tests/performance.mjs, npm run check (7 tests), npm run bench:match and npm run test:privacy. See internet-test.md. Improved short-query recovery from 0/12 to 7/12. No study media redistributed. Next test independent longer recordings on physical phones.

AWS adapter • 8 local tests passed including mocked coordination with immutable grants, duplicate completion and authorization. npm run test:privacy passed with local adapter. AWS runtime, account permissions and cost checks pending. Next test synthesize and lint private dev resources.

Mobile readiness after 2d0739d • web app manifest and on-device codec self-test. node tests/device.mjs decoded a freshly encoded 3.5 s sample on desktop Chrome and WebKit in touch emulation. npm run check, npm run test:e2e passed. Physical Android and iPhone remain untested. Next test gated development origin.

After a274ad4 • iPhone 16 simulator, iOS 18.6 Safari. Initial device check and demo failed without AudioDecoder. Added a Web Audio analysis fallback restricted to a single audio track ≤2 channels, ≤16 MiB, ≤30 s, with duration check. Fixed blank sample frames by seeking after metadata. Inspected output/playwright/ios18-demo.png and ios18-export.png. Demo recovered the view. Exact export remains blocked on that simulator. node tests/fallback.mjs passed without AudioDecoder. Next test real Safari on a current iPhone.

AWS development gate • Temporary scoped user authenticated. AWS Budgets created and read back the independent monthly USD 5 account alert and both authorized email subscriptions at 50% and 100%. Notification delivery untested. CloudFormation returned OptInRequired on validation and listing, Lambda returned SubscriptionRequiredException, repeated preflight stayed blocked. No app stack, S3 or compute deployed. Temporary IAM access key, attached policy and user deleted, root CLI cache cleared. New scoped login required after account service activation. npm run test:infra, cfn-lint 1.63.0 -r ap-south-1 -t build/dev/{bootstrap,stack}.json, npm run test:cloud, npm run test:e2e and npm run check passed. Cloud browser test used intercepted requests. No AWS media transfer. Next test npm run preflight:dev after activation.

Mumbai retry after customer verification • The console showed verified overall, name and address status. A fresh scoped IAM user still received OptInRequired on CloudFormation ValidateTemplate and SubscriptionRequiredException on Lambda GetAccountSettings in ap-south-1. No stack creation or media upload attempted. Deleted temporary key, inline policy and user and cleared the CLI login cache. Payment preferences unchanged. Preflight now checks both services and rejects unknown concurrency. Offline regression tests passed with npm run test:infra. npm run check, npm run test:e2e and npm run test:cloud passed on the local working tree with intercepted cloud transport. Live deployment and smoke test remain unverified. Next step is AWS account activation confirmation or Account and billing support, then a scoped preflight retry.
