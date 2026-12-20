// Run: node tests/vector.test.mjs   (solver of the vector "direct drive" engine; drawing is covered by the browser e2e)
import { readFileSync, readdirSync } from "node:fs"; import { solveVector } from "../src/vector.js"; import { auxOf } from "../src/puppet.js"; import { idle, synth } from "../src/pose.js";
const base8 = ["ballerina", "disco", "hiphop", "clubber", "grunge", "glamrock", "pop80", "reggae"], ids = [...base8, ...base8.map(i => i + "-px")], // second series: 10c pixel sprites
   norm = { ref: { x: .28125, y: .58 }, torso: .26 }, A = .5625;
const cfgs = Object.fromEntries(ids.map(id => [id, JSON.parse(readFileSync(new URL(`../assets/characters/${id}/character.json`, import.meta.url)))]));
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const std = a => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
const solve = (id, L, dyn = {}) => solveVector(cfgs[id], L, A, norm, auxOf(L), dyn, 0);
const fin = o => JSON.stringify(o, (k, v) => typeof v === "function" ? undefined : v).indexOf("null") < 0 && !/NaN|Infinity/.test(JSON.stringify(o, (k, v) => typeof v === "number" && !Number.isFinite(v) ? "NaN" : (typeof v === "function" ? undefined : v)));
for (const id of ids) {
  const c = cfgs[id], S = solve(id, idle(0, 0));
  ok(c.type === "vector" && c.rest && c.torso && c.legs && c.arms && c.head, `${id}: character.json has the vector sections`);
  ok(fin(S.arm) && fin(S.leg) && fin(S.head), `${id}: idle pose solves to finite numbers`);
  const gy = c.groundY - ((c.shoe.flat ? { pointe: 58, platform: 64, boot: 48, sneaker: 48, hightop: 48, sandal: 50 } : { pointe: 90, platform: 74, boot: 66, hightop: 58, sandal: 46, sneaker: 56 })[c.shoe.type] || 56) * (c.shoe.scale || 1);
  ok(Math.abs(S.leg.L.p2.y - gy) < 30 && Math.abs(S.leg.R.p2.y - gy) < 30, `${id}: standing pose puts the soles on the ground (ankle y ${S.leg.L.p2.y.toFixed(0)} vs ${gy.toFixed(0)})`);
  ok(S.arm.L.p2.y > S.Hp.y - c.rest.torso * .5 && S.arm.L.p2.y < S.Hp.y + 140, `${id}: idle pose keeps the hands at the sides`);
  ok(S.head.c.y < S.Q(1, 0).y && S.head.r === c.rest.headR, `${id}: head sits above the shoulders`);
}
// 1) direct drive: a raised arm follows the person, the elbow and wrist land where the tracked joints point
{ const id = "pop80", L = idle(0, 0); L[13] = { x: .72, y: .32 }; L[15] = { x: .85, y: .32 }; const S = solve(id, L), a = S.arm.L; // (landmark 13/15 mirror to the screen-left side? they are the *left* arm => screen-left)
  const R = S.arm.L; const dx = R.p2.x - R.root.x, dy = R.p2.y - R.root.y; ok(Math.abs(dy) < Math.abs(dx) * .35, `arm raised sideways is drawn sideways (dx ${dx.toFixed(0)}, dy ${dy.toFixed(0)})`); }
// 2) stretch: reach is amplified but capped (design is never destroyed)
{ for (const id of ids) { const L = idle(0, 0); L[13] = { x: .9, y: .1 }; L[15] = { x: 1.3, y: -.5 }; const S = solve(id, L), c = cfgs[id], l1 = Math.hypot(S.arm.L.p1.x - S.arm.L.root.x, S.arm.L.p1.y - S.arm.L.root.y), l2 = Math.hypot(S.arm.L.p2.x - S.arm.L.p1.x, S.arm.L.p2.y - S.arm.L.p1.y);
    ok(l1 <= c.rest.arm[0] * 1.62 && l2 <= c.rest.arm[1] * 1.62, `${id}: stretch is capped (upper ${l1.toFixed(0)} <= ${(c.rest.arm[0] * 1.6).toFixed(0)})`); } }
// 3) foreshortened forearm + landmark noise: the forearm must not spin
{ const angs = []; for (let n = 0; n < 300; n++) { const L = idle(0, 0); L[13] = { x: .66 + g() * .004, y: .44 + g() * .004 }; L[15] = { x: .662 + g() * .004, y: .452 + g() * .004 }; const S = solve("disco", L); angs.push(Math.atan2(S.arm.R.d2.y, S.arm.R.d2.x)); }
  ok(std(angs) < .3, `foreshortened forearm: angle jitter ${std(angs).toFixed(3)} rad (< 0.3)`); }
// 4) dancing: all channels finite for a long synthetic dance with random aux values
{ let bad = 0; for (let k = 0; k < 400; k++) { const L = synth(k / 30, 1); L[100] = { x: g() * .5, y: g() * .5 }; L[101] = { x: Math.max(-1, Math.min(1, g() * .6)), y: 0 }; for (const id of ids) { const S = solve(id, L); if (!fin(S.arm) || !fin(S.leg) || !fin(S.head)) bad++; } }
  ok(bad === 0, `400 dance frames x 8 characters: no NaN/Infinity (${bad} bad)`); }
// 5) body offset follows the person and is clamped
{ const L = idle(0, 0); for (const i of Object.keys(L)) if (+i < 100) L[i] = { x: L[i].x + .4, y: L[i].y }; const S = solve("hiphop", L), S0 = solve("hiphop", idle(0, 0)); ok(S.Hp.x !== S0.Hp.x && Math.abs(S.Hp.x - S0.Hp.x) <= .86 * cfgs.hiphop.rest.torso, `body moves with the person but stays inside the card (${(S.Hp.x - S0.Hp.x).toFixed(0)} px)`); }
// 6) quick sanity of the secondary-motion state (no exceptions on repeated and rewinding times)
{ const dyn = {}; for (const t of [0, .033, .066, .066, 5, 4, 4.03]) solveVector(cfgs.glamrock, idle(t, 1), A, norm, auxOf(idle(t, 1)), dyn, t); ok(true, "solver tolerates repeated/rewound times"); }
console.log(fails ? `\n${fails} FAILED` : "\nall vector tests passed"); process.exit(fails ? 1 : 0);
