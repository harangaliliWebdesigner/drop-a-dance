"""10a (= 7a to the brief) "editorial wide-leg" characters: tiny head with a big hat or trailing hair, broad shoulders, thick tapering arms with mitten hands, huge flared trousers,
flat fills, bold printed patterns (stripes, dots, check), skin in unreal colours, black ink only as a trouser seam and pocket.
Ported from the Claude Design sheet (Characters.dc.html, turn 7, variant 7a / edFig). Run: python3 tools/vector/chars7a.py [id ...]
Writes assets/characters/<id>/character.json (the first row of the pick screen). The previous 5b files are kept in assets/characters-alt/5b/."""
import sys, math
from lib import *
from chars5b import chaikin, tubepoly, circ, DEPTH

def mixc(a, b, t):
    ra = [int(a[i:i + 2], 16) for i in (1, 3, 5)]; rb = [int(b[i:i + 2], 16) for i in (1, 3, 5)]
    return "#" + "".join("%02x" % round(x + (y - x) * t) for x, y in zip(ra, rb))

EDP = {"flare": [[0, 120], [.35, 110], [.72, 190], [1, 340]], "baggy": [[0, 140], [.5, 150], [1, 175]], "cargo": [[0, 130], [.5, 145], [1, 150]],
       "straight": [[0, 112], [1, 128]], "crop": [[0, 130], [1, 200]], "legging": [[0, 92], [.6, 64], [1, 120]]}
ED = {
 "ballerina": dict(name="Classical Ballerina", skin="#F05A28", hair="#111111", hk="bun", top="#FFFFFF", bottom="tutu", bot="#FF8FB1", legs="#FFD1DC", shoe="#FF8FB1", foot="pointe", sleeve=0, topR=2.1),
 "disco": dict(name="Disco", skin="#0E9B4A", hair="#111111", hk="afro", top="#FFC20E", pat=("dots", "#FFC20E", "#EE1C2E"), sleeve=1, bottom="flare", bot="#EE1C2E", shoe="#FFFFFF", foot="boot", glasses="#EE1C2E", scarf="#048FD1", topR=2.45),
 "hiphop": dict(name="Hip Hop", skin="#FFC20E", hair="#111111", hk="cap", hat="#048FD1", top="#EE1C2E", sleeve=.55, bottom="baggy", bot="#E8E2B3", shoe="#FFFFFF", foot="sneaker", topR=1.45),
 "clubber": dict(name="Clubber", skin="#048FD1", hair="#C77FB5", hk="buns2", top="#B6F03C", pat=("stripes", "#B6F03C", "#111111"), sleeve=.3, crop=True, bottom="cargo", bot="#111111", shoe="#FFFFFF", foot="sneaker", visor="#FF7A00", topR=1.65),
 "grunge": dict(name="90's Grunge", skin="#FF7A00", hair="#E8E2B3", hk="long", top="#EE1C2E", pat=("check", "#EE1C2E", "#111111"), sleeve=1, bottom="straight", bot="#048FD1", shoe="#111111", foot="boot", topR=1.3),
 "glamrock": dict(name="Glam Rock", skin="#EE1C2E", hair="#E8E2B3", hk="long", hat="#C77FB5", brim=True, top="#FFFFFF", pat=("stripes", "#FFFFFF", "#111111"), sleeve=.6, bottom="flare", bot="#048FD1", shoe="#FFFFFF", foot="boot", glasses="#0E9B4A", scarf="#048FD1", topR=2.45),
 "pop80": dict(name="80's Pop", skin="#C77FB5", hair="#111111", hk="pony", top="#E8177D", pat=("stripes", "#E8177D", "#FFE9C7"), sleeve=.3, bottom="legging", bot="#00A99D", warm="#FFC20E", shoe="#FFFFFF", foot="sneaker", band="#00A99D", topR=1.4),
 "reggae": dict(name="Reggae", skin="#7A3B12", hair="#111111", hk="tam", hat="#0E9B4A", hatBand="#FFC20E", top="#FFC20E", sleeve=.4, bottom="crop", bot="#EE1C2E", shoe="#111111", foot="sandal", topR=2.05),
}
HR = 44

