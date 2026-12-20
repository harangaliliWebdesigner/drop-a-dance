// v6.7 greeting-card designs (turn 11 of the Characters sheet). Each design is drawn in code, in card space (1080x1620), so it can move on a loop:
//   poster (11a) and arch (11b) for the 10a editorial characters: flat fills, no outlines.
//   party (11c) and night (11d) for the 10c pixel characters: the whole background is one 54x81 pixel grid (20 px cells).
// The occasion (birthday, love, thanks, congrats) picks the motif, the four colours and the preset headline.
export const OCC = {
  birthday: ["#FFC20E", "#EE1C2E", "#048FD1", "#E8177D"],
  love: ["#EE1C2E", "#FF8FB1", "#C77FB5", "#FFC20E"],
  thanks: ["#0E9B4A", "#FFC20E", "#FF7A00", "#048FD1"],
  congrats: ["#048FD1", "#FFC20E", "#EE1C2E", "#B6F03C"]
};
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const toHex = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
export const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const TAU = Math.PI * 2;

// ---------------------------------------------------------------- editorial motifs (balloon, heart, flower, star)
const HEART_D = "M0 .38C-.12 .27-.62-.04-.62-.34C-.62-.6-.36-.74-.15-.63C-.06-.58 0-.5 0-.45C0-.5 .06-.58 .15-.63C.36-.74 .62-.6 .62-.34C.62-.04 .12 .27 0 .38Z"; let HEART = null;
function star(ctx, n = 5, ri = .45) { ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = -Math.PI / 2 + i * Math.PI / n, r = i % 2 ? ri : 1; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); }
function motif(ctx, occ, x, y, s, col, rotDeg) {
  ctx.save();
  if (occ === "birthday") { ctx.beginPath(); ctx.moveTo(x, y + s * 1.1); ctx.quadraticCurveTo(x - s * .35, y + s * 2, x + s * .12, y + s * 3.4); ctx.strokeStyle = "#111"; ctx.lineWidth = 5; ctx.lineCap = "round"; ctx.stroke(); }
  if (occ === "thanks") { ctx.beginPath(); ctx.moveTo(x, y + s * .4); ctx.quadraticCurveTo(x + s * .25, y + s * 1.5, x - s * .05, y + s * 2.5); ctx.strokeStyle = "#0E9B4A"; ctx.lineWidth = s * .16; ctx.lineCap = "round"; ctx.stroke(); }
  ctx.translate(x, y); ctx.rotate(rotDeg * Math.PI / 180); ctx.scale(s, s); ctx.fillStyle = col;
  if (occ === "birthday") { ctx.beginPath(); ctx.ellipse(0, 0, .8, 1, 0, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(-.16, 1.13); ctx.lineTo(.16, 1.13); ctx.lineTo(0, .95); ctx.fill(); }
  else if (occ === "love") { ctx.scale(1.5, 1.5); ctx.fill(HEART || (HEART = new Path2D(HEART_D))); }
  else if (occ === "thanks") { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * TAU / 5; ctx.beginPath(); ctx.arc(Math.cos(a) * .52, Math.sin(a) * .52, .42, 0, TAU); ctx.fill(); } ctx.fillStyle = "#FFE9C7"; ctx.beginPath(); ctx.arc(0, 0, .32, 0, TAU); ctx.fill(); }
  else { star(ctx); ctx.fill(); }
  ctx.restore();
}
function confetti(ctx, i, x, y, col, t) {
  const rot = ((i * 47 + t * 40 * (i % 2 ? 1 : -1)) % 360) * Math.PI / 180, yy = y + Math.sin(t * 1.5 + i) * 10;
  ctx.save(); ctx.translate(x, yy); ctx.rotate(rot); ctx.fillStyle = col; ctx.strokeStyle = col; const k = i % 4;
  if (k === 0) { ctx.beginPath(); ctx.arc(0, 0, 16, 0, TAU); ctx.fill(); }
  else if (k === 1) ctx.fillRect(-22, -9, 44, 18);
  else if (k === 2) { ctx.beginPath(); ctx.moveTo(0, -20); ctx.lineTo(18, 12); ctx.lineTo(-18, 12); ctx.fill(); }
  else { ctx.beginPath(); ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-17, -20, 0, 0); ctx.quadraticCurveTo(17, 20, 34, 0); ctx.lineWidth = 12; ctx.lineCap = "round"; ctx.stroke(); }
  ctx.restore();
}
function stripes(ctx, x, y, w, h, c1, c2, period, angleDeg, shift) { // c1 background, c2 stripes of half the period
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = c1; ctx.fillRect(x, y, w, h);
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(angleDeg * Math.PI / 180); const R = Math.hypot(w, h) / 2 + period, s = ((shift % period) + period) % period;
  ctx.fillStyle = c2; for (let u = -R - period + s; u < R; u += period) ctx.fillRect(u, -R, period / 2, 2 * R);
  ctx.restore();
}

