// Run: node tests/aux.test.mjs  — head yaw / pitch, body turn and the ponytail spring from simulated landmarks.
import { PoseFilter } from "../src/tracker.js";
import { pack, unpack, FRAME_LEN } from "../src/pose.js";
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const A = .5625;
function lm({ yaw = 0, pitch = 0, dz = 0, sway = 0, wScale = 1 }) { // person facing the camera; raw (unmirrored) coords
  const L = Array.from({ length: 33 }, () => ({ x: .5, y: .5, z: 0, visibility: 0 })), s = (i, x, y, z = 0) => L[i] = { x: x / A, y, z, visibility: .95 }, cx = A / 2 + sway, hw = .11 * wScale;
  const noseX = cx + yaw * .035, eyeY = .17 + pitch * .0;
  s(0, noseX, .2 + pitch * .03); s(2, cx + .025, eyeY); s(5, cx - .025, eyeY); s(7, cx + .045, .19); s(8, cx - .045, .19);
  s(11, cx + hw, .30, -dz / 2 / A); s(12, cx - hw, .30, dz / 2 / A); s(23, cx + .07, .62); s(24, cx - .07, .62); s(25, cx + .08, .8); s(26, cx - .08, .8); s(27, cx + .08, .97); s(28, cx - .08, .97);
  s(13, cx + .15, .46); s(14, cx - .15, .46); s(15, cx + .16, .6); s(16, cx - .16, .6); return L;
}
const run = (o, secs = 3) => { const f = new PoseFilter(); let r; for (let n = 0; n < secs * 30; n++) r = f.update(lm(typeof o === "function" ? o(n / 30) : o), n * 33.3, A); return { r, f }; };
let { r } = run({}); ok(Math.abs(r.L[100].x) < .05 && Math.abs(r.L[101].x) < .05, `still, facing camera: yaw ${r.L[100].x.toFixed(3)} turn ${r.L[101].x.toFixed(3)} ~ 0`);
const a1 = run({ yaw: 1.0 }).r.L[100].x, a2 = run({ yaw: -1.0 }).r.L[100].x; ok(a1 * a2 < 0 && Math.abs(a1) > .4 && Math.abs(a2) > .4, `head turn gives opposite signs and a clear value (${a1.toFixed(2)} / ${a2.toFixed(2)})`);
const t1 = run({ dz: .12, wScale: .8 }).r.L[101].x, t2 = run({ dz: -.12, wScale: .8 }).r.L[101].x; ok(t1 * t2 < 0 && Math.abs(t1) > .25 && Math.abs(t2) > .25, `body turn: sign follows shoulder depth (${t1.toFixed(2)} / ${t2.toFixed(2)})`);
const t3 = run({ dz: .02 }).r.L[101].x; ok(Math.abs(t3) < .12, `shoulder depth noise stays inside the dead zone (${t3.toFixed(3)})`);
// ponytail: shake the head sideways then stop
let maxP = 0, endP; { const f = new PoseFilter(); for (let n = 0; n < 150; n++) { const t = n / 30, sway = t < 2 ? .05 * Math.sin(t * 9) : 0, r = f.update(lm({ sway }), n * 33.3, A); if (t < 2.5) maxP = Math.max(maxP, Math.abs(r.L[101].y)); endP = r.L[101].y; } }
ok(maxP > .08, `ponytail swings when the head shakes (peak ${maxP.toFixed(2)} rad)`); ok(Math.abs(endP) < .03 && maxP < .95, `ponytail settles after the shake (end ${endP.toFixed(3)})`);
// gestures/mouth default to "unknown", extras are passed through
r = run({}).r; ok(r.L[102].x === -1 && r.L[103].x === -1, "no face/hand model: gesture and mouth are 'unknown' (-1)");
{ const f = new PoseFilter(); f.extras = { gL: 3, gR: 1, jaw: .7, smile: .5, blinkL: .8, blinkR: 0 }; const q = f.update(lm({}), 0, A); ok(q.L[102].x === 3 && q.L[103].x === .7 && q.L[104].x === .8, "extras are stored in the pose"); }
// recorded frames round-trip
{ const q = run({ yaw: .5, dz: .1, wScale: .85 }).r.L, u = unpack(pack(q)); ok(pack(q).length === FRAME_LEN && Math.abs(u[100].x - q[100].x) < 1e-5 && u[102].x === q[102].x, "aux channels survive pack/unpack"); }
const lost = (() => { const f = new PoseFilter(); for (let n = 0; n < 60; n++) f.update(lm({ yaw: 1, dz: .15, wScale: .8 }), n * 33.3, A); let q; for (let n = 60; n < 150; n++) q = f.update(null, n * 33.3, A); return q.L; })(); ok(Math.abs(lost[100].x) < .1 && Math.abs(lost[101].x) < .1, "lost person: head and body ease back to front");
console.log(fails ? `\n${fails} FAILED` : "\nall aux tests passed"); process.exit(fails ? 1 : 0);
