// Vector "direct-drive" renderer (the engine of the very first BOOGI app, grown up).
// Nothing here is an image: every character is drawn from shapes in code (config in character.json), straight from the tracked joints.
//  - arms/legs are tubes that pass THROUGH the tracked joints: the direction AND the stretch of every segment follow the person (x/y gain, per-character reach),
//  - the spine is a curve from hips to shoulders (shoulder tilt, hip tilt, lean, body turn), the head sits on the nose direction,
//  - clothes are "layers" of the same tubes (sleeves, flares, cuffs, stripes), torso/head details are shapes in local frames that bend with the body,
//  - secondary motion (hair locks, ponytails, skirts, afro, pom-poms) is simulated with springs/verlet so the design lives without slowing the dancer down.
// Aux channels (head yaw/pitch, body turn, mouth/smile, blinks, hand gestures) drive the face and hands.
import { auxOf } from "./puppet.js";
const cl = (v, a, b) => Math.max(a, Math.min(b, v)), lerp = (a, b, k) => a + (b - a) * k, sstep = (v, a, b) => { const x = cl((v - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const add = (a, b) => ({ x: a.x + b.x, y: a.y + b.y }), sub = (a, b) => ({ x: a.x - b.x, y: a.y - b.y }), mul = (a, k) => ({ x: a.x * k, y: a.y * k }), len = a => Math.hypot(a.x, a.y);
const rot = (v, a) => { const c = Math.cos(a), s = Math.sin(a); return { x: v.x * c - v.y * s, y: v.x * s + v.y * c }; };
const nrm = v => { const l = len(v) || 1; return { x: v.x / l, y: v.y / l }; }, mix2 = (a, b, k) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) });
const V = a => ({ x: a[0], y: a[1] });

export async function loadVector(base, cfg) { return { cfg, vector: true }; }

const FILTER_FLEX = () => !(typeof location !== "undefined" && /[?&]flex=0/.test(location.search));

// ---------------------------------------------------------------- solving (pure function; no drawing)
export function solveVector(cfg, L, aspect, norm, aux, dyn, t) {
  const R = cfg.rest, M = Object.assign({ gxBody: 1.5, gyBody: 1.25, lean: 1.3, gxArm: 1.4, gyArm: 1.0, gxLeg: 1.3, gyLeg: 1.05, arm: 1, leg: 1, headGain: 1.2, minK: .45, maxArm: 1.6, maxLeg: 1.45 }, cfg.motion || {});
  if (!FILTER_FLEX()) { M.gxBody = M.gxArm = M.gxLeg = 1; M.gyBody = M.gyArm = M.gyLeg = 1; M.lean = 1; }
  const U = i => ({ x: (1 - L[i].x) * aspect, y: L[i].y }), nt = norm.torso || .26, torsoPx = R.torso, Z = torsoPx / nt;
  const hipM = mul(add(U(23), U(24)), .5), shM = mul(add(U(11), U(12)), .5), vT = sub(shM, hipM);
  const off = { x: cl((hipM.x - norm.ref.x) * Z * M.gxBody, -.85 * torsoPx, .85 * torsoPx), y: cl((hipM.y - norm.ref.y) * Z * M.gyBody, -.75 * torsoPx, .25 * torsoPx) };
  const Hp = add(V(R.hip), off);
  const thT = cl(Math.atan2(vT.x, -vT.y) * M.lean, -.85, .85), lf = cl(len(vT) / nt, .55, 1.15), tl = torsoPx * lerp(1, lf, .6);
  const thH = cl(Math.atan2(U(24).y - U(23).y, U(24).x - U(23).x) * 1.5, -.55, .55), thS = cl(Math.atan2(U(12).y - U(11).y, U(12).x - U(11).x) * 1.5, -.65, .65);
  const P0 = Hp, P2 = add(Hp, rot({ x: 0, y: -tl }, thT)), mid = mix2(P0, P2, .5), bend = cl((thS - thH) * -.2 * torsoPx, -.3 * torsoPx, .3 * torsoPx);
  const P1 = add(mid, mul({ x: Math.cos(thT), y: Math.sin(thT) }, bend));
  const phi = cl(aux.turn, -1, 1) * .8, cs = Math.cos(phi), sn = Math.sin(phi);
  const prof = cfg.torso.profile, hwAt = tt => { tt = cl(tt, prof[0][0], prof[prof.length - 1][0]); let i = 0; while (i < prof.length - 2 && prof[i + 1][0] < tt) i++; const a = prof[i], b = prof[i + 1], k = (tt - a[0]) / ((b[0] - a[0]) || 1); return lerp(a[1], b[1], sstep(k, 0, 1)) * (.62 + .38 * cs); };
  const C = tt => { const u = 1 - tt; if (tt >= 0 && tt <= 1) return { x: u * u * P0.x + 2 * u * tt * P1.x + tt * tt * P2.x, y: u * u * P0.y + 2 * u * tt * P1.y + tt * tt * P2.y }; const e = tt < 0 ? 0 : 1, p = e ? P2 : P0, tg = e ? sub(P2, P1) : sub(P1, P0); return add(p, mul(tg, 2 * (tt - e))); };
  const tan = tt => { tt = cl(tt, 0, 1); return nrm({ x: 2 * (1 - tt) * (P1.x - P0.x) + 2 * tt * (P2.x - P1.x), y: 2 * (1 - tt) * (P1.y - P0.y) + 2 * tt * (P2.y - P1.y) }); };
  const cross = tt => { const q = cl(tt, 0, 1), tg = tan(q), ta = Math.atan2(tg.x, -tg.y), a = (lerp(thH, thS, q) * .55 + ta * .6); return { x: Math.cos(a), y: Math.sin(a) }; };
  const Q = (tt, s, d = 0) => { const c = C(tt), x = cross(tt), w = hwAt(tt); return add(c, mul(x, (s * cs + sn * d * .95) * w)); };
  const S = { Hp, thT, thH, thS, phi, cs, sn, Z, off, P0, P1, P2, Q, C, hwAt, cross, tan, torsoPx, M, off0: Hp };
  // ---- limbs: positions come straight from the tracked joints (x/y gain, per-character reach), like the first engine's chain()
  const nat = { arm: [.62, .5], leg: [.9, .88] }, down = rot({ x: 0, y: 1 }, thT);
  const chain = (a, b, c, root, l1, l2, n1, n2, gx, gy, mul_, fb, maxK) => {
    const v1 = sub(U(b), U(a)), v2 = sub(U(c), U(b)), g = v => ({ x: v.x * gx, y: v.y * gy });
    const seg = (v, l, nn, fbd) => { const gv = g(v), r = len(gv) / nt, ln = r * torsoPx / nn * l / torsoPx * 1 * mul_ * (torsoPx / torsoPx); const dd = nrm(mix2(fbd, nrm(gv), sstep(r / nn, .1, .38))); return { d: dd, l: cl(ln, M.minK * l, maxK * l) }; };
    const s1 = seg(v1, l1, n1, fb), p1 = add(root, mul(s1.d, s1.l)), s2 = seg(v2, l2, n2, s1.d), p2 = add(p1, mul(s2.d, s2.l));
    return { root, p1, p2, d1: s1.d, d2: s2.d };
  };
  S.arm = {}; S.leg = {};
  const armS = R.armRoot ?? .95, legS = R.legRoot ?? .55;
  for (const [s, a, b, c, ha, hb, hc, sg] of [["L", 11, 13, 15, 23, 25, 27, -1], ["R", 12, 14, 16, 24, 26, 28, 1]]) {
    S.arm[s] = chain(a, b, c, Q(R.armT ?? .93, sg * armS), R.arm[0], R.arm[1], nat.arm[0], nat.arm[1], M.gxArm, M.gyArm, M.arm, down, M.maxArm);
    S.leg[s] = chain(ha, hb, hc, Q(R.legT ?? .03, sg * legS), R.leg[0], R.leg[1], nat.leg[0], nat.leg[1], M.gxLeg, M.gyLeg, M.leg, { x: 0, y: 1 }, M.maxLeg);
  }
  // ---- head: sits on the direction shoulder-mid -> nose, rolls with the ears
  const nose = sub(U(0), shM), rl = len(nose) / nt; dyn.hl = dyn.hl == null ? rl : dyn.hl + (rl - dyn.hl) * .02;
  const aN = cl(Math.atan2(nose.x, -nose.y) * M.headGain, -.7, .7), N = Q(1.02, 0), dist = R.neck * lerp(1, cl(rl / (dyn.hl || rl || 1), .75, 1.2), .5);
  const tilt = cl(Math.atan2(U(8).y - U(7).y, U(8).x - U(7).x), -.7, .7), headRot = cl(tilt * 1.5 + aN * .35 + thT * .3, -.8, .8);
  S.neck = N; S.head = { c: add(N, mul(rot({ x: 0, y: -1 }, aN * .9 + thT * .35), dist)), rot: headRot, r: R.headR };
  S.aux = aux; S.aN = aN;
  return S;
}

