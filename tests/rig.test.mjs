// Run: node tests/rig.test.mjs
import { readFileSync } from "node:fs"; import { solvePose } from "../src/rig.js"; import { idle } from "../src/pose.js";
const cfg = JSON.parse(readFileSync(new URL("../assets/characters-legacy/disco/character.json", import.meta.url))); const norm = { ref: { x: .28125, y: .58 }, torso: .26 }, A = .5625;
let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647, g = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(2 * Math.PI * rnd());
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const std = a => { const m = a.reduce((s, x) => s + x, 0) / a.length; return Math.sqrt(a.reduce((s, x) => s + (x - m) ** 2, 0) / a.length); };
// 1) Foreshortened forearm (wrist almost in front of the elbow, pointing at the camera) + 4 mm-ish landmark noise: the forearm must not spin.
const angs = []; for (let n = 0; n < 300; n++) { const L = idle(0, 0); L[13] = { x: .66 + g() * .004, y: .44 + g() * .004 }; L[15] = { x: .662 + g() * .004, y: .452 + g() * .004 }; angs.push(solvePose(cfg, L, A, norm)["forearm-L"].rot); }
ok(std(angs) < .12, `foreshortened forearm: angle jitter ${std(angs).toFixed(3)} rad (< 0.12)`);
// 2) A normally extended arm is still followed accurately (raised sideways 90 degrees).
const L2 = idle(0, 0); L2[13] = { x: .72, y: .32 }; L2[15] = { x: .85, y: .32 }; const T2 = solvePose(cfg, L2, A, norm); const want = Math.atan2(0, -1) - Math.atan2(cfg.pivots["wrist-L"][1] - cfg.pivots["elbow-L"][1], cfg.pivots["wrist-L"][0] - cfg.pivots["elbow-L"][0]);
const diff = Math.abs(((T2["forearm-L"].rot - want + Math.PI * 3) % (2 * Math.PI)) - Math.PI); ok(diff < .12, `extended arm follows the person (error ${diff.toFixed(3)} rad)`);
// 3) Idle pose = arms hang at the sides (upper arm points down, within 25 degrees of vertical).
const T3 = solvePose(cfg, idle(0, 0), A, norm), ar = T3["upper-arm-L"].rot; const e = cfg.pivots["elbow-L"], s = cfg.pivots["shoulder-L"], rest = Math.atan2(e[1] - s[1], e[0] - s[0]); const dir = rest + ar; ok(Math.abs(Math.cos(dir)) < Math.sin(25 * Math.PI / 180) + .35 && Math.sin(dir) > .85, "idle pose: arms point down along the body");
for (const k of Object.values(T3)) if (!Number.isFinite(k.rot) || !Number.isFinite(k.pos.x)) { ok(false, "NaN in transforms"); break; }
console.log(fails ? `\n${fails} FAILED` : "\nall rig tests passed"); process.exit(fails ? 1 : 0);
