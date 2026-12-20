// Robust pose fusion. Turns raw (noisy, partial) MediaPipe landmarks into a complete, smooth 15-joint pose.
// - Only the shoulders are required. Hips/legs/elbows/wrists/head that are out of frame or low-confidence are replaced by a natural
//   "standing, arms at the sides" estimate built from the visible body (so a person sitting close to a laptop or phone still works).
// - Each joint is blended between estimate and measurement by its visibility (no hard on/off switch, no freezing).
// - One-Euro smoothing: steady when still, responsive when moving fast.
// - If the body is lost, the pose holds briefly and then relaxes to arms-at-sides (never jumps to a demo dance).
// - Legs that are NOT visible are still danced: the feet stay planted on a ground point, the hips follow the torso, and a 2-bone IK bends the knees when the
//   body bounces and lifts the opposite foot when the weight shifts, scaled by how much the upper body is moving (a still person gets still legs).
import { BODY as IDX } from "./pose.js";
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sstep = (v, a, b) => { const x = clamp((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), mul = (a, k) => ({ x: a.x * k, y: a.y * k }), lerp = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const len = a => Math.hypot(a.x, a.y);
class OneEuro {
  constructor(minc = 4, beta = 8, dc = 1) { Object.assign(this, { minc, beta, dc, x: null, dx: 0 }); }
  f(v, dt) { if (this.x === null) { this.x = v; return v; } const a = c => 1 / (1 + 1 / (2 * Math.PI * c) / dt); this.dx += ((v - this.x) / dt - this.dx) * a(this.dc); this.x += (v - this.x) * a(this.minc + this.beta * Math.abs(this.dx)); return this.x; }
}
export class PoseFilter {
  constructor(o = {}) { this.o = { minVis: .3, mode: "fusion", ...o }; this.filters = {}; this.geom = null; this.last = null; this.t0 = null; this.lostS = 0; this.state = "lost"; this.dyn = { B: null, amp: 0, pW: null, vW: 0, sig: 0, act: 0 }; this.ax = { yaw: 0, pitch: 0, turn: 0, pony: 0, ponyV: 0, hx: null, hv: 0, ha: 0, pB: null, rMax: 0, zs: 0 }; this.extras = null; }
  // lm: array of 33 {x,y,visibility} in normalized image coordinates (raw, not mirrored) or null. t in ms. aspect = video width / height.
  update(lm, t, aspect = .5625, wl = null) {
    this.wl = wl && wl.length > 12 ? wl : null;
    const dt = this.t0 == null ? 1 / 30 : clamp((t - this.t0) / 1000, .005, .25); this.t0 = t;
    const g = lm && lm.length > 24 ? this._geometry(lm, aspect) : null; let pts, state;
    if (g) { this.lostS = 0; this.geom = g; this._dynamics(g, lm, aspect, dt); pts = this._compose(g, lm, aspect); state = g.vs >= .5 && g.hv >= .5 ? "good" : "upper"; }
    else {
      this.lostS += dt; state = "lost"; this.dyn.act = 0; this.dyn.sig = 0; const base = this.geom ? this._compose(this.geom, null, aspect) : this._defaultPose(aspect);
      pts = this.last && this.geom ? this._blend(this.last, base, clamp((this.lostS - .5) / .7, 0, 1)) : base; // hold 0.5 s, then relax to arms-at-sides
    }
    const L = {}; for (const i of IDX) { const p = pts[i], k = this.filters[i] || (this.filters[i] = { x: new OneEuro(), y: new OneEuro(), px: null, py: null }); if (this.o.mode === "ema") { k.px = k.px == null ? p.x : k.px * .5 + p.x * .5; k.py = k.py == null ? p.y : k.py * .5 + p.y * .5; L[i] = { x: k.px, y: k.py }; continue; } L[i] = { x: clamp(k.x.f(p.x, dt), -.5, 1.5), y: clamp(k.y.f(p.y, dt), -.5, 1.8) }; }
    this._aux(lm, aspect, dt, g, L); this.last = L; this.state = state; return { L, state, vs: g ? g.vs : 0, hv: g ? g.hv : 0 };
  }
  // Debug: rolling mean/std (last ~90 frames) of the body-turn angle from the 2D+z landmarks (N) and from the world landmarks (W), to compare their steadiness.
  _cmp(n, w) { const c = this.cmp || (this.cmp = { N: [], W: [] }); c.N.push(n); if (c.N.length > 90) c.N.shift(); if (w != null) { c.W.push(w); if (c.W.length > 90) c.W.shift(); } }
  cmpStats() { const f = a => { if (a.length < 5) return null; const m = a.reduce((p, q) => p + q, 0) / a.length; return { mean: m, std: Math.sqrt(a.reduce((p, q) => p + (q - m) ** 2, 0) / a.length) }; }; return this.cmp ? { N: f(this.cmp.N), W: f(this.cmp.W) } : null; }
  // Extra channels for the puppet: head yaw/pitch, body turn, ponytail spring, plus gesture/mouth/eyes handed in by face.js (this.extras).
  // Stored in the pose as synthetic landmarks 100..104 (see pose.js AUX).
  _aux(lm, aspect, dt, g, L) {
    const a = this.ax, T = this.o.turn || {}, vis = i => lm && lm[i] && (lm[i].visibility == null ? 1 : lm[i].visibility) > .35, U = i => ({ x: (1 - lm[i].x) * aspect, y: lm[i].y, z: lm[i].z || 0 });
    const lp = (cur, tgt, tau) => cur + (tgt - cur) * (1 - Math.exp(-dt / tau)), dz = (v, d) => Math.sign(v) * Math.max(0, Math.abs(v) - d) / (1 - d);
    let yawT = 0, pitchT = 0, turnT = 0;
    if (g && vis(0)) {
      const n = U(0); let ys = [], eyeD = 0, eyeY = n.y;
      if (vis(2) && vis(5)) { const e1 = U(2), e2 = U(5); eyeD = Math.hypot(e2.x - e1.x, e2.y - e1.y); eyeY = (e1.y + e2.y) / 2; if (eyeD > 1e-4) ys.push((n.x - (e1.x + e2.x) / 2) / (eyeD * .95)); }
      if (vis(7) && vis(8)) { const e1 = U(7), e2 = U(8), ed = Math.abs(e2.x - e1.x); if (ed > 1e-4) ys.push((n.x - (e1.x + e2.x) / 2) / (ed * .5)); }
      if (ys.length) yawT = dz(cl(ys.reduce((p, c) => p + c, 0) / ys.length, -1.2, 1.2), T.yawDead ?? .12);
      if (eyeD > 1e-4) { const rho = (n.y - eyeY) / eyeD; a.pB = a.pB == null ? rho : lp(a.pB, rho, 5); pitchT = cl((rho - a.pB) / .55, -1, 1); }
      // body turn: shoulder depth difference (distance independent, sign included) backed up by the apparent shoulder width
      const l = U(11), r = U(12), w = Math.hypot(r.x - l.x, r.y - l.y), dzv = (r.z - l.z) * aspect, phiN = Math.atan2(dzv, w);
      // 3D experiment (?3d=1): the same angle from the metric world landmarks (metres, no camera-perspective scaling); x mirrored like U()
      const wl = this.wl, W = i => ({ x: -wl[i].x, y: wl[i].y, z: wl[i].z }); let phiW = null;
      if (wl && wl[11] && wl[12]) { const a1 = W(11), b1 = W(12); phiW = Math.atan2(b1.z - a1.z, Math.hypot(b1.x - a1.x, b1.y - a1.y)); }
      const phiZ = this.o.world && phiW != null ? phiW : phiN; this._cmp(phiN, phiW);
      a.zs = lp(a.zs, phiZ, .15); const ref = Math.hypot(n.x - (l.x + r.x) / 2, n.y - (l.y + r.y) / 2) || 1, rr = w / ref; a.rMax = Math.max(rr, a.rMax * Math.exp(-dt / 30));
      const agree = .5 + .5 * sstep(1 - rr / a.rMax, 0, .14); turnT = cl(dz(a.zs / (T.maxRad || .9), T.dead ?? .14) * agree * (T.gain ?? 1.4), -1, 1);
    }
    a.yaw = lp(a.yaw, yawT, .07); a.pitch = lp(a.pitch, pitchT, .1); a.turn = lp(a.turn, turnT, .12);
    // ponytail: damped spring pushed by the head's sideways acceleration (so it lags and swings)
    if (g) { const hx = (g.S.x - (lm ? 0 : 0)) / g.w, hxx = lm && vis(0) ? U(0).x / g.w : hx; if (a.hx == null) a.hx = hxx; const v = (hxx - a.hx) / dt; a.hx = hxx; const ac = (v - a.hv) / dt; a.hv = lp(a.hv, v, .05); a.ha = lp(a.ha, cl(ac, -80, 80), .06); } else a.ha = lp(a.ha, 0, .2);
    const w0 = 9, zeta = .3, kap = .9, steps = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / steps;
    for (let i = 0; i < steps; i++) { const acc = -w0 * w0 * a.pony - 2 * zeta * w0 * a.ponyV + kap * a.ha * (T.ponyGain ?? 1); a.ponyV += acc * h; a.pony += a.ponyV * h; }
    a.pony = cl(a.pony, -.9, .9);
    const x = this.extras || {};
    L[100] = { x: a.yaw, y: a.pitch }; L[101] = { x: a.turn, y: a.pony }; L[102] = { x: x.gL ?? -1, y: x.gR ?? -1 }; L[103] = { x: x.jaw ?? -1, y: x.smile ?? 0 }; L[104] = { x: x.blinkL ?? 0, y: x.blinkR ?? 0 };
  }
  // Upper-body dynamics that drive the legs when they are out of frame: slow baseline of the shoulder centre, sideways shift (sig) and an activity level (act).
  _dynamics(g, lm, aspect, dt) {
    const d = this.dyn, S = g.S, w = g.w; if (!d.B || len(sub(S, d.B)) > 1.6 * w) { d.B = { ...S }; d.amp = 0; }
    const side = mul(sub(g.sl, g.sr), 1 / w), dev = sub(S, d.B); d.sig = clamp((dev.x * side.x + dev.y * side.y) / w, -1, 1);
    const vis = i => lm && lm[i] && (lm[i].visibility == null ? 1 : lm[i].visibility) > .4, ka = 1 - Math.exp(-dt / .12); d.pW = d.pW || {}; d.vW = d.vW || 0; let sp = 0, n = 0;
    for (const i of [15, 16]) { if (!vis(i)) { d.pW[i] = null; continue; } const p = { x: lm[i].x * aspect, y: lm[i].y }, q = d.pW[i] ? lerp(d.pW[i], p, ka) : p; if (d.pW[i]) sp += len(sub(q, d.pW[i])) / dt / w; d.pW[i] = q; n++; }
    d.vW += ((n ? sp / n : 0) - d.vW) * (1 - Math.exp(-dt / .6));
    d.amp += (clamp(len(dev) / w, 0, 1) - d.amp) * (1 - Math.exp(-dt / .6)); // how far the torso is travelling from its resting spot
    d.act = Math.max(sstep(d.amp, .06, .22), .5 * sstep(d.vW, 1.2, 3.5)); // jitter of a still person stays below both thresholds
    const k = 1 - Math.exp(-dt / 1.3); d.wB = d.wB ? d.wB + (w - d.wB) * k : w; d.B = lerp(d.B, S, k); const a = d.axB ? lerp(d.axB, g.axis, k) : g.axis, la = len(a) || 1; d.axB = { x: a.x / la, y: a.y / la }; // slow baselines: follow drift, not the dance
  }
  // Two-bone leg: from hip h to foot target a, with segment length L1 = L2 = L; the knee bends outward (toward `out`).
  _leg(h, a, L, out) {
    const v = sub(a, h), D = clamp(len(v), .5 * 2 * L, 2 * L * .999), u = len(v) > 1e-6 ? mul(v, 1 / len(v)) : { x: 0, y: 1 }, tgt = add(h, mul(u, D)), m = lerp(h, tgt, .5), hh = Math.sqrt(Math.max(0, L * L - (D / 2) * (D / 2)));
    let n = { x: -u.y, y: u.x }; if (n.x * out.x + n.y * out.y < 0) n = mul(n, -1); return { knee: add(m, mul(n, hh)), ankle: tgt };
  }
  _blend(a, b, k) { const o = {}; for (const i of IDX) o[i] = lerp(a[i], b[i], k); return o; }
  _geometry(lm, aspect) {
    const P = i => ({ x: lm[i].x * aspect, y: lm[i].y, v: lm[i].visibility == null ? 1 : lm[i].visibility });
    const sl = P(11), sr = P(12), vs = Math.min(sl.v, sr.v), sv = sub(sr, sl), w = len(sv);
    if (vs < this.o.minVis || w < .03 * aspect) return null; // shoulders are the only requirement
    const S = mul(add(sl, sr), .5), axis = { x: sv.y / w, y: -sv.x / w }; if (axis.y < .3) return null; // upside-down / sideways: ignore
    const hl = P(23), hr = P(24), hv = Math.min(hl.v, hr.v); return { S, w, axis, vs, hv, sl, sr };
  }
  _compose(g, lm, aspect) {
    const { S, w, axis } = g, dyn_ = this.dyn, out = {}, P = i => lm ? { x: lm[i].x * aspect, y: lm[i].y, v: lm[i].visibility == null ? 1 : lm[i].visibility } : { x: 0, y: 0, v: 0 };
    const side = { 11: mul(sub(g.sl, g.sr), 1 / w), 12: mul(sub(g.sr, g.sl), 1 / w) }; // unit vector pointing to that shoulder's side
    const pick = (i, est, v0) => { const p = P(i), k = lm ? sstep(p.v, v0 - .05, v0 + .3) : 0; return lerp(est, { x: p.x, y: p.y }, k); };
    const axS = dyn_.axB || axis, wL = dyn_.wB || w, hipEst = add(S, mul(axS, 1.3 * wL)), hvAll = lm ? Math.min(P(23).v, P(24).v) : 0, Hraw = lm ? mul(add(P(23), P(24)), .5) : hipEst;
    const Hm = lerp(hipEst, { x: Hraw.x, y: Hraw.y }, sstep(hvAll, .25, .55)), H = add(Hm, mul(side[11], -dyn_.sig * .3 * w * dyn_.act * (1 - sstep(hvAll, .25, .55)))), torso = Math.max(len(sub(H, S)), .9 * wL), ax = len(sub(H, S)) > .5 * w ? mul(sub(H, S), 1 / len(sub(H, S))) : axis;
    const hip = { 23: pick(23, add(H, mul(side[11], .4 * w)), .35), 24: pick(24, add(H, mul(side[12], .4 * w)), .35) };
    const sh = { 11: g.sl, 12: g.sr };
    for (const [s, e, wr, h, k, a] of [[11, 13, 15, 23, 25, 27], [12, 14, 16, 24, 26, 28]]) {
      const out_ = side[s]; out[s] = sh[s];
      const elN = add(add(sh[s], mul(ax, .72 * w)), mul(out_, .08 * w)); out[e] = pick(e, elN, .4);
      const wrN = add(add(out[e], mul(ax, .62 * w)), mul(out_, .03 * w)); out[wr] = pick(wr, wrN, .4);
      out[h] = hip[h]; const L0 = .9 * torso, o_ = side[s], mine = s === 11 ? 1 : -1; // `mine`: +1 when the body shifts toward this leg's side
      const stance = add(add(dyn_.B || g.S, mul(axS, len(sub(H, g.S)) + 2 * L0 * .998)), mul(o_, .45 * w)), shift = dyn_.sig * mine, lift = clamp((-shift - .12) / .5, 0, 1) * dyn_.act;
      const foot = add(add(stance, mul(axS, -lift * .62 * L0)), mul(o_, lift * .3 * w)), ik = this._leg(out[h], foot, L0, o_), kv = lm ? sstep(P(k).v, .4, .75) : 0;
      out[k] = pick(k, ik.knee, .45); const anN = lerp(ik.ankle, add(out[k], mul(len(sub(out[k], out[h])) > 1e-6 ? mul(sub(out[k], out[h]), 1 / len(sub(out[k], out[h]))) : ax, L0)), kv); out[a] = pick(a, anN, .45);
    }
    const noseN = sub(S, mul(axis, .95 * w)); out[0] = pick(0, noseN, .4); out[7] = pick(7, add(add(out[0], mul(side[11], .24 * w)), mul(axis, .08 * w)), .4); out[8] = pick(8, add(add(out[0], mul(side[12], .24 * w)), mul(axis, .08 * w)), .4);
    for (const i of IDX) out[i] = { x: out[i].x / aspect, y: out[i].y }; return out;
  }
  _defaultPose(aspect) { const g = { S: { x: .5 * aspect, y: .32 }, w: .18 * aspect, axis: { x: 0, y: 1 }, vs: 0, hv: 0, sl: { x: .59 * aspect, y: .32 }, sr: { x: .41 * aspect, y: .32 } }; return this._compose(g, null, aspect); }
}