// ---------------------------------------------------------------- generic drawing helpers
function smoothPath(ctx, p, closed, tension = .5) { // Catmull-Rom -> cubic Bezier through all points
  const n = p.length; if (n < 2) return; ctx.moveTo(p[0].x, p[0].y);
  if (n === 2) { ctx.lineTo(p[1].x, p[1].y); return; }
  const g = i => closed ? p[(i + n) % n] : p[cl(i, 0, n - 1)], end = closed ? n : n - 1;
  for (let i = 0; i < end; i++) { const p0 = g(i - 1), p1 = g(i), p2 = g(i + 1), p3 = g(i + 2), k = tension / 3 * 2;
    ctx.bezierCurveTo(p1.x + (p2.x - p0.x) * k / 2, p1.y + (p2.y - p0.y) * k / 2, p2.x - (p3.x - p1.x) * k / 2, p2.y - (p3.y - p1.y) * k / 2, p2.x, p2.y); }
  if (closed) ctx.closePath();
}
function polyPath(ctx, p, closed) { ctx.moveTo(p[0].x, p[0].y); for (let i = 1; i < p.length; i++) ctx.lineTo(p[i].x, p[i].y); if (closed) ctx.closePath(); }
let FLAT = false;
const INK = "#241633", clampHeight = (a, b) => Math.max(0, Math.min(a, b));
function fillOf(ctx, f, M) { // string | [x0,y0,x1,y1,c0,c1] in frame coordinates
  if (!f) return null; if (typeof f === "string") return f; if (!Array.isArray(f)) return f; // CanvasPattern (7a prints)
  const a = M({ x: f[0], y: f[1] }), b = M({ x: f[2], y: f[3] }), g = ctx.createLinearGradient(a.x, a.y, b.x, b.y); g.addColorStop(0, f[4]); g.addColorStop(1, f[5]); return g;
}
// one shape in a frame. M maps frame coords -> drawing coords.  Kinds: path {p, c(closed), sm(smooth)}, ell {c, r, rot}
function drawShape(ctx, sh, M, lwScale, par) {
  const lw = (FLAT && sh.f ? 0 : (sh.w ?? 0)) * lwScale, ink = sh.s || INK;
  ctx.save(); if (sh.a != null) ctx.globalAlpha *= sh.a;
  ctx.beginPath();
  if (sh.k === "ell") {
    const c = M({ x: sh.c[0] + par, y: sh.c[1] }), rx = sh.r[0], ry = sh.r[1]; // M is affine-like for ellipses: sample the outline
    const pts = []; const rr = sh.rot || 0; for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2, q = rot({ x: Math.cos(a) * rx, y: Math.sin(a) * ry }, rr); pts.push(M({ x: sh.c[0] + par + q.x, y: sh.c[1] + q.y })); } smoothPath(ctx, pts, true, .5);
  } else { const pts = sh.p.map(q => M({ x: q[0] + par, y: q[1] })); const cl_ = sh.c !== false; if (sh.sm === 0) polyPath(ctx, pts, cl_); else smoothPath(ctx, pts, cl_, sh.sm || .5); }
  const f = fillOf(ctx, sh.f, q => M({ x: q.x + par, y: q.y })); if (f) { ctx.fillStyle = f; ctx.fill(); }
  if (lw > 0) { ctx.strokeStyle = ink; ctx.lineWidth = lw; ctx.lineJoin = ctx.lineCap = "round"; ctx.stroke(); }
  ctx.restore();
}

// ---------------------------------------------------------------- tubes (limbs and clothing on limbs)
function centerline(A, B, C, rad, n = 26) {
  const ab = sub(A, B), cb = sub(C, B), la = len(ab) || 1, lc = len(cb) || 1, r1 = Math.min(rad / la, .45), r2 = Math.min(rad / lc, .45), B1 = add(B, mul(ab, r1)), B2 = add(B, mul(cb, r2)), pts = [], seg = 7, q = 8;
  for (let i = 0; i <= seg; i++) pts.push(mix2(A, B1, i / seg)); for (let i = 1; i < q; i++) { const u = i / q, v = 1 - u; pts.push({ x: v * v * B1.x + 2 * u * v * B.x + u * u * B2.x, y: v * v * B1.y + 2 * u * v * B.y + u * u * B2.y }); } for (let i = 0; i <= seg; i++) pts.push(mix2(B2, C, i / seg));
  let acc = 0; pts[0].s = 0; for (let i = 1; i < pts.length; i++) { acc += len(sub(pts[i], pts[i - 1])); pts[i].s = acc; } for (const p of pts) p.s /= acc || 1; pts.total = acc; return pts;
}
const widthAt = (w, s) => { if (typeof w === "number") return w; if (w.length === 1) return w[0][1]; let i = 0; while (i < w.length - 2 && w[i + 1][0] < s) i++; const a = w[i], b = w[i + 1], k = cl((s - a[0]) / ((b[0] - a[0]) || 1), 0, 1); return lerp(a[1], b[1], k); };
function tubeOutline(pts, layer, sc) { // polygon around the centre line between s=a..b with width profile w (px), lateral offset off
  const a = layer.a ?? 0, b = layer.b ?? 1, sel = []; const at = s => { let i = 0; while (i < pts.length - 2 && pts[i + 1].s < s) i++; const p = pts[i], q = pts[i + 1], k = cl((s - p.s) / ((q.s - p.s) || 1), 0, 1); return { x: lerp(p.x, q.x, k), y: lerp(p.y, q.y, k), s }; };
  sel.push(at(a)); for (const p of pts) if (p.s > a && p.s < b) sel.push(p); sel.push(at(b));
  const L = [], Rr = [], nn = [];
  for (let i = 0; i < sel.length; i++) { const p0 = sel[Math.max(0, i - 1)], p1 = sel[Math.min(sel.length - 1, i + 1)], d = nrm(sub(p1, p0)), n = { x: -d.y, y: d.x }, w = widthAt(layer.w, sel[i].s) * sc / 2, o = (layer.off || 0) * sc; nn.push(n); L.push({ x: sel[i].x + n.x * (w + o), y: sel[i].y + n.y * (w + o) }); Rr.push({ x: sel[i].x - n.x * (w - o), y: sel[i].y - n.y * (w - o) }); }
  return { L, R: Rr, sel, nn };
}
function drawTube(ctx, pts, layer, sc, ink, ol) {
  const { L, R: Rr, sel, nn } = tubeOutline(pts, layer, sc), cap = layer.cap ?? "r", poly = [...L];
  const arc = (c, d, w, flip) => { const out = []; const a0 = Math.atan2(d.y, d.x); for (let i = 1; i < 7; i++) { const a = a0 + (flip ? -1 : 1) * Math.PI * i / 7 - (flip ? 0 : 0); out.push({ x: c.x + Math.cos(a) * w, y: c.y + Math.sin(a) * w }); } return out; };
  const e = sel.length - 1, we = widthAt(layer.w, sel[e].s) * sc / 2, ws = widthAt(layer.w, sel[0].s) * sc / 2;
  if (cap === "r" || cap === "e") { const d = nrm(sub(sel[e], sel[e - 1])); const a0 = Math.atan2(nn[e].y, nn[e].x); for (let i = 1; i < 8; i++) { const a = a0 - Math.PI * i / 8; poly.push({ x: sel[e].x + (layer.off ? 0 : 0) + Math.cos(a) * we, y: sel[e].y + Math.sin(a) * we }); } }
  for (let i = Rr.length - 1; i >= 0; i--) poly.push(Rr[i]);
  if (cap === "r" || cap === "s") { const a0 = Math.atan2(-nn[0].y, -nn[0].x); for (let i = 1; i < 8; i++) { const a = a0 - Math.PI * i / 8; poly.push({ x: sel[0].x + Math.cos(a) * ws, y: sel[0].y + Math.sin(a) * ws }); } }
  if (FLAT) ol = 0;
  ctx.save(); ctx.beginPath(); polyPath(ctx, poly, true);
  if (ol > 0) { ctx.strokeStyle = layer.ink || ink; ctx.lineWidth = ol * 2 * sc; ctx.lineJoin = "round"; ctx.stroke(); }
  ctx.fillStyle = layer.f; ctx.globalAlpha = layer.al ?? 1; ctx.fill(); ctx.globalAlpha = 1;
  if (layer.sh !== 0 && !FLAT) { // cel shade on the lower/right side
    ctx.clip(); ctx.beginPath(); const band = []; for (let i = 0; i < sel.length; i++) { const sgn = (nn[i].x + nn[i].y * .3) >= 0 ? 1 : -1, w = widthAt(layer.w, sel[i].s) * sc / 2, o = (layer.off || 0) * sc; band.push({ x: sel[i].x + nn[i].x * sgn * (w * .12 + o), y: sel[i].y + nn[i].y * sgn * (w * .12 + o) }); }
    const outer = sel.map((p, i) => { const sgn = (nn[i].x + nn[i].y * .3) >= 0 ? 1 : -1, w = widthAt(layer.w, p.s) * sc / 2 + ol * sc + 4, o = (layer.off || 0) * sc; return { x: p.x + nn[i].x * sgn * (w + o), y: p.y + nn[i].y * sgn * (w + o) }; });
    polyPath(ctx, [...band, ...outer.reverse()], true); ctx.fillStyle = "rgba(20,5,40," + (layer.shA ?? .16) + ")"; ctx.fill();
  }
  ctx.restore();
}
function drawLimb(ctx, rig, spec, A, B, C, sc, key) {
  const pts = centerline(A, B, C, (spec.round ?? 30) * sc), ink = rig.cfg.ink || INK;
  for (const ly of spec.layers) { if (ly.min && sc < ly.min) continue; drawTube(ctx, pts, ly, sc, ink, ly.ol ?? spec.ol ?? 5); }
  return pts;
}

