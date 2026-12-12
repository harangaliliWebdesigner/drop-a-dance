"""Helpers to author vector characters (output: assets/characters/<id>/character.json, type "vector")."""
import json, math, os
ROOT = os.path.join(os.path.dirname(__file__), "..", "..", "assets", "characters")

def path(p, f=None, w=0.05, s=None, c=True, sm=None, a=None, par=None, z=None, lag=None, d=None, pit=None, clip=None):
    o = {"k": "path", "p": [[round(x, 3), round(y, 3)] for x, y in p]}
    if f is not None: o["f"] = f
    if w: o["w"] = w
    if s: o["s"] = s
    if c is False: o["c"] = False
    if sm is not None: o["sm"] = sm
    if a is not None: o["a"] = a
    if par is not None: o["par"] = par
    if z: o["z"] = z
    if lag: o["lag"] = lag
    if d is not None: o["d"] = d
    if pit is not None: o["pit"] = pit
    if clip is not None: o["clip"] = clip
    return o

def ell(c, r, f=None, w=0.05, s=None, rot=0, a=None, par=None, z=None, lag=None, d=None, pit=None, clip=None):
    o = {"k": "ell", "c": [round(c[0], 3), round(c[1], 3)], "r": [round(r[0], 3), round(r[1], 3)]}
    if f is not None: o["f"] = f
    if w: o["w"] = w
    if s: o["s"] = s
    if rot: o["rot"] = rot
    if a is not None: o["a"] = a
    if par is not None: o["par"] = par
    if z: o["z"] = z
    if lag: o["lag"] = lag
    if d is not None: o["d"] = d
    if pit is not None: o["pit"] = pit
    if clip is not None: o["clip"] = clip
    return o

def line(p, s, w, sm=None, **k):  # open stroked path
    return path(p, f=None, w=w, s=s, c=False, sm=sm, **k)

def mirror(shape_fn):  # build a symmetric pair
    return [shape_fn(1), shape_fn(-1)]

def poly_x(pts, k):  # mirror x of list of points
    return [(x * k, y) for x, y in pts]

def layer(f, w, a=0, b=1, ol=None, cap="r", off=0, sh=None, al=None, ink=None, shA=None):
    o = {"f": f, "w": w, "a": a, "b": b, "cap": cap}
    if ol is not None: o["ol"] = ol
    if off: o["off"] = off
    if sh is not None: o["sh"] = sh
    if al is not None: o["al"] = al
    if ink: o["ink"] = ink
    if shA is not None: o["shA"] = shA
    return o

def base(id, name, skin, **kw):
    c = {
        "type": "vector", "id": id, "name": name, "canvas": {"width": 1000, "height": 1400},
        "centerX": 500, "groundY": 1300, "heightRef": 1050, "skin": skin, "ink": "#241633",
        "rest": {"hip": [500, 850], "torso": 300, "headR": 108, "neck": 132, "neckW": 44, "arm": [165, 150], "leg": [225, 225], "armRoot": .92, "legRoot": .5, "armT": .93, "legT": .03},
        "motion": {},
    }
    c.update(kw); return c

SHOE_DEPTH = {"pointe": 90, "platform": 74, "boot": 66, "hightop": 58, "sandal": 46, "sneaker": 56}
def finalize(cfg, top_r):
    """Set the hip height so the soles stand on groundY at the rest pose, and heightRef from the top of the hair/hat."""
    r = cfg["rest"]; m = cfg.get("motion", {}); sh = cfg.get("shoe", {})
    depth = SHOE_DEPTH.get(sh.get("type", "sneaker"), 56) * sh.get("scale", 1)
    leg = (r["leg"][0] + r["leg"][1]) * m.get("leg", 1.0) * m.get("gyLeg", 1.05)
    hip_y = cfg["groundY"] - depth - leg
    r["hip"] = [500, round(hip_y)]
    head_c = hip_y - r["torso"] - r["neck"]
    cfg["heightRef"] = round(cfg["groundY"] - (head_c - top_r * r["headR"]))
    return cfg

def write(id, cfg):
    d = os.path.join(ROOT, id); os.makedirs(d, exist_ok=True)
    with open(os.path.join(d, "character.json"), "w") as f: json.dump(cfg, f, separators=(",", ":"))
    return os.path.join(d, "character.json")

# --- frequently reused pieces ---------------------------------------------------
def spark(x, y, r, f="#fff", a=1, **k):  # 4-point sparkle in head/torso coords
    p = [(x, y - r), (x + r * .22, y - r * .22), (x + r, y), (x + r * .22, y + r * .22), (x, y + r), (x - r * .22, y + r * .22), (x - r, y), (x - r * .22, y - r * .22)]
    return path(p, f=f, w=0, a=a, sm=0, **k)

def hl(c): return c  # placeholder