// 11a · Poster: big stacked headline, pale sun behind the dancer, confetti and the motif at the edges, a striped band at the bottom for the message
function poster(ctx, t, occ, pal) {
  const [a, b, c, d] = OCC[occ], bob = i => Math.sin(t * 2 + i * 1.7) * 14, sway = i => Math.sin(t * 1.6 + i) * 6;
  ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, 1080, 1620);
  ctx.fillStyle = mix(a, "#FFFFFF", .55); ctx.beginPath(); ctx.arc(540, 1010, 370 + Math.sin(t * 1.2) * 6, 0, TAU); ctx.fill();
  [[90, 560], [170, 1250], [985, 760], [930, 1300], [110, 930], [1005, 1040]].forEach(([x, y], i) => confetti(ctx, i, x, y, [b, c, d, a][i % 4], t));
  motif(ctx, occ, 1000, 170 + bob(1), 70, b, sway(1)); motif(ctx, occ, 875, 270 + bob(0), 95, occ === "birthday" ? c : a, sway(0));
  stripes(ctx, 0, 1490, 1080, 130, a, "#FFF7E6", 60 * Math.SQRT2, -45, t * 18);
}

// 11b · Arch: cream card, a dotted arch in the character's colour, a striped rug, a flag garland and one motif rising on each side
function arch(ctx, t, occ, pal) {
  const [a, b, c, d] = OCC[occ], bg = pal.bg, bob = i => Math.sin(t * 2 + i * 1.7) * 14, sway = i => Math.sin(t * 1.6 + i) * 6;
  ctx.fillStyle = "#FBF6EC"; ctx.fillRect(0, 0, 1080, 1620);
  ctx.save(); ctx.beginPath(); ctx.moveTo(140, 1380); ctx.lineTo(140, 700); ctx.arc(540, 700, 400, Math.PI, 0); ctx.lineTo(940, 1380); ctx.closePath(); ctx.clip();
  ctx.fillStyle = bg; ctx.fillRect(140, 280, 800, 1100); ctx.fillStyle = mix(bg, "#111111", .08);
  for (let y = 300; y < 1380; y += 56) for (let x = 140; x < 940; x += 56) { ctx.beginPath(); ctx.arc(x + 28, y + 28, 7, 0, TAU); ctx.fill(); }
  ctx.restore();
  stripes(ctx, 140, 1300, 800, 80, a, mix(a, "#FFFFFF", .45), 80, 0, 0);
  const cy = 480 + Math.sin(t * 1.4) * 14, q = u => [(1 - u) ** 2 * 60 + 2 * u * (1 - u) * 540 + u * u * 1020, (1 - u) ** 2 * 250 + 2 * u * (1 - u) * cy + u * u * 250];
  ctx.beginPath(); ctx.moveTo(60, 250); ctx.quadraticCurveTo(540, cy, 1020, 250); ctx.strokeStyle = "#111"; ctx.lineWidth = 5; ctx.stroke();
  for (let i = 0; i < 9; i++) { const [x, y] = q((i + .5) / 9); ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 3 + i) * 5 * Math.PI / 180); ctx.fillStyle = [a, b, c, d][i % 4]; ctx.beginPath(); ctx.moveTo(-36, 0); ctx.lineTo(36, 0); ctx.lineTo(0, 92); ctx.fill(); ctx.restore(); }
  motif(ctx, occ, 95, 1150 + bob(0), 78, b, sway(0)); motif(ctx, occ, 985, 1040 + bob(1), 95, occ === "love" ? a : c, sway(1));
}

