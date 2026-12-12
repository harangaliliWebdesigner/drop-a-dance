# Tools (offline asset preparation; not needed to run the app)
Python 3 with Pillow, numpy, scipy, opencv-python.
- `extract.py`: splits the character sheet into `chars/<id>.png` (run from a working folder that contains the sheet; edit the path at the top).
- `seg3.py`: cuts each character into 14 parts (`D` holds the hand-measured joints). Run from the folder that contains `chars/`.
- `assets_v3.py`: regenerates `config/characters.json` and `assets/cards/*` (backgrounds, decor, card.json). Overwrites hand edits to those files.
- `extract_sheet.py`, `prep_parts.py`, `build_faces.py`, `build_puppet.py`: the puppet pipeline for a cut-out sheet (run in this order; paths and part coordinates are at the top of each script).
- `ballerina/`: scripts that build the ballerina puppet from the Gemini sheets (needs the `balerina` folder; paths at the top of `common.py`).
- `vector/`: **v5 characters.** `python3 tools/vector/chars.py [id ...]` writes `assets/characters/<id>/character.json` for the 8 vector characters (`lib.py` helpers, `chars.py` ballerina, `more1.py` disco/hip hop/clubber, `more2.py` grunge/glam rock/80's pop/reggae). No dependencies beyond Python 3. See `docs/VECTOR-CHARACTERS.md`.
