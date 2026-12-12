from lib import *

def mir(f):  # a pair of shapes (left, right) from a function of the sign
    return [f(-1), f(1)]

def dreads(n, hair, root_y=-.55, spread=1.0, length=1.5, z="back", rings=4, tip=None, w=(.13, .1), stiff=5, par=.3, sag=0, ol=.045):
    out = []
    for i in range(n):
        u = (i + .5) / n * 2 - 1
        x0 = u * spread; y0 = root_y + .35 * (u * u)
        sgn = 1 if u >= 0 else -1; xs = x0 * (1.02 + .28 * abs(u)) 
        pts = [(x0, y0), (xs * 1.02, y0 + length * .25), (xs * 1.08 + sgn * .04 * ((i % 3) - 1), y0 + length * .55), (xs * 1.1 + ((i % 2) * 2 - 1) * .06, y0 + length * (.85 + .1 * ((i * 7) % 3) / 2))]
        out.append({"pts": pts, "w": list(w), "f": hair, "z": z, "stiff": stiff, "damp": .94, "par": par, "rings": rings, "tip": tip, "ol": ol})
    return out

def disco():
    skin = "#8C5A3C"; INK = "#2a1230"; mag = "#DE1376"; dm = "#A50C58"; gold = "#F5B817"; hair = "#2b1710"
    c = base("disco", "Disco", skin, ink=INK); c["heightRef"] = 1180; c["hairCol"] = hair
    c["motion"] = {"gxBody": 1.6, "gyBody": 1.3, "gxArm": 1.55, "gyArm": 1.05, "gxLeg": 1.4, "gyLeg": 1.1, "arm": 1.08, "leg": 1.05, "lean": 1.4}
    c["torso"] = {"profile": [[-.14, 52], [0, 48], [.3, 52], [.6, 62], [.88, 74], [1.0, 74]], "f": [0, 0, 0, 1, dm, mag], "ol": 5, "shapes": [
        path([(-.72, 1.3), (0, .3), (.72, 1.3)], f=skin, w=4, sm=0, d=1),            # open V chest
        path([(-.18, .7), (0, .45), (.18, .7), (0, .9)], f="rgba(120,60,30,.18)", w=0, d=1),
        path([(-1.3, -.2), (1.3, -.2), (1.3, .13), (-1.3, .13)], f=gold, w=4, sm=0),   # belt
        path([(-.18, -.14), (.18, -.14), (.18, .08), (-.18, .08)], f="#fff3b0", w=3.5, sm=0, d=1),
        *[line([(x * .75, .2), (x * .62, .86)], "#ff6fb1", 3, sm=0, d=1) for x in (-1, 1)],
        *[spark(x, y, .06, "#ffe58a") for x, y in [(-.8, .5), (.78, .62), (-.7, .25), (.7, .3), (.3, .15)]],
        # huge pointed collar
        *mir(lambda k: path([(k * .12, .92), (k * .95, 1.18), (k * 1.25, .55), (k * .46, .5)], f="#ffe58a", w=4.5, sm=0, z="over", d=1)),
        *mir(lambda k: path([(k * .12, .92), (k * .95, 1.18), (k * 1.25, .55)], f="rgba(255,255,255,.35)", w=0, sm=0, z="over", d=1)),
        line([(-.42, .9), (-.15, .52), (0, .42), (.15, .52), (.42, .9)], gold, 3, z="over", d=1),
        ell((0, .38), (.1, .052), f=gold, w=2.5, z="over", d=1), ell((0, .38), (.045, .026), f="#fff3b0", w=0, z="over", d=1),
    ]}
    flare = lambda a, b: [[0, a], [.5, a * .78], [.62, a * .8], [1, b]]
    c["legs"] = {"ol": 5, "round": 36, "layers": [layer(mag, [[0, 66], [.45, 50], [.6, 54], [1, 126]], b=1, cap="r"), layer(gold, [[0, 7], [1, 7]], a=0, b=1, off=26, sh=0, ol=0, cap="f"), layer(dm, [[.9, 120], [1, 126]], a=.9, b=1, cap="f", sh=0)]}
    c["legs"]["layers"][1] = layer(gold, [[0, 7], [.5, 6], [1, 8]], a=0, b=.98, off=0, sh=0, ol=0, cap="f")
    c["arms"] = {"ol": 5, "round": 28, "layers": [layer(skin, 24), layer(mag, [[0, 44], [.55, 38], [1, 76]], a=0, b=.93, cap="e"), layer(gold, [[0, 7], [1, 7]], a=0, b=.9, sh=0, ol=0, cap="f"), layer("#ffe58a", [[.88, 70], [.93, 76]], a=.88, b=.93, sh=0, cap="f", ol=3)]}
    c["hand"] = {"scale": 1.0, "nails": None}
    c["shoe"] = {"type": "platform", "a": gold, "b": "#c47a00", "sole": "#fff3b0", "stars": mag, "scale": 1.05}
    # head: afro, shades, moustache
    afro = [ell((0, -.62), (1.5, 1.32), f=hair, w=.06, par=-.15, lag=.55), ell((-.5, -1.1), (.55, .5), f="rgba(255,255,255,.07)", w=0, par=-.15, lag=.55)]
    front = [path([(-1.02, .1), (-1.1, -.5), (-.85, -.95), (-.4, -1.22), (0, -1.26), (.4, -1.22), (.85, -.95), (1.1, -.5), (1.02, .1), (.92, -.3), (.6, -.66), (.2, -.78), (-.2, -.78), (-.6, -.66), (-.92, -.3)], f=hair, w=.05, par=.45),
             *mir(lambda k: path([(k * .98, 0), (k * .93, .5), (k * .82, .55), (k * .86, .05)], f=hair, w=.03, par=.2)),
             path([(-.34, .38), (-.18, .3), (0, .34), (.18, .3), (.34, .38), (.2, .45), (0, .41), (-.2, .45)], f=hair, w=.03, par=1.0),   # moustache
             *mir(lambda k: ell((k * .43, -.02), (.38, .33), f="rgba(255,190,70,.55)", w=.06, s=gold, par=1.0)),
             *mir(lambda k: path([(k * .12, -.08), (k * .26, -.28)], None, 0)),
             line([(-.05, -.04), (.05, -.04)], gold, .06, par=1.0),
             *mir(lambda k: path([(k * .12, -.2), (k * .3, -.3), (k * .6, -.3)], None, 0)),
             *mir(lambda k: line([(k * .8, -.06), (k * .98, -.1)], gold, .05, par=.8)),
             *mir(lambda k: ell((k * .43 - k * .12, -.12), (.09, .06), f="rgba(255,255,255,.65)", w=0, par=1.0, rot=-.5 * k)),
             ell((-1.0, .38), (.08, .08), f=gold, w=.03, par=.2), ell((1.0, .38), (.08, .08), f=gold, w=.03, par=.2)]
    c["head"] = {"back": afro, "front": front, "face": {"eye": {"dx": .42, "y": -.02, "rx": .15, "ry": .17, "iris": "#2b1710"}, "brow": {"col": hair, "y": -.4, "w": .07, "arch": .05}, "mouth": {"w": .26, "lip": "#7a2a2a", "y": .56}, "cheek": "#c0503a", "cheekA": .25}}
    return c

