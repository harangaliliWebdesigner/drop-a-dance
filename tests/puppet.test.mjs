// Run: node tests/puppet.test.mjs  — the puppet solver must give finite numbers and sensible face choices.
import { readFileSync } from "node:fs"; import { solvePuppet, pickFace, auxOf } from "../src/puppet.js"; import { idle, demoDance } from "../src/pose.js";
let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const cfgOf = id => JSON.parse(readFileSync(new URL(`../assets/characters-legacy/${id}/character.json`, import.meta.url)));
for (const id of ["pop80", "ballerina"]) {
const cfg = cfgOf(id); const tag = id + ": "; const norm = { ref: { x: .28125, y: .58 }, torso: .26 }, A = .5625;

const fin = o => JSON.stringify(o, (k, v) => typeof v === "number" && !Number.isFinite(v) ? "NaN" : v).indexOf('"NaN"') < 0;
ok(cfg.type === "puppet" && cfg.head.faces && cfg.arms && cfg.legs, tag + "is a puppet with faces, arms and legs");
let bad = 0; for (let t = 0; t < 12; t += .2) { const L = demoDance(t, 0); if (!fin(solvePuppet(cfg, L, A, norm, auxOf(L)))) bad++; } ok(!bad, tag + "solver finite over a demo dance");
const L0 = idle(0, 0), a0 = auxOf(L0); ok(Math.abs(a0.turn || 0) < .05, tag + "idle: no body turn");
const names = Object.keys(cfg.head.faces); ok(names.length >= 6, tag + `has ${names.length} expressions`);
for (const jaw of [-1, 0, .8]) { const f = pickFace(cfg, { jaw, smile: .5, blinkL: 0, blinkR: 0 }, { handsUp: false }, 1); ok(f && (typeof f === "string" || typeof f === "object"), tag + `pickFace works with jaw=${jaw}`); }
}
console.log(fails ? `\n${fails} FAILED` : "\nall puppet tests passed"); process.exit(fails ? 1 : 0);
