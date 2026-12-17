# Public performance smoke test
Freeze before measurement. First four video sources as displayed in each of examples 1, 3, 5 at https://shiranaziz.github.io/crowdsourced_audio_enhancement/ (Aziz et al., Interspeech 2024). Local algorithm evaluation only, no distribution, training, cloud transfer or identity analysis. Keep aggregate results only. Inputs already curated and aligned. Use each recording once as host against all others. Start a 3 s query 0.5 s into each file, emulate the wire quantization and score the remaining files. Count all abstentions. Compare relative to the supplied alignment with 100 ms tolerance, report cross-group candidates separately. If shorter, use earliest possible three seconds. Also exercise the actual local UI without sharing. These are neither held-out field events nor independently annotated truth.

## Baseline 8be3d96
12/12 best raw scores belonged to the host group. 0/12 candidates after decision gates, 0/36 aligned pair acceptances, 0/96 unrelated candidates. Using first recording per group as host at default length and other three as guests gave 1/3 results (example 1). A correct ranking alone cannot recover the footage. Treat all three as development data from here. No claims about accuracy on new performances.

## Second pass
Two initial onset variants failed the independent interference regression. The first discarded half of each short window and recovered 1/12. Using available margins increased recovery to 7/12, but normalized changes alone misplaced one synthetic subwindow by 60 ms. The final detector combines normalized 50 ms spectral differences and local spectral correlation. Require a separated global peak, three locally distinct peaks above the off-peak background and residuals ≤30 ms. The original spectral detector and its cutoffs are unchanged. A second detector increases false acceptance risk, so assess on new groups before beta.

Run node tests/performance.mjs with npm run dev on port 5173, Chrome installed and internet available. The test obtains the 12 MP4s into temporary storage, turns browser networking off after code loads, then removes the files. No study files in Git. A second pass simulates a 370 ms later guest start by dropping decoded samples.

|Condition|Correct top within 100 ms|Abstain|Wrong top|Cross-group candidates|
|---|---|---|---|---|
|3 seconds|7/12|5|0|0/96|
|3 seconds with delayed guest|8/12|4|0|0/96|

Errors among returned top candidates ranged from −20 to +20 ms. The two rows reuse the same material. The interactive local picker and worker at default duration returned a candidate in 3/3 groups. That observation only measures availability. No human verified the view. Short queries on example 3 remain unreliable. Recommend longer anchors. Fails broader beta targets.

## Extended onset windows
Reproduced 7/12 and 8/12. Moving band normalization did not improve either row and was discarded. For queries up to 500 frames, retry inconclusive onset checks with up to half an anchor of adjacent context on either side. Require a resolved original anchor and no contradictory resolved anchors. Keep the 0.09 separation, three-sigma local prominence and 30 ms residual checks. Extended windows overlap, so their evidence is correlated. Only allocate guest flux around the winning offset.

Both original and delayed runs returned 10/12 correct, two abstentions, no wrong top matches, zero unrelated candidates across 96 comparisons per condition, and 10 ms median / 20 ms P95 absolute error among correct matches. All three UI searches returned candidates. The same examples informed the change. These are regression checks, not a held-out accuracy estimate.
