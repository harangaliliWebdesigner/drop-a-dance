# Drop-a-Dance: dance it, send it (v5: 8 vector characters on the direct-drive engine)

Static site, no build step, no backend. Pick an illustrated character, dance in front of the camera, get your best 6 seconds as an animated greeting card, export it as an MP4 and send it.

## Run locally
```
cd <this folder>
python3 -m http.server 8000      # or: npx serve .
```
Open `http://localhost:8000` (the camera works on localhost or HTTPS only).

## Flow
Home → choose one of 8 characters (2 are PLUS) → studio (camera, 1/3/5/10 min, character music) → best 6 s highlight → card editor (headline, message, 8 designs, music on/off, optional "Camera window") → MP4 → share / download.

## What is in v3 (Drop-a-Dance)
- New name, logo, look (pink / cream / plum "retro-pop" sticker style) and 8 new characters with their own card designs: Classical Ballerina, Disco, Hip Hop, Clubber, 90's Grunge, Glam Rock, 80's Pop, Reggae.
- Every card carries the line **"I sent you my moves with Drop-a-Dance"**. The brand name is underlined and is a link to the site. It stays inactive until `publicUrl` is set (see below).
- Real music for 5 characters (80's Pop, Classical Ballerina, Clubber, 90's Grunge, Hip Hop). Disco, Glam Rock and Reggae still use original generated placeholder music.
- **Camera window** (opt-in): a small picture of the dancer in the lower-right corner of the highlight and of the greeting card, so the receiver knows it is really them. Off by default. The camera video itself is never uploaded; frames are kept in memory on the device and only enter the exported video if the user switches the window on.
- Tracking: hidden legs are inferred. If the camera does not show the legs, the character's legs follow the body's sway (feet alternate, knees bend) instead of freezing. See `docs/TRACKING.md`.
- The character is drawn large in the studio (about 75% of the frame height) and scales with the screen.

## What is new in v5: all 8 characters redrawn from scratch on the first engine
- Every character is now **drawn in code** (`src/vector.js` + `assets/characters/<id>/character.json`, ~100 KB for all 8). No reference images or cut-outs are used.
- The engine is the direct-drive idea of the first BOOGI app: limbs follow the tracked joints in direction **and length**, with an amplified body offset, a bending spine and an elongating reach, so dancing feels loose and free again (`?flex=0` gives the plain mapping for comparison).
- Detail on top of that skeleton: clothes as tube layers (sleeves, bell-bottoms, baggy jeans, leg warmers, cuffs, stripes), torso prints and collars that slide when the body turns, faces with blinking/mouth/smile, 9 vector hand gestures, shoes per character, and springs for hair, dreadlocks, ponytail, afro, buns and tutu/hems.
- Docs: `docs/VECTOR-CHARACTERS.md` (schema, how to add a character). Preview page: `vector-test.html?id=disco,reggae&poses=idle,up,out,kick,lean,turn,dance,crouch`.
- The old image rigs (puppet / raster) are still supported by the engine; their previous art lives in `assets/characters-legacy/` (only used by the tests, safe to delete together with `tests/puppet.test.mjs` and `tests/rig.test.mjs`).

