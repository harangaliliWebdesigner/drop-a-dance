// Greeting-card renderer. The live preview, the studio and the exported video all use this one function.
import { drawRig } from "./rig.js";
import { drawDesign, OCC } from "./designs.js";
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("failed to load " + src)); i.src = src; });
const cache = {}; let DESIGNS = null;
export const designsConfig = async () => DESIGNS || (DESIGNS = await (await fetch("config/cards.json")).json());
// A greeting-card design id is <layout>-<occasion> (config/cards.json). Anything else is a folder in assets/cards/ (the plain backgrounds used by the pick screen and the studio).
async function designCard(id) {
  const D = await designsConfig(), [layout, occ] = id.split("-"), L = D.layouts[layout], o = D.occasions[occ]; if (!L || !o) return null;
  const T = JSON.parse(JSON.stringify(L.text)), cols = OCC[occ];
  for (const k of ["headline", "message"]) { const f = T[k].frame; if (f && /^occ\d$/.test(f.ring)) f.ring = cols[+f.ring[3]]; }
  Object.assign(T.headline, { presetEn: o.en, presetHe: o.he }); Object.assign(T.message, { presetEn: D.message.en, presetHe: D.message.he });
  return { id, name: `${L.name} · ${o.en.replace(/!$/, "")}`, series: L.series, size: { width: 1080, height: 1620 }, duration: 6, fps: 30, fonts: L.fonts, layers: { decor: [] }, design: { layout, occ }, characterPlacement: L.characterPlacement, studioPlacement: L.studioPlacement || L.characterPlacement, cam: L.cam || { x: 808, y: 1005, width: 236, height: 315, radius: 26 }, text: T, brand: L.brand };
}
export async function loadCard(id) {
  if (cache[id]) return cache[id];
  const dc = await designCard(id); let card, img = { decor: [] };
  if (dc) card = dc;
  else { const base = `assets/cards/${id}/`, L = (card = await (await fetch(base + "card.json")).json()).layers; img.bg = await loadImg(base + L.background); img.decor = await Promise.all((L.decor || []).map(d => loadImg(base + d.file))); }
  const fams = card.fonts || ["Rubik", "Heebo"]; await Promise.all(fams.flatMap(f => [800, 700, 400].map(w => document.fonts.load(`${w} 40px "${f}"`).catch(() => {}))));
  return cache[id] = { card, img };
}
const HEB = /[֐-׿]/;
function wrap(ctx, text, maxW) { const w = text.split(/\s+/).filter(Boolean), lines = []; let cur = ""; for (const x of w) { const t = cur ? cur + " " + x : x; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = x; } } if (cur) lines.push(cur); return lines; }
const famOf = f => (f.stack || [f.family || "Rubik"]).map(q => `"${q}"`).join(", ") + ', "Heebo", system-ui, sans-serif';
function rrect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
// spec options: align ("center" | "start"), valign ("middle" | "top"), upper, lh (line height), stroke, shadow,
// pill {fill,padX,padY} (rounded box behind the text), frame {fill,ring,ringW,padX,padY} (pixel box with a coloured ring), hard {color,w,drop} (pixel outline + drop shadow)
function drawText(ctx, spec, raw) {
  let text = (raw || "").trim(); if (!text) return; if (spec.upper) text = text.toUpperCase();
  const b = spec.box, f = spec.font || {}, rtl = HEB.test(text), lhK = spec.lh || 1.1; let size = spec.size, lines; ctx.direction = rtl ? "rtl" : "ltr";
  for (; size >= 22; size -= 4) { ctx.font = `${f.weight || 700} ${size}px ${famOf(f)}`; lines = wrap(ctx, text, b.width); if ((!spec.maxLines || lines.length <= spec.maxLines) && lines.length * size * lhK <= b.height && lines.every(l => ctx.measureText(l).width <= b.width)) break; }
  const lh = size * lhK, start = spec.align === "start", top = spec.valign === "top", tw = Math.max(...lines.map(l => ctx.measureText(l).width)), th = lines.length * lh;
  ctx.save(); ctx.translate(b.x + b.width / 2, b.y + b.height / 2); ctx.rotate((spec.rotate || 0) * Math.PI / 180); ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const x = start ? (rtl ? b.width / 2 : -b.width / 2) : 0, y0 = top ? -b.height / 2 + lh / 2 : -((lines.length - 1) * lh) / 2; ctx.textAlign = start ? (rtl ? "right" : "left") : "center";
  if (spec.pill) { const p = spec.pill, w = tw + 2 * p.padX, h = th + 2 * p.padY; ctx.fillStyle = p.fill; rrect(ctx, x - (start ? (rtl ? w - p.padX : p.padX) : w / 2), y0 - lh / 2 - p.padY, w, h, Math.min(h / 2, p.radius ?? 999)); ctx.fill(); }
  if (spec.frame) { const p = spec.frame, w = tw + 2 * p.padX, h = th + 2 * p.padY, X = -w / 2, Y = y0 - lh / 2 - p.padY, r = p.ringW; ctx.fillStyle = p.fill; ctx.fillRect(X - 2 * r, Y - 2 * r, w + 4 * r, h + 4 * r); ctx.fillStyle = p.ring; ctx.fillRect(X - r, Y - r, w + 2 * r, h + 2 * r); ctx.fillStyle = p.fill; ctx.fillRect(X, Y, w, h); }
  const sw = spec.stroke ? (spec.strokeWidth || 8) * size / spec.size : 0, hk = size / spec.size;
  lines.forEach((l, i) => {
    const y = y0 + i * lh;
    if (spec.hard) { const H = spec.hard, w = Math.max(2, Math.round(H.w * hk)), d = Math.round((H.drop || 0) * hk); ctx.fillStyle = H.color; if (d) for (const [dx, dy] of [[d, d], [d + w, d], [d, d + w]]) ctx.fillText(l, x + dx, y + dy); for (const [dx, dy] of [[w, 0], [-w, 0], [0, w], [0, -w], [w, w], [-w, -w], [w, -w], [-w, w]]) ctx.fillText(l, x + dx, y + dy); }
    if (spec.shadow) { ctx.fillStyle = spec.shadow.color; if (spec.stroke) { ctx.strokeStyle = spec.shadow.color; ctx.lineWidth = sw; ctx.strokeText(l, x + spec.shadow.dx, y + spec.shadow.dy); } ctx.fillText(l, x + spec.shadow.dx, y + spec.shadow.dy); }
    if (spec.stroke) { ctx.strokeStyle = spec.stroke; ctx.lineWidth = sw; ctx.strokeText(l, x, y); } ctx.fillStyle = spec.color; ctx.fillText(l, x, y);
  }); ctx.restore();
}
function decor(ctx, S, z, t) {
  (S.card.layers.decor || []).forEach((d, i) => {
    if ((d.z || "front") !== z) return; const im = S.img.decor[i], w = d.width, h = w * im.height / im.width, a = d.anim || {}, s = (a.speed || 1) * t * Math.PI * 2 * (S.motion === 0 ? 0 : 1), amp = (S.motion === 0 ? 0 : 1);
    ctx.save(); ctx.translate(d.x + w / 2, d.y + h / 2);
    if (a.type === "float") ctx.translate(0, Math.sin(s) * a.amplitude * amp); else if (a.type === "sway") ctx.rotate(Math.sin(s) * a.amplitude * amp); else if (a.type === "spin") ctx.rotate(s * 0.5); else if (a.type === "pulse") { const k = 1 + Math.sin(s) * a.amplitude * amp; ctx.scale(k, k); }
    ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore();
  });
}
// "I sent you my moves with Drop-a-Dance": the brand name is drawn as a link (underlined, bold). A video cannot carry a clickable link, so the
// live preview overlays a real <a> on the rectangle stored in S.linkRect (card px) and the share text carries the URL once the site is online.
function brandLine(ctx, S, W) {
  const b = S.card.brand, bl = S.brandLine; if (!b || !bl) return; const y = b.y, size = b.size;
  ctx.save(); ctx.globalAlpha = b.opacity; ctx.direction = "ltr"; ctx.textAlign = "left"; ctx.textBaseline = "alphabetic"; ctx.fillStyle = b.color;
  const pre = bl.prefix + " ", f1 = `500 ${size}px "Heebo", system-ui, sans-serif`, f2 = `800 ${size}px "Heebo", system-ui, sans-serif`;
  ctx.font = f1; const w1 = ctx.measureText(pre).width; ctx.font = f2; const w2 = ctx.measureText(bl.name).width, x0 = (W - w1 - w2) / 2;
  if (b.outline) { ctx.save(); ctx.strokeStyle = b.outline; ctx.lineWidth = size * .22; ctx.lineJoin = "round"; ctx.font = f1; ctx.strokeText(pre, x0, y); ctx.font = f2; ctx.strokeText(bl.name, x0 + w1, y); ctx.fillStyle = b.outline; ctx.fillRect(x0 + w1 - size * .11, y + size * .03, w2 + size * .22, Math.max(2, size * .07) + size * .22); ctx.restore(); }
  ctx.font = f1; ctx.fillText(pre, x0, y); ctx.font = f2; ctx.fillText(bl.name, x0 + w1, y);
  ctx.globalAlpha = 1; ctx.fillRect(x0 + w1, y + size * .14, w2, Math.max(2, size * .07)); ctx.restore();
  S.linkRect = { x: x0 + w1 - 6, y: y - size * 1.05, w: w2 + 12, h: size * 1.5 };
}
function camWindow(ctx, S) { // the optional small "I'm dancing" camera window (same corner as in the studio)
  const c = S.card.cam, f = S.camFrame; if (!c || !f) return; const fw = f.videoWidth || f.width, fh = f.videoHeight || f.height; if (!fw) return;
  const r = c.radius, bw = 9, rr = (x, y, w, h, q) => { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, q) : ctx.rect(x, y, w, h); };
  ctx.save(); ctx.shadowColor = "rgba(30,10,30,.35)"; ctx.shadowBlur = 24; ctx.shadowOffsetY = 8; rr(c.x - bw, c.y - bw, c.width + 2 * bw, c.height + 2 * bw, r + bw); ctx.fillStyle = "#FFF3DC"; ctx.fill(); ctx.restore();
  ctx.save(); rr(c.x, c.y, c.width, c.height, r); ctx.clip(); const k = Math.max(c.width / fw, c.height / fh), dw = fw * k, dh = fh * k;
  ctx.translate(c.x + c.width / 2, c.y + c.height / 2); ctx.scale(-1, 1); ctx.drawImage(f, -dw / 2, -dh / 2, dw, dh); ctx.restore(); // mirrored, like the studio preview
}
// ctx must be scaled so 1 unit = 1 px of the 1080x1620 card. S = {card, img, rig, headline, message, brandLine, mode, camFrame}
// S.mode === "studio": no text, bigger character (live dancing view). Anything else: the finished card.
export function renderCard(ctx, S, t, pose, aspect, norm) {
  const { card, img } = S, W = card.size.width, H = card.size.height, studio = S.mode === "studio"; ctx.clearRect(0, 0, W, H);
  if (card.design) drawDesign(ctx, card.design, S.motion === 0 ? 0 : t, S.pal); else ctx.drawImage(img.bg, 0, 0, W, H); decor(ctx, S, "back", t);
  if (S.noChar) { const T = card.text; drawText(ctx, T.headline, S.headline); drawText(ctx, T.message, S.message); return; }
  const pl = (studio && card.studioPlacement) || card.characterPlacement, rig = S.rig, sc = (S.charScale || 1) * pl.height / rig.cfg.heightRef;
  ctx.save(); ctx.translate(pl.x, pl.y); ctx.scale(sc, sc); ctx.translate(-(rig.cfg.centerX ?? 500), -rig.cfg.groundY); drawRig(ctx, rig, pose, aspect, norm, t); ctx.restore();
  decor(ctx, S, "front", t); S.linkRect = null;
  if (!studio) { const T = card.text; drawText(ctx, T.headline, S.headline); drawText(ctx, T.message, S.message); if (S.brand !== false) brandLine(ctx, S, W); camWindow(ctx, S); }
}