def build(id):
    E = ED[id]; sk = E["skin"]
    c = base(id, E["name"], sk, ink="#111111"); c["flat"] = True; c["headLast"] = True; c["shadow"] = False
    c["rest"] = {"hip": [500, 700], "torso": 240, "headR": HR, "neck": 80, "neckW": 34, "arm": [200, 175], "leg": [300, 290], "armRoot": .86, "legRoot": .524, "armT": .883, "legT": 0.0}
    c["motion"] = {"gxBody": 1.5, "gyBody": 1.25, "gxArm": 1.5, "gyArm": 1.0, "gxLeg": 1.35, "gyLeg": 1.0, "arm": 1.0, "leg": 1.0, "lean": 1.35, "maxArm": 1.6, "maxLeg": 1.4}
    pat = lambda: "pat:%s:%s:%s" % E["pat"] if E.get("pat") else E["top"]
    def band(t0, t1, col): return path([(-2, t0), (2, t0), (2, t1), (-2, t1)], f=col, w=0, sm=0)
    if E.get("crop"): bf, sh = sk, [band(0, .32, E["bot"]), band(.58, 1.2, pat())]
    elif E["bottom"] in ("tutu", "legging"): bf, sh = pat(), []
    else: bf, sh = E["bot"], [band(.3, 1.2, pat())]
    c["torso"] = {"profile": [[-.085, 40], [-.06, 70], [0, 84], [.4, 60], [.85, 94], [1, 86], [1.06, 60], [1.09, 12]], "f": bf, "ol": 0, "shapes": sh}
    legc = E.get("legs", sk)
    L = [layer(legc, [[0, 62], [.5, 50], [1, 40]], cap="r", sh=0, ol=0)]
    if E["bottom"] in EDP: L.append(layer(E["bot"], EDP[E["bottom"]], a=0, b=(.78 if E["bottom"] == "crop" else 1), cap="s", sh=0, ol=0))
    if E.get("warm"): L.append(layer(E["warm"], 84, a=.62, b=.95, cap="f", sh=0, ol=0))
    c["legs"] = {"ol": 0, "round": 70, "layers": L}
    A_ = [layer(sk, [[0, 40], [.5, 34], [1, 28]], cap="r", sh=0, ol=0)]  # 10a: arm tubes inside the brief (22-40 px)
    if E["sleeve"]: A_.append(layer(pat(), [[0, 62], [1, 44 if E["sleeve"] > .9 else 50]], a=0, b=E["sleeve"], cap="s", sh=0, ol=0))
    c["arms"] = {"ol": 0, "round": 60, "layers": A_}
    c["hand"] = {"disc": {"r": 32, "off": 18, "thumb": {"len": 42, "w": 22, "ang": 70}, "lines": {"col": mixc(sk, "#000000", .28), "w": 5, "len": 22, "gap": 10}}}
    sh_ = {"type": E["foot"], "flat": True, "a": E["shoe"], "sole": E["shoe"], "legW": 48, "plain": True}
    if E["foot"] == "boot": sh_.update({"shaft": 70, "footW": [[0, 48], [1, 28]]})
    if E["foot"] == "sneaker": sh_["footW"] = [[0, 50], [1, 44]]
    c["shoe"] = sh_
    lines = {"ink": "#111111", "w": 5}
    if E["bottom"] in EDP: lines["seam"] = [.3, .74 if E["bottom"] == "crop" else .94]
    if E["bottom"] in EDP and E["bottom"] != "legging": lines["pocket"] = True
    if len(lines) > 2: c["edLines"] = lines
    # ---- head (units of the head radius)
    hair = E["hair"]; back = []; front = []; strands = []; h = E["hk"]
    def sd(pts, w, z, f=hair, cap="e", stiff=5, damp=.94): return {"pts": [(round(x, 3), round(y, 3)) for x, y in pts], "w": w, "f": f, "z": z, "stiff": stiff, "damp": damp, "par": 0, "ol": 0, "sh": 0, "cap": cap}
    if h == "afro": back = [ell((0, -.5), (1.95, 1.95), f=hair, w=0, par=-.1, lag=.55)]
    if h == "bun": back = [ell((0, -1.45), (.62, .62), f=hair, w=0, lag=.9)]
    if h == "buns2": back = [ell((-.95, -1.05), (.56, .56), f=hair, w=0, lag=1.0), ell((.95, -1.05), (.56, .56), f=hair, w=0, lag=1.0)]
    if h == "long":  # 10a: a short cap behind the head plus five separate strands that swing
        back = [path([(-.9, -.9), (-1.15, .3), (1.05, .3), (1.0, -.7), (0, -1.3)], f=hair, w=0, par=-.2)]
        for x in (-.7, -.35, 0, .35, .7): strands.append(sd(chaikin([(x, -.6), (x - 1.0, 1.2), (x - 2.0, 3.0), (x - 2.4, 4.3)], 2), [.7, .35], "back", stiff=4.5, damp=.94))
    if h == "pony": strands.append(sd(chaikin([(.5, -1.0), (1.6, -1.35), (2.6, -.8), (3.2, .5)], 2), [.95, .3], "back", stiff=4, damp=.95))
    if h == "tam":
        for x in (-.8, -.4, 0, .4, .8): strands.append(sd([(x, -.3), (x - .5, 1.5), (x - 1.2, 3.2)], [.36, .28], "back", stiff=5))
    if E.get("scarf"):  # collar + two tails, drawn over the body, under the head
        sc = E["scarf"]; back += [path(tubepoly([(-.68, 1.23), (.68, 1.23)], .64), f=sc, w=0, sm=0, par=.2),
            path(tubepoly([(0, 1.23), (1.59, 1.09), (3.64, .55), (5.8, -.4)], [[0, .68], [.8, .5], [1, .14]]), f=sc, w=0, sm=0, par=.2, lag=.5),
            path(tubepoly([(3.64, .55), (5.23, 1.05), (6.7, 1.55)], [[0, .41], [1, .09]]), f=sc, w=0, sm=0, par=.2, lag=.7)]
    if E.get("glasses"):
        g = E["glasses"]; front += [ell((-.4, 0), (.42, .42), f=g, w=0, par=1.0), ell((.44, 0), (.42, .42), f=g, w=0, par=1.0), ell((-.4, 0), (.3, .3), f="#111111", w=0, par=1.0), ell((.44, 0), (.3, .3), f="#111111", w=0, par=1.0),
            line([(-.02, 0), (.06, 0)], g, .08, par=1.0)]
    if h in ("long", "bun", "buns2", "pony", "afro"):
        front.append(path([(-1.0, -.05), (-.98, -.75), (-.55, -1.2), (.15, -1.28), (.8, -1.0), (1.02, -.3), (.7, -.6), (0, -.72), (-.6, -.55)], f=hair, w=0, par=.5))
    if E.get("band"): front.append(path(tubepoly(chaikin([(-.98, -.5), (0, -.92), (.98, -.5)], 2), .26), f=E["band"], w=0, sm=0, par=.5))
    if E.get("visor"): front.append(path(tubepoly([(-1.0, -.05), (0, -.15), (1.0, -.05)], .44), f=E["visor"], w=0, sm=0, par=.9))
    if h == "cap":
        front.append(path([(-1.0, -.3), (-.95, -1.0), (-.45, -1.42), (.35, -1.42), (.95, -1.0), (1.0, -.3), (0, -.48)], f=E["hat"], w=0, par=.5))
        front.append(path(tubepoly([(.8, -.45), (1.85, -.3)], .34, it=0), f=E["hat"], w=0, sm=0, par=.7))
    if h == "tam":
        front.append(path([(-1.1, -.55), (-1.3, -1.3), (-.6, -2.0), (.6, -2.1), (1.55, -1.5), (1.35, -.6), (0, -.75)], f=E["hat"], w=0, par=.5))
        front.append(path(tubepoly(chaikin([(-1.1, -.6), (0, -.82), (1.32, -.64)], 2), .3), f=E["hatBand"], w=0, sm=0, par=.5))
    if E.get("brim"): front.append(path([(-2.3, -.4), (-2.0, -1.5), (-.9, -2.3), (.6, -2.35), (1.95, -1.75), (2.35, -.75), (1.2, -.55), (0, -.62), (-1.2, -.45)], f=E["hat"], w=0, par=.5))
    c["head"] = {"back": back, "front": front, "ears": False,
                 "shape": [(0, -1.1), (.75, -.82), (.92, .1), (.66, .92), (0, 1.15), (-.66, .92), (-.92, .1), (-.75, -.82)],
                 "face": {"dot": True, "stroke": True, "noEyes": bool(E.get("glasses")), "dx": .36, "y": -.05, "r": .11, "ink": "#111111", "mw": .31, "my": .42, "sx": .13, "lw": .13}}
    c["strands"] = strands
    if E["bottom"] == "tutu":
        n = 25; zz = [1.0 if i % 2 == 0 else .86 for i in range(n)]
        c["skirts"] = [{"t": .12, "n": n, "s0": -2.9, "s1": 2.9, "len": 70, "fan": 1.0, "f": E["bot"], "ol": 0, "folds": False, "z": "front", "swing": .0012, "bob": .0008, "sway": .8, "follow": .5, "legPush": .0, "lenMul": zz}]
    return c

def finalize7a(c, top_r):
    r = c["rest"]; m = c["motion"]; depth = DEPTH.get(c["shoe"]["type"], 48)
    hip_y = c["groundY"] - depth - (r["leg"][0] + r["leg"][1]) * m.get("leg", 1) * m.get("gyLeg", 1)
    r["hip"] = [500, round(hip_y)]; head_c = hip_y - r["torso"] - r["neck"]
    c["heightRef"] = round(c["groundY"] - (head_c - top_r * r["headR"]))
    return c

if __name__ == "__main__":
    for k in (sys.argv[1:] or ED): print(write(k, finalize7a(build(k), ED[k]["topR"])))