// ---------------------------------------------------------------- pixel backgrounds: drawn on a 54x81 grid, then scaled up 20x with no smoothing
const CW = 54, CH = 81, G = 72;
const STAMP = {
  birthday: [".AAA.", "AAAAA", "AWAAA", "AAAAA", ".AAA.", "..A..", "..s..", ".s...", "..s.."],
  love: [".AA.AA.", "AWAAAAA", "AAAAAAA", ".AAAAA.", "..AAA..", "...A..."],
  thanks: [".A.A.", "AAYAA", ".AAA.", "..G..", ".GG..", "..G..", "..G.."],
  congrats: ["...A...", "..AAA..", "AAAAAAA", ".AWAAA.", "..AAA..", ".AA.AA.", "A.....A"],
  gift: ["AA.AA", ".ARA.", "CCRCC", "CCRCC", "CCRCC"],
  cloud: ["...WWW....", ".WWWWWWWW.", "WWWWWWWWWW", ".SSSSSSSS."]
};
function pstamp(put, rows, x0, y0, col, outline = true) {
  const cmap = { A: hex(col), W: hex(mix(col, "#FFFFFF", .6)), Y: hex("#FFC20E"), G: hex("#2A9A3A"), s: hex("#1B1220"), R: hex("#FFC20E"), C: hex(col), S: hex("#D3E6FB") };
  if (col === "#FFFFFF") cmap.W = hex("#FFFFFF");
  const on = (x, y) => y >= 0 && y < rows.length && x >= 0 && x < rows[y].length && rows[y][x] !== ".";
  if (outline) { const ol = hex(mix(col, "#1A0A1E", .62)); rows.forEach((r, y) => [...r].forEach((ch, x) => { if (ch === "." || ch === "s") return; for (const [dx, dy] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) if (!on(x + dx, y + dy)) put(x0 + x + dx, y0 + y + dy, ol); })); }
  rows.forEach((r, y) => [...r].forEach((ch, x) => { const c = cmap[ch]; if (c) put(x0 + x, y0 + y, ch === "s" ? cmap.s : c); }));
}
// 11c · Party level: daytime sky, drifting clouds, flag bunting under the headline, two bobbing motifs, grass and dirt (and a gift on birthdays)
function party(put, t, occ) {
  const [a, b, c] = OCC[occ], sky = hex("#6AA8F7"), sky2 = hex("#7DB6FA");
  for (let y = 0; y < G; y++) for (let x = 0; x < CW; x++) put(x, y, (x + y * 3) % 11 === 0 ? sky2 : sky);
  const drift = Math.floor(t * 1.2), span = CW + 12;
  pstamp(put, STAMP.cloud, ((5 + drift) % span) - 10, 27, "#FFFFFF", false); pstamp(put, STAMP.cloud, ((35 + Math.floor(drift * .6)) % span) - 10, 36, "#FFFFFF", false);
  const ink = hex("#1B1220"), flip = Math.floor(t * 2);
  for (let x = 0; x < CW; x++) put(x, 19 + Math.round(2.5 * (1 - ((x - 27) / 27) ** 2)), ink);
  for (let i = 0, x = 2; x < CW - 2; i++, x += 6) {
    const y = 20 + Math.round(2.5 * (1 - ((x + 1 - 27) / 27) ** 2)), col = hex([a, b, c][i % 3]);
    put(x, y, col); put(x + 1, y, col); put(x + 2, y, col); put(x + 1, y + 1, col); put(x + 1 + ((flip + i) % 2 ? 1 : 0), y + 2, col);
  }
  const bob = i => (Math.floor(t * 2) + i) % 2;
  pstamp(put, STAMP[occ], 3, 41 + bob(0), b); pstamp(put, STAMP[occ], 45, 35 + bob(1), occ === "birthday" ? c : a);
  if (occ === "birthday") pstamp(put, STAMP.gift, 45, G - 5, c);
  const g1 = hex("#7CDB3C"), g2 = hex("#3FA632"), g3 = hex("#2A7A24"), d1 = hex("#D9822B"), d2 = hex("#9A5420"), d3 = hex("#6B3612");
  for (let x = 0; x < CW; x++) { put(x, G, x % 4 === 1 ? g2 : g1); put(x, G + 1, x % 3 === 0 ? g3 : g2); for (let y = G + 2; y < CH; y++) put(x, y, (y - G) % 3 === 2 && x % 2 ? d3 : (x + (y - G) * 2) % 4 === 0 ? d2 : d1); }
}
// 11d · Night show: banded night sky, twinkling stars, three pixel fireworks in the occasion's colours and a checkered dance floor
function night(put, t, occ) {
  const [a, b, c] = OCC[occ], s1 = hex("#120E2E"), s2 = hex("#1B1440"), s3 = hex("#2A1A5A");
  for (let y = 0; y < G; y++) for (let x = 0; x < CW; x++) put(x, y, y < 26 ? s1 : y < 50 ? s2 : s3);
  const tw = Math.floor(t * 3), wht = hex("#FFFFFF"), dim = hex("#8C86C8");
  for (let i = 0; i < 20; i++) { const x = (i * 37 + 11) % CW, y = 2 + (i * 53 + 7) % 64; put(x, y, (tw + i) % 4 === 0 ? dim : wht); }
  [[13, 32, a, 0], [41, 26, b, .5], [28, 44, c, .25]].forEach(([cx, cy, col, off]) => {
    const p = ((t / 1.8) + off) % 1, r = 1 + Math.floor(p * 7), C = hex(p < .7 ? col : mix(col, "#1B1440", .55)), L = hex(mix(col, "#FFFFFF", .5));
    if (p < .12) { put(cx, cy + Math.round((.12 - p) * 40), L); return; }
    for (let j = 0; j < 8; j++) { const ang = j * Math.PI / 4, dx = Math.cos(ang), dy = Math.sin(ang); put(cx + Math.round(dx * r), cy + Math.round(dy * r), j % 2 ? C : L); if (r > 2) put(cx + Math.round(dx * (r - 1)), cy + Math.round(dy * (r - 1)), C); }
  });
  const edge = hex(a), t1 = hex("#3A2A70"), t2 = hex("#4E3A92");
  for (let x = 0; x < CW; x++) { put(x, G, edge); for (let y = G + 1; y < CH; y++) put(x, y, (Math.floor(x / 3) + Math.floor((y - G - 1) / 2)) % 2 ? t1 : t2); }
}
let PX = null;
function pixelBg(ctx, draw, t, occ) {
  if (!PX) { const cv = typeof OffscreenCanvas !== "undefined" ? new OffscreenCanvas(CW, CH) : Object.assign(document.createElement("canvas"), { width: CW, height: CH }); PX = { cv, g: cv.getContext("2d"), img: new ImageData(CW, CH) }; }
  const o = PX.img.data, put = (x, y, c) => { if (x < 0 || y < 0 || x >= CW || y >= CH) return; const i = (y * CW + x) * 4; o[i] = c[0]; o[i + 1] = c[1]; o[i + 2] = c[2]; o[i + 3] = 255; };
  draw(put, Math.floor(t * 8) / 8, occ); PX.g.putImageData(PX.img, 0, 0);
  ctx.save(); ctx.imageSmoothingEnabled = false; ctx.drawImage(PX.cv, 0, 0, 1080, 1620); ctx.restore();
}

export const LAYOUTS = { poster, arch, party: (ctx, t, occ) => pixelBg(ctx, party, t, occ), night: (ctx, t, occ) => pixelBg(ctx, night, t, occ) };
export function drawDesign(ctx, design, t, pal) { LAYOUTS[design.layout](ctx, t, design.occ, pal || { bg: "#BFE3F5" }); }
