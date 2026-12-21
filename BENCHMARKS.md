# Quickframe | Performance Benchmarks and Findings

## Measurement question
Does preparing perception before a final command arrives reduce command-to-page-update time compared with waiting for a fresh frame, without changing the local model? Both modes use the same task-specific intent classifier, RGB pixel locator and guarded executor. The comparison does not contain cloud model requests.

## Primary result: real Windows Chrome tab capture
Rewa ran the three-target lab with actual shared-tab pixels and the local screen model. In the controlled rerun, 30 matched pairs (60 typed commands total) cycled Mint, Coral and Amber, alternating mode order. All targets were visible and the tab remained in the foreground. Voice recognition was disabled for the paired run.

| Metric | Sequential | Concurrent |
|---|---:|---:|
| Attempts | 30 | 30 |
| Correct | 30 | 30 |
| Success rate | 100% | 100% |
| Median app latency (p50) | 35 ms | 9 ms |
| p95 app latency | 61 ms | 17 ms |

The median fell **74.3%** (26 ms less; approximately 3.9× faster on this workload). The p95 fell **72.1%** (44 ms less). These are controlled measurements on one Windows Chrome environment, not a general performance guarantee.

### Measurement definition
The app uses `performance.now()` at command submission and after a validated click plus two `requestAnimationFrame` callbacks as a page-update proxy. The interval includes preparation, planning and render scheduling; it excludes speech recognition, setup and between-trial delays. Percentiles use nearest rank, rounded to milliseconds. The JSON records attempt status, expected/actual action, frame age, preparation and planning timings, and latency. Only correct executed actions enter success-latency percentiles; misses and rejected attempts remain in the denominator.

### Initial run and visibility limitation
The first live paired run reached only **11/30 correct per mode (36.7%)**. Keeping all three targets in view preceded the clean rerun. Individual failures were not isolated; the initial run is disclosed rather than discarded. This demonstrates sensitivity to the controlled viewport and the importance of reporting reliability alongside speed.

## Separate live voice check
Actual spoken commands opened Coral and Amber, with app timings of **15 ms** and **14 ms** from Chrome's final recognized transcript to page-update proxy. Five other finalized speech results took no action. This verifies live voice operation but is neither a sufficiently sampled voice success-rate comparison nor a measure of physical speech latency.

**The under-one-second full speech-to-action target is not yet verified.** A live voice timing panel is available on main. It measures a browser speech-end-to-page-update proxy when the matching event exists; missing boundaries remain missing. The browser event need not coincide with the last physical speech sound, and the render callback is not the first physical screen frame. For stronger validation, record synchronized microphone audio and screen video, measure last spoken sound to first visible change, and report misses.

## Development tests (separate from live results)
- `node --test *_test.mjs`: synthetic visual layouts, stale-intent/layout guards, paired fixture runs, speech-boundary accounting and mailbox stress.
- `python browser_test.py` / `python browser_media_test.py`: Chromium integration; the media test uses a generated canvas stream and injected speech events, not live microphone or tab consent.
- `node benchmark.mjs`: theoretical scheduling simulation, not a measured Windows result.
- `frame_mailbox_test.mjs`: simulated 30 FPS producer vs. 2 FPS consumer. All 20 reads selected the newest offered frame, 280 unread samples were replaced, and the buffer never exceeded one frame. Not a measured live 30/2 FPS workload.

## Reproduce
1. Run `python server.py`, open `http://127.0.0.1:8000/` in desktop Chrome, select **Local screen model (no API key)** and share the current tab only.
2. Stop voice and keep all three targets plus the benchmark button visible. Choose **30 pairs**, run the benchmark, and leave the tab in front until all 60 attempts finish.
3. Export the JSON; compare `suites` correct/attempted and `successLatencyMs.p50` / `p95`. Record misses and errors.
4. For the separate live voice benchmark, start voice and use **Live voice timing → Arm next trial**, speak each prompted phrase, and repeat. The app alternates pair order. Compare correctness, missing boundaries, p50/p95 and under-1000 ms counts in `voiceSuites`, then verify physical timing using the synchronized video procedure above.

## Conclusion
The same-model test demonstrates a scheduling benefit in a controlled tab: 35 → 9 ms median, with 30/30 correct in both modes. It does not establish general desktop performance or the full voice-to-action target. Further work includes wider interface tests and physical speech timing.

See [ARCHITECTURE.md](ARCHITECTURE.md) and [README.md](README.md).
