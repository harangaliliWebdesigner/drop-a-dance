// Shared pose helpers. A "pose" is an object {landmarkIndex: {x, y}} in raw (non-mirrored) normalized camera coordinates.
export const BODY = [0, 7, 8, 11, 12, 13, 14, 15, 16, 23, 24, 25, 26, 27, 28];
// Synthetic "landmarks" that carry the extra tracking channels (head yaw/pitch, body turn + ponytail, gestures, mouth, eyes) so they are recorded and interpolated with the body.
export const AUX = [100, 101, 102, 103, 104], AUX_DEFAULT = { 100: { x: 0, y: 0 }, 101: { x: 0, y: 0 }, 102: { x: -1, y: -1 }, 103: { x: -1, y: 0 }, 104: { x: 0, y: 0 } };
export const IDX = [...BODY, ...AUX], FRAME_LEN = IDX.length * 2;
export const pack = L => { const o = new Float32Array(FRAME_LEN); IDX.forEach((i, j) => { const p = L[i] || AUX_DEFAULT[i]; o[j * 2] = p.x; o[j * 2 + 1] = p.y; }); return o; };
export const unpack = a => { const L = {}; IDX.forEach((i, j) => L[i] = { x: a[j * 2], y: a[j * 2 + 1] }); return L; };
// Built-in demo dance (hip sway), used for previews, demo mode and tests.
export function synth(t, amp = 1) {
  const w = Math.sin(t * 5.5) * amp, a = Math.sin(t * 2.75) * amp, L = {}, s = (i, x, y) => L[i] = { x, y };
  const b = Math.sin(t * 11) * .008 * amp;
  s(0, .5 - w * .02, .2 + b); s(7, .53 - w * .02, .2 + b); s(8, .47 - w * .02, .2 + b);
  s(11, .59 - w * .02, .32 + b); s(12, .41 - w * .02, .32 + b); s(13, .66, .43 + a * .04); s(14, .34, .43 - a * .04);
  s(15, .62 + a * .08, .3 - Math.abs(a) * .12); s(16, .38 + a * .08, .3 - Math.abs(a) * .12);
  s(23, .55 + w * .045, .58); s(24, .45 + w * .045, .58); s(25, .58 + w * .02, .814); s(26, .42 + w * .02, .814); s(27, .6, 1.048 + Math.max(0, w) * .01); s(28, .4, 1.048);
  return L;
}
// A recorded dance: {aspect, times:[ms], frames:[Float32Array(FRAME_LEN)], norm}
export function poseAt(track, t) {
  const ms = t * 1000, T = track.times, n = T.length;
  if (ms <= T[0]) return unpack(track.frames[0]);
  if (ms >= T[n - 1]) return unpack(track.frames[n - 1]);
  let lo = 0, hi = n - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] <= ms) lo = m; else hi = m; }
  const k = (ms - T[lo]) / (T[hi] - T[lo]), A = track.frames[lo], B = track.frames[hi], o = new Float32Array(FRAME_LEN);
  for (let i = 0; i < FRAME_LEN; i++) o[i] = A[i] + (B[i] - A[i]) * k;
  const gj = IDX.indexOf(102) * 2, mj = IDX.indexOf(103) * 2; for (const j of [gj, gj + 1]) o[j] = (k < .5 ? A : B)[j]; if (A[mj] < 0 || B[mj] < 0) o[mj] = Math.min(A[mj], B[mj]); // gesture ids are never blended; 'unknown' mouth stays unknown
  return unpack(o);
}

// Idle pose: standing, arms relaxed at the sides, with a tiny breathing/sway motion. Used before tracking starts and for previews.
export function idle(t, amp = 1) {
  const sw = Math.sin(t * 1.6) * amp, br = Math.sin(t * 2.2) * .003 * amp, L = {}, s = (i, x, y) => L[i] = { x, y };
  s(0, .5 + sw * .004, .2 + br); s(7, .53 + sw * .004, .2 + br); s(8, .47 + sw * .004, .2 + br);
  s(11, .59 + sw * .006, .32 + br); s(12, .41 + sw * .006, .32 + br); s(13, .625 + sw * .008, .445 + br); s(14, .375 + sw * .008, .445 + br);
  s(15, .635 + sw * .012, .565); s(16, .365 + sw * .012, .565); s(23, .55 + sw * .012, .58); s(24, .45 + sw * .012, .58);
  s(25, .56 + sw * .006, .814); s(26, .44 + sw * .006, .814); s(27, .57, 1.048); s(28, .43, 1.048); L[101] = { x: 0, y: Math.sin(t * 1.6) * .06 * amp }; return L;
}
// Demo dance: starts from the idle pose (arms at the sides) and eases into the full hip-sway dance over `ramp` 0..1.
export function demoDance(t, ramp = 1) {
  const a = idle(t, 1), b = synth(t, 1), L = {}; for (const i of BODY) L[i] = { x: a[i].x + (b[i].x - a[i].x) * ramp, y: a[i].y + (b[i].y - a[i].y) * ramp }; L[101] = { x: 0, y: Math.sin(t * 5.5) * .35 * ramp + a[101].y * (1 - ramp) }; L[100] = { x: Math.sin(t * 2.75) * .3 * ramp, y: 0 }; L[102] = { x: -1, y: -1 }; return L;
}

// Blend two poses (a -> b by k, 0..1). Gesture ids are never blended: they switch at k = .5.
export function blendPose(a, b, k) {
  const o = {}; for (const i of IDX) { const p = a[i] || AUX_DEFAULT[i], q = b[i] || AUX_DEFAULT[i]; o[i] = i === 102 ? (k < .5 ? p : q) : { x: p.x + (q.x - p.x) * k, y: p.y + (q.y - p.y) * k }; }
  return o;
}