def hiphop():
    skin = "#C98E5F"; INK = "#14183a"; blue = "#1B5EF1"; db = "#1042b5"; gold = "#EFB01E"; jeans = "#34457a"; hair = "#1a1210"
    c = base("hiphop", "Hip Hop", skin, ink=INK); c["heightRef"] = 1100; c["hairCol"] = hair
    c["motion"] = {"gxBody": 1.55, "gyBody": 1.3, "gxArm": 1.5, "gyArm": 1.05, "gxLeg": 1.4, "gyLeg": 1.1, "arm": 1.0, "leg": 1.0, "lean": 1.45}
    c["torso"] = {"profile": [[-.14, 72], [0, 72], [.3, 78], [.6, 82], [.9, 80], [1.0, 76]], "f": [0, 0, 0, 1, db, blue], "ol": 5.5, "shapes": [
        path([(-.62, .02), (.62, .02), (.7, .4), (-.7, .4)], f=db, w=3.5, sm=.2, d=1),          # kangaroo pocket
        line([(-.3, .02), (-.2, .4)], "rgba(255,255,255,.25)", 2.5, d=1), line([(.3, .02), (.2, .4)], "rgba(255,255,255,.25)", 2.5, d=1),
        path([(-1.3, .5), (1.3, .5), (1.3, .62), (-1.3, .62)], f=gold, w=3, sm=0, d=1),             # chest stripe
        path([(-1.3, .66), (1.3, .66), (1.3, .7), (-1.3, .7)], f="#fff", w=0, sm=0, d=1, a=.85),
        path([(-1.3, -.2), (1.3, -.2), (1.3, .02), (-1.3, .02)], f=db, w=4, sm=0),           # hoodie hem rib
        # hood bunched behind neck + drawstrings
        path([(-.68, .96), (-.4, 1.12), (0, 1.16), (.4, 1.12), (.68, .96), (.4, .88), (0, .84), (-.4, .88)], f=db, w=4.5, sm=.5, z="over", d=1),
        path([(-.4, .88), (0, .84), (.4, .88), (.28, .74), (0, .7), (-.28, .74)], f="#2b1d19", w=3, sm=.5, z="over", d=1),
        line([(-.14, .8), (-.2, .46)], "#fff", 3.5, z="over", d=1), line([(.14, .8), (.2, .46)], "#fff", 3.5, z="over", d=1),
        ell((-.2, .44), (.025, .02), f=gold, w=1.5, z="over", d=1), ell((.2, .44), (.025, .02), f=gold, w=1.5, z="over", d=1),
        # gold chain + pendant
        line([(-.62, .94), (-.5, .62), (-.24, .38), (0, .32), (.24, .38), (.5, .62), (.62, .94)], gold, 4, z="over", d=1),
        path([(-.1, .32), (.1, .32), (.12, .14), (0, .06), (-.12, .14)], f=gold, w=3, sm=0, z="over", d=1), ell((0, .22), (.03, .04), f="#fff6c4", w=0, z="over", d=1),
    ]}
    c["legs"] = {"ol": 5.5, "round": 40, "layers": [layer(jeans, [[0, 90], [.5, 82], [1, 86]], cap="r"), layer("#4c63a6", [[.0, 30], [1, 30]], a=.06, b=.5, off=6, sh=0, ol=0, cap="f", al=.35),
                                                    layer(gold, [[0, 8], [1, 8]], a=.05, b=.9, off=-34, sh=0, ol=0, cap="f"), layer("#e4e7f2", [[.86, 94], [1, 96]], a=.86, b=1, cap="f", sh=0, ol=4)]}
    c["arms"] = {"ol": 5.5, "round": 32, "layers": [layer(skin, 28), layer(blue, [[0, 56], [.5, 48], [1, 52]], a=0, b=.9, cap="e"), layer(gold, [[0, 7], [1, 7]], a=0, b=.86, off=0, sh=0, ol=0, cap="f"), layer(db, [[.88, 52], [.9, 54]], a=.86, b=.92, cap="f", sh=0, ol=4)]}
    c["arms"]["layers"][2] = layer(gold, [[0, 52], [1, 52]], a=.5, b=.545, sh=0, ol=0, cap="f")
    c["hand"] = {"scale": 1.0}
    c["shoe"] = {"type": "hightop", "a": "#fff", "b": gold, "sole": "#e7e7ef", "scale": 1.15}
    cap = [path([(-1.04, -.28), (-1.02, -.9), (-.7, -1.28), (-.2, -1.46), (.3, -1.46), (.75, -1.26), (1.04, -.9), (1.06, -.28), (.6, -.52), (0, -.58), (-.6, -.52)], f=blue, w=.06, par=.5),
           path([(-.04, -1.46), (0, -.58)], None, 0), line([(-.4, -1.4), (-.32, -.55)], db, .04, par=.5), line([(.45, -1.38), (.34, -.56)], db, .04, par=.5), line([(.05, -1.46), (0, -.56)], db, .04, par=.5),
           ell((0, -1.45), (.1, .06), f=gold, w=.035, par=.5),
           path([(-.62, -.58), (-.2, -.66), (.2, -.66), (.62, -.58), (.7, -.38), (.4, -.28), (0, -.32), (-.4, -.28), (-.7, -.38)], f=gold, w=.05, par=.95),     # brim
           path([(-.42, -.54), (-.2, -.62), (.2, -.62), (.42, -.54), (.4, -.46), (0, -.5), (-.4, -.46)], f="#c78a00", w=0, par=.95, a=.55),
           path([(-.2, -.98), (.2, -.98), (.2, -.74), (-.2, -.74)], f="#fff", w=.04, par=.5, sm=.2), line([(-.12, -.92), (.12, -.8)], blue, .06, par=.5), line([(.12, -.92), (-.12, -.8)], blue, .06, par=.5),
           ell((-1.0, .38), (.07, .07), f=gold, w=.03, par=.2), ell((1.0, .38), (.07, .07), f=gold, w=.03, par=.2),
           path([(-.46, .5), (-.2, .62), (.2, .62), (.46, .5), (.2, .56), (-.2, .56)], f="rgba(26,18,16,.35)", w=0, par=1.0)]
    c["head"] = {"back": [], "front": cap, "face": {"eye": {"dx": .42, "y": 0, "rx": .15, "ry": .17, "iris": "#2b1710"}, "brow": {"col": hair, "y": -.34, "w": .075, "arch": .03, "tilt": .0}, "mouth": {"w": .26, "lip": "#8a4a35", "y": .52}}}
    c["head"]["front"] += [path([(-.8, -.1), (-.7, .55), (-.4, .8), (0, .88), (.4, .8), (.7, .55), (.8, -.1)], None, 0)]
    return c

