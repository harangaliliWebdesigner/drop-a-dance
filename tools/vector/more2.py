from lib import *
from more1 import mir, dreads

def plaid_arm(base_col, c1, c2, n=6):
    L = [layer(base_col, [[0, 50], [.5, 46], [1, 44]], a=0, b=.9, cap="e")]
    for off in (-12, 0, 12): L.append(layer(c1, [[0, 5], [1, 5]], a=0, b=.9, off=off, sh=0, ol=0, cap="f", al=.8))
    for i in range(n): s0 = .08 + i * .15; L.append(layer(c2, [[0, 50], [1, 50]], a=s0, b=s0 + .035, sh=0, ol=0, cap="f", al=.55))
    return L

def grunge():
    skin = "#EBC4A2"; INK = "#2b1a14"; mus = "#E8AE35"; terra = "#C76A47"; dt = "#8f4326"; hair = "#5a3a28"; tee = "#2c2630"; jeans = "#5b7694"
    c = base("grunge", "90's Grunge", skin, ink=INK); c["heightRef"] = 1100; c["hairCol"] = hair
    c["motion"] = {"gxBody": 1.5, "gyBody": 1.25, "gxArm": 1.5, "gyArm": 1.05, "gxLeg": 1.4, "gyLeg": 1.1, "arm": 1.02, "leg": 1.0, "lean": 1.5}
    pl = []
    def panel(k):
        P = [path([(k * .5, -.2), (k * 1.3, -.2), (k * 1.3, 1.3), (k * .46, 1.3)], f=terra, w=4.5, sm=0, d=1)]
        for t in (.1, .3, .5, .7, .9): P.append(path([(k * .5, t), (k * 1.3, t), (k * 1.3, t + .05), (k * .5, t + .05)], f=mus, w=0, sm=0, d=1, a=.75))
        for s in (.68, .9, 1.12): P.append(line([(k * s, -.2), (k * s, 1.3)], dt, 2.5, sm=0, d=1))
        return P
    c["torso"] = {"profile": [[-.14, 60], [0, 58], [.3, 62], [.6, 66], [.88, 70], [1.0, 70]], "f": tee, "ol": 5, "shapes": [
        ell((0, .56), (.3, .1), f=mus, w=0, d=1), ell((0, .56), (.16, .052), f=tee, w=0, d=1), line([(-.18, .56), (.18, .56)], mus, 3, d=1),     # band-tee graphic
        *panel(-1), *panel(1),
        path([(-.5, 1.3), (0, .9), (.5, 1.3)], f=skin, w=3.5, sm=0, d=1, a=1), 
        path([(-.5, -.2), (.5, -.2), (.5, .02), (-.5, .02)], f="#3b2b26", w=3, sm=0, d=1),
        # flannel collar + choker
        *mir(lambda k: path([(k * .1, .95), (k * .72, 1.18), (k * .62, .72), (k * .22, .6)], f=terra, w=4, sm=0, z="over", d=1)),
        *mir(lambda k: path([(k * .22, .72), (k * .62, .8)], None, 0)),
        path([(-.34, .94), (-.1, .84), (.1, .84), (.34, .94), (.3, 1.0), (.1, .9), (-.1, .9), (-.3, 1.0)], f="#14101a", w=2.5, z="over", d=1),
        ell((0, .87), (.04, .03), f=mus, w=1.5, z="over", d=1),
    ]}
    c["legs"] = {"ol": 5, "round": 36, "layers": [layer(jeans, [[0, 72], [.5, 62], [1, 64]], cap="r"), layer("#7f9ab5", [[0, 40], [1, 40]], a=.05, b=.45, off=6, sh=0, ol=0, cap="f", al=.35),
                                                    layer(skin, [[.5, 30], [.5, 30]], a=.42, b=.55, off=2, sh=0, ol=3, cap="f"), layer("#f2f2f2", [[.5, 3], [.5, 3]], a=.44, b=.54, off=-2, sh=0, ol=0, cap="f"),
                                                    layer("#4b6279", [[.5, 64], [.5, 64]], a=.72, b=.78, sh=0, ol=3, cap="f", al=.9)]}
    c["arms"] = {"ol": 5, "round": 30, "layers": [layer(skin, [[0, 32], [1, 24]])] + plaid_arm(terra, mus, dt) + [layer(dt, [[.9, 46], [.94, 46]], a=.88, b=.94, cap="f", sh=0, ol=3.5)]}
    c["hand"] = {"scale": 1.0}
    c["shoe"] = {"type": "boot", "a": "#3a2a23", "b": mus, "sole": "#1c1410", "scale": 1.12}
    L = lambda: None
    back = [path([(-1.25, .3), (-1.3, -.4), (-1.0, -1.0), (0, -1.3), (1.0, -1.0), (1.3, -.4), (1.25, .3), (1.1, 1.3), (.8, 1.3), (.9, .3), (0, -.3), (-.9, .3), (-.8, 1.3), (-1.1, 1.3)], f=hair, w=.055, par=-.3, lag=.5)]
    front = [path([(-1.05, .2), (-1.1, -.5), (-.8, -1.0), (-.3, -1.16), (.3, -1.16), (.8, -1.0), (1.1, -.5), (1.05, .2), (.9, 0), (.76, -.4), (.5, -.6), (.2, -.5), (.02, -.3), (-.2, -.5), (-.5, -.6), (-.76, -.4), (-.9, 0)], f=hair, w=.055, par=.55),
             path([(.02, -.3), (.1, -.6), (.2, -.5)], f=hair, w=.03, par=.8), line([(-.6, -.9), (-.2, -1.05)], "#7a523a", .06, par=.55), line([(.2, -1.05), (.6, -.88)], "#7a523a", .06, par=.55),
             *[ell((x, y), (.025, .02), f="#c88a6a", w=0, par=1.0, a=.7) for x, y in [(-.5, .22), (-.38, .3), (-.3, .2), (.3, .2), (.4, .3), (.52, .22)]],
             ell((-1.0, .35), (.06, .06), f=mus, w=.03, par=.2)]
    sd = lambda pts, z, st=5, par=.3, w=(.2, .08): {"pts": pts, "w": list(w), "f": hair, "z": z, "stiff": st, "damp": .93, "par": par, "ol": .05, "sh": 1}
    c["strands"] = [sd([(-.95, -.2), (-1.12, .4), (-1.15, 1.0), (-1.05, 1.7)], "front", 4), sd([(.95, -.2), (1.12, .4), (1.15, 1.0), (1.05, 1.7)], "front", 4),
                    sd([(-.7, -.5), (-.9, .2), (-.85, .9), (-.7, 1.5)], "back", 5, w=(.22, .1)), sd([(.7, -.5), (.9, .2), (.85, .9), (.7, 1.5)], "back", 5, w=(.22, .1)),
                    sd([(0, -.7), (-.1, .2), (0, 1.0), (.1, 1.6)], "back", 5, w=(.3, .12))]
    c["head"] = {"back": back, "front": front, "face": {"eye": {"dx": .4, "y": -.02, "rx": .16, "ry": .18, "iris": "#5b7a5a", "cover": .22}, "brow": {"col": hair, "y": -.3, "w": .06, "arch": .03, "tilt": .02}, "mouth": {"w": .25, "lip": "#a85a50", "y": .55}}}
    return c

