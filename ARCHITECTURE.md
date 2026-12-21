# Quickframe | Architecture and Implementation

## Goal and scope
Quickframe evaluates whether overlapping screen perception with waiting for a command reduces latency without changing the underlying planner. The submitted prototype runs in its own verified Chrome tab and selects three known targets (Amber, Mint, Coral) from shared-tab pixels using typed or spoken instructions. This is a bounded computer-use experiment, not a general desktop agent. Development was AI-assisted; Rewa performed Windows Chrome verification and recorded the demo.

## Architecture
```mermaid
flowchart LR
 S[Verified Chrome tab] --> P[Capture video and canvas]
 P --> M[Latest-frame mailbox]
 V[Voice recognition or text] --> I[Final intent and revision]
 I --> Q[Single pending command]
 Q --> L[Local intent and vision planner]
 M --> L
 L --> G[Revision, layout, identity, expiry checks]
 G -->|Valid| A[Allowlisted click]
 G -->|Invalid| R[Reject and log]
 A --> T[Page update and JSON metrics]
```

| Component | Responsibility |
|---|---|
| `server.py` | Serves the app on localhost; optional cloud planning endpoint. |
| `index.html` | Demo workspace, consent controls, two pipelines and benchmark panels. |
| `app.mjs` | Coordinates capture, speech/text, scheduling, validation, action and timing. |
| `frame_mailbox.mjs` | Single-slot buffer storing the newest compatible frame. |
| `local_model.mjs` | Task-specific intent classifier and pixel locator. |
| `core.mjs` | Revision, geometry and plan-expiry validation; percentile helpers. |
| `voice_timing.mjs` | Accounts for valid browser speech boundaries and missing timing. |

## Perception, intent, inference and execution
1. **Perception:** Chrome's display media API requests up to 30 FPS without capture audio. The browser verifies the selected tab through a random capture handle and allowed origin; a changed or unverifiable tab is rejected. Frames are drawn to a canvas capped at 768 pixels wide and tagged with the layout version, timestamp and viewport dimensions.
2. **Intent:** The Web Speech API provides interim and final recognition results. Typed commands enter the same submission path. New speech or interim text invalidates pending work; only final text may trigger a command. One active planning loop and one pending intent prevent an unbounded command queue.
3. **Inference:** A smoothed multinomial Naive Bayes classifier uses task-specific verb and color synonyms, rejects ambiguous or negative instructions, and classifies the requested target. The visual path searches real RGBA pixels within known button bounds, using calibrated RGB distances and a minimum match count. Exactly one matching control is required; its matching-pixel center is transformed into page coordinates.
4. **Execution:** The planner returns an allowlisted press command or no action. Before clicking, revision/layout versions, target identity, label, exact rectangle and the 1.8 s plan-expiry limit are checked. Local vision additionally uses `document.elementFromPoint()` to confirm the expected current button is visible at the proposed point. Wrong expected targets are rejected during benchmark trials. Old or invalid actions are logged instead of executed.

## Sequential versus concurrent
| Stage | Sequential | Concurrent |
|---|---|---|
| While idle | No background frame sampling | Sample every 125 ms while capture is active |
| After command | Wait for fresh video frame, then draw pixels | Reuse latest compatible frame younger than 250 ms or draw a fresh one |
| Model and execution | Same local planner and guarded click | Same local planner and guarded click |

The concurrent mode overlaps perception with waiting for input; it does not speculate on partial instructions. The mailbox never holds more than one waiting frame; new samples replace older ones and increment an overwrite counter. Layout changes clear cached frames, with a 65 ms settling window. Browser events and async calls are cooperatively scheduled, not four separate worker threads.

## Safety, cost and limitations
The local planner sends no frames to a model provider and uses no API key. Idle samples update only the buffer, not an inference request. Chrome may use its own speech recognition provider. The optional OpenAI vision path requires a server-side API key and sends one tab image plus final instruction per request; it was not verified in the live benchmark. The rule-based fixture is a separate test control, not the pixel planner. No keys should be committed.

The executor is restricted to three buttons in its own tab; no arbitrary websites, OS input, real infrastructure or destructive operation. SkyDive integration, WebRTC transport, persistent cloud connections, prompt caching and streamed partial actions are not implemented. Known control rectangles and calibrated colors constrain generalization. The prototype does not establish physical speech-to-visible-action latency under one second.

## Reproduce
Run `python server.py`, open `http://127.0.0.1:8000/` in desktop Chrome, choose **Local screen model (no API key)** and share **This Tab** only. Type or say `open mint`. Keep the buttons visible. See [BENCHMARKS.md](BENCHMARKS.md) for paired experiments and [README.md](README.md) for setup.