def clubber():
    skin = "#F0C3A0"; INK = "#1b1038"; lime = "#B1E751"; dl = "#7fb12a"; pur = "#2E1F53"; pur2 = "#4a3480"; hair = "#ff4fd8"; cy = "#38e8ff"
    c = base("clubber", "Clubber", skin, ink=INK); c["heightRef"] = 1100; c["hairCol"] = hair
    c["motion"] = {"gxBody": 1.6, "gyBody": 1.35, "gxArm": 1.55, "gyArm": 1.05, "gxLeg": 1.45, "gyLeg": 1.1, "arm": 1.05, "leg": 1.05, "lean": 1.4}
    c["torso"] = {"profile": [[-.14, 54], [0, 50], [.3, 46], [.6, 52], [.88, 62], [1.0, 63]], "f": skin, "ol": 5, "shapes": [
        path([(-1.3, .42), (-.4, .52), (0, .46), (.4, .52), (1.3, .42), (1.3, 1.3), (-1.3, 1.3)], f=[0, .4, 0, 1, dl, lime], w=4.5, sm=.5, d=1),     # crop top
        # neon triangle print
        path([(-.34, .98), (.34, .98), (0, .62)], None, 0), 
        line([(-.4, .95), (0, .6), (.4, .95), (-.4, .95)], pur, 3.5, d=1), line([(-.24, .9), (0, .7), (.24, .9), (-.24, .9)], pur, 2.5, d=1),
        ell((0, .12), (.035, .02), f="rgba(120,60,50,.4)", w=0, d=1),   # navel
        path([(-1.3, -.2), (1.3, -.2), (1.3, .02), (-1.3, .02)], f=pur, w=4, sm=0), line([(-1.3, -.1), (1.3, -.1)], lime, 3, sm=0),
        # harness straps
        *mir(lambda k: line([(k * .9, 1.0), (k * .4, .45), (k * -.1, .06)], pur, 5, d=1, z="over")),
        ell((0, .45), (.06, .04), f=lime, w=2, z="over", d=1),
    ]}
    c["legs"] = {"ol": 5, "round": 38, "layers": [layer(pur, [[0, 84], [.5, 76], [1, 80]]), layer(lime, [[0, 7], [1, 7]], a=.04, b=.96, off=-30, sh=0, ol=0, cap="f"), layer(lime, [[0, 7], [1, 7]], a=.04, b=.96, off=30, sh=0, ol=0, cap="f"),
                                                    layer(pur2, [[.5, 60], [.5, 60]], a=.45, b=.62, off=-14, sh=0, cap="f", ol=3), layer(lime, [[.9, 84], [1, 84]], a=.9, b=1, sh=0, cap="f", ol=4)]}
    c["arms"] = {"ol": 5, "round": 28, "layers": [layer(skin, [[0, 32], [1, 24]]), layer("rgba(177,231,81,.5)", [[.4, 38], [1, 28]], a=.38, b=.86, cap="f", sh=0, ol=2.5), layer(cy, [[.9, 34], [1, 34]], a=.9, b=.94, cap="f", sh=0, ol=3), layer("#ff4fd8", [[.95, 32], [1, 32]], a=.95, b=.99, cap="f", sh=0, ol=3)]}
    c["hand"] = {"scale": .95, "nails": lime}
    c["shoe"] = {"type": "platform", "a": lime, "b": pur, "sole": "#fff", "stars": pur, "scale": 1.0}
    back = [*mir(lambda k: ell((k * .9, -1.12), (.4, .4), f=hair, w=.055, par=-.1, lag=1.0)), *mir(lambda k: ell((k * .9, -1.12), (.14, .14), f="#ff9aea", w=0, par=-.1, lag=1.0))]
    front = [path([(-1.0, .05), (-1.04, -.5), (-.8, -.95), (-.4, -1.12), (0, -1.14), (.4, -1.12), (.8, -.95), (1.04, -.5), (1.0, .05), (.92, -.2), (.7, -.4), (.35, -.5), (.0, -.42), (-.35, -.5), (-.7, -.4), (-.92, -.2)], f=hair, w=.05, par=.5),
             line([(-.7, -.7), (-.3, -.95)], "#ff9aea", .06, par=.5), line([(.3, -.9), (.7, -.7)], "#ff9aea", .05, par=.5),
             # goggles pushed up on the forehead
             path([(-1.06, -.62), (1.06, -.62), (1.06, -.5), (-1.06, -.5)], f=pur, w=.04, sm=0, par=.55),
             *mir(lambda k: ell((k * .36, -.7), (.3, .26), f=[0, -1, 0, -.4, "#a8fff1", "#38e8ff"], w=.06, s=pur, par=.55)),
             *mir(lambda k: path([(k * .22, -.8), (k * .42, -.88)], None, 0)),
             *mir(lambda k: line([(k * .2, -.8), (k * .4, -.78)], "rgba(255,255,255,.85)", .04, par=.55)),
             spark(-.62, .26, .08, cy, par=1), spark(.62, .26, .08, "#ff4fd8", par=1), spark(-.7, .4, .05, "#fff", par=1), spark(.7, .4, .05, "#fff", par=1),
             ell((-1.0, .42), (.06, .06), f=lime, w=.03, par=.2), ell((1.0, .42), (.06, .06), f=lime, w=.03, par=.2)]
    c["head"] = {"back": back, "front": front, "face": {"eye": {"dx": .4, "y": -.04, "rx": .16, "ry": .2, "iris": "#6b2fd6", "lash": True}, "brow": {"col": "#b0309a", "y": -.34, "w": .05}, "mouth": {"lip": "#ff4fd8", "w": .26, "inner": "#6a0f55"}, "cheek": "#ff9ac8", "cheekA": .5}}
    return c
