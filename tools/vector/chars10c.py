"""10c (= 9b "platformer sprite") characters: the 5b cast on a chibi rig (big head, short limbs, thick limbs). The pixel look is done by the engine (cfg.pixel in src/vector.js):
the flat character is drawn small, each cell of a coarse grid takes the nearest of the character's own colours, gets three tones and a darker outline in its own colour.
Ported from the Claude Design sheet (turn 10, style N). Run: python3 tools/vector/chars10c.py [id ...]   ->  assets/characters/<id>-px/character.json"""
import sys, math
from lib import *

def chaikin(p, it=2):
    for _ in range(it):
        q = [p[0]]
        for a, b in zip(p, p[1:]):
            q.append((a[0] + (b[0] - a[0]) * .25, a[1] + (b[1] - a[1]) * .25)); q.append((a[0] + (b[0] - a[0]) * .75, a[1] + (b[1] - a[1]) * .75))
        q.append(p[-1]); p = q
    return p

def tubepoly(pts, w, cap_s=True, cap_e=True, it=2):
    p = chaikin(pts, it) if it else pts
    ws = (lambda t: w) if not isinstance(w, list) else (lambda t: next((w[i - 1][1] + (w[i][1] - w[i - 1][1]) * (t - w[i - 1][0]) / ((w[i][0] - w[i - 1][0]) or 1) for i in range(1, len(w)) if t <= w[i][0]), w[-1][1]))
    cum = [0]
    for a, b in zip(p, p[1:]): cum.append(cum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    L = cum[-1] or 1; Lp, Rp, N = [], [], []
    for i, q in enumerate(p):
        a = p[max(0, i - 1)]; b = p[min(len(p) - 1, i + 1)]; dx, dy = b[0] - a[0], b[1] - a[1]; l = math.hypot(dx, dy) or 1; n = (-dy / l, dx / l); hw = ws(cum[i] / L) / 2
        N.append((n, hw)); Lp.append((q[0] + n[0] * hw, q[1] + n[1] * hw)); Rp.append((q[0] - n[0] * hw, q[1] - n[1] * hw))
    def cap(c, n, hw):
        a0 = math.atan2(n[1], n[0]); return [(c[0] + math.cos(a0 - math.pi * k / 8) * hw, c[1] + math.sin(a0 - math.pi * k / 8) * hw) for k in range(1, 8)]
    out = list(Lp)
    if cap_e: out += cap(p[-1], N[-1][0], N[-1][1])
    out += Rp[::-1]
    if cap_s: out += cap(p[0], (-N[0][0][0], -N[0][0][1]), N[0][1])
    return out

def circ(x, y, r, n=18): return [(x + math.cos(i / n * 6.2832) * r, y + math.sin(i / n * 6.2832) * r) for i in range(n)]

PANTS = {"flare": ([[0, 1.5], [.45, 1.2], [1, 2.2]], .93), "baggy": ([[0, 1.75], [.5, 1.65], [1, 1.6]], .95), "straight": ([[0, 1.4], [1, 1.3]], .93),
         "skinny": ([[0, 1.12], [.5, .95], [1, .9]], 1), "cargo": ([[0, 1.7], [.55, 1.55], [1, 1.4]], .9), "crop": ([[0, 1.6], [1, 1.5]], .8)}
SPEC = {
 "ballerina": dict(name="Classical Ballerina", hair="bun", top="leotard", sleeve=None, bottom=None, tutu=True, shoe="pointe", b=dict(skin="#F4A57A", hair="#111111", top="#E8177D", legs="#F7C6D6", tutu="#F28CB1", shoe="#F28CB1", sole="#E8177D"), topR=1.72),
 "disco": dict(name="Disco", hair="afro", top="shirt", sleeve=(1, [[0, 1.35], [1, 2.1]]), vneck=True, bottom="flare", shoe="platform", glasses=True, b=dict(skin="#7A3B12", hair="#111111", top="#FFC20E", bottom="#E5352B", shoe="#FFFFFF", sole="#E8177D", acc="#E8177D"), topR=2.2),
 "hiphop": dict(name="Hip Hop", hair="cap", top="tee", sleeve=(.5, 2.0), bottom="baggy", shoe="sneaker", b=dict(skin="#A9520F", hair="#111111", hat="#1F4FD8", top="#FFC20E", bottom="#1F4FD8", shoe="#FFFFFF", sole="#E5352B"), topR=1.2),
 "clubber": dict(name="Clubber", hair="buns2", top="crop", sleeve=(.3, 1.5), bottom="cargo", shoe="sneaker", visor=True, b=dict(skin="#F4A57A", hair="#7A3FC6", top="#A6D63A", bottom="#2A2F6B", shoe="#FFFFFF", sole="#A6D63A", acc="#00A99D"), topR=1.4),
 "grunge": dict(name="90's Grunge", hair="long", top="jacket", sleeve=(1, [[0, 1.5], [1, 1.45]]), bottom="straight", shoe="boot", b=dict(skin="#F4A57A", hair="#5C2E0E", top="#E5352B", inner="#111111", bottom="#7EC8F0", shoe="#111111", sole="#111111"), topR=1.12),
 "glamrock": dict(name="Glam Rock", hair="wavy", top="jumpsuit", sleeve=(1, [[0, 1.3], [1, 1.9]]), vneck=True, bottom="flare", shoe="platform", glasses=True, b=dict(skin="#F4A57A", hair="#FFC20E", top="#7A3FC6", bottom="#7A3FC6", shoe="#FFC20E", sole="#E8177D", acc="#00A99D"), topR=1.55),
 "pop80": dict(name="80's Pop", hair="pony", top="leotard", sleeve=(.28, 1.45), bottom="skinny", warmers=True, shoe="sneaker", band=True, b=dict(skin="#EE7A00", hair="#111111", top="#E8177D", bottom="#00A99D", warm="#FFC20E", shoe="#FFFFFF", sole="#E8177D", acc="#00A99D"), topR=1.15),
 "reggae": dict(name="Reggae", hair="tam", top="tee", sleeve=(.38, 1.6), bottom="crop", shoe="sandal", b=dict(skin="#7A3B12", hair="#111111", hat="#037A44", band="#FFC20E", top="#FFC20E", bottom="#E5352B", shoe="#111111", sole="#111111"), topR=1.75),
}
DEPTH = {"sneaker": 48, "platform": 64, "boot": 48, "pointe": 58, "sandal": 50}

def build(id):
    S = SPEC[id]; C = S["b"]; R_ = 104; ARM = 40; LEG = 70
    c = base(id + "-px", S["name"], C["skin"], ink="#111111"); c["flat"] = True; c["headLast"] = True; c["shadow"] = False
    c["rest"] = {"hip": [500, 700], "torso": 220, "headR": R_, "neck": 105, "neckW": 44, "arm": [158, 145], "leg": [170, 165], "armRoot": 1.03, "legRoot": .5, "armT": .909, "legT": 0.0}
    c["motion"] = {"gxBody": 1.5, "gyBody": 1.25, "gxArm": 1.5, "gyArm": 1.0, "gxLeg": 1.35, "gyLeg": 1.0, "arm": 1.0, "leg": 1.0, "lean": 1.35, "maxArm": 1.6, "maxLeg": 1.4}
    sh = []
    top = S["top"]; BIG = [(-2, 0), (2, 0), (2, 0), (-2, 0)]
    def band(t0, t1, col, d=0): return path([(-2, t0), (2, t0), (2, t1), (-2, t1)], f=col, w=0, sm=0, d=d)
    if top in ("leotard", "jumpsuit"): base_f = C["top"]
    elif top == "crop":
        base_f = C["bottom"]; sh += [band(.28, .66, C["skin"]), band(.66, 1.2, C["top"], 1)]
    else:
        base_f = C["bottom"]; sh += [band(.3, 1.2, C["top"])]
    if S.get("vneck"): sh += [path([(-.38, 1.06), (0, .62), (.38, 1.06)], f=C["skin"], w=0, sm=0, d=1)]
    if top == "jacket": sh += [path([(-.3, .3), (-.26, 1.05), (.26, 1.05), (.3, .3)], f=C["inner"], w=0, sm=0, d=1)]
    c["torso"] = {"profile": [[-.08, 50], [0, 80], [.45, 70], [.85, 86], [1, 79], [1.07, 52], [1.1, 20]], "f": base_f, "ol": 0, "shapes": sh}
    legc = C.get("legs", C["skin"])
    L = [layer(legc, [[0, LEG], [.5, LEG * .8], [1, LEG * .6]], cap="r", sh=0, ol=0)]
    if S["bottom"]:
        pr, hem = PANTS[S["bottom"]]; L.append(layer(C["bottom"], [[a, w * LEG] for a, w in pr], a=0, b=hem, cap="s", sh=0, ol=0))
    if S.get("warmers"): L.append(layer(C["warm"], LEG * 1.3, a=.6, b=.93, cap="f", sh=0, ol=0))
    c["legs"] = {"ol": 0, "round": 70, "layers": L}
    A_ = [layer(C["skin"], [[0, ARM], [1, ARM * .82]], cap="r", sh=0, ol=0)]
    if S["sleeve"]:
        ln, w = S["sleeve"]; ww = [[a, x * ARM] for a, x in w] if isinstance(w, list) else w * ARM
        A_.append(layer(C["top"], ww, a=0, b=ln, cap="s", sh=0, ol=0))
    c["arms"] = {"ol": 0, "round": 60, "layers": A_}
    c["hand"] = {"scale": 2.5, "fw": 6.0, "fl": 1.0, "palm": [11, 11], "palmC": 7, "splay": 2.1}
    c["shoe"] = {"type": S["shoe"], "flat": True, "a": C["shoe"], "sole": C["sole"], "legW": LEG}
    # ---- head (units of the head radius)
    hair = C["hair"]; back = []; front = []; strands = []
    h = S["hair"]
    cap = [(-1.08, .2), (-1.05, -.5), (-.7, -.98), (0, -1.12), (.7, -.98), (1.05, -.5), (1.08, .2), (.9, -.2), (.55, -.5), (0, -.55), (-.55, -.5), (-.9, -.2)]
    part2 = [(-1.12, .7), (-1.05, -.5), (-.6, -1.0), (0, -1.1), (.6, -1.0), (1.05, -.5), (1.12, .7), (.85, 0), (.45, -.6), (0, -.75), (-.45, -.6), (-.85, 0)]
    def sd(pts, w, z, f=hair, cap="e", stiff=5, damp=.94): return {"pts": [(round(x, 3), round(y, 3)) for x, y in pts], "w": w, "f": f, "z": z, "stiff": stiff, "damp": damp, "par": 0, "ol": 0, "sh": 0, "cap": cap}
    if h == "afro": back = [ell((0, -.45), (1.7, 1.7), f=hair, w=0, par=-.1, lag=.55)]
    if h == "bun": back = [ell((0, -1.22), (.5, .5), f=hair, w=0, lag=.9)]
    if h == "buns2": back = [ell((-.85, -.92), (.46, .46), f=hair, w=0, lag=1.0), ell((.85, -.92), (.46, .46), f=hair, w=0, lag=1.0)]
    if h == "long":
        back = [path([(-1.1, -.9), (-1.28, .6), (-1.2, 1.4), (1.2, 1.4), (1.28, .6), (1.1, -.9), (0, -1.1)], f=hair, w=0, par=-.2)]
        strands += [sd([(-.85, .4), (-.95, 1.2), (-.95, 1.9), (-.9, 2.5)], [1.0, .9], "back", cap="e"), sd([(.85, .4), (.95, 1.2), (.95, 1.9), (.9, 2.5)], [1.0, .9], "back", cap="e"), sd([(0, .6), (0, 1.4), (0, 2.0), (0, 2.55)], [1.35, 1.2], "back", cap="e")]
    if h == "wavy": back = [ell((0, -.15), (1.38, 1.38), f=hair, w=0, par=-.15, lag=.5)]
    if h == "pony": strands += [sd(chaikin([(.75, -.8), (1.5, -1.05), (2.0, -.4), (1.95, .8), (1.6, 2.0)], 2), [.8, .35], "back", stiff=4, damp=.95)]
    if h == "tam":
        for x in (-.9, -.55, -.2, .2, .55, .9): strands.append(sd([(x, -.2), (x * 1.25, 1.2), (x * 1.35, 2.7)], [.32, .26], "back", stiff=5))
    # skin parts are drawn by the engine; hair on top of the forehead
    if h in ("bun", "buns2", "pony", "afro"): front.append(path(cap, f=hair, w=0, par=.5))
    if h == "long": front.append(path(part2, f=hair, w=0, par=.5))
    if h == "wavy":
        front.append(path(cap, f=hair, w=0, par=.5))
        for side in (-1, 1): strands.append(sd([(side * (1.02 + i * .012) + side * .13 * math.sin(i * 1.25), -.5 + i * .27) for i in range(0, 17, 2)], [.72, .6], "front", cap="f", stiff=3.5, damp=.95))
    if h == "cap":
        front.append(path([(-1.1, -.05), (-1.02, -.7), (-.5, -1.12), (.3, -1.15), (.95, -.75), (1.1, -.05), (0, -.2)], f=C["hat"], w=0, par=.5))
        front.append(path(tubepoly([(.85, -.3), (1.7, -.18)], .32, it=0), f=C["hat"], w=0, sm=0, par=.7))
    if h == "tam":
        front.append(path([(-1.2, -.4), (-1.3, -1.0), (-.6, -1.6), (.5, -1.72), (1.5, -1.2), (1.4, -.45), (0, -.55)], f=C["hat"], w=0, par=.5))
        front.append(path(tubepoly([(-1.15, -.42), (0, -.52), (1.38, -.44)], .3), f=C["band"], w=0, sm=0, par=.5))
    if S.get("band"): front.append(path(tubepoly([(-1.03, -.42), (0, -.74), (1.03, -.42)], .26), f=C["acc"], w=0, sm=0, par=.5))
    if S.get("glasses"):
        front += [path([(-.75, -.28), (-.08, -.28), (-.12, .18), (-.68, .18)], f=C["acc"], w=0, par=1.0), path([(.08, -.28), (.75, -.28), (.68, .18), (.12, .18)], f=C["acc"], w=0, par=1.0), line([(-.1, -.18), (.1, -.18)], C["acc"], .08, par=1.0)]
    if S.get("visor"): front.append(path(tubepoly([(-1.08, -.08), (0, -.16), (1.08, -.08)], .42), f=C["acc"], w=0, sm=0, par=.9))
    c["head"] = {"back": back, "front": front, "ear": {"x": 1.0, "y": .12, "r": [.2, .2], "rot": 0},
                 "shape": [(0, -1.03), (.78, -.7), (1.03, .02), (.8, .75), (0, 1.05), (-.8, .75), (-1.03, .02), (-.78, -.7)],
                 "face": {"dot": True, "noNose": True, "dx": .4, "y": -.02, "r": .09, "ry": .23, "mouth": "#E8177D", "ink": "#111111"}}
    c["strands"] = strands
    if S.get("tutu"):
        n = 25; zz = [1.0 if i % 2 == 0 else .78 for i in range(n)]
        c["skirts"] = [{"t": .1, "n": n, "s0": -3.3, "s1": 3.3, "len": 84, "fan": 1.0, "f": C["tutu"], "ol": 0, "folds": False, "z": "front", "swing": .0012, "bob": .0008, "sway": .8, "follow": .5, "legPush": .0, "lenMul": zz}]
    c["pixel"] = {"cell": 24.2424, "x": 51, "y": 220, "cols": 37, "rows": 52, "ss": 4, "ink": .18, "pal": palette(c)}
    return c

def palette(c):  # the character's own flat colours, ink first (the engine snaps every cell to one of these)
    import json, re
    cols = ["#111111"]
    for h in re.findall(r'"#[0-9A-Fa-f]{6}"', json.dumps(c)):
        h = h[1:-1].upper()
        if h not in cols: cols.append(h)
    return cols

def finalize10c(c, top_r):
    r = c["rest"]; m = c["motion"]; depth = DEPTH.get(c["shoe"]["type"], 48)
    hip_y = c["groundY"] - depth - (r["leg"][0] + r["leg"][1]) * m.get("leg", 1) * m.get("gyLeg", 1)
    r["hip"] = [500, round(hip_y)]; head_c = hip_y - r["torso"] - r["neck"]
    c["heightRef"] = round(c["groundY"] - (head_c - top_r * r["headR"]))
    return c

if __name__ == "__main__":
    for k in (sys.argv[1:] or SPEC): print(write(k + "-px", finalize10c(build(k), SPEC[k]["topR"])))
