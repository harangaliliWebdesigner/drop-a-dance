// Greeting-card renderer. The live preview, the studio and the exported video all use this one function.
import { drawRig } from "./rig.js";
const loadImg = src => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error("failed to load " + src)); i.src = src; });
const cache = {};
export async function loadCard(id) {
  if (cache[id]) return cache[id];
  const base = `assets/cards/${id}/`, card = await (await fetch(base + "card.json")).json(), L = card.layers, img = {};
  img.bg = await loadImg(base + L.background); img.decor = await Promise.all((L.decor || []).map(d => loadImg(base + d.file)));
  const fams = card.fonts || ["Rubik", "Heebo"]; await Promise.all(fams.map(f => document.fonts.load(`800 40px "${f}"`).catch(() => {}))); await Promise.all(fams.map(f => document.fonts.load(`400 40px "${f}"`).catch(() => {})));
  return cache[id] = { card, img };
}
const HEB = /[֐-׿]/;
function wrap(ctx, text, maxW) { const w = text.split(/\s+/).filter(Boolean), lines = []; let cur = ""; for (const x of w) { const t = cur ? cur + " " + x : x; if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = x; } } if (cur) lines.push(cur); return lines; }
function drawText(ctx, spec, raw) {
  const text = (raw || "").trim(); if (!text) return; const b = spec.box, f = spec.font || {}; let size = spec.size, lines; ctx.direction = HEB.test(text) ? "rtl" : "ltr";
  for (; size >= 22; size -= 4) { ctx.font = `${f.weight || 700} ${size}px "${f.family || "Rubik"}", "Heebo", system-ui, sans-serif`; lines = wrap(ctx, text, b.width); if ((!spec.maxLines || lines.length <= spec.maxLines) && lines.length * size * 1.1 <= b.height && lines.every(l => ctx.measureText(l).width <= b.width)) break; }
  ctx.save(); ctx.translate(b.x + b.width / 2, b.y + b.height / 2); ctx.rotate((spec.rotate || 0) * Math.PI / 180); ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.lineJoin = "round";
  const lh = size * 1.1, y0 = -((lines.length - 1) * lh) / 2, sw = spec.stroke ? (spec.strokeWidth || 8) * size / spec.size : 0;
  lines.forEach((l, i) => {
    if (spec.shadow) { ctx.fillStyle = spec.shadow.color; if (spec.stroke) { ctx.strokeStyle = spec.shadow.color; ctx.lineWidth = sw; ctx.strokeText(l, spec.shadow.dx, y0 + i * lh + spec.shadow.dy); } ctx.fillText(l, spec.shadow.dx, y0 + i * lh + spec.shadow.dy); }
    if (spec.stroke) { ctx.strokeStyle = spec.stroke; ctx.lineWidth = sw; ctx.strokeText(l, 0, y0 + i * lh); } ctx.fillStyle = spec.color; ctx.fillText(l, 0, y0 + i * lh);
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
  ctx.drawImage(img.bg, 0, 0, W, H); decor(ctx, S, "back", t);
  const pl = (studio && card.studioPlacement) || card.characterPlacement, rig = S.rig, sc = (S.charScale || 1) * pl.height / rig.cfg.heightRef;
  ctx.save(); ctx.translate(pl.x, pl.y); ctx.scale(sc, sc); ctx.translate(-(rig.cfg.centerX ?? 500), -rig.cfg.groundY); drawRig(ctx, rig, pose, aspect, norm, t); ctx.restore();
  decor(ctx, S, "front", t); S.linkRect = null;
  if (!studio) { const T = card.text; drawText(ctx, T.headline, S.headline); drawText(ctx, T.message, S.message); if (S.brand !== false) brandLine(ctx, S, W); camWindow(ctx, S); }
}
