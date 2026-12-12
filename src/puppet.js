// Puppet renderer (character.json "type":"puppet", version 3).
// Compared with the older 14-sprite rig it adds: bendy limbs (drawn as thin slices along a smooth bent path, so there is no hard elbow/knee seam),
// a swappable face (6 expressions + sunglasses) that slides across the head when it turns, hand sprites per gesture, a ponytail driven by a spring,
// and a cylinder-style warp of the torso so the jacket "turns" when the body rotates.
// Extra tracking channels arrive in the pose as synthetic landmarks 100..104 (see pose.js AUX):
//   100 {x: head yaw -1..1 (+ = looks to the viewer's right), y: head pitch -1..1 (+ = down)}
//   101 {x: body turn -1..1 (+ = chest faces the viewer's right), y: ponytail angle (rad)}
//   102 {x: gesture id left hand, y: gesture id right hand}  (-1 = unknown, 0 = relaxed, see cfg.gestureNames)
//   103 {x: mouth open 0..1 (-1 = unknown), y: smile 0..1}
//   104 {x: left eye closed 0..1, y: right eye closed 0..1}
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("image failed: " + src.slice(-60))); i.src = src; });
export async function loadPuppet(base, cfg) {
  const img = {}; await Promise.all(Object.entries(cfg.images).map(async ([n]) => { img[n] = await loadImg(base + n + ".png"); }));
  return { cfg, puppet: true, img };
}
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), sstep = (v, a, b) => { const x = cl((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), mul = (a, k) => ({ x: a.x * k, y: a.y * k });
const len = a => Math.hypot(a.x, a.y), dirOf = v => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l }; }, ang = v => Math.atan2(v.y, v.x);
const rot = (v, a) => ({ x: v.x * Math.cos(a) - v.y * Math.sin(a), y: v.x * Math.sin(a) + v.y * Math.cos(a) });
const lerp2 = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const V = a => ({ x: a[0], y: a[1] });

// ---- face / gesture choice -------------------------------------------------------------------------------------------------------
const hash = n => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };
export function pickFace(cfg, aux, ctxInfo, t) {
  const { yaw, jaw, smile, blinkL, blinkR } = aux; let id = "happy";
  if (jaw >= 0) { // real face data
    if (Math.abs(blinkL - blinkR) > .45 && Math.max(blinkL, blinkR) > .55) id = "wink";
    else if (cfg.head.faces.blink && Math.min(blinkL, blinkR) > .6 && jaw < .3) id = "blink";
    else if (jaw > .5) id = "excited"; else if (jaw > .22 && smile > .35) id = "laugh"; else if (smile > .55) id = "laugh";
    if (Math.abs(yaw) > .5 && jaw < .5 && id === "happy") id = yaw > 0 ? "right" : "left";
  } else { // no face model: stay alive from the pose
    const k = Math.floor(t / 1.7), r = hash(k);
    if (ctxInfo.handsUp) id = "excited"; else if (ctxInfo.armsOut || ctxInfo.hand) id = r < .4 ? "laugh" : r < .55 ? "wink" : "happy"; else id = r < .12 ? "laugh" : "happy";
    if (Math.abs(yaw) > .5) id = yaw > 0 ? "right" : "left";
  }
  return cfg.head.faces[id] ? id : (cfg.head.faces.happy ? "happy" : Object.keys(cfg.head.faces)[0]);
}

