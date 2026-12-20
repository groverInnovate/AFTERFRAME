# Presenting AFTERFRAME

After the live edit, open [How it works](https://afterframe-mumbai.vercel.app/how-it-works.html) in the workspace header. The edit stays open in the first tab. Enter full screen. Use **→** to advance, or keys **1–4** to jump. Sliders and the example picker keep their own arrow keys.

## Winter Hacks cut · 2 min 45 s

The [rules](https://www.wemakedevs.org/aws/winter/rules) require a public or unlisted YouTube recording under three minutes showing AWS. The full opening, technical tour and ending take 153 seconds together. Use manual slide advance for this cut.

| Time | Show | What to emphasise |
| --- | --- | --- |
| 0:00–0:25 | Sangeet invitation, blocked phone and twirl | “Someone caught those eight seconds. How do I find them?” |
| 0:25–1:40 | Actual browser and phone recording | Mark the interval. Show the guest choosing a few clips, reviewing one match and allowing editing. Play the resulting cut. Blur the QR, links and personal details. |
| 1:40–2:25 | Press **2** for Sound, then **3** for AWS | Let the waveforms line up. Trace the fingerprint through API Gateway, Lambda and DynamoDB. Show the approved excerpt going to S3. If possible, include a redacted shot of the deployed resources. |
| 2:25–2:45 | Return to the deck, press **U**, then advance twice | Show the wedding editor and graduation reaction. Finish on the request for eight seconds. |

Keep the real recovery in the video even if you have to shorten the slides. Use footage everyone involved has agreed to show. Check playback in a signed-out browser.

## The 65-second version

**0–8 s · The moment**

“One phone lost sight of Grandpa. The other kept filming. Both recorded the same music.”

**8–25 s · Sound**

Press **→** and choose **Find the match**. Let the waves settle.

“We use the sound as a shared clock. The guest’s phone looks for the same pattern in the videos they choose. Here, our first frame lines up with 1.25 seconds into theirs.”

**25–49 s · AWS**

Press **→**. The map runs once in 24 seconds. Follow the orange request, then the green clip.

“API Gateway passes the request to Lambda. DynamoDB remembers the fingerprint and permissions. The search runs on the guest’s phone. Only the seconds they approve go to private S3. Another Lambda validates the clip before we can see it. EventBridge schedules cleanup.”

**49–65 s · The cut**

Press **→**. “Watch the left side. Listen for a break in the music.” Choose **Play 8 s** and let it play without narration.

“We switched cameras twice. You heard one continuous recording. And we got Grandpa’s dance back.”

## Hand off to the closing slides

Return to the same offline deck and press **U**. Say “What if the camera worked perfectly?” Press **P** for the [47-second ending](../pitch/README.md#use-cases--47-seconds). Finish with the graduation reaction and the request for eight seconds.

## If a judge asks

- **Can a repeated song fool it?** In Sound, select **Repeated song** and run the match. Two strong peaks make this example ambiguous. **Inspect fingerprint** shows the frequency bands.
- **What leaves the phone?** The host shares a sound pattern and request details. The guest shares an approved excerpt. **What stays private?** illustrates how much video stays local.
- **Who can edit?** Open **Infrastructure & permissions** under AWS and choose **Test consent**. A guest must allow editing separately. The same drawer has the deployment and operations details.
- **How does Studio pick a shot?** Move the obstruction. Studio uses dynamic programming to balance image quality with the cost of switching cameras. Remove the guest angle to show the fallback.

If reduced motion is enabled, choose **Play flow** to step through the six AWS captions automatically. Select a service to stop and inspect it. The deployed web frontend and relay run on Vercel.

## What the audience is seeing

- The two phones and wedding scene are drawn in the browser. The signal experiment synthesizes sound locally. It uses the app’s actual frequency analysis, correlation, match decision and timing verification. Correlation is a similarity score. The offset and check count describe this example only.
- The map explains the deployed architecture. It shows how calls and transfers work without initiating requests or accessing production telemetry. The consent controls simulate possible outcomes independently.
- The Studio experiment runs the app’s actual shot planner with illustrative picture metrics. The optional privacy comparison counts seconds in a hypothetical guest selection with one approved clip. It makes no claim about network byte savings, speed or benchmark accuracy.
- The guide never reads the family recordings, current room, secrets or receipt. Keep the workspace tab open to return to the live edit. Avoid projecting a real guest QR code to an audience.

## Checks

Run `npm run test:guide` with the local Vite server running on port 5173. Set `AF_WEBKIT=1` for Playwright WebKit. The guide suite exercises navigation, motion controls, audio, the three match decisions, architecture service details, consent and editing at six viewport sizes. The test rejects POST requests and video downloads. Use `npm run test:device` for the separate offline MP4 check.
