# Drop-a-Dance: adding content (internal guide)

Everything visual, musical and textual lives in `config/` and `assets/`. Code in `src/` should not need changes for new content.

## Add a character
1. Draw the character standing, arms down, on a transparent background. `tools/extract.py` splits a sheet of characters into one PNG each.
2. Cut it into 14 body parts with `tools/seg3.py`: add an entry to the `D` dictionary with hand-measured joints (neck, shoulders, elbows, wrists, hips, knees, ankles, radii of each limb) and run `run("<id>", outdir="assets/characters")`. It writes the part PNGs and `character.json`. Options for tricky clothing: `rects` (hair/hat extras by color), `skirts`, `wings`, `skirtAvoidArms`, `backfill` (paints the hidden part of a tutu).
3. Add an entry to `config/characters.json`: id, name, tagline, `premium`, `music` (style id), `musicLabel`, accent and background colours.
4. Check it in `rig-test.html?ids=<id>` (4 poses; add `&mode=studio` for the large studio framing).

## Add or replace a card design
`tools/assets_v3.py` writes, for each character, `assets/cards/<id>/` with `background.svg`, `decor-*.svg` and `card.json`. You can also edit these by hand. `card.json` controls: fonts, layers (background and animated decor), `characterPlacement` (card), `studioPlacement` (studio and carousel), `cam` (the camera window position and size), `text.headline` / `text.message` (box, colour, outline, shadow, rotation, font, presets in Hebrew and English) and `brand` (position, size, colour of the line "I sent you my moves with Drop-a-Dance").
The headline fonts are approximations of the supplied designs (Gveret Levin for the Ballerina, Rubik elsewhere). Change `font` in `card.json` to match the designer's fonts exactly (add the font to the Google Fonts link in `index.html`, or self-host it).

## Add or replace music
Put an MP3 in `assets/music/` and point to it in `config/music.json`: `"<style>": {"file": "assets/music/<name>.mp3", "level": 1}`. The track loops with a crossfade of up to 1.2 s, so any length works; 30 to 60 s that loops well is ideal. Normalise to about -16 LUFS so all characters have similar volume. Without `file`, a style is generated procedurally (placeholders for Disco, Glam Rock, Reggae).

## Texts and look
All UI strings, colours and fonts are in `config/theme.json`. `defaultLang` ("he" or "en") chooses which preset card text is shown first. `publicUrl` makes the brand line a link.

## Premium and dev flags
`config/theme.json` → `plus.price`, `dev.premiumOverride` (never ship `true`). Premium is an interest-validation screen only: no payments, accounts or email collection. Open the app with `?dev=premium` to test.
