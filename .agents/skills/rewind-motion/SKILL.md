---
name: rewind-motion
description: Use for Rewind playback, GSAP timelines, seeking, batched accumulation, responsive motion, reduced motion and optional audio.
---

# Make playback reproducible

1. Start from an immutable scene plan and cumulative states computed from the permitted history.
   One controller owns time. Give each scene setup, render-at-time, resize and disposal operations.
   Drive paused GSAP timelines from that clock. Never count events in animation callbacks or chain timeouts.
2. Begin slowly, accelerate and hold the result. Batch dense chronological updates without dropping events.
   Increment each affected class by its batch total and pulse once. Prefer transforms and opacity; separate measurement from writes.
   Start with 8-12 seconds for accumulation where warranted. Keep 100+ events within about 35-55 seconds overall, excluding user waits.
   Skip filler for short histories. Leave the closing summary open indefinitely.
3. Provide previous, next, pause/resume, sound, skip to summary and replay.
   Support arrows, Space outside interactive controls and Escape for overlays without breaking native input or zoom.
   Announce each settled fact once. Reduced motion shows settled states with manual navigation and a static equivalent.
4. Start silent. Only enable sound after explicit choice and a gesture.
   Use a monotonic clock when silent and Web Audio time when enabled. Preserve position when changing clocks.
   Schedule briefly ahead, cap voices and cancel pending cues on seek. Blocked audio must not block playback.
5. Pause visuals and sound on hide, remembering whether the viewer had already paused.
   On resize or font change, remeasure and render the same progress fraction without selecting new facts.
   Dispose of timelines, listeners, observers and audio nodes when leaving a scene.

With a controlled clock and synthetic history, compare direct seeks with uninterrupted playback at a tie, mid-transition and the final frame.
Repeat after back, replay, rotation, tab hiding and an audio failure. Check for duplicated counts, cues, retained nodes and layout stalls.
Check Chromium and WebKit; verify touch and audio interruption on a real iPhone before release.