// ---- pose solving ------------------------------------------------------------------------------------------------------------------
export function auxOf(L) {
  const g = i => L[i] || null, a0 = g(100) || { x: 0, y: 0 }, a1 = g(101) || { x: 0, y: 0 }, a2 = g(102) || { x: -1, y: -1 }, a3 = g(103) || { x: -1, y: 0 }, a4 = g(104) || { x: 0, y: 0 };
  return { yaw: a0.x, pitch: a0.y, turn: a1.x, pony: a1.y, gL: Math.round(a2.x), gR: Math.round(a2.y), jaw: a3.x, smile: a3.y, blinkL: a4.x, blinkR: a4.y };
}
export function solvePuppet(cfg, L, aspect, norm, aux, dyn = null, t = 0) {
  const U = i => ({ x: (1 - L[i].x) * aspect, y: L[i].y }), HM = V(cfg.hipMid);
  const hipM = mul(add(U(23), U(24)), .5), shM = mul(add(U(11), U(12)), .5), nt = norm.torso || .26;
  const shRestMid = mul(add(V(cfg.shoulders.L), V(cfg.shoulders.R)), .5), restTorso = len(sub(HM, shRestMid)), Z = restTorso / nt;
  const F = cfg.flex && !(typeof location !== "undefined" && /[?&]flex=0/.test(location.search)) ? cfg.flex : null; // "flex" = stretchy limbs, bending spine, exaggeration, springs
  const mv = F ? F.move : 1, off = { x: cl((hipM.x - norm.ref.x) * Z * mv, -.7 * mv * restTorso, .7 * mv * restTorso), y: cl((hipM.y - norm.ref.y) * Z * mv, -.6 * mv * restTorso, .15 * mv * restTorso) };
  const Hp = add(HM, off), vT = sub(shM, hipM), tl = F ? .95 : .7, thT = cl(Math.atan2(vT.x, -vT.y) * (F ? F.lean : 1), -tl, tl), thH = cl(Math.atan2(U(24).y - U(23).y, U(24).x - U(23).x), -.5, .5);
  const phi = cl(aux.turn, -1, 1) * .78, cs = Math.cos(phi), sn = Math.sin(phi);
  const at = (p, th, sx = cs) => add(Hp, rot({ x: (p.x - HM.x) * sx, y: p.y - HM.y }, th));
  const S = { Hp, thT, thH, phi, cs, sn, Z, off };
  // secondary motion: skirt swings like a pendulum behind the hip's sideways speed, head overshoots its tilt (damped springs kept in `dyn`)
  let sk = 0, headT = 0; const tilt = cl(Math.atan2(U(8).y - U(7).y, U(8).x - U(7).x), -.6, .6); headT = thT + tilt * .8 * (F ? F.headAmp : 1);
  const smk = (key, v) => { if (!dyn || !F) return v; const o = dyn.k || (dyn.k = {}), dt = dyn.dt || .033; o[key] = o[key] == null ? v : o[key] + (v - o[key]) * (1 - Math.exp(-dt / .06)); return o[key]; };
  if (F && dyn) {
    const dt = t - (dyn.t == null ? -9 : dyn.t); dyn.dt = dt > 0 && dt < .25 ? dt : (dyn.dt || .033);
    if (dyn.t == null || dt < 0 || dt >= .25) { dyn.a = 0; dyn.v = 0; dyn.px = off.x; dyn.h = headT; dyn.hv = 0; dyn.k = {}; }
    else if (dt > 0) {
      const vx = (off.x - dyn.px) / dt, tg = -cl(vx * F.skirtGain, -.5, .5), n = Math.max(1, Math.ceil(dt / (1 / 120))), hh = dt / n;
      for (let i = 0; i < n; i++) { dyn.v += (-110 * (dyn.a - tg) - 2 * .32 * 10.5 * dyn.v) * hh; dyn.a += dyn.v * hh; dyn.hv += (-250 * (dyn.h - headT) - 2 * .42 * 15.8 * dyn.hv) * hh; dyn.h += dyn.hv * hh; }
      dyn.a = cl(dyn.a, -.55, .55);
    }
    if (dt > 0 || dyn.t == null) { dyn.px = off.x; dyn.t = t; } sk = dyn.a; headT = dyn.h;
  }
  if (F) { // bending spine: the body image is drawn in thin strips, each rotated by the angle of the spine at that height (hips -> shoulders), the skirt swings below the waist
    const hy = HM.y, shy = shRestMid.y, y0 = cfg.body.pos[1], y1 = y0 + cfg.images.body[1], step = 4, n = Math.ceil((y1 - y0) / step) + 1, thLow = cl(thH - .3 * thT, -.6, .6);
    const angAt = y => y >= hy ? thLow + sk * sstep((y - hy) / Math.max(1, y1 - hy), 0, 1) : (() => { const q = cl((hy - y) / (hy - shy), 0, 1); return thLow + (thT - thLow) * sstep(q, 0, 1); })();
    const pts = new Array(n), iH = Math.round((hy - y0) / step); pts[iH] = { x: Hp.x, y: Hp.y, a: angAt(y0 + iH * step) };
    for (let i = iH - 1; i >= 0; i--) { const a = angAt(y0 + (i + .5) * step), v = rot({ x: 0, y: -step }, a); pts[i] = { x: pts[i + 1].x + v.x, y: pts[i + 1].y + v.y, a: angAt(y0 + i * step) }; }
    for (let i = iH + 1; i < n; i++) { const a = angAt(y0 + (i - .5) * step), v = rot({ x: 0, y: step }, a); pts[i] = { x: pts[i - 1].x + v.x, y: pts[i - 1].y + v.y, a: angAt(y0 + i * step) }; }
    S.frame = y => { const f = cl((y - y0) / step, 0, n - 1), i = Math.min(n - 2, Math.floor(f)), k = f - i, A = pts[i], B = pts[i + 1]; return { p: { x: A.x + (B.x - A.x) * k, y: A.y + (B.y - A.y) * k }, a: A.a + (B.a - A.a) * k }; };
  }
  const atF = (p, sx = cs) => { const f = S.frame(p.y); return add(f.p, rot({ x: (p.x - HM.x) * sx, y: 0 }, f.a)); };
  const nk = add(V(cfg.body.pos), V(cfg.body.anchors.neck));
  if (F) { const f = S.frame(nk.y); S.neck = add(atF(nk, 1), rot({ x: sn * 10, y: 0 }, f.a)); S.headRot = dyn ? headT : headT; }
  else { S.neck = add(at(nk, thT, 1), rot({ x: sn * 10, y: 0 }, thT)); S.headRot = headT; }
  const down = rot({ x: 0, y: 1 }, thT), gate = (d, l, exp, fb) => dirOf(lerp2(fb, d, sstep(l / exp, F ? .12 : .25, F ? .38 : .6)));
  const sa = (a, b) => Math.atan2(a.x * b.y - a.y * b.x, a.x * b.x + a.y * b.y), amp = (d, ref, G) => rot(ref, cl(sa(ref, d) * G, -3, 3));
  const limb = (a, b, c, start, l1, l2, eU, eL, fb, key, leg) => { // directions of the two segments from the tracked joints; foreshortened ones fall back to the parent direction
    const v1 = sub(U(b), U(a)), v2 = sub(U(c), U(b)); let d1 = gate(dirOf(v1), len(v1), eU * nt, fb), d2 = gate(dirOf(v2), len(v2), eL * nt, d1), k1 = 1, k2 = 1;
    if (F) { // exaggerate the angles and let the segments stretch toward where the person's joints really are
      const ref = leg ? { x: 0, y: 1 } : down; d1 = amp(d1, ref, leg ? F.legAmp : F.armAmp); d2 = amp(d2, d1, leg ? F.legBend : F.armBend);
      const R = leg ? F.legReach : F.reach, lo = leg ? .92 : F.kmin, hi = leg ? 1.3 : F.kmax;
      k1 = smk(key + "1", cl(len(v1) * Z * R / l1, lo, hi)); k2 = smk(key + "2", cl(len(v2) * Z * R / l2, lo, hi));
    }
    return { start, d1, d2, k1, k2, p1: add(start, mul(d1, l1 * k1)), p2: add(add(start, mul(d1, l1 * k1)), mul(d2, l2 * k2)) };
  };
  S.arm = {}; S.leg = {};
  for (const [s, a, b, c, ha, hb, hc] of [["L", 11, 13, 15, 23, 25, 27], ["R", 12, 14, 16, 24, 26, 28]]) {
    const A = cfg.arms[s], r0 = A.root[1], el = A.elbow[1], wr = A.wrist[1], l1 = el - r0, l2 = wr - el;
    S.arm[s] = limb(a, b, c, F ? atF(V(cfg.shoulders[s])) : at(V(cfg.shoulders[s]), thT), l1, l2, .6, .55, down, "a" + s, false);
    const Lg = cfg.legs[s], k0 = Lg.root[1], kn = Lg.knee[1], an = Lg.ankle[1];
    S.leg[s] = limb(ha, hb, hc, F ? atF(V(cfg.hips[s])) : at(V(cfg.hips[s]), thH), kn - k0, an - kn, .85, .8, { x: 0, y: 1 }, "l" + s, true);
  }
  // layering: an arm whose hand is over the chest is drawn in front of the torso, otherwise behind it (so the shoulder root tucks under the jacket)
  for (const s of ["L", "R"]) { const w = S.arm[s].p2, rel = (w.x - Hp.x) / (cfg.body.anchors.shoulderR[0] - cfg.body.anchors.shoulderL[0]); S.arm[s].front = cfg.armsFront ? true : Math.abs(rel) < .62 && w.y > Hp.y - restTorso * 1.25 && w.y < Hp.y + restTorso * .3; }
  S.handsUp = U(15).y < U(0).y - .02 && U(16).y < U(0).y - .02; S.armsOut = (U(15).y < shM.y - .05) || (U(16).y < shM.y - .05);
  return S;
}