## What was new in v4: puppet characters
- 80's Pop is now built from the artist's cut-out sheet (`cut-character.jpeg`): bendy arms and legs with round elbows and knees, swappable face (6 expressions + sunglasses), 8 hand gestures, a ponytail on a spring, torso that turns.
- The character reacts to: head turn/tilt/nod, body rotation (shoulder depth), mouth open / smile / blink (MediaPipe FaceLandmarker), hand gestures (MediaPipe GestureRecognizer: open, fist, point, thumb, peace, rock...). Face and hand models are optional and self-disable on slow phones; `?face=0` turns them off (the character then picks expressions from the body's energy).
- Extra tracking channels are recorded with the pose (synthetic landmarks 100..104, see `src/pose.js`), so the highlight, card and MP4 replay them.
- **Classical Ballerina** is now a puppet too, built from the 4 Gemini sheets in `balerina/` (faces, mouths, hands, 3/4 views). The front torso was reconstructed from the 3/4 torso, the arms and legs are generated tubes in the character's colours, because the sheets had none. Pipeline: `tools/ballerina/` (heads → blank → feats → torso → build_bal). To get the final quality, replace those improvised parts with real art (see `docs/CHARACTER-DESIGN-GUIDE.md`, section "Lessons from the ballerina sheets").
- **Flex mode** (`"flex"` block in `assets/characters/<id>/character.json`, on for the ballerina): limbs stretch toward the tracked joints (stretchable tube art), joint angles are exaggerated, the spine bends (body drawn in strips), the skirt swings and the head overshoots on damped springs, legs lift and bend more. Tune the numbers in the `flex` block; `?flex=0` switches it off for comparison. Needs limb art that survives stretching (see design guide).
- Other 6 characters still use the old 14-part rig; any of them can be converted with the same pipeline (`tools/extract_sheet.py` → `prep_parts.py` → `build_faces.py` → `build_puppet.py`; the scripts hold sheet-specific coordinates and paths at the top).
- Design guide for new artwork: `docs/CHARACTER-DESIGN-GUIDE.md`. Tuning of turn/yaw thresholds: `config/theme.json` → `tracking.turn`.
- Dev: `puppet-test.html?id=pop80&set=turn|yaw|face|hands|mix` shows matrices of states.

## Go live (Vercel)
1. Put this folder in a GitHub repo, import it in Vercel. Framework Preset: **Other**. No build command, no environment variables. `vercel.json` already sets the camera permission header.
2. When the domain exists, set `publicUrl` in `config/theme.json` (for example `"https://drop-a-dance.com"`). Then the brand name on every card becomes a real link, and the share text includes the address.
3. Updating later: change the files, push, Vercel redeploys.

## Flags
- `?glow=0` plain colour blocks for the gouache series (no glow pass)
`?dev=premium` unlocks PLUS characters and durations · `&fast=6` makes sessions 6x shorter · `?debug=1` shows tracking diagnostics · `?model=full` uses the larger pose model · `?face=0` disables face/hand models · `?flex=0` disables flex mode · `?filter=ema` bypasses the fusion filter (A/B test).
Dev page: `rig-test.html?ids=pop80,hiphop&mode=studio`.

## Tests
`node tests/vector.test.mjs` (vector solver: ground contact, stretch caps, foreshortening, NaN safety) · `node tests/tracker.test.mjs` (simulated landmark streams, includes hidden-legs scenarios) · `node tests/rig.test.mjs` (old pose rig) · `node tests/aux.test.mjs` (head/body-turn/ponytail channels) · `node tests/puppet.test.mjs`.

## Docs
`docs/CHARACTER-DESIGN-GUIDE.md` · `docs/ADDING-CONTENT.md` · `docs/CHARACTER-PARTS.md` · `docs/TRACKING.md` · `docs/KNOWN-LIMITS.md`

## IMPORTANT: music licensing
The music files in `assets/music/` were supplied with the artwork. Before going public, confirm you hold the rights to each one. In particular `pop80.mp3` is a 42-second cut of a track tagged "Freakish" by "Gash'EmBack" (2005), and the tags in the club, hip-hop and classical files suggest they may come from libraries or demos. Replace any track by overwriting the MP3 (same name); no code change is needed.

## v6 — "5b Editorial flat" characters

All 8 characters were rebuilt to match variant **5b** of the Claude Design sheet (`Characters.dc.html`): tiny head, long tube arms with splayed fingers, wide flared/baggy legs showing the ankles, striped sneakers, flat colour blocks with no outlines and no shading, dot-eye faces.
- Generator: `python3 tools/vector/chars5b.py [id ...]` → `assets/characters/<id>/character.json`.
- The previous outlined v5 characters are kept in `assets/characters-alt/v5-outlined/` (copy back to `assets/characters/` to return to v5 — `src/vector.js` still renders both).
- Engine additions in `src/vector.js` (all opt-in per character, v5 characters are unaffected): `cfg.flat` (no outlines/shading), `cfg.headLast` (head drawn over the arms), `shoe.flat` (tube shoes), `head.face.dot` (dot eyes + nose line + filled smile), `head.ear`, splayed-finger hands (`hand.{palm,palmC,fw,fl,splay}`).
- Motion is the same direct-drive solver as v5 (proportions only changed).

## v6.1 — smaller characters, standing still when not tracked, trim screen
- **Character size**: `config/theme.json → characterScale` (`studio` .8, `card` .9). Scaled around the feet, so they stay on the ground. Set both to 1 for the old size.
- **Not tracked = stand still**: when the camera loses the body (or no camera/demo is off), the character holds for 0.3 s and then eases (0.5 s) to a centred, perfectly still standing pose (no sway). It comes back to life as soon as you are detected. Those frames are marked "lost" in the recording and are ignored by auto-pick.
- **Trim screen** (new, between "Finish" and "Your best moves"): timeline of your whole recording with movement bars (grey = camera lost you), a yellow window with two handles (drag the handles, drag the window, or tap the timeline to jump), live looping preview on the card, Play/Pause, "Auto-pick" (the old automatic best-6-seconds), and "Use this part". Clip length: `export.minTrimSeconds` 2 … `export.maxTrimSeconds` 15 (config/theme.json). The exported video is exactly the selected length. "Trim clip" on the next screen reopens it. Keyboard: arrows on a handle move it by 0.1 s (Shift = 1 s).
- Tests: `node tests/trim.test.mjs`; e2e flow incl. trim and tracking loss: `e2e/e2e_v7.py` (needs Playwright).

## v6.2 — second row: the 6b "gouache" series
The pick screen now has two rows. The top row is the 5b editorial-flat cast; below it (label "Gouache · more looks") are the same eight characters redrawn as variant **6b** of the Claude Design sheet: one round-bodied "bean" with a big round head, chunky tube limbs, mitt hands with three ink finger curls, skin, clothes and hair blocked in the 5b palette, a warm grainy glow on the inside of every edge, and a few broken ink lines (knee and ankle creases, the arm edge where it crosses the body, dot eyes, one smile).
- Each gouache character shares its name, tagline, music, card and plan flag with its twin; its id is `<id>-g` (`config/characters.json`, `"series": "gouache"`). Tap a card in either row; the name, the music preview and the "Dance as…" button follow the selection.
- Generator: `python3 tools/vector/chars6b.py [id…]` (writes `assets/characters/<id>-g/character.json`). It builds on `chars5b.py`.
- Engine: `cfg.gouache {glow, glowA, ink, lw, lines, knee, ankle, bumps, edge, band}` in `src/vector.js`. The fills are drawn on an offscreen canvas, the glow is computed at a quarter of the resolution inside the character's bounding box, then the ink lines and the face are drawn on top. The sheet does this with SVG filters; this is a canvas approximation (no `ctx.filter`, so it also works in Safari).
- `?glow=0` turns the glow off (plain colour blocks) if a phone is too slow. Everything else (tracking, trim, export) works the same for both rows.
- Tests: `node tests/vector.test.mjs` now covers all 16 characters; `node tests/series.test.mjs` checks the pairing.

## v6.3 — the top row is now variant 7a (editorial wide-leg)
The eight characters in the top row (same ids as before, so music, cards and plan flags are unchanged) are redrawn from variant **7a** of the Claude Design sheet: tiny head with a big hat or trailing hair, broad shoulders, thick tapering arms with mitten hands (thumb and two finger-gap lines), huge flared/baggy trousers that merge into one shape, flat fills with bold printed patterns (stripes, dots, check), unreal skin colours, and black ink only as a trouser seam and a pocket line. Disco and Glam Rock get a scarf that trails behind them.
- Generator: `python3 tools/vector/chars7a.py [id…]` rewrites `assets/characters/<id>/character.json`. The previous 5b files are kept in `assets/characters-alt/5b/` (copy one back over `assets/characters/<id>/` to restore it; `tools/vector/chars5b.py` still regenerates them).
- Engine (`src/vector.js`, all opt-in): printed fills (`"pat:stripes|dots|check:<base>:<ink>"` anywhere a fill colour is allowed in the torso, arms and legs), `hand.disc.thumb/lines`, `face.noEyes/sx`, flat-shoe options (`shaft`, `footW`, `plain`), and `cfg.edLines` (trouser seam + pocket).
- The gouache row below is unchanged (it is still the 6b series, built on the 5b palette).

## v6.4 — full-screen style pages, share message with link

- Pick screen: every style series (the `series` field in `config/characters.json`) is one full-screen page. Swipe sideways for characters, scroll down ("More styles") for the next series. Pages are built from the data, so a new series needs only characters with a new `series` value and a label `chars.row.<series>` in `config/theme.json`.
- Share: the message is `share.text` + `publicUrl` (`config/theme.json`), e.g. "I sent you my moves with Drop-a-Dance https://drop-a-dance.vercel.app/". A hyperlinked word is not possible in plain share text; chat apps turn the URL into a link. If the browser can't share files, the video is downloaded and the message is copied to the clipboard.

## v6.5 — 3D tracking experiment (opt-in, nothing changes by default)

Defaults after the first real-camera test (it worked well): model `heavy`, 3D turn on. Options:

- `?model=lite|full|heavy` — the default is now `heavy` (most accurate), which drops to `full` and then `lite` when a phone averages more than 70 ms / 55 ms per frame. The heavy file is downloaded from Google's CDN on first use.
- 3D is now ON by default (`?3d=0` turns it off): the body-turn angle comes from the 3D world landmarks (metres) instead of the 2D landmarks' z. Same smoothing and dead-zone as before.
- `&debug=1`: the green panel shows the model, ms/fps and a `turn` line with the mean ±std (last ~3 s) of the turn angle from both sources. Stand still, face the camera and compare the ± numbers: smaller is steadier.

Compare with the old behaviour: `?model=lite&3d=0&debug=1`. Test: `node tests/world.test.mjs`.

## v6.6 — new rows 10a and 10c, flat backgrounds, loading bar, shorter texts

- **Row 1 = 10a** (the 7a "editorial wide-leg" cast, rebuilt to the brief): thinner arm tubes (22–40 px), long hair split into five strands that swing, glasses without glints. `python3 tools/vector/chars7a.py`. The previous 7a files are in `assets/characters-alt/7a/`.
- **Row 2 = 10c** (the 5b cast as pixel sprites, id `<id>-px`, `"series": "pixel"`): a chibi rig (big head, short thick limbs) plus a pixel pass done by the engine (`cfg.pixel` in `src/vector.js`): the flat character is drawn small, every cell of a 37×52 grid takes the nearest colour of the character's own palette, gets three tones and a darker outline in its own colour. The grid is fixed in character space, so the sprite moves across it. `python3 tools/vector/chars10c.py`. The old gouache files are in `assets/characters-alt/6b/` (the engine still supports `cfg.gouache`).
- **Flat backgrounds:** every card is one flat colour (10a: `assets/cards/<id>/`, 10c: `assets/cards/<id>-px/`), no decor shapes, no floating stars or grain; the page colour follows the card. Text on the cards is dark plum.
- **Loading bar:** after "Allow camera" the studio shows a progress bar (script, then the real model download bytes, then model start). The model file is kept in memory, so a slower-phone fallback does not download again.
- **Texts:** all explanatory strings in `config/theme.json` are shorter.

## v6.7 — greeting cards 11a–11d, new home screen, editorial and pixel UI

- **Greeting cards (turn 11 of the Characters sheet):** two layouts per style, each in four occasions (birthday, love, thanks, congrats), so the "Card design" row in the editor shows eight cards for the picked character's series.
  - 10a editorial characters: **11a Poster** (stacked headline, pale sun, confetti, motif at the edges, striped band with the message in a white pill) and **11b Arch** (cream card, dotted arch in the character's colour, striped rug, flag garland, greeting under the arch).
  - 10c pixel characters: **11c Party level** (54×81 pixel grid: sky, drifting clouds, bunting, bobbing motifs, grass and dirt, a gift on birthdays) and **11d Night show** (night sky, twinkling stars, three pixel fireworks, checkered floor, headline in a framed pixel box).
  - The backgrounds are drawn in code (`src/designs.js`) so they move on a loop in the 6-second clip. The layouts, text boxes and preset headlines are in `config/cards.json`; a card id is `<layout>-<occasion>`, e.g. `poster-birthday`. Picking another occasion swaps the headline unless you typed your own.
  - The plain `assets/cards/<id>/` backgrounds are still used for the pick screen, the studio and the highlight video.
- **Home screen:** the logo picture is replaced by a type wordmark, and the hero shows two of the new greeting cards (one editorial, one pixel) dancing, with the next character and occasion every 4 seconds.
- **UI:** paper background on every screen, black ink, Archivo Black headings, Space Mono labels, flat buttons (no plum outlines or hard shadows). When a pixel character is picked, the whole UI switches to Silkscreen with square corners and hard black shadows (`body.px` in `css/app.css`).
- **Fix:** the pick screen's scroll handlers only react while the pick screen is open (a late scroll event could switch the character back to the first row after "Dance as …").
- **v6.7.1 fixes:** (1) scrolling to the pixel page could make the two themes swap back and forth (flicker, then a stuck screen): the pick screen now has the same size in both themes, and after a theme switch the page snaps back and scroll events are ignored for a moment. (2) Loading stuck at 85% on iPhone: phones start with the `full` model (`poseModel.mobilePreferred`) instead of `heavy`, model start has a 15 s limit before trying the CPU and then `lite`, and the bar keeps moving from 85% while the model starts.