// ---------------------------------------------------------------- hands
const FING = [{ x: 13, a: 0, l: 31 }, { x: 4, a: 0, l: 35 }, { x: -5, a: 0, l: 32 }, { x: -14, a: 0, l: 25 }]; // index .. pinky, base x on the palm
const GEST = { // [angle deg, length 0..1.1, curl 0..1] for index, middle, ring, pinky; thumb [angle, length, curl]
  relaxed: { f: [[8, .85, .35], [2, .9, .4], [-4, .85, .45], [-10, .8, .5]], t: [38, .7, .3] },
  open: { f: [[12, 1, 0], [4, 1.02, 0], [-5, 1, 0], [-14, .95, 0]], t: [58, .85, 0] },
  fist: { f: [[0, .0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], t: [78, .65, 1], fist: true },
  point: { f: [[0, 1.12, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1]], t: [60, .55, 1], fist: true },
  thumb: { f: [[0, 0, 1], [0, 0, 1], [0, 0, 1], [0, 0, 1]], t: [6, 1.1, 0], fist: true },
  peace: { f: [[-10, 1.1, 0], [12, 1.1, 0], [0, 0, 1], [0, 0, 1]], t: [70, .5, 1], fist: true },
  rock: { f: [[14, 1.05, 0], [0, 0, 1], [0, 0, 1], [-16, .95, 0]], t: [64, .9, 0], fist: true },
  snap: { f: [[8, .5, 1], [-2, .55, 1], [-8, .7, .9], [-14, .7, .9]], t: [28, .8, .5] },
  dancepoint: { f: [[16, 1.12, 0], [0, 0, 1], [0, 0, 1], [0, 0, 1]], t: [70, 1, 0], fist: true },
};
const GNAME = ["relaxed", "open", "fist", "point", "thumb", "peace", "rock", "snap", "dancepoint"];
function drawHand(ctx, rig, W, dir, side, gname, sc) {
  const H = rig.cfg.hand || {}, g = GEST[gname] || GEST.relaxed, skin = H.skin || rig.cfg.skin, ink = rig.cfg.ink || INK, hs = (H.scale ?? 1) * sc, glove = H.glove, col = glove || skin, ol = FLAT ? 0 : 4.2;
  if (H.disc) { // one round mitt (gouache / 7a), optionally with a thumb and two finger-gap lines
    const D = H.disc, hx = W.x + dir.x * D.off * sc, hy = W.y + dir.y * D.off * sc; ctx.fillStyle = col; ctx.beginPath(); ctx.arc(hx, hy, D.r * sc, 0, 7); ctx.fill();
    if (D.thumb) { const sg = side === "L" ? -1 : 1, a = -sg * D.thumb.ang * Math.PI / 180, c = Math.cos(a), sn = Math.sin(a), td = { x: dir.x * c - dir.y * sn, y: dir.x * sn + dir.y * c }; ctx.strokeStyle = col; ctx.lineWidth = D.thumb.w * sc; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(hx + td.x * D.thumb.len * sc, hy + td.y * D.thumb.len * sc); ctx.stroke(); }
    if (D.lines) { const nn = { x: -dir.y, y: dir.x }; ctx.strokeStyle = D.lines.col; ctx.lineWidth = D.lines.w * sc; ctx.lineCap = "round"; for (const i of [-1, 1]) { const bx = hx + nn.x * i * D.lines.gap * sc - dir.x * 2 * sc, by = hy + nn.y * i * D.lines.gap * sc - dir.y * 2 * sc; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx + dir.x * D.lines.len * sc, by + dir.y * D.lines.len * sc); ctx.stroke(); } }
    return;
  }
  const [prx, pry] = H.palm || [21, 25], pc = H.palmC ?? 22, fw = H.fw ?? 11.5, fl = H.fl ?? 1, spl = H.splay ?? 1, by = -(pc + pry * .65);
  ctx.save(); ctx.translate(W.x, W.y); ctx.rotate(Math.atan2(dir.x, -dir.y)); ctx.scale(side === "R" ? -hs : hs, hs);
  const finger = (bx, by, ang, l, curl, w, c) => { const a = ang * spl * Math.PI / 180, e = { x: bx + Math.sin(a) * l * (1 - .45 * curl), y: by - Math.cos(a) * l * (1 - .45 * curl) }; return { b: { x: bx, y: by }, e, w, c }; };
  const parts = [];
  FING.forEach((f, i) => { const [ang, ln, curl] = g.f[i]; if (ln > 0.05) parts.push(finger(f.x * prx / 21, by, ang, f.l * fl * ln, curl, fw, col)); });
  const [ta, tl, tc] = g.t; const th = finger(prx * .72, -pc * .45, ta, 28 * fl * tl, tc, fw * 1.1, col);
  const drawF = f => { if (!ol) return; ctx.lineCap = "round"; ctx.strokeStyle = ink; ctx.lineWidth = f.w + ol * 2; ctx.beginPath(); ctx.moveTo(f.b.x, f.b.y); ctx.lineTo(f.e.x, f.e.y); ctx.stroke(); };
  const fillF = f => { ctx.lineCap = "round"; ctx.strokeStyle = f.c; ctx.lineWidth = f.w; ctx.beginPath(); ctx.moveTo(f.b.x, f.b.y); ctx.lineTo(f.e.x, f.e.y); ctx.stroke(); };
  const palm = () => { ctx.beginPath(); ctx.ellipse(0, -pc, prx, pry, 0, 0, Math.PI * 2); if (ol) { ctx.strokeStyle = ink; ctx.lineWidth = ol * 2; ctx.stroke(); } ctx.fillStyle = col; ctx.fill(); };
  if (!g.fist) { parts.forEach(drawF); drawF(th); parts.forEach(fillF); palm(); fillF(th); }
  else { parts.forEach(drawF); parts.forEach(fillF); palm(); // fist: knuckle bumps in front of the palm, thumb across
    for (let i = 0; i < 4; i++) { const f = FING[i]; if (g.f[i][1] > .05) continue; ctx.beginPath(); ctx.arc(f.x * prx / 21, by - 2, fw * .74, 0, Math.PI * 2); if (ol) { ctx.strokeStyle = ink; ctx.lineWidth = ol * 1.4; ctx.stroke(); } ctx.fillStyle = col; ctx.fill(); }
    drawF(th); fillF(th); }
  if (H.nails) { ctx.fillStyle = H.nails; for (const f of parts) { ctx.beginPath(); ctx.arc(f.e.x, f.e.y, 3.4, 0, Math.PI * 2); ctx.fill(); } }
  if (H.fingerless && glove) { ctx.fillStyle = skin; for (const f of parts) { const d = nrm(sub(f.e, f.b)); ctx.beginPath(); ctx.arc(f.e.x - d.x * 2, f.e.y - d.y * 2, f.w / 2 - .5, 0, Math.PI * 2); ctx.fill(); } }
  ctx.restore();
}