// ---- drawing -------------------------------------------------------------------------------------------------------------------------
// Path of a limb texture: a list of row boundaries (fine near the bend, coarse elsewhere) with the position of each, bent smoothly around the middle joint.
// The smoothing length grows with the bend angle so a folded elbow stays a round curve instead of a fan of slices.
function limbPath(spec, h, step, root, d1, d2, midRow, rootRow, k1 = 1, k2 = 1, endRow = 1e9) {
  const bendAng = Math.acos(cl(d1.x * d2.x + d1.y * d2.y, -1, 1)), B = Math.max(spec.bend, 14 + 26 * bendAng);
  const dirAt = r => dirOf(lerp2(d1, d2, sstep(r, midRow - B, midRow + B))), kOf = r => (r <= rootRow || r >= endRow) ? 1 : k1 + (k2 - k1) * sstep(r, midRow - B * .6, midRow + B * .6);
  const rows = [-step]; let r = -step; while (r < h + step) { const fine = r > midRow - B - 4 && r < midRow + B + 4; r += fine && bendAng > .25 ? 2.5 : step; rows.push(r); }
  let i0 = 0; for (let i = 0; i < rows.length; i++) if (rows[i] <= rootRow) i0 = i;
  const pos = new Array(rows.length); pos[i0] = add(root, mul(dirAt(rows[i0]), 0)); // anchor: the root joint sits at row[i0]; adjust for the exact root row
  pos[i0] = sub(root, mul(dirAt(rootRow), rootRow - rows[i0]) ); pos[i0] = add(pos[i0], mul(dirAt(rootRow), 0));
  for (let i = i0 + 1; i < rows.length; i++) { const m = (rows[i] + rows[i - 1]) / 2; pos[i] = add(pos[i - 1], mul(dirAt(m), (rows[i] - rows[i - 1]) * kOf(m))); }
  for (let i = i0 - 1; i >= 0; i--) { const m = (rows[i] + rows[i + 1]) / 2; pos[i] = sub(pos[i + 1], mul(dirAt(m), (rows[i + 1] - rows[i]) * kOf(m))); }
  return { rows, pos, dirAt, kOf };
}
function posAt(path, row) { const { rows, pos } = path; let lo = 0, hi = rows.length - 1; if (row <= rows[0]) return pos[0]; if (row >= rows[hi]) return pos[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (rows[m] <= row) lo = m; else hi = m; } return lerp2(pos[lo], pos[hi], (row - rows[lo]) / (rows[hi] - rows[lo])); }
function drawJoint(ctx, spec, path, midRow, d1, d2) {
  const j = spec.joint; if (!j) return; const bend = Math.acos(cl(d1.x * d2.x + d1.y * d2.y, -1, 1)); if (bend < .3) return;
  const p = posAt(path, midRow), out = dirOf(sub(d1, d2)), a = ang(out), r = j.r * (1 + .0 * bend);
  ctx.save(); ctx.fillStyle = j.fill; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = j.stroke; ctx.lineWidth = j.lw; ctx.lineCap = "round"; ctx.beginPath(); ctx.arc(p.x, p.y, r, a - Math.PI * .5 - .0, a + Math.PI * .5 + .0); ctx.stroke(); ctx.restore();
}
function drawLimb(ctx, im, spec, path, step, h, w, cx) {
  const { rows } = path;
  for (let i = 0; i < rows.length - 1; i++) {
    const r0 = Math.max(0, rows[i]), r1 = Math.min(h, rows[i + 1] + 1.5); if (r1 <= r0) continue;
    const d = path.dirAt((rows[i] + rows[i + 1]) / 2), p = posAt(path, r0);
    ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(ang(d) - Math.PI / 2); const kk = path.kOf ? path.kOf((rows[i] + rows[i + 1]) / 2) : 1; ctx.drawImage(im, 0, r0, w, r1 - r0, -cx, 0, w, (r1 - r0) * kk); ctx.restore();
  }
}
const STEP = 6;
function drawTorsoFlex(ctx, im, pos, S, cfg, rig) {
  const src = torsoSrc(im, S.phi, rig), w = im.width, h = im.height, ax = cfg.body.anchors.hip[0], st = 4;
  for (let r = 0; r < h; r += st) { const r1 = Math.min(h, r + st), f = S.frame(pos.y + r); ctx.save(); ctx.translate(f.p.x, f.p.y); ctx.rotate(f.a); ctx.drawImage(src, 0, r, w, r1 - r + 1.4, -ax, 0, w, r1 - r + 1.4); ctx.restore(); }
}
function drawTorso(ctx, im, pos, phi, rig) { ctx.drawImage(torsoSrc(im, phi, rig), pos.x, pos.y); }
function torsoSrc(im, phi, rig) {
  const w = im.width, h = im.height;
  if (Math.abs(phi) < .05) return im;
  // Cylinder-style turn: the silhouette narrows a little and the painted front (zipper, pockets, collar) slides sideways: x' = sin(beta + phi).
  // Drawn on an offscreen canvas so the sliding strips are clipped to the narrowed silhouette (source-atop).
  const off = rig._off || (rig._off = document.createElement("canvas")); if (off.width !== w || off.height !== h) { off.width = w; off.height = h; }
  const c = off.getContext("2d"); c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, w, h); c.globalCompositeOperation = "source-over";
  const sil = 1 - .2 * Math.abs(Math.sin(phi)), x0 = w * (1 - sil) / 2; c.drawImage(im, x0, 0, w * sil, h);
  c.globalCompositeOperation = "source-atop"; const n = 40, dw = w * sil / n;
  for (let i = 0; i < n; i++) {
    const xa = -1 + 2 * i / n, xb = -1 + 2 * (i + 1) / n, u = x => cl((Math.asin(cl(x, -.999, .999)) - phi) / (Math.PI / 2), -1, 1);
    const sa = (u(xa) * .5 + .5) * w, sb = (u(xb) * .5 + .5) * w, lo = Math.min(sa, sb), sw = Math.max(1.5, Math.abs(sb - sa));
    c.drawImage(im, lo, 0, Math.min(sw, w - lo), h, x0 + i * dw - .3, 0, dw + .6, h);
  }
  c.globalCompositeOperation = "source-over"; return off;
}

