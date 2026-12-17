# Frozen protocol • 17 Dec 2026
Recover the same blocked eight seconds. Counterbalance comparable unseen scenes between private request, asking in group chat, recording-time lookup and manual scrubbing. Start with invite preparation, end at verified playback. Time picking, waiting and review separately. Keep failures and declines. Stop expansion if simpler wins and test a local editor workflow. No contact or recording without permission.

## Five minute capture per independent group (at least two)
1. Adults only. Ask each person “May we record this original performance for a private recovery test, share only approved excerpts with the named host and delete test copies today? You can stop at any point.” Exclude bystanders.
2. Check storage, battery, microphone, current Safari or Chrome, trusted HTTPS, three phones. Vary distances and orientation. Stagger starts, clap once for independent annotation, speak and play an original phrase.
3. Walk across one camera during a move, repeat a chorus, applaud. Record a separate replay and unrelated sound. Search away from the clap.
4. “Did you film this? Open this private invitation without an account. Check only clips you choose. You decide what to send.” Observe five newcomers without coaching. Ask the four questions in SPEC §4.
5. Keep private to stop before sharing. Use withdrawal receipt after sharing and host deletion, then remove local test files including trash. Downloads cannot be recalled. Verify purge. Retain only anonymous timing notes.

Require ≥4/5 complete unaided, 5/5 explain transfer, ≥30% lower median active time than manual on difficult scenes. Report absolute times too. Hold out whole events under §12 thresholds. No field observations yet.

|group/run|method/device|invite/pick/wait/review seconds|total/active|taps/import errors|truth/error ms|completed/declined/abandoned and why|understood|purged|
|---|---|---|---|---|---|---|---|---|
| | | | | | | | | |

## Offline field scoring
Run `npm run bench:field` for the synthetic smoke test. With permission for each recording, keep a separate directory outside the repository and any web root. Put a JSON manifest and the labelled files directly inside it, using anonymous basenames. Run `npm run bench:field -- /absolute/path/to/cases.json`. No Vite server is needed. Chrome loads the local matcher bundle into an intercepted page, then goes offline before selecting the files. The benchmark prints aggregates and signed errors. Keep terminal output local since system errors can include paths.

```json
[
  {"session":1,"host":"front.mp4","start":1,"length":8,
   "guests":[{"file":"stage.mov","expectedMs":2250},{"file":"other.webm","expectedMs":null}]}
]
```

Start and length are host seconds. expectedMs is the independently labelled time on the guest clock corresponding to the start of that host query. Use a negative value for a late start and null for a hard negative. Label before running and hold out entire sessions. Keep one query per distinct host interval with up to ten guests. Use filenames unique to each session. The tool cannot certify consent or independence. Do not repeatedly score the same negatives under different labels. The synthetic smoke test only checks the harness. A supplied manifest exits nonzero when the count or accuracy targets in SPEC §12 are unmet, or when any case cannot be processed.