def glamrock():
    skin = "#F0C5A4"; INK = "#2a0f2e"; gold = "#FAC530"; dg = "#c68f0a"; pur = "#491949"; pur2 = "#7a2f7a"; hair = "#f4dc72"; hair2 = "#fff3b0"; pink = "#ff4fa8"
    c = base("glamrock", "Glam Rock", skin, ink=INK); c["heightRef"] = 1200; c["hairCol"] = "#c9a23a"
    c["motion"] = {"gxBody": 1.6, "gyBody": 1.3, "gxArm": 1.6, "gyArm": 1.05, "gxLeg": 1.45, "gyLeg": 1.1, "arm": 1.08, "leg": 1.05, "lean": 1.5}
    c["torso"] = {"profile": [[-.14, 50], [0, 46], [.3, 50], [.6, 62], [.88, 76], [1.0, 76]], "f": skin, "ol": 5, "shapes": [
        # bare chest with a belt chain
        path([(-1.3, -.2), (1.3, -.2), (1.3, .15), (-1.3, .15)], f=pur, w=4, sm=0), line([(-1.3, .0), (1.3, .0)], gold, 4, sm=0),
        path([(-.22, -.14), (.22, -.14), (.22, .1), (-.22, .1)], f=gold, w=3.5, sm=0, d=1), spark(0, -.02, .12, pur, d=1),
        ell((-.3, .62), (.07, .04), f="rgba(150,60,70,.35)", w=0, d=1), ell((.3, .62), (.07, .04), f="rgba(150,60,70,.35)", w=0, d=1),
        # sequin jacket panels with purple lining and big lapels
        *mir(lambda k: path([(k * .62, -.2), (k * 1.4, -.2), (k * 1.4, 1.4), (k * .3, 1.4), (k * .2, .98)], f=[k * .5, 0, k * 1.2, 1, gold, dg], w=4.5, sm=0, d=1)),
        *mir(lambda k: path([(k * .62, -.2), (k * .74, -.2), (k * .5, 1.4), (k * .3, 1.4), (k * .2, .98)], f=pur, w=0, sm=0, d=1)),
        *[spark(k * x, y, .07, "#fffbe0", d=1) for k in (-1, 1) for x, y in [(.95, .3), (1.1, .7), (.8, .6), (.9, .95), (1.1, .1)]],
        *mir(lambda k: line([(k * .62, -.2), (k * .24, .98)], pur, 3, d=1)),
        *mir(lambda k: path([(k * .2, .98), (k * 1.0, 1.28), (k * 1.34, .76), (k * .64, .46)], f=pur2, w=4.5, sm=0, z="over", d=1)),
        *mir(lambda k: path([(k * .24, .96), (k * .96, 1.22), (k * 1.2, .8)], f="rgba(255,255,255,.18)", w=0, sm=0, z="over", d=1)),
        line([(-.45, .98), (-.3, .62), (0, .44), (.3, .62), (.45, .98)], "#fff", 3, z="over", d=1), ell((0, .42), (.07, .04), f=pink, w=2, z="over", d=1),
    ]}
    c["legs"] = {"ol": 5, "round": 34, "layers": [layer(pur, [[0, 62], [.5, 44], [1, 40]]), layer(gold, [[0, 7], [1, 7]], a=0, b=.98, sh=0, ol=0, cap="f"), layer(pink, [[0, 3], [1, 3]], a=0, b=.98, off=8, sh=0, ol=0, cap="f"),
                                                    *[layer(pur2, [[0, 48]], a=.2 + i * .22, b=.23 + i * .22, sh=0, ol=0, cap="f", al=.6) for i in range(3)]]}
    c["legs"]["layers"][1] = layer(gold, [[0, 7], [.5, 6], [1, 6]], a=0, b=.98, off=0, sh=0, ol=0, cap="f")
    c["arms"] = {"ol": 5, "round": 30, "layers": [layer(skin, 28), layer(gold, [[0, 64], [.2, 52], [.6, 44], [1, 46]], a=0, b=.9, cap="e"), layer(dg, [[0, 52]], a=.0, b=.9, off=0, sh=0, ol=0, cap="f", al=0),
                                                  layer(pur2, [[.86, 48], [.9, 50]], a=.86, b=.93, cap="f", sh=0, ol=3.5), *[layer("#fff6c4", [[0, 4]], a=.1 + i * .17, b=.1 + i * .17 + .018, sh=0, ol=0, cap="f", al=.9) for i in range(5)]]}
    c["hand"] = {"scale": 1.0, "nails": pink}
    c["shoe"] = {"type": "platform", "a": pur2, "b": gold, "sole": gold, "stars": "#fff", "scale": 1.12}
    back = [path([(-1.4, .6), (-1.6, -.3), (-1.3, -1.1), (-.6, -1.5), (.6, -1.5), (1.3, -1.1), (1.6, -.3), (1.4, .6), (.9, .1), (0, -.2), (-.9, .1)], f=hair, w=.06, par=-.2, lag=.7),
            line([(-1.0, -.9), (-.7, -1.3)], hair2, .07, par=-.2, lag=.7), line([(.7, -1.3), (1.0, -.8)], hair2, .07, par=-.2, lag=.7)]
    front = [path([(-1.06, .1), (-1.12, -.5), (-.86, -1.02), (-.4, -1.28), (.1, -1.32), (.6, -1.2), (1.0, -.9), (1.12, -.5), (1.06, .1), (.94, -.25), (.7, -.5), (.34, -.62), (-.1, -.6), (-.5, -.5), (-.8, -.3), (-.94, -.02)], f=hair, w=0, par=.55),
             line([(1.06, .1), (.94, -.25), (.7, -.5), (.34, -.62), (-.1, -.6), (-.5, -.5), (-.8, -.3), (-.94, -.02), (-1.06, .1)], INK, .05, par=.55),
             line([(-.7, -.9), (-.2, -1.15)], hair2, .06, par=.55), line([(.1, -1.2), (.7, -1.0)], hair2, .06, par=.55), line([(-.5, -.55), (-.2, -.72)], hair2, .045, par=.55),
             # lightning bolt face paint + glitter eyes
             path([(.5, -.12), (.9, .1), (.7, .12), (1.0, .42), (.5, .24), (.65, .22)], f=pink, w=.035, s="#fff", sm=0, par=1.0),
             *mir(lambda k: path([(k * .18, -.12), (k * .42, -.3), (k * .66, -.12), (k * .62, -.06), (k * .42, -.2), (k * .22, -.04)], f="rgba(250,197,48,.7)", w=0, par=1.0)),
             *mir(lambda k: spark(k * .46, .3, .06, "#fff", par=1.0)), spark(-.75, .2, .05, gold, par=1.0),
             path([(-.2, -.9), (-.5, -.55)], None, 0),
             spark(1.0, .42, .12, gold, par=.2), spark(-1.0, .42, .12, gold, par=.2)]
    sd = lambda pts, z, st=4, par=.3, w=(.22, .06), f=hair: {"pts": pts, "w": list(w), "f": f, "z": z, "stiff": st, "damp": .94, "par": par, "ol": .05, "sh": 1}
    c["strands"] = [sd([(-1.0, -.1), (-1.25, .5), (-1.3, 1.2), (-1.15, 1.9)], "front", 3.5), sd([(1.0, -.1), (1.25, .5), (1.3, 1.2), (1.15, 1.9)], "front", 3.5),
                    sd([(-.8, -.6), (-1.05, .2), (-1.0, 1.0), (-.8, 1.8)], "back", 4, f=hair2), sd([(.8, -.6), (1.05, .2), (1.0, 1.0), (.8, 1.8)], "back", 4, f=hair2),
                    sd([(-.4, -.9), (-.6, .1), (-.5, 1.1), (-.3, 2.0)], "back", 4, w=(.26, .06)), sd([(.4, -.9), (.6, .1), (.5, 1.1), (.3, 2.0)], "back", 4, w=(.26, .06))]
    c["head"] = {"back": back, "front": front, "face": {"eye": {"dx": .4, "y": -.04, "rx": .17, "ry": .2, "iris": "#3b6fd6", "lash": True}, "brow": {"col": "#9a7a2a", "y": -.36, "w": .06, "arch": .08}, "mouth": {"lip": "#c8205a", "w": .27, "inner": "#6a0f35"}, "cheek": "#ff7ab0", "cheekA": .3}}
    return c

