# Quickframe — voice-and-screen agent lab
Browser-based implementation for the Scogo AI challenge. It operates only on three allowlisted buttons in its own browser tab. No desktop control, external website automation, or publication.

## Run locally
**Windows:** double-click `RUN-WINDOWS.cmd` if Python is on your PATH, or run `python server.py` in Anaconda Prompt.
1. From this folder: `python server.py` on Windows, or `python3 server.py` on macOS/Linux.
2. Open **http://127.0.0.1:8000/** in desktop Chrome. Choose **Share this tab** and select this Quickframe tab. Screen capture requires browser consent and the Chrome capture-handle feature; other tabs and whole-screen capture are rejected.
3. Choose **Local test fixture** and type `open mint` to try the workflow without an API key. Try **Start voice** if Chrome exposes speech recognition. The browser may send speech to its recognition provider. You can stop microphone and capture with **Stop / clear**.
4. For live vision use an OpenAI API key and a supported model. Set `OPENAI_API_KEY` in the server process (never paste it into the browser or commit it). Optionally set `OPENAI_MODEL`; default is `gpt-4.1-mini`. Select **OpenAI vision**. It sends only the verified demo frame, final instruction, and button list. ChatGPT Plus doesn't provide API credits. Live API access and microphone behavior need a manual run.

## Architecture and tradeoffs
- Browser capture requests up to 30 frames/sec. The concurrent sampler stores only the newest sampled frame (8 samples/sec, not an unbounded queue). Sequential mode fresh-captures after the final instruction; concurrent mode reuses a recent same-layout frame or fresh-captures if unavailable.
- Interim speech never executes. A new utterance or final instruction invalidates the old plan. The client aborts obsolete fetches, but that does not guarantee the API request stopped or avoided usage.
- Only one intent is pending and one client planning call is active. Idle frames are not sent to the model. A response is a single small structured command, not a streamed action sequence; this version doesn't depend on SkyDive availability.
- Before acting, compare intent revision, layout generation, target identity and bounding box, and plan age. A stale result is dropped, not replayed. The only executable action is pressing an allowlisted button on this page.
- The local fixture uses text matching and a fixed delay. It does not validate visual model accuracy. The optional cloud planner receives the screenshot, a list of permitted controls, and the final text.

## Benchmark
`node benchmark.mjs` checks command validation and emits a repeatable **simulation**, not a measured result from the browser or API. In a stable-UI 30 Hz scenario with identical modeled service durations, p50 was 534 ms sequential vs. 516 ms concurrent; p95 was 602 vs. 583 ms. This models the value of avoiding the next frame wait; it does not validate a real sub-second claim or match the browser's 8 Hz latest-frame sampler.

For a real benchmark, keep the model, browser, tab, resolution, microphone, and prompts fixed. Warm both modes and alternate modes. Use at least 30 trials per mode for stable targets, and separate trials with moved targets, interruption, and instructions that should not act. Export both cohorts with **Download log**. Report p50/p95, number of attempts, successful/expected action rate, and stale rejections; don't count rejections as fast successes. Log a screen recording with audio and compare last spoken sound to first visible state change for a true voice-to-action figure. The in-app speech timer measures **final transcript event to next rendered update**, excluding recognition delay. Report that separately. No screen recordings, audio clips, or keys are persisted by the app.

Browser smoke tests: install Playwright and its Chromium, then `python browser_test.py`. Optional `CHROMIUM_PATH` points at a local Chrome binary. Browser smoke tests use typed instructions and the local fixture. Capture consent, live voice, and cloud-model latency are separate manual checks.

Run `node runtime_test.mjs` for the DOM-double integration checks. See verified-tests.txt for this delivery’s test status.

## V2: one-click paired benchmark
Open the demo, choose a planner, and select **Run paired benchmark**. Start with six pairs. Each pair runs the same typed command once per mode; pair order alternates. Export the log. It keeps runs separate and shows attempts, correct actions, failures, and p50/p95 for successful trials. It times preparation, planning, and action-to-paint separately. Local mode is free. OpenAI mode confirms the request count before making API calls and requires verified tab sharing. The app's optional browser speech-end estimate is separate from the typed benchmark; it uses the browser's event, not an audio waveform.

### Demo you can explain
1. Run both pipeline modes with the local fixture so the workflow is easy to see.
2. Share only the Quickframe tab. Select **OpenAI vision** after setting a key outside the app. Try a typed command, then the same command by voice.
3. To demonstrate stale rejection, issue a command and move the targets before the reply. Try a changed instruction rather than letting the earlier click win.
4. Run the same-model paired benchmark. Record at least one end-to-end voice run so you can compare the last spoken sound to the visible change. In your findings, say exactly what you measured, what was simulated, and whether the target was reached.
5. GitHub should contain source and documentation, not API keys, screen recordings that show private information, or personal data.

**Scope:** this is a browser-tab computer-use agent, not a general desktop automation agent. It does not ship a SkyDive integration, streamed partial actions, or WebRTC transport. The prototype uses Chrome tab capture and speech recognition, one structured vision request per final command, and an allowlisted executor.

## V3: local multimodal planner
Select **Local screen model (no API key)** and share only the running Quickframe tab. This planner uses a small trained text classifier for synonyms and examines screen pixels to locate the target. It doesn't simply pass text to the fixture. It is task-specific, not a general-purpose desktop model. The optional OpenAI planner is unchanged and requires API access. See [demo and findings](DEMO-AND-FINDINGS.md) for Windows instructions, a demo walk-through and measurement boundaries.

`node model_test.mjs` validates the classifier and visual search on 180 synthetic layouts. `python browser_media_test.py` runs Chromium with a controlled canvas MediaStream and an injected recognized voice event; this is an integration test, not a live microphone test.
