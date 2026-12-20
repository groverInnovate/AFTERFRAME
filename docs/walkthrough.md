# Presenting AFTERFRAME

Open **How it works** from the header after the live recovery. It opens in a separate tab, leaving the original tab and unsaved Studio edit intact. Enter full screen with the expand button. Use the arrow keys, Page Up and Page Down, the chapter controls, or keys 1–7. When a slider has focus, its arrow keys adjust the experiment.

## A 90-second route

| Time | Action | Talking point |
| --- | --- | --- |
| 0–10 s | Open [The moment](https://afterframe-mumbai.vercel.app/how-it-works.html#story). | “Both phones heard Grandpa’s dance. Only one could see it. What if the sound could find the missing view?” |
| 10–22 s | Press 2. Play the phrase and inspect the frequency bands. | “We turn a short selection into a pattern. The original stays here. The guest can search for that pattern on their phone.” |
| 22–37 s | Press 3. Choose **Find the match**. Then try **Repeated song** and run the search again. | “A clear match puts the guest 1.25 seconds ahead on their recording. When the phrase repeats, the app can’t tell which performance it was. It holds back.” |
| 37–60 s | Press 4. Select **Upload**, **Validate** and **Playback**. | “API Gateway and Lambda coordinate access. DynamoDB holds the request and permissions. The guest sends just the approved excerpt to private S3. A second Lambda checks the file before the host can play it.” |
| 60–70 s | Press 5. Toggle saving, editing and withdrawal. | “The guest decides what can become part of the final film. Already saved copies can’t be recalled.” |
| 70–82 s | Press 6. Move the blocked interval and disable the guest angle. | “Studio checks the timing again, then chooses a continuous sequence of shots. It keeps one soundtrack. When no angle is available, it leaves the original in place.” |
| 82–90 s | Press 7. Change the recording count. | “With four one-minute clips, we can recover eight seconds while 232 seconds of somebody else’s footage stay on their phone.” |

For a longer presentation, use **Play flow** on the [AWS map](https://afterframe-mumbai.vercel.app/how-it-works.html#aws). Select a service to stop the trace and inspect its responsibilities. The lower controls explain permissions, logging, infrastructure, billing alerts and Lambda artifact storage. EventBridge schedules cleanup. The deployed web frontend and relay run on Vercel.

## What the audience is seeing

- The two phones and wedding scene are drawn in the browser. The signal experiment synthesizes sound locally. It uses the app’s actual frequency analysis, correlation, match decision and timing verification. Correlation is a similarity score. The offset and check count describe this example only.
- The map explains the deployed architecture. It shows how calls and transfers work without initiating requests or accessing production telemetry. The consent controls simulate possible outcomes independently.
- The Studio experiment runs the app’s actual shot planner with illustrative picture metrics. The final comparison counts seconds in a hypothetical guest selection with one approved clip. It makes no claim about network byte savings, speed or benchmark accuracy.
- The guide never reads the family recordings, current room, secrets or receipt. Keep the workspace tab open to return to the live edit. Avoid projecting a real guest QR code to an audience.

## Checks

Run `npm run test:guide` with the local Vite server running on port 5173. Set `AF_WEBKIT=1` for Playwright WebKit. The guide suite exercises navigation, motion controls, audio, the three match decisions, architecture service details, consent and editing at six viewport sizes. The test rejects POST requests and video downloads. Use `npm run test:device` for the separate offline MP4 check.
