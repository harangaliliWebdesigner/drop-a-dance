import sys, math
from lib import *

# ----------------------------------------------------------------------------------------------------------------
def ballerina():
    skin = "#F7D5C0"; INK = "#3a1f3d"; pink = "#F27BA6"; lp = "#F9C3D6"; dp = "#D95488"; hair = "#6a3a33"; hair2 = "#8a5445"
    c = base("ballerina", "Classical Ballerina", skin, ink=INK)
    c["hairCol"] = hair; c["rest"]["leg"] = [196, 196]; c["rest"]["arm"] = [158, 146]
    c["motion"] = {"gxBody": 1.5, "gyBody": 1.3, "gxArm": 1.5, "gyArm": 1.05, "gxLeg": 1.45, "gyLeg": 1.1, "arm": 1.0, "leg": 1.05, "lean": 1.35}
    c["torso"] = {"profile": [[-.14, 58], [0, 54], [.3, 47], [.58, 55], [.85, 68], [1.0, 70]], "f": [0, 0, 0, 1, dp, pink], "ol": 5,
        "shapes": [
            # diagonal sheen + seam lines on the bodice (follow the spine)
            path([(-1.1, .1), (-.2, .1), (-.1, .7), (-1.1, .7)], f="rgba(255,255,255,.14)", w=0, sm=0),
            line([(0, -.2), (0, .72)], dp, 3, sm=0, d=1),
            line([(-.5, .05), (-.25, .7)], dp, 2.5, sm=0, d=1), line([(.5, .05), (.25, .7)], dp, 2.5, sm=0, d=1),
            path([(-1.2, -.2), (1.2, -.2), (1.2, .08), (-1.2, .08)], f=dp, w=4, sm=0),  # waist band
            # skin chest with a sweetheart neckline
            path([(-1.3, .66), (-.62, .8), (-.28, .7), (0, .6), (.28, .7), (.62, .8), (1.3, .66), (1.3, 1.3), (-1.3, 1.3)], f=skin, w=4.5, sm=.55, d=1),
            path([(-.78, .76), (-.62, .62)], None, 0), 
        ]}
    c["torso"]["shapes"] += [ell((x * .52, .43), (.1, .035), f="#fff", w=0, a=.7, d=1) for x in (-1, 1)]
    c["torso"]["shapes"] += [spark(x, y, .055, "#fff") for x, y in [(-.5, .3), (.45, .22), (-.15, .5), (.2, .46), (0, .12)]]
    c["torso"]["shapes"] += [line([(-.56, .74), (-.62, 1.05)], lp, 7, z="over", d=1, sm=0), line([(.56, .74), (.62, 1.05)], lp, 7, z="over", d=1, sm=0)]
    # necklace + bow at the waist (over)
    c["torso"]["shapes"] += [line([(-.4, .98), (-.15, .86), (0, .82), (.15, .86), (.4, .98)], "#fff", 3.5, d=1, z="over"),
                             ell((0, .83), (.07, .05), f="#fff", w=1.5, z="over", d=1)]
    # TUTU: three tulle layers (back/mid/front) sit like a plate around the hips
    prof = [1.42, 1.3, 1.14, .92, .7, .56, .5, .56, .7, .92, 1.14, 1.3, 1.42]
    def sk(f, ln, fan, ph, z, ol=5, folds=True, **k):
        d = {"t": .02, "n": 13, "len": ln, "fan": fan, "petals": 1, "pet": 16, "f": f, "ol": ol, "ph": ph, "lenMul": prof, "folds": folds, "swing": .0012, "bob": .0008, "legPush": 1, "z": z, "follow": .5}
        d.update(k); return d
    c["skirts"] = [sk([dp, pink], 190, 1.4, 0, "back", sway=1.25), sk([pink, "#f593b5"], 176, 1.37, 1.0, "back", sway=1.1), sk([lp, "#f6a1c0"], 160, 1.33, 2.0, "back", sway=1.0), sk(["#ffe3ee", lp], 140, 1.28, 3.0, "front", sway=.85, foldCol="rgba(242,123,166,.28)")]
    c["skirts"][3]["t"] = .05
    c["legs"] = {"ol": 5, "round": 34, "layers": [layer("#fbd6dd", [[0, 62], [.5, 44], [1, 30]], sh=1, cap="r"), layer("#f6bccb", [[.88, 31], [1, 30]], a=.88, b=1, sh=0, ol=0)]}
    c["arms"] = {"ol": 4.5, "round": 26, "layers": [layer(skin, [[0, 40], [.5, 32], [1, 25]]), layer("#fff", [[0, 21], [1, 21]], a=.9, b=.96, cap="f", sh=0, ol=3)]}
    c["hand"] = {"scale": .95}
    c["shoe"] = {"type": "pointe", "a": "#f8b4c8", "b": "#e98aa9", "rib": "#f27ba6"}
    # head
    eye = {"dx": .4, "y": -.04, "rx": .17, "ry": .21, "iris": "#6b4a3a", "lash": True}
    hairshape = [(-1.0, .1), (-1.04, -.45), (-.8, -.9), (-.4, -1.1), (0, -1.14), (.4, -1.1), (.8, -.9), (1.04, -.45), (1.0, .1), (.88, -.3), (.62, -.58), (.3, -.7), (.05, -.62), (-.3, -.7), (-.62, -.58), (-.88, -.3)]
    front = [path(hairshape, f=hair, w=.05, sm=.5, par=.5),
             path([(-.9, -.55), (-.5, -.95), (0, -1.02)], None, 0),
             line([(-.7, -.7), (-.3, -.92)], hair2, .06, par=.5), line([(.1, -.98), (.55, -.85)], hair2, .06, par=.5), line([(.3, -.72), (.75, -.5)], hair2, .05, par=.5),
             # tiara
             path([(-.5, -1.02), (-.42, -1.3), (-.28, -1.12), (-.14, -1.42), (0, -1.15), (.14, -1.42), (.28, -1.12), (.42, -1.3), (.5, -1.02), (0, -.9)], f="#ffe08a", w=.045, sm=0, par=.55),
             ell((0, -1.2), (.05, .06), f="#ff6fa6", w=.025, par=.55), ell((-.28, -1.12), (.035, .04), f="#7fd7ff", w=.02, par=.55), ell((.28, -1.12), (.035, .04), f="#7fd7ff", w=.02, par=.55),
             # pearl earrings
             ell((-1.0, .3), (.07, .07), f="#fff", w=.03, par=.15), ell((1.0, .3), (.07, .07), f="#fff", w=.03, par=.15)]
    back = [ell((0, -1.22), (.46, .4), f=hair, w=.05, par=-.2, lag=.9), line([(-.3, -1.3), (0, -1.45), (.3, -1.3)], hair2, .05, par=-.2, lag=.9), line([(-.36, -1.15), (.2, -1.4)], hair2, .04, par=-.2, lag=.9),
            # bun hairnet
            ell((0, -1.22), (.47, .41), f=None, w=.02, s="rgba(255,255,255,.7)", par=-.2, lag=.9)]
    c["head"] = {"back": back, "front": front, "face": {"eye": eye, "cheek": "#ff8fb0", "brow": {"col": hair, "y": -.36, "arch": .07}, "mouth": {"lip": "#e0507a", "w": .26, "inner": "#6a1636"}}}
    c["strands"] = [  # a few loose wisps by the ears
        {"pts": [(-.94, -.2), (-1.0, .2), (-1.0, .55), (-.92, .9)], "w": [.1, .02], "f": hair, "z": "front", "stiff": 7, "damp": .93, "par": .3, "ol": .04},
        {"pts": [(.94, -.2), (1.0, .2), (1.0, .55), (.92, .9)], "w": [.1, .02], "f": hair, "z": "front", "stiff": 7, "damp": .93, "par": .3, "ol": .04}]
    return c

from more1 import *
from more2 import *
TOP = {"ballerina": 1.62, "disco": 1.94, "hiphop": 1.5, "clubber": 1.52, "grunge": 1.3, "glamrock": 1.55, "pop80": 1.45, "reggae": 1.75}
CH = {"ballerina": ballerina, "disco": disco, "hiphop": hiphop, "clubber": clubber, "grunge": grunge, "glamrock": glamrock, "pop80": pop80, "reggae": reggae}
if __name__ == "__main__":
    for k in (sys.argv[1:] or CH):
        print(write(k, finalize(CH[k](), TOP[k])))