def pop80():
    skin = "#F3C6A6"; INK = "#2a1230"; pink = "#F83695"; dp = "#c11c70"; teal = "#00BFC0"; dt = "#008b8c"; hair = "#2f1a3a"; hair2 = "#5a3270"
    c = base("pop80", "80's Pop", skin, ink=INK); c["heightRef"] = 1100; c["hairCol"] = hair
    c["motion"] = {"gxBody": 1.55, "gyBody": 1.3, "gxArm": 1.55, "gyArm": 1.05, "gxLeg": 1.45, "gyLeg": 1.1, "arm": 1.05, "leg": 1.05, "lean": 1.4}
    c["skirts"] = [{"t": .06, "n": 7, "len": 72, "fan": .45, "f": [dp, pink], "ol": 5, "folds": False, "z": "front", "swing": .0009, "bob": .0005, "sway": .8, "s0": -1, "s1": 1, "follow": .6, "legPush": .5}]
    c["torso"] = {"profile": [[-.14, 66], [0, 64], [.3, 68], [.6, 74], [.9, 78], [1.0, 74]], "f": [0, 0, 0, 1, dp, pink], "ol": 5, "shapes": [
        path([(-1.3, .2), (1.3, -.1), (1.3, .02), (-1.3, .32)], f=teal, w=0, sm=0, d=1), path([(-1.3, .44), (1.3, .14), (1.3, .26), (-1.3, .56)], f=teal, w=0, sm=0, d=1),
        path([(-1.3, .68), (1.3, .38), (1.3, .5), (-1.3, .8)], f="#ffe14a", w=0, sm=0, d=1),
        path([(-1.3, -.2), (1.3, -.2), (1.3, .1), (-1.3, .1)], f=teal, w=4, sm=0), ell((0, -.05), (.2, .06), f="#ffe14a", w=3, d=1),
        # off-shoulder neckline: skin across shoulders with a ribbed neck edge
        path([(-1.4, .86), (-.7, .92), (0, .9), (.7, .92), (1.4, .86), (1.4, 1.4), (-1.4, 1.4)], f=skin, w=4.5, sm=.5, d=1),
        path([(-1.4, .84), (-.7, .9), (0, .88), (.7, .9), (1.4, .84), (1.4, .78), (.7, .82), (0, .8), (-.7, .82), (-1.4, .78)], f=dp, w=2.5, sm=.5, d=1),
        line([(.62, .88), (.7, 1.3)], teal, 6, d=1, z="over"),
        line([(-.5, .98), (-.3, .84), (0, .8), (.3, .84), (.5, .98)], "#fff", 3, z="over", d=1),
    ]}
    c["legs"] = {"ol": 5, "round": 34, "layers": [layer(teal, [[0, 62], [.5, 44], [1, 36]]), layer(pink, [[.45, 66], [.6, 60], [.92, 52]], a=.48, b=.92, cap="r", ol=5),
                                                    *[layer("#fff", [[0, 66]], a=.54 + i * .09, b=.57 + i * .09, sh=0, ol=0, cap="f", al=.85) for i in range(3)], layer(dp, [[.92, 40], [1, 38]], a=.92, b=1, cap="f", sh=0, ol=3)]}
    c["legs"]["layers"][1] = layer(pink, [[0, 70], [1, 56]], a=.46, b=.94, cap="r", ol=5)
    c["arms"] = {"ol": 5, "round": 30, "layers": [layer(skin, [[0, 32], [1, 24]]), layer(pink, [[0, 58], [.6, 50], [1, 50]], a=0, b=.78, cap="e"), layer(teal, [[0, 54]], a=.2, b=.3, off=0, sh=0, ol=0, cap="f"), layer(teal, [[0, 54]], a=.45, b=.55, sh=0, ol=0, cap="f"),
                                                  layer(dp, [[.8, 46], [.85, 48]], a=.74, b=.84, cap="f", sh=0, ol=4)]}
    c["hand"] = {"scale": 1.0, "glove": teal, "fingerless": True, "skin": skin}
    c["shoe"] = {"type": "hightop", "a": "#fff", "b": pink, "sole": "#f2f2f2", "scale": 1.05}
    back = []
    front = [path([(-1.06, .1), (-1.1, -.55), (-.85, -1.05), (-.4, -1.3), (.1, -1.38), (.6, -1.28), (1.0, -1.0), (1.12, -.55), (1.06, .1), (.9, -.3), (.62, -.54), (.3, -.64), (-.1, -.6), (-.5, -.52), (-.8, -.35), (-.94, -.05)], f=hair, w=.055, par=.55),
             line([(-.7, -.95), (-.2, -1.2)], hair2, .07, par=.55), line([(.1, -1.25), (.6, -1.1)], hair2, .06, par=.55),
             path([(-1.08, -.5), (1.08, -.5), (1.08, -.34), (-1.08, -.34)], f=teal, w=.05, sm=.2, par=.55), line([(-.8, -.42), (.8, -.42)], "#fff", .04, par=.55, a=.8),
             # neon wayfarers
             path([(-.98, -.2), (-.12, -.22), (-.14, .26), (-.4, .38), (-.7, .36), (-.9, .2)], f=[0, -.2, 0, .4, "#ff6bd2", "#7a1fa6"], w=.07, s="#fff", par=1.0, sm=.3),
             path([(.98, -.2), (.12, -.22), (.14, .26), (.4, .38), (.7, .36), (.9, .2)], f=[0, -.2, 0, .4, "#ff6bd2", "#7a1fa6"], w=.07, s="#fff", par=1.0, sm=.3),
             line([(-.14, -.1), (.14, -.1)], "#fff", .07, par=1.0), line([(-.78, -.1), (-.42, -.14)], "rgba(255,255,255,.7)", .04, par=1.0), line([(.42, -.14), (.78, -.1)], "rgba(255,255,255,.7)", .04, par=1.0),
             *mir(lambda k: ell((k * 1.0, .62), (.18, .24), f=None, w=.06, s=teal, par=.2))]
    # high side ponytail with scrunchie
    c["strands"] = [{"pts": [(.78, -.86), (1.2, -1.0), (1.55, -.7), (1.6, -.2), (1.42, .35), (1.2, .8)], "w": [.55, .12], "f": hair, "z": "back", "stiff": 4, "damp": .95, "par": 0, "ol": .055, "sh": 1},
                    {"pts": [(.78, -.86), (1.24, -1.12), (1.62, -.82), (1.7, -.3), (1.55, .3), (1.4, .75)], "w": [.3, .08], "f": hair2, "z": "back", "stiff": 4, "damp": .95, "par": 0, "ol": .04, "sh": 0}]
    front += [ell((.84, -.9), (.2, .2), f=teal, w=.05, par=.2), ell((.84, -.9), (.08, .08), f="#ffe14a", w=.02, par=.2)]
    c["head"] = {"back": back, "front": front, "face": {"noEyes": True, "noBrows": True, "mouth": {"lip": "#ff2f80", "w": .3, "y": .58, "inner": "#6a0f35"}, "cheek": "#ff7ab0", "cheekA": .35}}
    return c

