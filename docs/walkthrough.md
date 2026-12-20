# Presenting AFTERFRAME

After the live edit, open [How it works](https://afterframe-mumbai.vercel.app/how-it-works.html) in the workspace header. The edit stays open in the first tab. Enter full screen. Use **→** to advance, or keys **1–4** to jump. Sliders and the example picker keep their own arrow keys.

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
