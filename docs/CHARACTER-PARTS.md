# Character parts

The 8 Drop-a-Dance characters were delivered as one transparent sheet and cut automatically into 14 parts each (head, torso, upper-arm L/R, forearm L/R, hand L/R, upper-leg L/R, lower-leg L/R, foot L/R) with `tools/seg3.py`. Each part is a PNG at the original scale; `character.json` holds positions, pivots, z-order, ground line and reference sizes.

## For the best result, ask the illustrator for layered art
Per character, as separate transparent PNGs on the same canvas (not cropped): head (hair and face), torso with pelvis, upper-arm, forearm, hand (L/R), upper-leg, lower-leg, foot (L/R), plus the joint positions. Draw the hidden parts: the arm under the sleeve, the leg under the shorts, the body behind the arms.

## Known compromises of the automatic cut
- **Classical Ballerina:** the tutu hides the arms at rest; the hidden part of the tutu is painted in automatically (flat, no frills where the arms were). Real separated arms and a full skirt layer would look better.
- **Hip Hop, Clubber, 90's Grunge:** loose clothing is cut along estimated seams (thin lines can show at the knee or ankle when legs bend a lot).
- **Glam Rock, Reggae, 90's Grunge:** hair and dreadlocks are attached to the head layer as one piece, so they do not swing.
- **All:** no secondary motion (hair, skirt, accessories) because those would need separate layers.