def reggae():
    skin = "#6e4527"; INK = "#1f1108"; green = "#448E4E"; dg = "#2b6a36"; yel = "#F9D252"; red = "#D7352E"; hair = "#150d08"
    c = base("reggae", "Reggae", skin, ink=INK); c["heightRef"] = 1160; c["hairCol"] = hair
    c["motion"] = {"gxBody": 1.5, "gyBody": 1.25, "gxArm": 1.5, "gyArm": 1.05, "gxLeg": 1.4, "gyLeg": 1.1, "arm": 1.02, "leg": 1.02, "lean": 1.45}
    c["skirts"] = [{"t": .04, "n": 7, "len": 78, "fan": .35, "f": [dg, green], "ol": 5, "folds": False, "z": "front", "swing": .001, "bob": .0006, "sway": 1.0, "follow": .6, "legPush": .3}]
    c["torso"] = {"profile": [[-.14, 66], [0, 66], [.3, 70], [.6, 74], [.9, 74], [1.0, 70]], "f": [0, 0, 0, 1, dg, green], "ol": 5, "shapes": [
        path([(-1.3, .5), (1.3, .5), (1.3, .62), (-1.3, .62)], f=red, w=0, sm=0, d=1), path([(-1.3, .62), (1.3, .62), (1.3, .74), (-1.3, .74)], f=yel, w=0, sm=0, d=1), path([(-1.3, .74), (1.3, .74), (1.3, .86), (-1.3, .86)], f="#2b8a3e", w=0, sm=0, d=1),
        ell((0, .42), (.14, .07), f=yel, w=3, s=INK, d=1), spark(0, .42, .09, red, d=1),
        path([(-1.3, -.2), (1.3, -.2), (1.3, .02), (-1.3, .02)], f=dg, w=4, sm=0),
        path([(-.46, 1.3), (0, .92), (.46, 1.3)], f=skin, w=3.5, sm=.2, d=1),
        line([(-.4, .96), (-.3, .8), (-.14, .7), (0, .68), (.14, .7), (.3, .8), (.4, .96)], "#e8c07a", 4.5, z="over", d=1),
        *[ell((x, y), (.03, .02), f=c_, w=1.2, z="over", d=1) for x, y, c_ in [(-.3, .8, red), (-.14, .7, yel), (0, .68, green), (.14, .7, red), (.3, .8, yel)]],
    ]}
    c["legs"] = {"ol": 5, "round": 40, "layers": [layer(yel, [[0, 86], [.5, 78], [1, 80]]), layer(green, [[0, 12]], a=.0, b=.98, off=-26, sh=0, ol=0, cap="f"), layer(red, [[0, 12]], a=0, b=.98, off=26, sh=0, ol=0, cap="f"),
                                                    layer("#e0ba3a", [[.88, 82], [1, 82]], a=.88, b=1, cap="f", sh=0, ol=4)]}
    c["arms"] = {"ol": 5, "round": 30, "layers": [layer(skin, [[0, 34], [1, 26]]), layer(green, [[0, 62], [.5, 52]], a=0, b=.4, cap="e"), layer(dg, [[0, 60], [1, 50]], a=.37, b=.41, cap="f", sh=0, ol=3.5),
                                                  layer(red, [[.9, 34]], a=.9, b=.93, cap="f", sh=0, ol=3), layer(yel, [[.93, 34]], a=.93, b=.96, cap="f", sh=0, ol=3), layer(green, [[.96, 34]], a=.96, b=.99, cap="f", sh=0, ol=3)]}
    c["hand"] = {"scale": 1.02}
    c["shoe"] = {"type": "sandal", "a": red, "b": yel, "sole": "#7a4a2a", "scale": 1.12}
    # rasta tam over dreadlocks
    tam = [path([(-1.26, -.45), (-1.3, -.95), (-1.0, -1.45), (-.4, -1.7), (.4, -1.7), (1.0, -1.45), (1.3, -.95), (1.26, -.45), (1.1, -.36), (.6, -.5), (0, -.54), (-.6, -.5), (-1.1, -.36)], f=[0, -1.6, 0, -.4, green, "#2a7a3a"], w=.06, par=.4),
           path([(-1.28, -.7), (-1.22, -.55), (1.22, -.55), (1.28, -.7), (1.2, -.95), (-1.2, -.95)], f=yel, w=0, sm=0, par=.4),
           path([(-1.2, -.95), (1.2, -.95), (1.14, -1.15), (-1.14, -1.15)], f=red, w=0, sm=0, par=.4),
           path([(-1.26, -.45), (-1.3, -.95), (-1.0, -1.45), (-.4, -1.7), (.4, -1.7), (1.0, -1.45), (1.3, -.95), (1.26, -.45)], None, .06, par=.4, c=False),
           path([(-1.1, -.36), (-.6, -.5), (0, -.54), (.6, -.5), (1.1, -.36)], None, .06, c=False, par=.4),
           ell((0, -1.7), (.14, .09), f=yel, w=.04, par=.4)]
    sleep = [path([(-.7, -.3)], None, 0)]
    front = tam + [path([(-.4, .62), (-.2, .56), (0, .58), (.2, .56), (.4, .62), (.3, .98), (0, 1.1), (-.3, .98)], f=hair, w=.04, par=1.0, a=.95),    # goatee
                   path([(-.4, .46), (-.18, .38), (0, .42), (.18, .38), (.4, .46), (.2, .5), (0, .46), (-.2, .5)], f=hair, w=.03, par=1.0)]
    strands = dreads(11, hair, root_y=-.5, spread=1.15, length=2.0, z="back", rings=5, tip=None, w=(.17, .14))
    strands += dreads(4, hair, root_y=-.35, spread=1.12, length=1.8, z="front", rings=5, w=(.17, .14))
    # keep front locks on the outside only
    strands = [s for s in strands]
    for i, s in enumerate(strands[11:]):
        side = -1 if i < 2 else 1; s["pts"] = [(side * (1.05 + .08 * (i % 2)), -.3), (side * (1.2 + .05 * (i % 2)), .3), (side * (1.28), 1.0), (side * (1.2), 1.7)]
    c["strands"] = strands
    c["head"] = {"back": [], "front": front, "face": {"eye": {"dx": .4, "y": 0, "rx": .16, "ry": .18, "iris": "#2b1710", "cover": .3, "lidCol": "#6e4527"}, "brow": {"col": hair, "y": -.32, "w": .07, "arch": .04}, "mouth": {"w": .3, "lip": "#4a2418", "y": .54, "inner": "#4a0f1a"}, "cheek": "#a0573a", "cheekA": .25}}
    return c
