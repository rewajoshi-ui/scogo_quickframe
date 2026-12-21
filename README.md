# Quickframe

Quickframe is a browser-tab voice-and-screen agent built for the Scogo AI engineering challenge. It locates and clicks three allowed targets in its own Chrome tab. It is not a general desktop agent.

## New: IT support workflow demo

Try the [IT service-desk lab](SUPPORT-DEMO.md) at `http://127.0.0.1:8000/support.html` for a realistic, fictional incident queue. Voice commands can filter status, search issue categories and inspect ticket details. The original color lab and its measured results remain intact. The service desk uses a separately documented local grammar/pixel planner with the same concurrent and sequential pipeline infrastructure. Its controlled synthetic-browser benchmark passed all 20 attempts; a real microphone measurement is still pending.

## Quick start

1. In the project folder, run `python server.py` (or `python3 server.py`), then open http://127.0.0.1:8000/ in desktop Chrome. Windows users can also run `RUN-WINDOWS.cmd`.
2. Choose **Local screen model (no API key)** and click **Share this tab**. Allow **This Tab** only. Wait for **Tab capture on**.
3. Click **Start voice**, allow the microphone, and say **open amber**. Or type `open amber` and click **Run** to test vision separately. Chrome may send speech to its speech recognition provider. The local planner does not send frames to an API.
4. For the paired benchmark, click **Stop / clear**, re-share the tab, and leave voice off. Keep all three targets visible and Quickframe in the foreground. Select **30 pairs**, run the benchmark, and export the JSON.

## What changes between modes?

Both modes use the same planner and executor. Sequential waits for fresh pixels after receiving a command. Concurrent samples the tab in parallel and keeps the latest usable frame; it does not queue old frames. A small Naive Bayes classifier maps words to target classes, and RGB-based visual search locates the requested color in the frame. Layout and intent versions and a final target check prevent a stale click. Partial speech can invalidate work but cannot execute an action.

**Local test fixture** is a rule-based control, not the vision planner. **OpenAI vision** is optional and unverified in the live demo; it requires `OPENAI_API_KEY` in the server environment and sends the verified tab frame and final instruction to the provider. Never commit keys. No SkyDive integration, WebRTC transport, partial action streaming, or OS-wide control is claimed.

## Verified results

On Windows Chrome with the live shared tab, both modes succeeded on 30/30 scripted commands when targets were visible. Median command-to-page-update latency was **35 ms sequential vs. 9 ms concurrent**; p95 was **61 ms vs. 17 ms**. This excludes speech recognition. A separate live voice check verified two commands. End-to-end time from speaking is unverified. See [demo, findings and limitations](DEMO-AND-FINDINGS.md).

## Live voice timing

With **Local screen model (no API key)** selected, share this tab and start voice. In **Live voice timing**, click **Arm next trial**, say the phrase shown, and repeat. The app alternates pipeline order and reports successes, misses, and missing browser speech-end timestamps separately. Download the JSON to compare the modes.

The new benchmark was tested in Chromium with synthetic screen input and injected speech events. Real microphone timing is still unmeasured; this update does not establish a sub-second speech-to-action result. See [the voice benchmark procedure and measurement caveats](DEMO-AND-FINDINGS.md#follow-up-live-voice-timing-and-frame-pressure).

## Tests

- `node --test *_test.mjs`: synthetic visual layouts, paired fixture trials, stale-intent and layout checks, voice timing, and simulated 30 FPS capture vs. 2 FPS consumption.
- Install Python Playwright and its Chromium, then run `python browser_test.py` or `python browser_media_test.py`. The latter uses a synthetic canvas stream and injected speech, not live Chrome consent or physical microphone input. Optionally point `CHROMIUM_PATH` at a compatible Chromium binary.
- `node benchmark.mjs`: explicitly synthetic scheduling simulation; not the Windows benchmark.
