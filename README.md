# AFTERFRAME

**Find the angle you missed using the sound you recorded.**

[Try AFTERFRAME](https://afterframe-mumbai.vercel.app/) · [How it works](https://afterframe-mumbai.vercel.app/how-it-works.html) · [Run locally](docs/setup.md) · [Winter Hacks write-up](docs/submission.md)

[![One phone loses sight of the dance. The other has a clear view. The sound connects them.](docs/two-phones.svg)](https://afterframe-mumbai.vercel.app/how-it-works.html#match)

It’s a December wedding in Delhi. Dadaji finally gets up to dance at your sister’s sangeet. Someone steps in front of your phone. You hear her laugh, but you miss the twirl.

Someone else probably caught it. How do you find those eight seconds without asking everyone to send their entire camera roll?

## Try it with two phones

1. **Mark the moment.** Open the [workspace](https://afterframe-mumbai.vercel.app/), select 3–15 seconds and create a guest link. Keep the host tab open.
2. **Find the other angle.** A guest opens the link and selects up to ten recordings. Their browser searches locally. They preview the exact excerpt and decide whether to share it and allow editing.
3. **Make the cut.** Studio lines up the approved angle, suggests where to switch and keeps one continuous soundtrack. Adjust the cut and export an MP4 on your device.

No account required. You can also choose **Check on this device** if you have both recordings.

## How sound becomes a search query

**Find the shot before you have the files.** Your audio becomes a search query that runs against the recordings a guest selects on their phone.

- [Sound matching](src/signal.ts) measures 56 frequency bands every 10 ms. It checks several parts of the overlap and looks for competing matches. A repeated chorus can be ambiguous.
- [Studio](src/compose.ts) checks timing and clock drift again. The [shot planner](src/director.ts) weighs image quality, coverage and the cost of switching cameras. You can override its choices.

A wedding editor can find the bride’s reaction to a toast. A tabla student can find a close-up of the stroke they heard.

## Architecture

[Explore the animated AWS map](https://afterframe-mumbai.vercel.app/how-it-works.html#aws) · [Cloud operations](docs/cloud.md)

```mermaid
flowchart TB
    H["Host browser · fingerprint and Studio"] -->|Request| V["Vercel · web app and API relay"]
    G["Guest browser · local search and preview"] -->|Permissions| V
    subgraph AWS["AWS · Mumbai"]
        A["API Gateway"] --> L["Lambda · coordinator"]
        L <--> D[("DynamoDB · requests and consent")]
        L --> X["Lambda · MP4 validation"]
        X -->|Check stored clip| S[("Private S3")]
        E["EventBridge"] --> C["Lambda · cleanup"]
        C --> D
        C -->|Remove expired clips| S
    end
    V --> A
    G -->|Approved excerpt| S
    S -->|Time-limited download| H
```

The original stays on the host device. The Vercel relay handles requests and access grants. Approved clips go directly to S3. Keep the invitation private. It reveals the request details and sound fingerprint. A guest can withdraw access, but saved copies cannot be recalled.

## What was hard

Phone microphones hear the same room differently. Comparing changes in sound as well as the spectrum helped with noisy recordings. On [12 curated three-second queries](docs/internet-test.md), the matcher returned 10 correct results and declined two. We used these examples during development. They don’t predict accuracy at a new wedding.

Recovery needs another recording with overlapping, distinctive sound. It can’t recreate footage nobody captured. Mobile codec support varies. Use **Check this device** before a shoot. This is a [hackathon prototype](docs/release.md). Use non-sensitive footage you have permission to share.

## What I’d build next

- **A film from the audience’s side.** Tap a line in a speech to build a synchronised reel of reactions from across the room.
- **A shot request from the edit timeline.** Mark a gap in Premiere or Resolve. Send one link and have approved takes land at the right timecode on separate tracks.
- **A rehearsal mirror.** Compare the same eight counts from the front and the wings. Slow both views together to see exactly where the formation breaks.

[Setup and tests](docs/setup.md) · [Pitch deck](pitch/README.md) · [Credits and licences](docs/credits.md)
