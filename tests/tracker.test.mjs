// Run: node tests/tracker.test.mjs   (simulated landmark streams; no camera or model needed)
import { PoseFilter } from "../src/tracker.js";
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, gauss = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
const FPS = 30;
let SW = null; // optional upper-body dance: {dx, dy} amplitudes in height units
function person(t, aspect, arms) { // ground truth in height units, then converted to normalized raw coords
  const cx = aspect / 2, J = {}, set = (i, x, y) => J[i] = { x, y };
  set(0, cx, .18); set(7, cx + .04, .19); set(8, cx - .04, .19); set(11, cx + .11, .30); set(12, cx - .11, .30); set(23, cx + .07, .62); set(24, cx - .07, .62);
  set(25, cx + .08, .80); set(26, cx - .08, .80); set(27, cx + .08, .97); set(28, cx - .08, .97);
  if (arms === "wave") { const a = t * 3; set(13, cx + .2, .22 + .03 * Math.sin(a)); set(15, cx + .22 + .05 * Math.sin(a * 1.3), .10 + .06 * Math.cos(a)); set(14, cx - .15, .46); set(16, cx - .16, .60); }
  else if (arms === "up") { set(13, cx + .17, .18); set(15, cx + .15, .04); set(14, cx - .17, .18); set(16, cx - .15, .04); }
  else { set(13, cx + .15, .46); set(15, cx + .16, .60); set(14, cx - .15, .46); set(16, cx - .16, .60); }
  if (SW) { const dx = SW.dx * Math.sin(2 * Math.PI * 1.2 * t), dy = SW.dy * Math.abs(Math.sin(2 * Math.PI * 1.2 * t)); for (const i of [0, 7, 8, 11, 12, 13, 14, 15, 16]) { J[i].x += dx; J[i].y += dy; } for (const i of [23, 24]) { J[i].x -= dx * .4; } }
  return J;
}
function frame(t, o) { // raw MediaPipe-like landmarks with noise / low visibility / garbage for hidden joints
  const gt = person(t, o.aspect, o.arms), lm = []; for (let i = 0; i < 33; i++) lm.push({ x: .5, y: .5, visibility: 0 });
  for (const k of Object.keys(gt)) { const i = +k, hidden = o.hidden && o.hidden.includes(i); const p = gt[i];
    const x = hidden ? p.x + gauss() * .15 : p.x + gauss() * .004, y = hidden ? Math.min(1.4, p.y + .2 + Math.abs(gauss()) * .2) : p.y + gauss() * .004;
    lm[i] = { x: x / o.aspect, y, visibility: hidden ? .05 + rnd() * .2 : .95 }; }
  return lm;
}
let fails = 0; const ok = (c, msg) => { console.log((c ? "PASS " : "FAIL ") + msg); if (!c) fails++; };
const run = (o, secs, drop) => { const f = new PoseFilter(), out = []; for (let n = 0; n < secs * FPS; n++) { const t = n / FPS, d = drop && t >= drop[0] && t < drop[1]; const r = f.update(d ? null : frame(t, o), t * 1000, o.aspect); out.push({ t, r, gt: person(t, o.aspect, o.arms) }); } return out; };
const wristErr = (out, a, from) => Math.sqrt(out.filter(o => o.t > from).reduce((s, o) => s + (o.r.L[15].x * a - o.gt[15].x) ** 2 + (o.r.L[15].y - o.gt[15].y) ** 2, 0) / out.filter(o => o.t > from).length);
for (const aspect of [.5625, 1.7778]) {
  console.log(`\n--- camera aspect ${aspect} ---`);
  let o = run({ aspect, arms: "wave" }, 6); ok(o.slice(60).every(x => x.r.state === "good"), "A full body: state 'good'");
  ok(wristErr(o, aspect, 1) < .02, `A full body: wrist follows the person (rms ${wristErr(o, aspect, 1).toFixed(4)})`);
  o = run({ aspect, arms: "wave", hidden: [23, 24, 25, 26, 27, 28] }, 6); ok(o.slice(60).every(x => x.r.state === "upper"), "B upper body only (hips+legs invisible, garbage values): state 'upper', NOT lost");
  ok(wristErr(o, aspect, 1) < .02, `B upper body: arm still tracked (rms ${wristErr(o, aspect, 1).toFixed(4)})`);
  const last = o[o.length - 1].r.L; ok(last[23].y > .5 && last[23].y < .75 && last[27].y > .85 && last[27].y < 1.15, `B upper body: hips/ankles plausible, garbage ignored (hip y ${last[23].y.toFixed(2)}, ankle y ${last[27].y.toFixed(2)})`);
  o = run({ aspect, arms: "hang", hidden: [15, 16, 25, 26, 27, 28, 23, 24] }, 5); const L = o[o.length - 1].r.L; ok(L[15].y - L[11].y > .2 && Math.abs(L[15].x - L[11].x) * aspect < .08, "D wrists out of frame: arm hangs naturally at the side");
  o = run({ aspect, arms: "up" }, 4); const U = o[o.length - 1].r.L; ok(U[15].y < U[11].y - .1, "E raised arms are followed (not forced to arms-down)");
  o = run({ aspect, arms: "wave" }, 9, [3, 4.5]); const at = t => o.find(x => Math.abs(x.t - t) < .017);
  ok(at(3.2).r.state === "lost" && Math.hypot((at(3.2).r.L[15].x - at(2.9).r.L[15].x) * aspect, at(3.2).r.L[15].y - at(2.9).r.L[15].y) < .06, "C dropout: pose is held (no freeze to demo, no jump) for the first 0.2 s");
  const h = at(4.4).r.L; ok(at(4.4).r.state === "lost" && h[15].y - h[11].y > .2 && Math.abs(h[15].x - h[11].x) * aspect < .08, "C dropout 1.4 s: arms relax to the sides");
  ok(at(4.8).r.state !== "lost", "C recovery: tracking resumes within 0.3 s");
  ok(o.every(x => Object.values(x.r.L).every(p => Number.isFinite(p.x) && Number.isFinite(p.y))), "no NaN values in any scenario");
  // ---- hidden legs are still danced ----
  { const HID = [23, 24, 25, 26, 27, 28], rng = (o, a, b, i) => { let mn = 9, mx = -9; for (const x of o.filter(q => q.t > 2)) { const v = x.r.L[i].y; mn = Math.min(mn, v); mx = Math.max(mx, v); } return mx - mn; };
    SW = null; let o = run({ aspect, arms: "hang", hidden: HID }, 7); let L2 = o[o.length - 1].r.L;
    ok(rng(o, 2, 7, 27) < .02 && rng(o, 2, 7, 28) < .02, `F still person, legs hidden: feet stay put (ankle range ${rng(o, 2, 7, 27).toFixed(4)})`);
    ok(Math.abs(L2[25].x - L2[23].x) * aspect < .05 && L2[27].y > L2[25].y && L2[25].y > L2[23].y, "F still person: legs hang straight down (no bow-legs)");
    SW = { dx: .06, dy: .02 }; o = run({ aspect, arms: "hang", hidden: HID }, 7);
    ok(rng(o, 2, 7, 27) > .04 || rng(o, 2, 7, 28) > .04, `G swaying person, legs hidden: a foot lifts (ankle range L ${rng(o, 2, 7, 27).toFixed(3)} R ${rng(o, 2, 7, 28).toFixed(3)})`);
    const lifts = side => { const ys = o.filter(q => q.t > 2).map(q => q.r.L[side].y).sort((a, b) => a - b), med = ys[ys.length >> 1]; let n = 0, prev = false; for (const x of o.filter(q => q.t > 2)) { const up = x.r.L[side].y < med - .025; if (up && !prev) n++; prev = up; } return n; };
    ok(lifts(27) >= 3 && lifts(28) >= 3, `G both feet take turns (lifts L ${lifts(27)} R ${lifts(28)})`);
    ok(o.every(x => Object.values(x.r.L).every(p => Number.isFinite(p.x) && Number.isFinite(p.y))), "G no NaN with dancing legs");
    const seg = (a, b, L) => Math.hypot((L[a].x - L[b].x) * aspect, L[a].y - L[b].y); let worst = 0; for (const x of o.filter(q => q.t > 2)) for (const [h, k, an] of [[23, 25, 27], [24, 26, 28]]) { worst = Math.max(worst, Math.abs(seg(h, k, x.r.L) - seg(k, an, x.r.L)) / Math.max(seg(h, k, x.r.L), .01)); }
    ok(worst < .35, `G thigh and shin stay the same length (max mismatch ${(worst * 100).toFixed(0)}%)`);
    SW = null; }
  const f = new PoseFilter(); const dead = []; for (let n = 0; n < 60; n++) dead.push(f.update(null, n * 33)); ok(dead.every(d => d.state === "lost") && dead[59].L[15].y - dead[59].L[11].y > .1, "never saw a person: relaxed arms-at-sides default pose");
}
console.log(fails ? `\n${fails} FAILED` : "\nall tests passed"); process.exit(fails ? 1 : 0);
