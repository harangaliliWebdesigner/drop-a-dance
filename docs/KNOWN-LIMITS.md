# Known limits (v5)
- **Music licensing is not confirmed** for the 5 supplied tracks (see README). Disco, Glam Rock and Reggae use original generated placeholder music.
- **Music in the exported MP4** requires the browser's AAC AudioEncoder (recent Chrome desktop and Android; Safari support unverified). If unavailable, the video is exported without sound and the app says so.
- MP4 export uses WebCodecs (Safari 16.4+, Chrome 94+). Otherwise a real-time recording fallback is used (often WebM, no sound). The app never renames a WebM as MP4.
- **The link in the card works in the app, not inside the video file.** In an exported video the brand name is a styled underlined word. The share text can carry the address once `publicUrl` is set.
- Premium is an interest-validation screen only. No payments, accounts or email collection.
- Hidden legs are inferred from body sway: they look natural but are not the real leg motion.
- The Camera window uses the camera frames only on this device. Nothing is uploaded unless the user shares the exported video.
- Pose model and some fonts load from CDNs unless self-hosted (`assets/models/`).
- **Not yet tested here:** real MediaPipe tracking (no network in the build environment; tested with simulated landmarks and a fake camera), iPhone Safari, Android, WhatsApp sharing, Vercel deployment.
- **Vector characters (v5):** the character specs were rebuilt from the names, taglines, palettes and music styles in `config/characters.json` (the original brief text was not available to the builder), so clothes, hair and accessories are a design interpretation: edit `tools/vector/*.py` or the JSON to match your brief. The art is 2D front-facing: head and body turns are suggested (features and prints slide, the body narrows), not a real 3D rotation.
- Stretch is capped (arms 1.6x, legs 1.45x of rest length) so the design never turns to rubber; raise `motion.maxArm/maxLeg` in a character for a more cartoon-elastic feel.
- Motion tuning (`motion.gx*`, `lean`, ...) was done on simulated landmarks and the first app's behaviour as reference; it has not been felt with real camera data yet. Compare quickly with `?flex=0`.

## v6.1
- The trim preview has no music (the music is added when the video is exported).
- Trimming works on the dance recorded in this session only; "Record again" replaces it.
- Clips are 2–15 s (config). Longer clips take longer to export on slow phones.

## v6.2
- The gouache glow is a canvas approximation of the sheet's SVG filters (the grain is a fixed noise pattern on the screen, so it shimmers a little as the character moves). It costs roughly 3-10 ms per frame on a desktop CPU without a GPU; use `?glow=0` if a phone drops frames.
- 6b was read from the sheet's code (shapes, widths, palette, effect settings); the tutu, the hair shapes and the ink creases are close, not pixel-identical.
- Both rows share music, cards and the plan flag with their twin. The gouache row has no separate premium setting.

## v6.3
- 7a was read from the sheet's code. The sheet moves the legs with a sway that trails behind the step; the app's legs follow the tracked body instead, so the trailing effect is only partly there. The scarf, the long hair and the dreadlocks swing with the head.
- The printed patterns are fixed to the character's space, so they slide a little across the body as it moves (same as in the sheet).
- Cards keep the app's own colourful backgrounds; the sheet's pastel 7a backgrounds were not applied.

## v6.4
- Plain-text share messages cannot hide a link behind a word; the URL itself is shown and becomes clickable in most chat apps.
- Not tested on real phones: vertical page snapping with the horizontal carousel inside (verified in desktop Chromium with wheel scrolling and a 390x844 viewport).

## v6.6
- The pixel look (10c) is computed per frame on the phone (about 2–4 ms in a desktop browser; not measured on phones). If a phone is slow, the fallback is to remove `"pixel"` from the character file.
- Face dots, mouth and small hair details are limited to about one grid cell (about 24 canvas units); anything smaller disappears in the pixel row.
- The model download shows real progress only when the server reports the file size (Google's CDN does); otherwise the bar uses an estimate.
