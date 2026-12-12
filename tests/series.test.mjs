// Run: node tests/series.test.mjs   (the pick screen has two rows: every character of the gouache series pairs with a flat one)
import { readFileSync, existsSync } from "node:fs";
const list = JSON.parse(readFileSync(new URL("../config/characters.json", import.meta.url))).characters; let fails = 0; const ok = (c, m) => { console.log((c ? "PASS " : "FAIL ") + m); if (!c) fails++; };
const flat = list.filter(c => !c.series), gou = list.filter(c => c.series === "gouache");
ok(flat.length === 8 && gou.length === 8, "8 editorial + 8 gouache characters");
for (const g of gou) {
  const f = flat.find(c => c.id + "-g" === g.id); ok(!!f, `${g.id} pairs with ${f && f.id}`);
  ok(f && g.name === f.name && g.music === f.music && g.card === f.card && g.premium === f.premium, `${g.id} shares name, music, card and plan with its flat twin`);
  const cj = new URL(`../${g.rig}character.json`, import.meta.url); ok(existsSync(cj) && JSON.parse(readFileSync(cj)).gouache, `${g.id} rig exists and is a gouache rig`);
}
ok(new Set(list.map(c => c.id)).size === list.length, "ids are unique"); console.log(fails ? `${fails} FAILED` : "all series tests passed"); process.exit(fails ? 1 : 0);
