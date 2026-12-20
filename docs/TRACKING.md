# Body tracking: how it works and how to debug it

## Why it failed before (fixed)
1. **Too strict:** the old code treated a frame as "tracked" only if BOTH shoulders AND BOTH hips were clearly visible. A person close to a laptop or phone (hips out of frame) almost never passed, so most frames were thrown away.
2. **Wrong fallback:** when a frame was rejected the old code froze the last pose and after ~1 s switched to the demo dance, which has raised arms. That looked like "tracking only works sometimes".
3. **Fragile loop:** an inference error (for example the GPU delegate failing on some phones) stopped the render loop; "Hide camera" used `display:none`, which can stop video frames on Safari.

## What it does now (`src/tracker.js`, `src/tracking.js`)
- Only the **shoulders** are required. Hips, legs, elbows, wrists and head that are hidden or low-confidence are replaced by a natural standing pose (arms at the sides) built from the visible body, blended per joint by visibility.
- One-Euro smoothing (steady when still, fast when moving). On loss the pose is held 0.5 s and then relaxes to arms-at-sides.
- Lower detection thresholds (0.3), the **full** pose model (more robust than lite) with automatic fallback to lite on slow devices (average inference over 55 ms), automatic CPU fallback if the GPU delegate errors.
- States: `good` (shoulders + hips), `upper` (shoulders only, the app suggests stepping back but keeps working), `lost`.
- All starting/idle poses (previews, carousel, studio before tracking) have the arms at the sides. "Try demo moves" eases from that pose into the dance.

## Debug on a real device
Open the app with `?debug=1`. In the studio you get a green overlay with `state`, shoulder/hip confidence, model variant + delegate, inference ms and fps, and the camera preview shows the raw landmarks (green = confident, yellow = weak, red = not visible).
If it still misbehaves, send a screenshot of the studio with the overlay and the device/browser.

## Tests (no camera or model needed)
`node tests/tracker.test.mjs` runs simulated landmark streams (full body, upper body only with garbage hip/leg data, wrists out of frame, 1.5 s dropout, portrait and landscape cameras).

## Update: why v2 could feel worse than v1, and what changed
Illustration complexity is NOT the cause. Rendering a full card (background, decor, 14 character parts) measures about 2 ms per frame (`bench.html`), tracking never sees the art.
Likely causes in the tracking path, now addressed:
1. **Direction-based limbs amplify noise (biggest).** v1 placed limb points directly; v2 rotates sprite parts by the *direction* of each bone. When an arm points toward the camera its 2D segment is short, so a few pixels of landmark noise become huge angle changes. Measured: forearm angle jitter 0.70 rad (about 40 degrees) before, 0.02 rad after. Short segments now fall back to the parent bone direction (`solvePose` in `src/rig.js`).
2. **Heavier model.** The default was `full`. Back to `lite` like v1 (`?model=full` to try the full one) and detection confidence back to 0.5.
3. **Over-damping.** Smoothing is more responsive (One-Euro 4 Hz / beta 8) and joints get full weight from visibility 0.5 (was 0.7).
4. **Camera resolution** requested at 480x640 instead of 720x1280 (less work per frame).

A/B on your device: `?filter=ema` bypasses the new fusion (v1-style direct smoothing). Compare normal vs `?filter=ema` with `&debug=1`.
Tests: `node tests/tracker.test.mjs` and `node tests/rig.test.mjs`.

## v3: hidden legs and camera window
- **Leg inference.** When the camera shows only the upper body (state `upper`), `src/tracker.js` builds the legs from the body: it keeps a slow baseline of shoulder position, body axis and width, measures how far the body sways sideways and how active the dancer is, plants one foot and lifts the other as the weight shifts (2-bone IK, knees bow outward). When the dancer stands still the legs stay straight and still. If the camera does see a leg with good confidence, the measured knee/ankle is blended in.
- **Character size.** The studio uses `studioPlacement` in each `card.json` so the character fills most of the frame.
- **Camera window.** While dancing, a tiny 144x192 JPEG snapshot is kept in memory at 12 fps (`camWindow` in `config/theme.json`). It is only drawn into the highlight/card/export if the user turns "Camera window" on.
- Tests: `node tests/tracker.test.mjs` includes a still person (legs must not drift) and a swaying person with hidden legs (feet must alternate).

## v6.5: heavy model + 3D body turn (default)
- **Model.** `config/theme.json` → `poseModel.preferred` is now `heavy` (MediaPipe Pose Landmarker heavy, downloaded from Google's CDN on first use). A phone that averages more than 70 ms per frame drops to `full`, and one above 55 ms drops to `lite`. `?model=lite|full|heavy` forces one.
- **3D turn.** `PoseFilter` gets the world landmarks (metres, origin at the hips) from `detect()` and measures the shoulder-line rotation from them (`phiW`), instead of from the normalized z (`phiN`). Everything else (dead-zone, gain, smoothing, agreement with the apparent shoulder width) is unchanged. If the model returns no world data, it falls back to `phiN`. `?3d=0` switches it off.
- **Compare.** With `?debug=1` the green panel shows `turn 2D+z … world …`: mean and standard deviation (last ~3 s) of the angle from both sources.
- Test: `node tests/world.test.mjs`.
