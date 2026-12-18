# Quickframe: what it does and how to explain it

Quickframe is a browser-tab computer-use agent. You say something like “pick salmon.” Browser speech recognition turns your voice into text. A small model classifies the request as the coral target. The visual model finds coral-colored pixels in the shared tab and locates the target from them. If the screen or request changed while it was working, Quickframe refuses to click.

## What the challenge is really testing

The same local model runs in both modes:

| Sequential | Concurrent |
| --- | --- |
| Wait for a final instruction, then wait for a fresh frame, run the model, then act. | Sample the screen while waiting for speech. When the instruction is ready, use the newest usable frame, run the same model, then act. |
| Nothing to process when idle. | Replaces the previous frame instead of queueing, so slow inference doesn't process old screenshots. |

Before it acts, the app checks the current speech revision, layout revision, and target bounds again. It also checks that the live element at the inferred point is still the allowed button. Interim speech can cancel an earlier instruction but can't cause a click. The cloud planner is optional; frames aren't sent to it at idle.

## What to show in a demo

1. Run the app. Select **Local screen model (no API key)**.
2. Click **Share this tab**, select the **Quickframe** tab only, and give Chrome permission. Keep the colored buttons visible. Type **open mint**, click **Run**, and look for **Opened Mint**.
3. Click **Start voice**, give Chrome microphone permission, and say **pick salmon**. Look for **Opened Coral**. Depending on the browser, speech recognition may use its online provider; the visual model itself runs in your browser.
4. Click **Stop / clear** to stop microphone and tab capture. Share the tab again before starting the paired benchmark. Run it in the local screen model and download the log. That automated benchmark uses typed commands and real screen input when run this way; it is not a microphone benchmark.
5. For a live speech benchmark, alternate the pipeline modes and speak the same commands. Use a screen recording with audio to measure from the last spoken sound to the first visible action. Keep recordings off the repo unless you've reviewed them for private content.

## A short explanation to say aloud

“I built Quickframe to test whether an agent can be faster without changing its model. In sequential mode it starts looking after I finish giving the command. In concurrent mode it already has a recent frame, so it can start deciding immediately. Both use the same classifier and screen model. Before acting, I check that the intent and target are still current, because a faster wrong click isn’t a win. I measure from the same starting point in both modes and report correct actions and failures separately.”

## How to read the results

- **browser-media-results.json**: measured in real Chromium with synthetic video frames, fixed commands, and an injected speech transcript for one integration check. No microphone or desktop screen permission was exercised. The paired timing starts when the typed instruction is available.
- **model-compute-results.json**: measured compute time of the local classifier and pixel locator over synthetic images. This excludes everything before and after inference.
- **benchmark-simulated.json**: a theoretical frame-wait calculation from the original fixture. It is not an observed runtime result.
- **Live voice-to-action**: not yet measured. Don't claim the entire voice path is under one second until the actual audio and screen demo is checked.

## Follow-up: live voice timing and frame pressure

This branch adds a separate **Live voice timing** panel. It does not change the submitted v3.1 measurements.

1. In Windows Chrome, choose **Local screen model (no API key)**, share **This Tab**, and click **Start voice**. Zoom out or use a large viewport so all three targets remain visible throughout.
2. Click **Arm next trial**, then speak exactly the prompted phrase once. Don't click a target or start speaking before the control is armed. Repeat for at least 12 trials (6 per pipeline); each pair uses the same phrase and the order alternates. For a longer run, use 60 trials.
3. Export the JSON. Compare correct/attempted, the count of missing speech boundaries, count below 1,000 ms, median and p95. The exported **voiceSuites** report is separate from the typed **suites** report. A failed or timed-out trial stays in the denominator.

The clock starts at Chrome's reported `speechend` timestamp and ends at a two-animation-frame proxy for the page update. This includes time between that event and receipt of the final transcript if the browser reports the boundary first. Browser speech-end detection and display refresh are not guaranteed to match the exact moment a person stopped speaking or saw the update. Missing speech-end events are not replaced with transcript timestamps. If events arrive too late to measure the trial they remain missing; for physical verification, record synced microphone audio and screen video externally and compare the last speech sound to the first frame showing the update. No new physical microphone latency measurements are claimed here.

The frame mailbox test intentionally gives a 2 FPS consumer a 30 FPS producer on a simulated clock. It verifies that the shared, production buffer never holds more than one frame and that all 20 reads use the newest offered frame, replacing 280 unread frames without building a backlog. This is a scheduling stress test, not a live FPS or latency measurement. The live demo limits sampling separately and only runs its planner on a command.

Using WebRTC between two endpoints or adding server-side prompt caching would not speed up this single-tab, local-planner test by itself. WebRTC transport, cloud connection/caching optimizations, and streamed model actions are not included. The current browser backend commits only finalized speech; interim speech can invalidate pending work and is never itself permission to click.