export function drawPuppet(ctx, rig, L, aspect, norm, t = 0) {
  const { cfg, img } = rig, aux = auxOf(L), S = solvePuppet(cfg, L, aspect, norm, aux, rig._dyn || (rig._dyn = {}), t), ctr = V(cfg.hipMid);
  const faceId = pickFace(cfg, aux, { handsUp: S.handsUp, armsOut: S.armsOut, hand: false }, t), face = cfg.head.faces[faceId] || { glasses: true };
  const doArm = (s, front) => { if (S.arm[s].front !== front) return; drawArm(ctx, rig, S, s, aux, t); };
  const drawBehind = () => {
    // legs + shoes (behind the torso)
    for (const s of ["L", "R"]) drawLeg(ctx, rig, S, s);
  };
  if (cfg.pony && !cfg.pony.front) drawPony(ctx, rig, S, aux, face);
  drawBehind(); doArm("L", false); doArm("R", false);
  // torso
  if (S.frame) drawTorsoFlex(ctx, img.body, V(cfg.body.pos), S, cfg, rig);
  else { ctx.save(); ctx.translate(S.Hp.x, S.Hp.y); ctx.rotate(S.thT); ctx.translate(-ctr.x, -ctr.y); drawTorso(ctx, img.body, V(cfg.body.pos), S.phi, rig); ctx.restore(); }
  doArm("L", true); doArm("R", true);
  drawHead(ctx, rig, S, aux, faceId, face);
  if (cfg.pony && cfg.pony.front) drawPony(ctx, rig, S, aux, face);
}
function drawLeg(ctx, rig, S, s) {
  const { cfg, img } = rig, spec = cfg.legs[s], im = img[spec.img], h = im.height, w = im.width, sg = S.leg[s];
  const path = limbPath(spec, h, STEP, sg.start, sg.d1, sg.d2, spec.knee[1], spec.root[1], sg.k1, sg.k2, spec.ankle[1]);
  drawLimb(ctx, im, spec, path, STEP, h, w, spec.cx); drawJoint(ctx, spec, path, spec.knee[1], sg.d1, sg.d2);
  const an = posAt(path, spec.ankle[1]), sh = cfg.shoes[s], a2 = ang(sg.d2) - Math.PI / 2;
  ctx.save(); ctx.translate(an.x, an.y); ctx.rotate(a2 * .35); ctx.drawImage(img[sh.img], -sh.anchor[0], -sh.anchor[1]); ctx.restore();
}
function handFor(S, s, aux, cfg) {
  const g = s === "L" ? aux.gL : aux.gR; if (g > 0 && g < cfg.gestureNames.length) return cfg.gestureNames[g];
  if (g === 0) return "relaxed";
  const a = S.arm[s]; return (a.p2.y < S.Hp.y - 1.6 * len(sub(V(cfg.hipMid), mul(add(V(cfg.shoulders.L), V(cfg.shoulders.R)), .5))) * .5) ? "open" : "relaxed"; // fallback: raised hand = open palm
}
function drawArm(ctx, rig, S, s, aux, t) {
  const { cfg, img } = rig, spec = cfg.arms[s], im = img[spec.img], h = im.height, w = im.width, sg = S.arm[s];
  const path = limbPath(spec, h, STEP, sg.start, sg.d1, sg.d2, spec.elbow[1], spec.root[1], sg.k1, sg.k2, spec.wrist[1]);
  const hand = handFor(S, s, aux, cfg), wrist = posAt(path, spec.hand.topRow), dEnd = path.dirAt(spec.hand.topRow), a = ang(dEnd);
  ctx.save(); ctx.translate(wrist.x, wrist.y);
  if (hand === "relaxed") { ctx.rotate(a - Math.PI / 2); const hi = img[spec.hand.img]; ctx.drawImage(hi, -spec.hand.anchor[0], -spec.hand.anchor[1]); }
  else { const hs = cfg.hands[hand], hi = img[hs.img]; ctx.rotate(a + Math.PI / 2); ctx.scale(s === "R" ? -hs.scale : hs.scale, hs.scale); const an = hs.anchor || [hi.width / 2, hi.height - 10]; ctx.drawImage(hi, -an[0], -an[1]); }
  ctx.restore();
  drawLimb(ctx, im, spec, path, STEP, h, w, spec.cx); drawJoint(ctx, spec, path, spec.elbow[1], sg.d1, sg.d2);
}
function drawPony(ctx, rig, S, aux, face) {
  const { cfg, img } = rig, P = cfg.pony, hp = V(P.headPos), n = S.neck, hd = cfg.head, ha = V(hd.anchor);
  const w = add(n, rot(sub(hp, ha), S.headRot)), im = img[P.img]; ctx.save(); ctx.translate(w.x, w.y); ctx.rotate(S.headRot + aux.pony + S.thT * 0); ctx.drawImage(im, -P.anchor[0], -P.anchor[1]); ctx.restore();
}
function drawHead(ctx, rig, S, aux, faceId, face) {
  const { cfg, img } = rig, hd = cfg.head, ha = V(hd.anchor), cHead = V(hd.faceCenter);
  const yaw = cl(aux.yaw, -1, 1), look = cl(yaw * .8 + aux.turn * .35, -1, 1), sx = look * 30, sy = cl(aux.pitch, -1, 1) * 12, narrow = 1 - .1 * Math.abs(look);
  ctx.save(); ctx.translate(S.neck.x, S.neck.y); ctx.rotate(S.headRot); ctx.translate(-ha.x, -ha.y);
  ctx.drawImage(img.head, 0, 0);
  const feat = img[hd.features[faceId] || hd.features.happy]; ctx.save(); ctx.translate(cHead.x + sx, cHead.y + sy); ctx.scale(narrow, 1); ctx.translate(-cHead.x, -cHead.y); ctx.drawImage(feat, 0, 0); ctx.restore();
  if (face.glasses && hd.glasses) { const g = hd.glasses, gi = img[g.img], k = g.width / gi.width; ctx.save(); ctx.translate(g.cx + sx * 1.05, g.cy + sy); ctx.scale(k * narrow, k); ctx.drawImage(gi, -gi.width / 2, -gi.height / 2); ctx.restore(); }
  if (hd.band) { const b = hd.band, bi = img[b.img], bk = b.width / bi.width; ctx.save(); ctx.translate(b.cx + sx * .5, b.cy + sy * .5); ctx.scale(bk * (1 - .06 * Math.abs(look)), bk); ctx.drawImage(bi, -bi.width / 2, -bi.height / 2); ctx.restore(); }
  ctx.restore();
}
