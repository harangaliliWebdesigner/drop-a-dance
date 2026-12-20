// Run: node tests/world.test.mjs   (?3d=1 experiment: body turn from world landmarks vs from the 2D+z landmarks; no camera needed)
import { PoseFilter } from "../src/tracker.js";
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const S = .55, aspect = .5625, FPS = 30; // 1 metre = .55 image heights
// A person rotated by yaw (rad) about the vertical axis. Returns MediaPipe-like normalized landmarks and world landmarks (metres, hip centred, y down, z towards the camera = negative).
function make(yaw) {
  const J = { 0: [0, -.62, 0], 7: [-.07, -.6, 0], 8: [.07, -.6, 0], 11: [-.2, -.42, 0], 12: [.2, -.42, 0], 13: [-.24, -.15, 0], 14: [.24, -.15, 0], 15: [-.25, .1, 0], 16: [.25, .1, 0], 23: [-.1, 0, 0], 24: [.1, 0, 0], 25: [-.1, .4, 0], 26: [.1, .4, 0], 27: [-.1, .8, 0], 28: [.1, .8, 0] };
  const lm = [], wl = []; for (let i = 0; i < 33; i++) { lm.push({ x: .5, y: .5, z: 0, visibility: 0 }); wl.push({ x: 0, y: 0, z: 0 }); }
  const c = Math.cos(yaw), s = Math.sin(yaw);
  for (const k of Object.keys(J)) { const [x0, y, z] = J[k], x = -x0, X = x * c + z * s, Z = -x * s + z * c; wl[k] = { x: X, y, z: Z };
    lm[k] = { x: (aspect / 2 + X * S) / aspect, y: .42 + y * S, z: Z * S / aspect, visibility: .95 }; }
  return { lm, wl };
}
const turnAfter = (yaw, o, withWorld = true) => { const f = new PoseFilter(o); let r; for (let n = 0; n < 90; n++) { const { lm, wl } = make(yaw); r = f.update(lm, n * 1000 / FPS, aspect, withWorld ? wl : null); } return r.L[101].x; };
const yaws = [-.7, -.35, 0, .35, .7];
const N = yaws.map(y => turnAfter(y, {})), W = yaws.map(y => turnAfter(y, { world: true }));
console.log("yaw  ", yaws.join(" "), "\nturn N", N.map(v => v.toFixed(2)).join(" "), "\nturn W", W.map(v => v.toFixed(2)).join(" "));
ok(Math.abs(W[2]) < .02, "frontal: no turn");
ok(W[0] * W[4] < 0 && W[1] * W[3] < 0, "world: left/right turns have opposite signs");
ok(W[0] < W[1] && W[1] < W[2] && W[2] < W[3] && W[3] < W[4] || W[0] > W[1] && W[1] > W[2] && W[2] > W[3] && W[3] > W[4], "world: turn grows monotonically with the real rotation");
ok(yaws.every((_, i) => Math.sign(N[i]) === Math.sign(W[i])), "world and 2D+z agree on the direction (same sign convention)");
ok(Math.abs(W[4] - N[4]) < .25 && Math.abs(W[3] - N[3]) < .25, "world and 2D+z give about the same size of turn on clean data");
const F = yaws.map(y => turnAfter(y, { world: true }, false)); ok(F.every((v, i) => Math.abs(v - N[i]) < 1e-9), "?3d=1 without world data (mock / model without it) falls back to the 2D+z turn");
const flag = new PoseFilter({ world: true }); { const { lm, wl } = make(.5); flag.update(lm, 0, aspect, wl); ok(!!flag.cmpStats(), "debug stats are collected"); }
console.log(fails ? `\n${fails} FAILED` : "\nall world tests passed"); process.exit(fails ? 1 : 0);
