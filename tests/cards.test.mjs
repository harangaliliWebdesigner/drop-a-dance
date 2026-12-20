// v6.7: every series has two greeting-card layouts and every layout has the four occasions, with text boxes inside the 1080x1620 card.
import { readFileSync } from "node:fs";
import { OCC, LAYOUTS } from "../src/designs.js";
const D = JSON.parse(readFileSync(new URL("../config/cards.json", import.meta.url))), chars = JSON.parse(readFileSync(new URL("../config/characters.json", import.meta.url))).characters;
const ok = (c, m) => { if (!c) { console.error("FAIL", m); process.exit(1); } };
for (const s of new Set(chars.map(c => c.series || "flat"))) { const L = Object.entries(D.layouts).filter(([, l]) => l.series === s); ok(L.length === 2, `series ${s} has two layouts`); ok(D.layouts[D.defaults[s].split("-")[0]].series === s, `default card for ${s}`); }
for (const [k, L] of Object.entries(D.layouts)) {
  ok(typeof LAYOUTS[k] === "function", `layout ${k} is drawn`);
  for (const t of Object.values(L.text)) { const b = t.box; ok(b.x >= 0 && b.y >= 0 && b.x + b.width <= 1080 && b.y + b.height <= 1620, `${k} text box inside the card`); }
  ok(L.brand.y < 1620 && L.characterPlacement.y < 1620, `${k} brand and dancer inside the card`);
}
for (const o of Object.keys(D.occasions)) { ok(OCC[o] && OCC[o].length === 4, `colours for ${o}`); ok(D.occasions[o].en && D.occasions[o].he, `headlines for ${o}`); }
console.log("cards ok:", Object.keys(D.layouts).length, "layouts ×", Object.keys(D.occasions).length, "occasions");
