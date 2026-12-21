# Quickframe: IT service-desk lab

The original color-button lab is still at `/`. This new lab is at `/support.html`.
Its incidents are fictional; it cannot contact or modify any real IT system.

## Run
1. Download the repository, extract it, run `python server.py` from its folder, and open http://127.0.0.1:8000/support.html in desktop Chrome.
2. Leave **Local screen model (no API key)** selected. Click **Share this tab** and choose only this tab. Keep the incident queue fully visible (zoom out if necessary).
3. Type a command to verify capture, or click **Start voice** and speak one command at a time. Chrome may send speech to its recognition provider.
4. For a workflow, say **show open tickets**, **search VPN**, then **open ticket 101**. The app filters the fictional queue, selects the matching ticket, and displays details. Say **clear search** or **show all tickets** to change the view.

Supported commands:
- **Show all tickets** / **show open tickets** / **show resolved tickets** (status filters).
- **Search VPN** / **search email** / **search Wi-Fi** / **clear search** (category filters, not unrestricted text search).
- **Open ticket 101** / **open ticket 102** / **open ticket 103** (read-only details; hidden tickets cannot be opened).

There is no production backend, no resolution/deletion action, and no whole-desktop control. The model is task-specific: a small command grammar plus calibrated colored UI controls in captured pixels, constrained by allowlisted DOM rectangles. It is not a general-purpose multimodal LLM. Same planner and executor in both pipeline modes.

## Benchmark and safety
The existing sequential and concurrent pipelines are shared. Before each paired trial, the lab resets its filters to a known state (reset is excluded from timing), then submits an identical command in each mode. It checks the expected action before clicking and checks the resulting queue state afterward. A layout/intent revision mismatch, hidden target, missing frame or blocked click fails closed. **Move ticket rows** can be used to exercise stale-target checks.

The 10-pair option covers each command once in each mode; 30 pairs repeats the set three times. The export includes a workspace label so the old color results are not mixed with the help-desk results. Live voice timing uses the browser's speech-end event, when available, and does not prove physical speech-to-visible-action latency.

### Controlled Chromium run
Automated integration test using a synthetic canvas MediaStream representing the page's colored controls, plus injected speech recognition results. The multi-turn scenario (filter, search, inspect, reject hidden incident, clear and filter again) passed, as did all 20 scripted benchmark trials.

| Mode | Correct | Median app latency | p95 |
| --- | ---: | ---: | ---: |
| Sequential | 10/10 | 34 ms | 62 ms |
| Concurrent | 10/10 | 16 ms | 35 ms |

This is a development test with generated video frames, not a real screen-sharing or microphone run. It does not replace the previously submitted Windows benchmark. Absolute timing varies by machine.

### Reproduce tests
- `node --test support_model_test.mjs`: intent grammar, queue reducer and 100 synthetic visual placements.
- `python support_browser_test.py`: workflow, simulated speech, hidden-ticket rejection and paired benchmark; requires Playwright and Chromium. Optionally set CHROMIUM_PATH to a compatible installed browser.
- `node --test *_test.mjs`, `python browser_test.py`, and `python browser_media_test.py`: original regression tests.

For a true user trial, use real tab capture and microphone, keep failures in the denominator, run the live voice panel and separately record the audio/video latency. No full speech-to-action claim is made.
