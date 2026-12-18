# Quickframe demo and findings

## Windows Chrome verification (v3.1)

The Chrome tab picker was exercised on Windows. With the local screen model selected and only the Quickframe tab shared, the user opened Mint with a typed command. After resetting the site's microphone permissions, two live voice commands opened Coral and Amber without a manual click. The app logged 15 ms and 14 ms respectively **from final speech transcript to the page update**. Five other finalized speech results took no action. The speech-end timestamp was unavailable for both successful voice commands. These observations verify functionality, not sub-second speech-to-action or live speech accuracy.

### Paired benchmark on a real shared tab

The same local screen model and set of scripted text commands were used in both modes. The viewport was kept in the foreground with the colored targets and benchmark controls visible. The 30-pair rerun yielded:

| Pipeline | Correct | Median | p95 |
| --- | ---: | ---: | ---: |
| Sequential | 30/30 | 35 ms | 61 ms |
| Concurrent | 30/30 | 9 ms | 17 ms |

Median post-command latency was about 74% lower in this run. No cloud planner requests were made. Speech recognition was off for the benchmark. These are app command-to-page-update timings, not end-to-end voice timings.

The first run had only 11/30 successful actions per mode. Most unsuccessful attempts did nothing, and one concurrent trial had no usable tab capture. Keeping the demo foregrounded and the buttons in view preceded the clean rerun; the initial misses were not individually diagnosed. This is a single controlled workspace with three targets, not evidence of general desktop performance.

### Reproduce or record the demo

1. Run `python server.py` and open `http://127.0.0.1:8000` in Chrome. In Planner, choose **Local screen model (no API key)**.
2. Select **Share this tab** and allow only **This Tab** (Quickframe). Wait for **Tab capture on**. With all targets visible, click **Start voice**, allow the mic, and say “open amber” while keeping your hands off the targets.
3. Select **Stop / clear**, then share only the Quickframe tab again. Leave voice off. If needed, zoom out until the three targets and the benchmark controls are visible together.
4. Select 30 pairs and click **Run paired benchmark**. Keep the page foregrounded and avoid scrolling while it runs. Download the JSON after **Done. 60 attempts**. Review exported data before sharing.

Suggested explanation: “Both pipelines use the same model. Sequential waits for a fresh frame after the command arrives. Concurrent already has the latest frame available. It sped up the app’s response in this benchmark without changing which buttons were clicked. The speech demo proves the microphone-to-action loop works, but the benchmark doesn't include speech recognition time.”
