// Sprite-rig renderer: draws a character exported from the Figma template (character.svg + character.json).
// Each named layer is a part; limbs are placed with forward kinematics from the pose, so the artist's proportions are kept.
import { IDX } from "./pose.js";
import { loadPuppet, drawPuppet } from "./puppet.js";
import { loadVector, drawVector } from "./vector.js";
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("image failed: " + src.slice(0, 60))); i.src = src; });
export async function loadRig(base) {
  const cfg = await (await fetch(base + "character.json")).json();
  if (cfg.type === "puppet") return loadPuppet(base, cfg);
  if (cfg.type === "vector") return loadVector(base, cfg);
  if (cfg.type === "raster") { // art cut from an illustration: one PNG per body part
    const parts = {}; await Promise.all(Object.entries(cfg.parts).map(async ([id, p]) => { parts[id] = { c: await loadImg(base + p.file), ox: p.x, oy: p.y }; })); return { cfg, parts };
  }
  const txt = await (await fetch(base + cfg.file)).text();
  const doc = new DOMParser().parseFromString(txt, "image/svg+xml"), ser = new XMLSerializer();
  const defs = doc.querySelector("defs"), defStr = defs ? ser.serializeToString(defs) : "", parts = {}, { width: W, height: H } = cfg.canvas;
  for (const id of cfg.zOrder) {
    const g = doc.querySelector(`[id="${id}"]`); if (!g || !g.children.length) continue;
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defStr}${ser.serializeToString(g)}</svg>`;
    const img = await loadImg("data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
    for (let y = 0; y < H; y++) for (let xx = 0; xx < W; xx++) if (d[(y * W + xx) * 4 + 3] > 8) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (y < y0) y0 = y; if (y > y1) y1 = y; }
    if (x1 < 0) continue;
    const c2 = document.createElement("canvas"); c2.width = x1 - x0 + 1; c2.height = y1 - y0 + 1; c2.getContext("2d").drawImage(cv, -x0, -y0);
    parts[id] = { c: c2, ox: x0, oy: y0 };
  }
  return { cfg, parts };
}
export function normOf(frames, aspect) { // average hip position and torso length of a recorded dance
  let hx = 0, hy = 0, tl = 0;
  for (const f of frames) { const m = metrics(f, aspect); hx += m.hip.x; hy += m.hip.y; tl += m.torso; }
  const n = frames.length; return { ref: { x: hx / n, y: hy / n }, torso: tl / n };
}
function metrics(f, aspect) { // f: packed Float32Array
  const g = i => { const j = IDX.indexOf(i); return { x: (1 - f[j * 2]) * aspect, y: f[j * 2 + 1] }; };
  const h = { x: (g(23).x + g(24).x) / 2, y: (g(23).y + g(24).y) / 2 }, s = { x: (g(11).x + g(12).x) / 2, y: (g(11).y + g(12).y) / 2 };
  return { hip: h, torso: Math.hypot(s.x - h.x, s.y - h.y) || .26 };
}
export function liveNorm(st, L, aspect) { // running estimate for live preview
  const U = i => ({ x: (1 - L[i].x) * aspect, y: L[i].y }), h = { x: (U(23).x + U(24).x) / 2, y: (U(23).y + U(24).y) / 2 }, s = { x: (U(11).x + U(12).x) / 2, y: (U(11).y + U(12).y) / 2 };
  const tl = Math.hypot(s.x - h.x, s.y - h.y) || .26;
  if (!st.ref) { st.ref = h; st.torso = tl; } else { st.ref.x += (h.x - st.ref.x) * .02; st.ref.y += (h.y - st.ref.y) * .02; st.torso += (tl - st.torso) * .05; }
  return st;
}
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
const dirOf = v => { const l = Math.hypot(v.x, v.y) || 1; return { x: v.x / l, y: v.y / l }; }, ang = v => Math.atan2(v.y, v.x);
// Draws in the character's own pixel space (canvas 1000x1400). The caller positions/scales the context.
const sstep = (v, a, b) => { const x = cl((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }, len = a => Math.hypot(a.x, a.y), lerp2 = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
// Solves the pose into per-part transforms (pure function, no drawing): part -> {pivot, pos, rot}.
// Limb directions that are foreshortened (pointing at the camera, so the 2D segment is short and its angle is noise) fall back to the parent direction.
export function solvePose(cfg, L, aspect, norm) {
  const P = cfg.pivots, R = k => ({ x: P[k][0], y: P[k][1] });
  const U = i => ({ x: (1 - L[i].x) * aspect, y: L[i].y });
  const hipM = mul(add(U(23), U(24)), .5), shM = mul(add(U(11), U(12)), .5);
  const restTorso = Math.hypot(R("shoulder-mid").x - R("hip-mid").x, R("shoulder-mid").y - R("hip-mid").y), Z = restTorso / (norm.torso || .26);
  const off = { x: cl((hipM.x - norm.ref.x) * Z, -.7 * restTorso, .7 * restTorso), y: cl((hipM.y - norm.ref.y) * Z, -.6 * restTorso, .15 * restTorso) };
  const Hp = add(R("hip-mid"), off), vT = sub(shM, hipM);
  const thT = cl(Math.atan2(vT.x, -vT.y), -.7, .7), thH = cl(Math.atan2(U(24).y - U(23).y, U(24).x - U(23).x), -.5, .5);
  const at = (k, th) => add(Hp, rot(sub(R(k), R("hip-mid")), th));
  const T = {};
  T["torso"] = { pivot: "hip-mid", pos: Hp, rot: thT };
  const neck = at("neck", thT), tilt = cl(Math.atan2(U(8).y - U(7).y, U(8).x - U(7).x), -.6, .6), hr = thT + tilt * .8;
  for (const k of ["head", "hair-back", "accessory-back", "accessory-front"]) T[k] = { pivot: "neck", pos: neck, rot: hr };
  const down = rot({ x: 0, y: 1 }, thT), nt = norm.torso || .26, gate = (d, l, exp, fb) => dirOf(lerp2(fb, d, sstep(l / exp, .25, .6)));
  const limb = (s, a, b, c, p0, p1, p2, start, names, footK, eU, eL) => {
    const v1 = sub(U(b), U(a)), v2 = sub(U(c), U(b)), d1 = gate(dirOf(v1), len(v1), eU * nt, down), d2 = gate(dirOf(v2), len(v2), eL * nt, d1), r1 = sub(R(p1), R(p0)), r2 = sub(R(p2), R(p1));
    const q1 = add(start, mul(d1, Math.hypot(r1.x, r1.y))), q2 = add(q1, mul(d2, Math.hypot(r2.x, r2.y))), a1 = ang(d1) - ang(r1), a2 = ang(d2) - ang(r2);
    T[names[0]] = { pivot: p0, pos: start, rot: a1 }; T[names[1]] = { pivot: p1, pos: q1, rot: a2 }; T[names[2]] = { pivot: p2, pos: q2, rot: a2 * footK };
  };
  limb("L", 11, 13, 15, "shoulder-L", "elbow-L", "wrist-L", at("shoulder-L", thT), ["upper-arm-L", "forearm-L", "hand-L"], 1, .6, .55);
  limb("R", 12, 14, 16, "shoulder-R", "elbow-R", "wrist-R", at("shoulder-R", thT), ["upper-arm-R", "forearm-R", "hand-R"], 1, .6, .55);
  limb("L", 23, 25, 27, "hip-L", "knee-L", "ankle-L", at("hip-L", thH), ["upper-leg-L", "lower-leg-L", "foot-L"], .35, .85, .8);
  limb("R", 24, 26, 28, "hip-R", "knee-R", "ankle-R", at("hip-R", thH), ["upper-leg-R", "lower-leg-R", "foot-R"], .35, .85, .8);
  return T;
}
export function drawRig(ctx, rig, L, aspect, norm, t = 0) {
  if (rig.vector) return drawVector(ctx, rig, L, aspect, norm, t);
  if (rig.puppet) return drawPuppet(ctx, rig, L, aspect, norm, t);
  const { cfg, parts } = rig, T = solvePose(cfg, L, aspect, norm);
  for (const id of cfg.zOrder) {
    const p = parts[id], t = T[id]; if (!p || !t) continue; const pv = cfg.pivots[t.pivot];
    ctx.save(); ctx.translate(t.pos.x, t.pos.y); ctx.rotate(t.rot); ctx.translate(-pv[0], -pv[1]); ctx.drawImage(p.c, p.ox, p.oy); ctx.restore();
  }
}
