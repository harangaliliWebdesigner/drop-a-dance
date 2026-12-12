> **v5 note:** the 8 built-in characters are now vector characters drawn in code (see `docs/VECTOR-CHARACTERS.md`). This guide still applies if you want to bring a character as artwork (puppet rig, sections below); for new characters the vector route is faster and animates more freely.

# How to design a character that animates well

The app moves flat pieces of artwork. The cleaner the pieces, the better it looks. Everything below is about making the cut-out easy.

## 1. Deliver layers, not a flat picture
One transparent PNG (or SVG) per part, all at the **same scale on the same canvas** (e.g. 2000x3000, character centred, same size as in the full figure):
head (no face features), hair / ponytail (own layer), torso, upper arm, forearm, hand, thigh, shin, shoe, accessories (sweatband, sunglasses, bracelets, collar).
Name them: `arm-upper-L.png`, `hand-fist-R.png`...

## 2. Limbs as simple tubes
- Straight limb, constant width, ends overlap the neighbouring part by about 10%.
- No joint markers, no painted elbow or knee lines, no shading that crosses a joint. Those get cut or stretched when the limb bends.
- Draw the elbow / knee area as plain colour so it can bend (round joint cap is added automatically).
- Thick, consistent outline (same thickness on every part).

## 3. Face = separate, swappable
- Head without eyes and mouth, plus a face sheet where every expression is drawn **in the same position and size**: neutral, happy, big laugh (open mouth), wink, surprised, look-left, look-right.
- For lip movement add 3-4 mouth shapes: closed, small open, wide open, "O".
- Eyes open / closed (blink), eyebrows up / down if you want more expression.
- Sunglasses and hats as their own layers.

## 4. Hands
One sprite per gesture, same wrist position: relaxed, open, fist, point, thumb up, peace, rock, snap, "dance point". Draw them pointing up with the wrist at the bottom; they get rotated and mirrored.

## 5. Turning the body
A flat front view can only fake a turn. If you want a better turn, add a 3/4 view of the torso and head (left and right) and, ideally, a side view of the shoes. Keep the same height and neck position as the front view.

## 6. Things to avoid
Baked shadows across parts, hair covering the face in the front layer, strong perspective, limbs crossing the body in the neutral pose, thin sticks (hard to read at phone size), text or labels inside the sheet.

## 7. Pose and proportions
Neutral standing pose with arms slightly away from the body (A-pose), legs straight. Slightly exaggerated head size reads better on a phone. Keep 4-5 clear colours; the card background colours are chosen to contrast with them.

## What helps most when you send a sheet
1. The layered file, or the sheet with each part separated by space (not touching).
2. A note on joint positions if unusual.
3. Which expression sheet goes with which face.
4. Rights for any music.
5. A short screen recording of the app on a real phone, and `?debug=1` screenshots when tracking looks wrong.

## Lessons from the ballerina sheets (Dec 2026)
What worked: flat magenta background, no labels or grid, 8 expressions drawn on identical heads (so they could be swapped without a trace), clean hands with the wrist cut flat.
What was missing or inconsistent:
- No front torso (only a slightly turned one), no arms, no legs: they had to be improvised.
- The 3/4 head is a different design from the front head (bigger, bun on the side, different proportions) and the sheets have different scales (front head 407 px wide, 3/4 head 600 px). The 3/4 views could not be used for turning without a visible "jump".
- Hands were drawn about twice as large as they should be relative to the head (scaled down automatically, but the line weight then differs).
Ask Gemini for: front torso with NO arms and a plain neck stub; upper arm, forearm and thigh, shin as straight tubes; a 3/4 head and 3/4 torso that are exact rotations of the front ones (same size, same hair); all in the same scale, ideally on ONE sheet next to the front head so the scale is fixed by the layout.
Mouth shapes (mouth sheet) are not used yet: lip-sync needs the mouth removed from the face base first.

## Designing for a flexible, free dance (flex mode)
- Limbs: straight tubes with a plain, constant-width middle, so they can stretch 1.5-2x without the art looking pulled. Put details (cuffs, ribbons, hand, shoe) at the ends, which are not stretched.
- Body: bodice and skirt as separate pieces (or one image that is fine to bend in strips: no horizontal details thinner than 5 px that would shear).
- Skirt / hair / accessories on their own layers so they can lag and swing.
- Big, simple hands and a big head read well when the motion is exaggerated.
- Avoid: painted joints, shading that runs along a limb, outlines of different widths.
