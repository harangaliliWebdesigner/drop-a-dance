"""6b "gouache" characters: the 5b cast on a bean-shaped body with a big round head, chunky tube limbs, skin/clothes/hair blocked in the 5b palette,
a warm grainy glow on the inside edge (engine: cfg.gouache) and a few broken ink lines. Ported from the Claude Design sheet (turn 6, blobFig style 'd').
Run: python3 tools/vector/chars6b.py [id ...]   -> assets/characters/<id>-g/character.json"""
import sys, math
from lib import *
from chars5b import SPEC, PANTS, DEPTH, build as build5b, chaikin, tubepoly, circ

TOPR = {"ballerina": 2.05, "disco": 2.08, "hiphop": 1.2, "clubber": 1.7, "grunge": 1.12, "glamrock": 1.78, "pop80": 1.2, "reggae": 1.78}
HR = 120; LEG = 76; ARM = 54

def build(id):
    S = SPEC[id]; C = S["b"]; c = build5b(id); c["id"] = id + "-g"
    c.pop("flat", None); c["flat"] = True; c["headLast"] = True
    c["gouache"] = {"glow": "#FFD27A", "glowA": .5, "ink": "#16100E", "lw": 7, "lines": True, "knee": S["bottom"] not in ("baggy", "flare", "cargo"), "ankle": True, "bumps": True, "edge": 5, "band": 34}
    c["ink"] = "#16100E"
    c["rest"] = {"hip": [500, 700], "torso": 470, "headR": HR, "neck": 34, "neckW": 80, "arm": [150, 135], "leg": [200, 190], "armRoot": .86, "legRoot": .6, "armT": .67, "legT": 0.0}
    c["motion"] = {"gxBody": 1.4, "gyBody": 1.2, "gxArm": 1.4, "gyArm": 1.0, "gxLeg": 1.3, "gyLeg": 1.0, "arm": 1.0, "leg": 1.0, "lean": 1.3, "maxArm": 1.6, "maxLeg": 1.4}
    # ---- body bean: clothes colour everywhere, skin from the neck up, pants colour at the hips
    T = lambda s: (600 * s - 40) / 470
    def band(t0, t1, col, d=0): return path([(-2, t0), (2, t0), (2, t1), (-2, t1)], f=col, w=0, sm=0, d=d)
    top = S["top"]; sh = []
    sh.append(band(T(.66), 1.6, C["skin"]))
    if S["bottom"] and top not in ("jumpsuit", "leotard"): sh.append(band(-.6, T(.16), C["bottom"]))
    if top == "crop": sh.append(band(T(.16), T(.4), C["skin"]))
    if S.get("vneck"): sh.append(path([(-.4, T(.7)), (0, T(.4)), (.4, T(.7))], f=C["skin"], w=0, sm=0, d=1))
    if top == "jacket": sh.append(path([(-.3, T(.12)), (-.27, T(.66)), (.27, T(.66)), (.3, T(.12))], f=C["inner"], w=0, sm=0, d=1))
    prof = [[-.1, 60], [-.085, 100], [0, 110], [.298, 125], [.617, 107], [.936, 127], [1.19, 107], [1.25, 60], [1.285, 10]]
    c["torso"] = {"profile": prof, "f": C["top"], "ol": 0, "shapes": sh}
    # ---- legs / arms
    legc = C.get("legs", C["skin"])
    L = [layer(legc, [[0, LEG], [.5, LEG * .82], [1, LEG * .71]], cap="r", sh=0, ol=0)]
    if S["bottom"]:
        pr, hem = PANTS[S["bottom"]]; L.append(layer(C["bottom"], [[a, w * 54] for a, w in pr], a=0, b=hem, cap="s", sh=0, ol=0))
    if S.get("warmers"): L.append(layer(C["warm"], 82, a=.58, b=.92, cap="f", sh=0, ol=0))
    c["legs"] = {"ol": 0, "round": 70, "layers": L}
    A_ = [layer(C["skin"], [[0, ARM], [1, ARM * .85]], cap="r", sh=0, ol=0)]
    if S["sleeve"]:
        ln, w = S["sleeve"]; ww = [[a, x * 50] for a, x in w] if isinstance(w, list) else w * 50
        A_.append(layer(C["top"], ww, a=0, b=ln, cap="s", sh=0, ol=0))
    c["arms"] = {"ol": 0, "round": 60, "layers": A_}
    c["hand"] = {"disc": {"r": 34, "off": 22}}
    c["shoe"] = {"type": S["shoe"], "flat": True, "a": C["shoe"], "sole": C["sole"], "legW": LEG}
    # ---- head: round, no ears; hair re-sized for the bigger head
    hd = c["head"]; hair = C["hair"]; h = S["hair"]
    hd["shape"] = [(round(math.sin(i / 16 * 6.2832), 3), round(-math.cos(i / 16 * 6.2832), 3)) for i in range(16)]
    hd["ears"] = False
    hd["face"] = {"dot": True, "stroke": True, "dx": .3, "y": -.02, "r": .085, "ink": "#16100E", "mw": .3, "my": .46, "lw": .085}
    if h == "afro": hd["back"] = [ell((0, -.5), (1.55, 1.55), f=hair, w=0, par=-.1, lag=.55)]
    if h == "bun": hd["back"] = [ell((0, -1.55), (.48, .48), f=hair, w=0, lag=.9)]
    if h == "buns2": hd["back"] = [ell((-.8, -1.2), (.45, .45), f=hair, w=0, lag=1.0), ell((.8, -1.2), (.45, .45), f=hair, w=0, lag=1.0)]
    if h == "wavy": hd["back"] = [ell((0, -.3), (1.45, 1.45), f=hair, w=0, par=-.15, lag=.5)]
    if S.get("tutu"):
        sk = c["skirts"][0]; sk.update({"t": .06, "s0": -1.0, "s1": 1.0, "len": 56, "fan": 1.0}); sk["s0"], sk["s1"] = -2.2, 2.2
    return c

def finalize6b(c, top_r):
    r = c["rest"]; m = c["motion"]; depth = DEPTH.get(c["shoe"]["type"], 48)
    hip_y = c["groundY"] - depth - (r["leg"][0] + r["leg"][1]) * m.get("leg", 1) * m.get("gyLeg", 1)
    r["hip"] = [500, round(hip_y)]; head_c = hip_y - r["torso"] - r["neck"]
    c["heightRef"] = round(c["groundY"] - (head_c - top_r * r["headR"]))
    return c

if __name__ == "__main__":
    for k in (sys.argv[1:] or SPEC): print(write(k + "-g", finalize6b(build(k), TOPR[k])))