// ---------------------------------------------------------------- shoes (local frame: origin = ankle, +y = along the shin, toe towards +x)
function flatShoe(ctx, Sh, cfg) { // outline-free "editorial" shoes built from tubes (local frame: ankle at 0,0; +y along the shin; toe towards +x)
  const T = (a, b, w, f) => { const pts = [{ x: a[0], y: a[1], s: 0 }, { x: b[0], y: b[1], s: 1 }]; drawTube(ctx, pts, { w, f, cap: "r", sh: 0 }, 1, "#000", 0); };
  const heel = [-14, 18], toe = [64, 24], ty = Sh.type, lw = Sh.legW ?? 64;
  if (ty === "sneaker" || ty === "hightop") { T(heel, toe, Sh.footW || [[0, 54], [1, 48]], Sh.a); if (!Sh.plain) for (const q of [.36, .56]) { const c = [heel[0] + (toe[0] - heel[0]) * q, heel[1] + (toe[1] - heel[1]) * q]; T([c[0] - 8, c[1] - 16], [c[0] + 8, c[1] + 8], 10, Sh.sole); } }
  else if (ty === "platform") { T([heel[0], heel[1] + 28], [toe[0], toe[1] + 28], 34, Sh.sole); T(heel, toe, 46, Sh.a); }
  else if (ty === "boot") { drawTube(ctx, [{ x: 0, y: -(Sh.shaft ?? 95), s: 0 }, { x: 0, y: 0, s: 1 }], { w: lw * 1.05, f: Sh.a, cap: "e", sh: 0 }, 1, "#000", 0); T(heel, toe, Sh.footW || 52, Sh.a); }
  else if (ty === "pointe") T([0, -24], [6, 54], [[0, 34], [1, 22]], Sh.a);
  else if (ty === "sandal") { T(heel, toe, 30, cfg.skin); T([heel[0], heel[1] + 18], [toe[0], toe[1] + 18], 12, Sh.sole); T([6, -6], [30, 22], 10, Sh.sole); }
}
function drawShoe(ctx, rig, A, d, side, sc) {
  const Sh = rig.cfg.shoe || { type: "sneaker", a: "#fff", b: "#222", sole: "#fff" }, ink = rig.cfg.ink || INK, ol = 4.5;
  const r0 = Math.atan2(-d.x, d.y), r1 = Sh.type === "pointe" ? r0 : r0 * sstep(Math.abs(r0), .12, 1.0);
  ctx.save(); ctx.translate(A.x, A.y); ctx.rotate(r1); ctx.scale(side === "L" ? -sc : sc, sc);
  const P = (pts, f, o = ol, sm = false) => { ctx.beginPath(); const q = pts.map(p => ({ x: p[0], y: p[1] })); if (sm) smoothPath(ctx, q, true, .5); else polyPath(ctx, q, true); if (o) { ctx.strokeStyle = ink; ctx.lineWidth = o * 2; ctx.lineJoin = "round"; ctx.stroke(); } if (f) { ctx.fillStyle = f; ctx.fill(); } };
  const ty = Sh.type;
  if (Sh.flat) flatShoe(ctx, Sh, rig.cfg);
  else if (ty === "pointe") { // ballet slipper en pointe: foot continues the leg line, ribbon wraps the ankle
    P([[-17, -14], [17, -14], [20, 14], [18, 52], [10, 84], [0, 90], [-8, 82], [-16, 50], [-19, 14]], Sh.a, ol, true);
    P([[-9, 70], [9, 70], [8, 90], [-2, 94], [-9, 88]], Sh.b, 0, true); // darker toe box
    ctx.strokeStyle = Sh.rib || Sh.a; ctx.lineWidth = 5; ctx.lineCap = "round"; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-18 * k, -2); ctx.quadraticCurveTo(0, 12 + k * 6, 18 * k, 24); ctx.stroke(); }
    ctx.strokeStyle = ink; ctx.lineWidth = 1.5; for (const k of [-1, 1]) { ctx.beginPath(); ctx.moveTo(-18 * k, -2); ctx.quadraticCurveTo(0, 12 + k * 6, 18 * k, 24); ctx.stroke(); }
    ctx.strokeStyle = Sh.rib || Sh.a; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(10, 16); ctx.quadraticCurveTo(30, 40, 22, 70); ctx.stroke();
  } else if (ty === "platform") { // chunky platform shoe
    P([[-24, -12], [24, -12], [30, 10], [74, 28], [76, 42], [-30, 42], [-32, 14]], Sh.a, ol, true);
    P([[-34, 40], [78, 40], [78, 74], [-34, 74]], Sh.sole, ol); P([[-34, 40], [78, 40], [78, 50], [-34, 50]], Sh.b, 0);
    if (Sh.stars) { ctx.fillStyle = Sh.stars; for (const x of [-12, 12, 38, 62]) { ctx.beginPath(); ctx.arc(x, 62, 4, 0, 7); ctx.fill(); } }
  } else if (ty === "boot") { // combat/work boot with laces
    P([[-22, -46], [22, -46], [24, 8], [66, 22], [74, 38], [74, 56], [-30, 56], [-30, 10]], Sh.a, ol, true);
    P([[-32, 52], [76, 52], [76, 66], [-32, 66]], Sh.sole, ol); ctx.strokeStyle = Sh.b; ctx.lineWidth = 4; for (const y of [-34, -22, -10, 2, 14]) { ctx.beginPath(); ctx.moveTo(-10, y); ctx.lineTo(14, y + 5); ctx.stroke(); }
    P([[-24, -48], [24, -48], [24, -34], [-24, -34]], Sh.b, 3);
  } else if (ty === "hightop") { // high-top sneaker
    P([[-21, -30], [21, -30], [23, 10], [62, 24], [72, 36], [72, 48], [-28, 48], [-28, 10]], Sh.a, ol, true);
    P([[-30, 44], [74, 44], [74, 58], [-30, 58]], Sh.sole, ol); P([[-21, -30], [21, -30], [21, -20], [-21, -20]], Sh.b, 3);
    ctx.strokeStyle = Sh.b; ctx.lineWidth = 3.5; for (const y of [-14, -4, 6]) { ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(12, y + 3); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(2, -20, 5, 0, 7); ctx.fillStyle = Sh.b; ctx.fill(); P([[44, 28], [70, 34], [70, 46], [40, 46]], Sh.b, 0, true);
  } else if (ty === "sandal") { // open sandal with straps
    P([[-26, 24], [70, 30], [76, 44], [-30, 46]], Sh.sole, ol, true); P([[-18, 14], [18, 14], [20, 30], [-18, 32]], rig.cfg.skin, 0);
    ctx.strokeStyle = Sh.a; ctx.lineWidth = 7; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo(-16, 16); ctx.lineTo(28, 30); ctx.moveTo(18, 12); ctx.lineTo(10, 32); ctx.stroke();
    ctx.fillStyle = rig.cfg.skin; ctx.strokeStyle = ink; ctx.lineWidth = 4; ctx.beginPath(); ctx.ellipse(46, 24, 30, 11, .12, 0, 7); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = Sh.a; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(30, 18); ctx.lineTo(54, 30); ctx.stroke();
  } else { // sneaker
    P([[-22, -14], [22, -14], [24, 10], [62, 22], [72, 34], [72, 44], [-28, 44], [-28, 10]], Sh.a, ol, true);
    P([[-30, 40], [74, 40], [74, 56], [-30, 56]], Sh.sole, ol); P([[40, 24], [70, 32], [70, 44], [36, 44]], Sh.b, 0, true);
    ctx.strokeStyle = Sh.b; ctx.lineWidth = 3.5; ctx.lineCap = "round"; for (const y of [-6, 4, 14]) { ctx.beginPath(); ctx.moveTo(-8, y); ctx.lineTo(14, y + 4); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(-26, 26); ctx.lineTo(60, 36); ctx.strokeStyle = Sh.b; ctx.lineWidth = 3; ctx.stroke();
  }
  ctx.restore();
}

// ---------------------------------------------------------------- dynamics: verlet hair strands, spring skirts, lagging puffs
function stepDyn(dyn, S, t) {
  const dt = t - (dyn.t == null ? -9 : dyn.t); dyn.reset = dyn.t == null || dt < 0 || dt >= .25;
  dyn.dt = dyn.reset ? 0 : dt; if (dt > 0 || dyn.reset) dyn.t = t;
  const hv = dyn.reset || dt <= 0 ? (dyn.hvel || { x: 0, y: 0 }) : { x: (S.Hp.x - dyn.px) / dt, y: (S.Hp.y - dyn.py) / dt };
  if (dt > 0 || dyn.reset) { dyn.px = S.Hp.x; dyn.py = S.Hp.y; dyn.hvel = dyn.hvel ? mix2(dyn.hvel, hv, .5) : hv; }
  return dyn;
}
function springs(dyn, key, target, dt, k = 120, d = 11) { // damped spring on a scalar or 2D value; returns the state
  const o = dyn[key] || (dyn[key] = { v: target, w: typeof target === "number" ? 0 : { x: 0, y: 0 } });
  if (dyn.reset || dt <= 0) { if (dyn.reset) { o.v = target; o.w = typeof target === "number" ? 0 : { x: 0, y: 0 }; } return o; }
  const n = Math.max(1, Math.ceil(dt / (1 / 120))), h = dt / n;
  for (let i = 0; i < n; i++) { if (typeof target === "number") { o.w += (-k * (o.v - target) - d * o.w) * h; o.v += o.w * h; } else { o.w.x += (-k * (o.v.x - target.x) - d * o.w.x) * h; o.w.y += (-k * (o.v.y - target.y) - d * o.w.y) * h; o.v.x += o.w.x * h; o.v.y += o.w.y * h; } }
  return o;
}
function headFrame(S) { const h = S.head, c = Math.cos(h.rot), s = Math.sin(h.rot); return { to: p => ({ x: S.head.c.x + (p.x * c - p.y * s) * h.r, y: S.head.c.y + (p.x * s + p.y * c) * h.r }), inv: p => { const dx = (p.x - S.head.c.x) / h.r, dy = (p.y - S.head.c.y) / h.r; return { x: dx * c + dy * s, y: -dx * s + dy * c }; }, c, s }; }
function simStrands(cfg, dyn, S, HF, look) {
  const list = cfg.strands || []; if (!list.length) return [];
  const out = [], dt = dyn.dt, st = dyn.strands || (dyn.strands = []);
  list.forEach((sd, k) => {
    const rest = sd.pts.map(p => HF.to({ x: p[0] + look * (sd.par ?? 0) * .32, y: p[1] })), segL = []; for (let i = 1; i < rest.length; i++) segL.push(len(sub(rest[i], rest[i - 1])));
    let o = st[k]; if (!o || dyn.reset || dt <= 0 && !o) o = st[k] = { p: rest.map(q => ({ ...q })), q: rest.map(q => ({ ...q })) };
    if (dt > 0 && !dyn.reset) {
      const n = Math.max(1, Math.ceil(dt / (1 / 90))), h = dt / n, damp = sd.damp ?? .9, g = sd.g ?? 0;
      for (let it = 0; it < n; it++) {
        o.p[0] = { ...rest[0] }; o.q[0] = { ...rest[0] };
        for (let i = 1; i < o.p.length; i++) {
          const p = o.p[i], q = o.q[i], vx = (p.x - q.x) * damp, vy = (p.y - q.y) * damp; q.x = p.x; q.y = p.y;
          const k2 = (sd.stiff ?? 14) * (.35 + .65 * (1 - i / o.p.length)) * h; // pull toward the designed shape (stronger near the root)
          p.x += vx + (rest[i].x - p.x) * Math.min(.5, k2) ; p.y += vy + (rest[i].y - p.y) * Math.min(.5, k2) + g * h * h;
        }
        for (let pass = 0; pass < 2; pass++) for (let i = 1; i < o.p.length; i++) { const a = o.p[i - 1], b = o.p[i], d = sub(b, a), l = len(d) || 1, e = (l - segL[i - 1]) / l; if (i === 1) { b.x -= d.x * e; b.y -= d.y * e; } else { b.x -= d.x * e * .5; b.y -= d.y * e * .5; a.x += d.x * e * .5; a.y += d.y * e * .5; } }
        o.p[0] = { ...rest[0] };
      }
    } else if (dyn.reset) { o.p = rest.map(q => ({ ...q })); o.q = rest.map(q => ({ ...q })); }
    out.push({ pts: o.p, rest, sd });
  });
  return out;
}
function drawStrand(ctx, rig, st, sc, R) {
  const { pts, sd } = st, n = pts.length, ink = rig.cfg.ink || INK; if (n < 2) return;
  const c = []; for (let i = 0; i < n; i++) c.push({ ...pts[i] });
  // resample through a smooth curve so the lock bends gracefully
  const sm = [], per = 5; for (let i = 0; i < n - 1; i++) { const p0 = c[Math.max(0, i - 1)], p1 = c[i], p2 = c[i + 1], p3 = c[Math.min(n - 1, i + 2)]; for (let j = 0; j < per; j++) { const u = j / per, u2 = u * u, u3 = u2 * u; sm.push({ x: .5 * ((2 * p1.x) + (-p0.x + p2.x) * u + (2 * p0.x - 5 * p1.x + 4 * p2.x - p3.x) * u2 + (-p0.x + 3 * p1.x - 3 * p2.x + p3.x) * u3), y: .5 * ((2 * p1.y) + (-p0.y + p2.y) * u + (2 * p0.y - 5 * p1.y + 4 * p2.y - p3.y) * u2 + (-p0.y + 3 * p1.y - 3 * p2.y + p3.y) * u3) }); } } sm.push(c[n - 1]);
  let acc = 0; sm[0].s = 0; for (let i = 1; i < sm.length; i++) { acc += len(sub(sm[i], sm[i - 1])); sm[i].s = acc; } for (const p of sm) p.s /= acc || 1;
  const w = sd.w.map(x => x * R), layer = { w: [[0, w[0]], [1, w[1]]], f: sd.f, cap: sd.cap ?? "e", sh: sd.sh ?? 1, shA: .2 };
  drawTube(ctx, sm, layer, 1, sd.s || ink, (sd.ol ?? .05) * R);
  if (sd.rings) { ctx.save(); ctx.strokeStyle = sd.ringCol || "rgba(20,5,30,.55)"; ctx.lineWidth = Math.max(1.5, R * .02); ctx.lineCap = "round"; for (let i = 1; i <= sd.rings; i++) { const s = i / (sd.rings + 1), j = Math.min(sm.length - 2, Math.round(s * (sm.length - 1))), p = sm[j], q = sm[j + 1], d = nrm(sub(q, p)), ww = lerp(w[0], w[1], s) / 2 * .95, nx = -d.y, ny = d.x; ctx.beginPath(); ctx.moveTo(p.x - nx * ww + d.x * 2, p.y - ny * ww + d.y * 2); ctx.lineTo(p.x + nx * ww - d.x * 2, p.y + ny * ww - d.y * 2); ctx.stroke(); } ctx.restore(); }
  if (sd.tip) { const e = sm[sm.length - 1]; ctx.beginPath(); ctx.arc(e.x, e.y, w[1] * .75, 0, 7); ctx.fillStyle = sd.tip; ctx.strokeStyle = ink; ctx.lineWidth = (sd.ol ?? .05) * R; ctx.stroke(); ctx.fill(); }
}

// ---------------------------------------------------------------- skirts
function drawSkirt(ctx, rig, S, sk, dyn, key, legAng) {
  const R = rig.cfg, ink = R.ink || INK, n = sk.n ?? 11, pet = sk.petals ?? 0, dt = dyn.dt;
  const sw = springs(dyn, key + "s", -cl(((dyn.hvel || { x: 0 }).x) * (sk.swing ?? .0009), -.5, .5), dt, 95, 7).v, lift = springs(dyn, key + "l", cl(-((dyn.hvel || { y: 0 }).y) * (sk.bob ?? .0006), -.3, .45), dt, 130, 9).v;
  const top = [], hem = [], tg = S.tan(0), down = { x: -tg.x, y: -tg.y };
  for (let i = 0; i < n; i++) { const s = lerp(sk.s0 ?? -1, sk.s1 ?? 1, i / (n - 1)); top.push(S.Q(sk.t ?? .06, s)); }
  for (let i = 0; i < n; i++) {
    const s = lerp(-1, 1, i / (n - 1)), side = i < (n - 1) / 2 ? "L" : "R", la = legAng[side].ang, wgt = Math.pow(Math.abs(s), 1.4) * (sk.legPush ?? 1);
    let ang = s * (sk.fan ?? 1.1) + sw * (sk.sway ?? 1) * (1 - Math.abs(s) * .35) + S.thT * (sk.follow ?? .35) + lift * s * 1.4;
    if (side === "L" ? la < ang : la > ang) ang = lerp(ang, la + (side === "L" ? -.14 : .14), wgt); // a lifted leg pushes the hem aside
    const d = rot({ x: 0, y: 1 }, ang);
    const l = (sk.len ?? 160) * (1 + .06 * Math.sin(i * 2.3 + (sk.ph ?? 0)) + lift * .35 * (1 - Math.abs(s) * .5)) * (sk.lenMul ? sk.lenMul[i % sk.lenMul.length] : 1);
    hem.push(add(top[i], mul(d, l)));
  }
  ctx.save(); ctx.beginPath(); ctx.moveTo(top[0].x, top[0].y); for (let i = 1; i < n; i++) ctx.lineTo(top[i].x, top[i].y);
  ctx.lineTo(hem[n - 1].x, hem[n - 1].y);
  if (pet) for (let i = n - 1; i > 0; i--) { const a = hem[i], b = hem[i - 1], m = mix2(a, b, .5), nn = nrm({ x: -(b.y - a.y), y: b.x - a.x }); const o = (sk.pet ?? 14); ctx.quadraticCurveTo(m.x + nn.x * o * -1, m.y + nn.y * o * -1, b.x, b.y); } else for (let i = n - 2; i >= 0; i--) ctx.lineTo(hem[i].x, hem[i].y);
  ctx.closePath(); if (!FLAT) { ctx.strokeStyle = sk.s || ink; ctx.lineWidth = (sk.ol ?? 5) * 2; ctx.lineJoin = "round"; ctx.stroke(); }
  const f = sk.f; if (Array.isArray(f)) { const g = ctx.createLinearGradient(top[0].x, top[0].y, hem[Math.floor(n / 2)].x, hem[Math.floor(n / 2)].y); g.addColorStop(0, f[0]); g.addColorStop(1, f[1]); ctx.fillStyle = g; } else ctx.fillStyle = f; ctx.fill();
  if (sk.folds) { ctx.clip(); ctx.strokeStyle = sk.foldCol || "rgba(30,10,50,.22)"; ctx.lineWidth = 3; for (let i = 1; i < n - 1; i++) { ctx.beginPath(); ctx.moveTo(top[i].x, top[i].y); ctx.lineTo(hem[i].x, hem[i].y); ctx.stroke(); } }
  ctx.restore();
}

// ---------------------------------------------------------------- the face (procedural, driven by aux channels)
function faceState(aux, S, t, cfg) {
  let open = aux.jaw, smile = aux.smile;
  const handsUp = S.arm.L.p2.y < S.head.c.y - 20 && S.arm.R.p2.y < S.head.c.y - 20;
  if (open < 0) { open = (handsUp ? .45 : .12) + .12 * Math.sin(t * 2.7); smile = handsUp ? .9 : .65 + .2 * Math.sin(t * .9); }
  const auto = (t % 3.3) < .14 ? Math.sin((t % 3.3) / .14 * Math.PI) : 0; // periodic blink for when the face model gives nothing
  return { open: cl(open, 0, 1), smile: cl(smile, 0, 1), bl: cl(aux.blinkL > 0 ? aux.blinkL : auto, 0, 1), br: cl(aux.blinkR > 0 ? aux.blinkR : auto, 0, 1), wink: Math.abs(aux.blinkL - aux.blinkR) > .45 };
}
function drawFace(ctx, cfg, F, look, pitch, st, t) {
  const f = cfg.head.face || {}, ink = cfg.ink || INK, sk = cfg.skin, px = look * .32, py = pitch * .12, sq = 1 - .08 * Math.abs(look);
  if (f.dot) { // editorial face: dot eyes, one nose line, a filled smile
    const dk = f.ink || "#111", ex2 = f.dx ?? .36, ey2 = (f.y ?? -.04) + py, r = f.r ?? .1;
    ctx.fillStyle = dk; if (!f.noEyes) for (const k of [-1, 1]) { const b = k < 0 ? F.bl : F.br; ctx.beginPath(); ctx.ellipse((k * ex2 + px) * sq, ey2, r, Math.max(.015, (f.ry ?? r) * (1 - .92 * b)), 0, 0, 7); ctx.fill(); }
    if (f.stroke) { // gouache face: dot eyes + a single ink smile
      const mw = (f.mw ?? .3) * (1 + .2 * F.smile), my = (f.my ?? .46) + py, dep = .1 + F.smile * .2 + F.open * .3; ctx.strokeStyle = dk; ctx.lineWidth = f.lw ?? .085; ctx.lineCap = "round"; ctx.beginPath(); const sx = (f.sx ?? 0) + px * sq; ctx.moveTo(sx - mw, my); ctx.quadraticCurveTo(sx, my + dep * 2, sx + mw, my); ctx.stroke();
      if (F.open > .25) { ctx.fillStyle = dk; ctx.beginPath(); ctx.moveTo(sx - mw, my); ctx.quadraticCurveTo(sx, my + dep * 2, sx + mw, my); ctx.closePath(); ctx.fill(); }
      return;
    }
    if (!f.noNose) { ctx.strokeStyle = dk; ctx.lineWidth = .07; ctx.lineCap = ctx.lineJoin = "round"; ctx.beginPath(); ctx.moveTo(px * sq + .04, ey2 + .02 + py * 0); ctx.lineTo(px * sq - .07, ey2 + .34); ctx.lineTo(px * sq + .13, ey2 + .36); ctx.stroke(); }
    const mw = .26 * (1 + .2 * F.smile), my = .5 + py, dep = .08 + F.smile * .16 + F.open * .36; ctx.beginPath(); ctx.moveTo(px * sq - mw, my); ctx.quadraticCurveTo(px * sq, my + dep * 2, px * sq + mw, my); ctx.closePath(); ctx.fillStyle = f.mouth || "#E8177D"; ctx.fill();
    return;
  }
  const E = f.eye || {}, ex = E.dx ?? .4, ey = (E.y ?? -.06) + py, erx = E.rx ?? .16, ery = E.ry ?? .2;
  if (f.cheek) for (const k of [-1, 1]) { ctx.beginPath(); ctx.ellipse((k * .58 + px) * sq, .3 + py, .2, .11, 0, 0, 7); ctx.fillStyle = f.cheek; ctx.globalAlpha = f.cheekA ?? .45; ctx.fill(); ctx.globalAlpha = 1; }
  if (!f.noEyes) for (const k of [-1, 1]) {
    const cx = (k * ex + px) * sq, b = k < 0 ? F.bl : F.br, ry = ery * (1 - .92 * b), pxl = look * .05 + (k * 0), pyl = pitch * .04;
    if (b > .75) { ctx.beginPath(); ctx.moveTo(cx - erx * 1.05, ey + .02); ctx.quadraticCurveTo(cx, ey + .12, cx + erx * 1.05, ey + .02); ctx.strokeStyle = ink; ctx.lineWidth = .045; ctx.lineCap = "round"; ctx.stroke(); }
    else {
      ctx.beginPath(); ctx.ellipse(cx, ey, erx, Math.max(.02, ry), 0, 0, 7); ctx.fillStyle = E.sclera || "#fff"; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = .04; ctx.stroke();
      ctx.save(); ctx.beginPath(); ctx.ellipse(cx, ey, erx, Math.max(.02, ry), 0, 0, 7); ctx.clip();
      ctx.beginPath(); ctx.ellipse(cx + pxl, ey + pyl, erx * .66, ery * .78, 0, 0, 7); ctx.fillStyle = E.iris || "#4a2c1a"; ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx + pxl, ey + pyl, erx * .34, ery * .46, 0, 0, 7); ctx.fillStyle = "#120a14"; ctx.fill();
      if (E.cover) { ctx.fillStyle = E.lidCol || cfg.skin; ctx.fillRect(cx - erx - .02, ey - ery - .02, erx * 2 + .04, ery * 2 * E.cover + .02); ctx.strokeStyle = ink; ctx.lineWidth = .05; ctx.beginPath(); ctx.moveTo(cx - erx, ey - ery + ery * 2 * E.cover); ctx.lineTo(cx + erx, ey - ery + ery * 2 * E.cover); ctx.stroke(); }
      ctx.restore();
      ctx.beginPath(); ctx.arc(cx + pxl + erx * .22, ey + pyl - ery * .3, erx * .2, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
      if (E.lid) { ctx.beginPath(); ctx.ellipse(cx, ey - ery * .55 + ery * b * 1.0, erx * 1.06, ery * .55, 0, Math.PI, 0); ctx.fillStyle = E.lid; ctx.fill(); }
      if (E.lash) { ctx.strokeStyle = ink; ctx.lineWidth = .05; ctx.lineCap = "round"; ctx.beginPath(); ctx.ellipse(cx, ey, erx * 1.04, Math.max(.02, ry) * 1.04, 0, Math.PI * 1.05, Math.PI * 1.95); ctx.stroke(); ctx.lineWidth = .035; for (const a of [-.9, 0, .9]) { ctx.beginPath(); ctx.moveTo(cx + k * (erx * 1.0 + a * 0) + a * erx * .9, ey - ry * 1.0); ctx.lineTo(cx + k * erx * 1.25 + a * erx * 1.1, ey - ry * 1.25 - .06); ctx.stroke(); } }
    }
  }
  if (!f.noBrows) { const B = f.brow || {}, by = (B.y ?? -.34) + py - F.open * .05 - F.smile * .02; ctx.strokeStyle = B.col || cfg.hairCol || ink; ctx.lineWidth = B.w ?? .055; ctx.lineCap = "round";
    for (const k of [-1, 1]) { const cx = (k * ex + px) * sq, sl = (k < 0 ? F.bl : F.br) * .02; ctx.beginPath(); ctx.moveTo(cx - k * (B.len ?? .2), by + .02 - F.open * .04 + (B.tilt ?? 0) * k * -1); ctx.quadraticCurveTo(cx, by - (B.arch ?? .06) - F.open * .03 + sl, cx + k * (B.len ?? .2), by + .03 + (B.tilt ?? 0) * k); ctx.stroke(); } }
  const Nz = f.nose || {}; ctx.strokeStyle = Nz.col || "rgba(40,10,30,.55)"; ctx.lineWidth = .04; ctx.lineCap = "round"; ctx.beginPath(); ctx.moveTo((px) * sq - .02, .1 + py); ctx.quadraticCurveTo(px * sq + .06, .2 + py, px * sq - .02, .22 + py); ctx.stroke();
  // mouth
  const Mo = f.mouth || {}, mx = px * sq, my = (Mo.y ?? .5) + py, mw = (Mo.w ?? .27) * (1 + .22 * F.smile), op = F.open * (Mo.open ?? .4), up = F.smile * .12;
  ctx.beginPath(); ctx.moveTo(mx - mw, my - up); ctx.quadraticCurveTo(mx, my + .02 + up * .6, mx + mw, my - up);
  if (op > .04 || F.smile > .55) { const d = Math.max(op, .05 + F.smile * .12); ctx.quadraticCurveTo(mx, my + .04 + d * 1.5 + F.smile * .1, mx - mw, my - up); ctx.closePath(); ctx.fillStyle = Mo.inner || "#5a1230"; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = .045; ctx.lineJoin = "round"; ctx.stroke();
    ctx.save(); ctx.clip(); ctx.fillStyle = "#fff"; ctx.fillRect(mx - mw, my - up - .02, mw * 2, .1 + d * .2); ctx.beginPath(); ctx.ellipse(mx, my + d * 1.5 + .14, mw * .6, d * 1.2 + .08, 0, 0, 7); ctx.fillStyle = Mo.tongue || "#e8647c"; ctx.fill(); ctx.restore(); }
  else { ctx.strokeStyle = ink; ctx.lineWidth = .05; ctx.lineCap = "round"; ctx.stroke(); }
  if (Mo.lip) { ctx.strokeStyle = Mo.lip; ctx.lineWidth = .028; ctx.beginPath(); ctx.moveTo(mx - mw * .98, my - up); ctx.quadraticCurveTo(mx, my + .02 + up * .6, mx + mw * .98, my - up); ctx.stroke(); }
}
const HEAD = [[0, -1], [.5, -.92], [.86, -.62], [.98, -.1], [.88, .38], [.58, .8], [.26, .98], [0, 1.02], [-.26, .98], [-.58, .8], [-.88, .38], [-.98, -.1], [-.86, -.62], [-.5, -.92]];

// ---------------------------------------------------------------- main draw
export function drawVector(ctx0, rig, L, aspect, norm, t = 0) {
  const cfg = rig.cfg; FLAT = !!cfg.flat;
  if (!cfg._pat) { cfg._pat = 1; resolvePatterns(cfg, ctx0); }
  const GQ = cfg.gouache && GLOW ? gouacheBegin(ctx0) : null, inkOps = []; const PQ = cfg.pixel ? pixelBegin(cfg.pixel) : null; let ctx = GQ ? GQ.ctx : PQ || ctx0; const aux = auxOf(L), dyn = rig._dyn || (rig._dyn = {}), ink = cfg.ink || INK, S = solveVector(cfg, L, aspect, norm, aux, dyn, t);
  stepDyn(dyn, S, t);
  const HF = headFrame(S), look = cl(aux.yaw * .8 + aux.turn * .35, -1, 1), pitch = cl(aux.pitch, -1, 1), Rr = S.head.r, F = faceState(aux, S, t, cfg);
  const lag = springs(dyn, "lag", { x: S.head.c.x, y: S.head.c.y }, dyn.dt, 70, 6).v, lagOff = k => { const d = HF.inv({ x: S.head.c.x + (lag.x - S.head.c.x) * k, y: S.head.c.y + (lag.y - S.head.c.y) * k }); return d; };
  const strands = simStrands(cfg, dyn, S, HF, look), legAng = {};
  for (const s of ["L", "R"]) { const d = S.leg[s].d1; legAng[s] = { ang: Math.atan2(d.x, d.y) }; }
  // head-frame drawing: ctx transform = head centre, roll, radius
  const inHead = (fn, c = ctx) => { c.save(); c.translate(S.head.c.x, S.head.c.y); c.rotate(S.head.rot); c.scale(Rr, Rr); fn(); c.restore(); };
  const headShapes = (list, filt) => inHead(() => { for (const sh of list) { if (filt && !filt(sh)) continue; const pr = (sh.par ?? 0) * look * .32, lg = sh.lag ? lagOff(sh.lag) : { x: 0, y: 0 }; const sq = 1 - .08 * Math.abs(look); const M = q => ({ x: q.x * sq + lg.x, y: q.y + pitch * (sh.pit ?? 0) * .12 + lg.y }); drawShape(ctx, sh, M, 1, pr); } });
  const sc = cfg.scale ?? 1, armSpec = cfg.arms, legSpec = cfg.legs;
  const strandPass = z => { for (const st of strands) if ((st.sd.z || "back") === z) drawStrand(ctx, rig, st, sc, Rr); };
  if (cfg.shadow === true) { const gy = cfg.groundY, hx = S.Hp.x, hgt = clampHeight(gy - S.leg.L.p2.y, gy - S.leg.R.p2.y), k = 1 - cl(hgt / 500, 0, .6); ctx.save(); ctx.beginPath(); ctx.ellipse(hx, gy - 4, 190 * k, 30 * k, 0, 0, 7); ctx.fillStyle = cfg.shadowCol || "rgba(30,10,60,.16)"; ctx.fill(); ctx.restore(); }
  // 1) behind everything: back strands, back hair
  strandPass("back"); headShapes(cfg.head.back || []);
  // 2) legs + shoes
  for (const s of ["L", "R"]) { const lg = S.leg[s]; drawLimb(ctx, rig, legSpec, lg.root, lg.p1, lg.p2, sc, "leg"); }
  for (const s of ["L", "R"]) { const lg = S.leg[s]; drawShoe(ctx, rig, lg.p2, lg.d2, s, (cfg.shoe && cfg.shoe.scale || 1) * sc); }
  // 3) back skirts
  (cfg.skirts || []).forEach((sk, i) => { if ((sk.z || "back") === "back") drawSkirt(ctx, rig, S, sk, dyn, "sk" + i, legAng); });
  // 4) torso silhouette + body shapes
  const T = cfg.torso, prof = T.profile, ts = [], N = 14, tmin = prof[0][0], tmax = prof[prof.length - 1][0];
  const sil = [], silR = []; for (let i = 0; i <= N; i++) { const tt = lerp(tmin, tmax, i / N); sil.push(S.Q(tt, -1)); silR.push(S.Q(tt, 1)); }
  const silhouette = [...sil, ...silR.reverse()];
  const torsoPath = () => { ctx.beginPath(); smoothPath(ctx, silhouette, true, .45); };
  ctx.save(); torsoPath(); if (!FLAT) { ctx.strokeStyle = ink; ctx.lineWidth = (T.ol ?? 5) * 2; ctx.lineJoin = "round"; ctx.stroke(); }
  const baseF = fillOf(ctx, T.f, q => S.Q(q.y, q.x)); ctx.fillStyle = baseF || "#999"; ctx.fill(); ctx.restore();
  const torsoShapes = z => { for (const sh of T.shapes || []) { if ((sh.z || "in") !== z) continue; ctx.save(); if (sh.clip !== false && z === "in") { torsoPath(); ctx.clip(); }
    const M = q => S.Q(q.y, q.x, sh.d ?? 0); drawShape(ctx, sh, M, sc, 0); ctx.restore(); } };
  torsoShapes("in");
  // soft cel-shade on the right side of the torso
  if (!FLAT) { ctx.save(); torsoPath(); ctx.clip(); ctx.beginPath(); { const a = [], b = []; for (let i = 0; i <= 8; i++) { const tt = lerp(tmin, tmax, i / 8); a.push(S.Q(tt, .42)); b.push(S.Q(tt, 1.1)); } polyPath(ctx, [...a, ...b.reverse()], true); } ctx.fillStyle = "rgba(20,5,40,.13)"; ctx.fill(); ctx.restore(); }
  // 5) neck (skin), then things that sit over the neck line (collars, necklaces)
  { const nb = S.Q(.9, 0), hc = S.head.c, nw = (cfg.rest.neckW ?? 46) * sc; drawTube(ctx, centerline(nb, mix2(nb, hc, .5), add(hc, mul(rot({ x: 0, y: 1 }, S.head.rot), -Rr * -.55)), 10, 8), { w: nw, f: cfg.neckSkin || cfg.skin, cap: "f", sh: 1, shA: .22 }, 1, ink, 5); }
  torsoShapes("over");
  (cfg.skirts || []).forEach((sk, i) => { if (sk.z === "front") drawSkirt(ctx, rig, S, sk, dyn, "sk" + i, legAng); });
  const hd = cfg.head, sqh = 1 - .08 * Math.abs(look);
  const drawHeadPart = () => {
  // 6) head: ears, face base, face details, hair/hat shapes; strands in front
  inHead(() => {
    if (hd.ears !== false) for (const k of [-1, 1]) { ctx.beginPath(); const E_ = hd.ear || { x: .98, y: .08, r: [.13, .19], rot: .15 }; ctx.ellipse((k * E_.x + look * .32 * .5) * sqh, E_.y, E_.r[0], E_.r[1], k * E_.rot, 0, 7); ctx.fillStyle = cfg.skin; ctx.fill(); if (!FLAT) { ctx.strokeStyle = ink; ctx.lineWidth = .05; ctx.stroke(); } }
    ctx.beginPath(); smoothPath(ctx, (hd.shape || HEAD).map(p => ({ x: p[0] * sqh + look * .06, y: p[1] })), true, .5); if (!FLAT) { ctx.strokeStyle = ink; ctx.lineWidth = .1; ctx.lineJoin = "round"; ctx.stroke(); } ctx.fillStyle = fillOf(ctx, hd.skinFill || cfg.skin, q => q); ctx.fill();
    if (!FLAT) { ctx.save(); ctx.beginPath(); smoothPath(ctx, (hd.shape || HEAD).map(p => ({ x: p[0] * sqh + look * .06, y: p[1] })), true, .5); ctx.clip(); { const g = ctx.createLinearGradient(.2, 0, 1.0, 0); g.addColorStop(0, "rgba(60,10,40,0)"); g.addColorStop(1, "rgba(60,10,40,.16)"); ctx.fillStyle = g; ctx.fillRect(-1.2, -1.2, 2.4, 2.4); } ctx.restore(); }
    ctx.globalAlpha = 1;
  });
  headShapes(hd.under || []);
  if (GQ) inkOps.push(c => inHead(() => drawFace(c, cfg, F, look, pitch, S, t), c)); else inHead(() => drawFace(ctx, cfg, F, look, pitch, S, t));
  headShapes(hd.front || []);
  strandPass("front");
  };
  const drawArmsPart = () => {
  // 7) arms (sleeves are layers) and hands
  for (const s of ["L", "R"]) { const a = S.arm[s]; drawLimb(ctx, rig, armSpec, a.root, a.p1, a.p2, sc, "arm"); }
  for (const s of ["L", "R"]) { const a = S.arm[s]; let g = s === "L" ? aux.gL : aux.gR, name; if (g > 0 && g < GNAME.length) name = GNAME[g]; else if (g === 0) name = "relaxed"; else name = a.p2.y < S.head.c.y + Rr * 1.4 ? "open" : "relaxed"; drawHand(ctx, rig, a.p2, a.d2, s, name, sc); }
  };
  if (cfg.headLast) { drawArmsPart(); drawHeadPart(); } else { drawHeadPart(); drawArmsPart(); }
  headShapes(hd.top || []);
  if (GQ) gouacheEnd(GQ, ctx0, cfg.gouache);
  if (PQ) pixelEnd(ctx0, cfg.pixel);
  if (cfg.edLines) edLines(ctx0, S, cfg.edLines);
  if (cfg.gouache) { if (cfg.gouache.lines) gouacheLines(ctx0, S, cfg.gouache, aux); for (const f of inkOps) f(ctx0); }
}

// ---------------------------------------------------------------- gouache (6b): fills go to an offscreen canvas, get a grainy warm edge glow, then ink lines are drawn on top
export let GLOW = true; export const setGlow = v => { GLOW = !!v; }; // ?glow=0 draws the gouache characters as plain colour blocks (for slow phones)
let GP = null; const GPS = new Map(); // one set of work canvases per output size (carousel cards, studio, trim, export)
const mkCanvas = (w, h) => { const c = typeof document !== "undefined" ? document.createElement("canvas") : new OffscreenCanvas(w, h); c.width = w; c.height = h; return c; };
function gouacheBegin(ctx0) {
  const cv = ctx0.canvas; if (!cv || !ctx0.getTransform || !cv.width) return null;
  const key = cv.width + "x" + cv.height; GP = GPS.get(key);
  if (!GP) {
    if (GPS.size >= 4) GPS.delete(GPS.keys().next().value);
    GP = { cv: null, ctx: null, sm: null, smc: null, rim: null, rimc: null, sil: null, silc: null, W: 0, H: 0, sw: 0, sh: 0, noise: null, a: null, b1: null, b2: null, tmp: null }; GPS.set(key, GP);
    GP.W = cv.width; GP.H = cv.height; GP.cv = mkCanvas(GP.W, GP.H); GP.ctx = GP.cv.getContext("2d");
    GP.sw = Math.max(8, Math.ceil(GP.W * .25)); GP.sh = Math.max(8, Math.ceil(GP.H * .25));
    for (const k of ["sm", "rim", "sil"]) { GP[k] = mkCanvas(GP.sw, GP.sh); GP[k + "c"] = GP[k].getContext("2d", k === "sm" ? { willReadFrequently: true } : undefined); }
    const n = GP.sw * GP.sh; GP.a = new Float32Array(n); GP.b1 = new Float32Array(n); GP.b2 = new Float32Array(n); GP.tmp = new Float32Array(n);
    // smooth value noise (two octaves), fixed in screen space like the sheet's feTurbulence
    const rnd = (() => { let s = 1234567; return () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296; })(), g = [10, 3, 1].map(c => { const w = Math.ceil(GP.sw / c) + 2, h = Math.ceil(GP.sh / c) + 2, v = new Float32Array(w * h); for (let i = 0; i < v.length; i++) v[i] = rnd(); return { c, w, v }; });
    GP.noise = new Float32Array(n);
    for (let y = 0; y < GP.sh; y++) for (let x = 0; x < GP.sw; x++) { let acc = 0; g.forEach((o, gi) => { const fx = x / o.c, fy = y / o.c, ix = fx | 0, iy = fy | 0, tx = fx - ix, ty = fy - iy, V = (a, b) => o.v[(iy + b) * o.w + ix + a], m = V(0, 0) * (1 - tx) * (1 - ty) + V(1, 0) * tx * (1 - ty) + V(0, 1) * (1 - tx) * ty + V(1, 1) * tx * ty; acc += m * [.5, .3, .2][gi]; }); GP.noise[y * GP.sw + x] = acc; }
  }
  const g = GP.ctx; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, GP.W, GP.H); g.setTransform(ctx0.getTransform());
  return { ctx: g, k: Math.abs(ctx0.getTransform().a) || 1 };
}
function boxBlur(src, dst, tmp, w, h, r) {
  r = Math.max(1, Math.round(r)); const inv = 1 / (2 * r + 1);
  for (let y = 0; y < h; y++) { const o = y * w; let s = 0; for (let x = -r; x <= r; x++) s += src[o + Math.min(w - 1, Math.max(0, x))]; for (let x = 0; x < w; x++) { tmp[o + x] = s * inv; s += src[o + Math.min(w - 1, x + r + 1)] - src[o + Math.max(0, x - r)]; } }
  for (let x = 0; x < w; x++) { let s = 0; for (let y = -r; y <= r; y++) s += tmp[Math.min(h - 1, Math.max(0, y)) * w + x]; for (let y = 0; y < h; y++) { dst[y * w + x] = s * inv; s += tmp[Math.min(h - 1, y + r + 1) * w + x] - tmp[Math.max(0, y - r) * w + x]; } }
}
const hexRGB = h => { const n = parseInt(h.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
function gouacheEnd(Q, ctx0, o) {
  const { sw, sh, W, H } = GP, f = sw / W, k = Q.k, g = GP.ctx;
  GP.smc.setTransform(1, 0, 0, 1, 0, 0); GP.smc.clearRect(0, 0, sw, sh); GP.smc.imageSmoothingEnabled = true; GP.smc.imageSmoothingQuality = "high"; GP.smc.drawImage(GP.cv, 0, 0, W, H, 0, 0, sw, sh);
  const px = GP.smc.getImageData(0, 0, sw, sh).data;
  // work only inside the character's bounding box (small-canvas pixels), padded by the blur radius
  let x0 = sw, y0 = sh, x1 = -1, y1 = -1; for (let y = 0; y < sh; y++) { const r = y * sw * 4 + 3; for (let x = 0; x < sw; x++) if (px[r + x * 4] > 3) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return;
  const rS = (o.edge ?? 5) * k * f, rC = (o.band ?? 17) * k * f, m = Math.ceil(rC * 1.3 + rS) + 3;
  x0 = Math.max(0, x0 - m); y0 = Math.max(0, y0 - m); x1 = Math.min(sw - 1, x1 + m); y1 = Math.min(sh - 1, y1 + m);
  const cw = x1 - x0 + 1, ch = y1 - y0 + 1, n = cw * ch, a = GP.a, b1 = GP.b1, b2 = GP.b2, tmp = GP.tmp;
  for (let y = 0; y < ch; y++) { const r = (y + y0) * sw + x0, o2 = y * cw; for (let x = 0; x < cw; x++) a[o2 + x] = px[(r + x) * 4 + 3] / 255; }
  boxBlur(a, b1, tmp, cw, ch, rS); boxBlur(a, b2, tmp, cw, ch, rC * .6); boxBlur(b2, b2, tmp, cw, ch, rC * .6);
  const [gr, gg, gb] = hexRGB(o.glow || "#FFD27A"), A = (o.glowA ?? .5) * 255, noise = GP.noise, rimI = GP.rimc.createImageData(cw, ch), silI = GP.silc.createImageData(cw, ch), rd = rimI.data, sd = silI.data;
  const ss = (e0, e1, x) => { x = (x - e0) / (e1 - e0); return x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x); };
  for (let y = 0; y < ch; y++) for (let x = 0; x < cw; x++) {
    const i = y * cw + x, nz = noise[(y + y0) * sw + x + x0] - .5, sil = ss(.3, .44, b1[i] + nz * .42), core = ss(.5, .9, b2[i] + nz * .75), j = i * 4;
    rd[j] = gr; rd[j + 1] = gg; rd[j + 2] = gb; rd[j + 3] = A * sil * (1 - core); sd[j] = sd[j + 1] = sd[j + 2] = 255; sd[j + 3] = 255 * sil;
  }
  GP.rimc.clearRect(0, 0, sw, sh); GP.silc.clearRect(0, 0, sw, sh); GP.rimc.putImageData(rimI, x0, y0); GP.silc.putImageData(silI, x0, y0);
  const sx = W / sw, sy = H / sh, DX = Math.floor(x0 * sx), DY = Math.floor(y0 * sy), DW = Math.min(W - DX, Math.ceil(cw * sx) + 1), DH = Math.min(H - DY, Math.ceil(ch * sy) + 1);
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.imageSmoothingEnabled = true; g.beginPath(); g.rect(DX, DY, DW, DH); g.clip();
  g.globalCompositeOperation = "source-atop"; g.drawImage(GP.rim, x0, y0, cw, ch, x0 * sx, y0 * sy, cw * sx, ch * sy);
  g.globalCompositeOperation = "destination-in"; g.drawImage(GP.sil, x0, y0, cw, ch, x0 * sx, y0 * sy, cw * sx, ch * sy);
  g.restore();
  ctx0.save(); ctx0.setTransform(1, 0, 0, 1, 0, 0); ctx0.drawImage(GP.cv, DX, DY, DW, DH, DX, DY, DW, DH); ctx0.restore();
}
function gouacheLines(c, S, o, aux) {
  const INKC = o.ink || "#16100E"; c.save(); c.strokeStyle = INKC; c.lineWidth = o.lw ?? 7; c.lineCap = c.lineJoin = "round";
  const P = (p, d, a, b) => ({ x: p.x + d.x * a + -d.y * b, y: p.y + d.y * a + d.x * b });
  for (const s of ["L", "R"]) {
    const lg = S.leg[s], ar = S.arm[s], cx = S.Hp.x;
    const dk = nrm(sub(lg.p1, lg.root)), dsh = nrm(sub(lg.p2, lg.p1)), out = lg.p1.x < cx ? -1 : 1;
    if (o.knee !== false) { const p = P(lg.p1, dsh, 0, 0), nx = { x: -dsh.y, y: dsh.x }, sg = Math.sign(nx.x * out) || 1; c.beginPath(); c.moveTo(p.x + nx.x * sg * 27, p.y + nx.y * sg * 27); c.lineTo(p.x + nx.x * sg * 9 + dsh.x * 8, p.y + nx.y * sg * 9 + dsh.y * 8); c.stroke(); }
    if (o.ankle !== false) { const e = lg.p2, nx = { x: -dsh.y, y: dsh.x }; c.beginPath(); c.moveTo(e.x - nx.x * 24 - dsh.x * 8, e.y - nx.y * 24 - dsh.y * 8); c.lineTo(e.x + nx.x * 24 - dsh.x * 8, e.y + nx.y * 24 - dsh.y * 8); c.stroke(); }
    // inner edge of the upper arm where it crosses the body
    { const A = ar.root, B = ar.p1, d = nrm(sub(B, A)), len = Math.hypot(B.x - A.x, B.y - A.y), nx = { x: -d.y, y: d.x }, sg = (A.x < cx ? -1 : 1), off = 25; c.beginPath(); for (let i = 0; i <= 8; i++) { const q = .14 + .66 * i / 8, x = A.x + d.x * len * q + nx.x * sg * off, y = A.y + d.y * len * q + nx.y * sg * off; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
    // curled finger bumps on the mitt
    if (o.bumps !== false) { const d = ar.d2, W = ar.p2, hc = { x: W.x + d.x * 22, y: W.y + d.y * 22 }, nx = { x: -d.y, y: d.x }, ang = Math.atan2(d.y, d.x); c.lineWidth = (o.lw ?? 7) * .8; for (const k of [-1, 0, 1]) { const bx = hc.x + d.x * 21 + nx.x * k * 19, by = hc.y + d.y * 21 + nx.y * k * 19; c.beginPath(); c.arc(bx, by, 9.5, ang - Math.PI * .5, ang + Math.PI * .5); c.stroke(); } }
  }
  c.restore();
}

// ---------------------------------------------------------------- 7a "editorial wide-leg": printed fills ("pat:stripes|dots|check:<base>:<ink>") and a few ink lines (trouser seam, pocket)
function resolvePatterns(cfg, ctx0) {
  if (!ctx0.createPattern) return; const cache = {};
  const make = key => {
    if (cache[key]) return cache[key]; const [, kind, a, b] = key.split(":"), Q = 2, w = (kind === "stripes" ? 80 : kind === "dots" ? 46 : 80) * Q, h = (kind === "stripes" ? 46 : kind === "dots" ? 46 : 80) * Q, cv = mkCanvas(w, h), g = cv.getContext("2d");
    g.fillStyle = a; g.fillRect(0, 0, w, h); g.fillStyle = b;
    if (kind === "stripes") g.fillRect(0, 0, w, 21 * Q); else if (kind === "dots") { g.beginPath(); g.arc(23 * Q, 23 * Q, 9 * Q, 0, 7); g.fill(); } else { g.globalAlpha = .55; g.fillRect(0, 0, w, 26 * Q); g.fillRect(0, 0, 26 * Q, h); }
    const p = ctx0.createPattern(cv, "repeat"); if (p && p.setTransform && typeof DOMMatrix !== "undefined") p.setTransform(new DOMMatrix().rotate(kind === "stripes" ? 8 : 0).scale(1 / Q)); return (cache[key] = p || a);
  };
  const walk = o => { if (!o || typeof o !== "object") return; for (const k of Object.keys(o)) { const v = o[k]; if (typeof v === "string" && v.startsWith("pat:")) o[k] = make(v); else walk(v); } };
  walk(cfg.torso); walk(cfg.arms); walk(cfg.legs);
}
function edLines(c, S, o) {
  c.save(); c.strokeStyle = o.ink || "#111"; c.lineWidth = o.w ?? 5; c.lineCap = c.lineJoin = "round";
  if (o.seam) { const l = S.leg.R, [a, b] = o.seam; c.beginPath(); for (let i = 0; i <= 12; i++) { const t = a + (b - a) * i / 12, u = 1 - t, x = u * u * l.root.x + 2 * u * t * l.p1.x + t * t * l.p2.x, y = u * u * l.root.y + 2 * u * t * l.p1.y + t * t * l.p2.y; i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); }
  if (o.pocket) { const p = S.Q(.3, .3), q = S.Q(.1, .64); c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(q.x, q.y); c.stroke(); }
  c.restore();
}

// ---------------------------------------------------------------- pixel (10c): the flat character is drawn small, every cell of a coarse grid takes the nearest colour of the
// character's own palette (ink wins when a cell is at least 18% ink), gets 3 tones (shade on the lower/right edge, light on the upper/left edge) and a darker
// outline in its own colour around the silhouette. The grid is fixed in character space (like a sprite sheet), so the character moves across it.
const PXM = new Map(); let PXS = null;
const mixHex = (a, b, t) => { const x = hexRGB(a), y = hexRGB(b); return x.map((c, i) => Math.round(c + (y[i] - c) * t)); };
function pixelTones(o) {
  if (o._tn) return o._tn;
  return o._tn = o.pal.map((h, i) => i === 0 ? { base: hexRGB(h), shade: hexRGB("#120C16"), light: [46, 36, 54], line: [0, 0, 0], ref: hexRGB(h) } : { base: hexRGB(h), shade: mixHex(h, "#3A1446", .36), light: mixHex(h, "#FFF4C2", .34), line: mixHex(h, "#1A0A1E", .62), ref: hexRGB(h) });
}
function pixelBegin(o) {
  const ss = o.ss || 4, W = o.cols * ss, H = o.rows * ss, key = W + "x" + H + "/" + o.pal.length; let P = PXM.get(key);
  if (!P) { P = { cv: mkCanvas(W, H), tiny: mkCanvas(o.cols, o.rows), W, H, near: new Map(), cell: new Int16Array(o.cols * o.rows), cnt: new Int32Array(o.pal.length) }; P.g = P.cv.getContext("2d", { willReadFrequently: true }); P.tc = P.tiny.getContext("2d"); P.img = P.tc.createImageData(o.cols, o.rows); PXM.set(key, P); }
  PXS = P; const g = P.g, s = ss / o.cell; g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = "source-over"; g.globalAlpha = 1; g.clearRect(0, 0, W, H); g.setTransform(s, 0, 0, s, -o.x * s, -o.y * s);
  return g;
}
function pixelEnd(ctx0, o) {
  const P = PXS, { cols, rows } = o, ss = o.ss || 4, W = P.W, d = P.g.getImageData(0, 0, W, P.H).data, T = pixelTones(o), n = T.length, near = P.near, g = P.cell, cnt = P.cnt, half = ss * ss / 2, inkMin = ss * ss * (o.ink ?? .18);
  g.fill(-1);
  for (let cy = 0; cy < rows; cy++) for (let cx = 0; cx < cols; cx++) {
    cnt.fill(0); let op = 0;
    for (let sy = 0; sy < ss; sy++) { let i = ((cy * ss + sy) * W + cx * ss) * 4; for (let sx = 0; sx < ss; sx++, i += 4) {
      if (d[i + 3] < 128) continue; op++; const c = (d[i] << 16) | (d[i + 1] << 8) | d[i + 2]; let j = near.get(c);
      if (j === undefined) { let best = 1e9; j = 0; for (let q = 0; q < n; q++) { const p = T[q].ref, e = (p[0] - d[i]) ** 2 + (p[1] - d[i + 1]) ** 2 + (p[2] - d[i + 2]) ** 2; if (e < best) { best = e; j = q; } } if (near.size > 6000) near.clear(); near.set(c, j); }
      cnt[j]++; } }
    if (op < half) continue; let j = 0; if (cnt[0] < inkMin) { let m = -1; for (let q = 1; q < n; q++) if (cnt[q] > m) { m = cnt[q]; j = q; } } g[cy * cols + cx] = j;
  }
  const o2 = P.img.data; o2.fill(0); const at = (x, y) => x < 0 || y < 0 || x >= cols || y >= rows ? -1 : g[y * cols + x], put = (x, y, c) => { const i = (y * cols + x) * 4; o2[i] = c[0]; o2[i + 1] = c[1]; o2[i + 2] = c[2]; o2[i + 3] = 255; };
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const j = g[y * cols + x];
    if (j < 0) { for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) { const q = at(x + dx, y + dy); if (q >= 0) { put(x, y, T[q].line); break; } } continue; }
    const t = T[j]; let c = t.base;
    if (j) { const up = at(x, y - 1) === j, dn = at(x, y + 1) === j, lf = at(x - 1, y) === j, rt = at(x + 1, y) === j; if ((!rt && lf) || (!dn && up)) c = t.shade; else if ((!up && dn) || (!lf && rt)) c = t.light; }
    put(x, y, c);
  }
  P.tc.putImageData(P.img, 0, 0); ctx0.save(); ctx0.imageSmoothingEnabled = false; ctx0.drawImage(P.tiny, 0, 0, cols, rows, o.x, o.y, cols * o.cell, rows * o.cell); ctx0.restore();
}
