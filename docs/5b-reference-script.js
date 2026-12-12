
const NS = 'http://www.w3.org/2000/svg';
const BLANK = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
const rgb = h => { h = h.slice(1); if (h.length === 3) h = h.split('').map(x => x + x).join(''); const n = parseInt(h, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; };
const hex = a => '#' + a.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lum = ([r, g, b]) => (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
const hsl = ([r, g, b]) => { r /= 255; g /= 255; b /= 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; let h = 0, s = 0; const l = (mx + mn) / 2; if (d) { s = l > .5 ? d / (2 - mx - mn) : d / (mx + mn); h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; } return [h, s, l]; };
const fromHsl = (h, s, l) => { const k = n => (n + h / 30) % 12, a = s * Math.min(l, 1 - l), f = n => l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1)); return hex([f(0) * 255, f(8) * 255, f(4) * 255]); };
const hueDist = (a, b) => { const d = Math.abs(a - b) % 360; return d > 180 ? 360 - d : d; };
const sw = el => parseFloat(el.getAttribute('stroke-width') || '1');
const isHex = v => v && v[0] === '#';
const speckle = (color, k, b, id, seed) => `<feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="1" seed="${seed || 4}" result="n${id}"/><feColorMatrix in="n${id}" type="matrix" values="0 0 0 0 ${color[0]} 0 0 0 0 ${color[1]} 0 0 0 0 ${color[2]} 0 0 0 ${k} ${b}" result="sp${id}"/><feComposite in="sp${id}" in2="SourceAlpha" operator="in" result="spk${id}"/>`;

function prep(src) {
  const doc = new DOMParser().parseFromString(src, 'image/svg+xml');
  const svg = doc.documentElement;
  svg.querySelectorAll('metadata').forEach(e => e.remove());
  let defs = svg.querySelector('defs');
  if (!defs) { defs = doc.createElementNS(NS, 'defs'); svg.insertBefore(defs, svg.firstChild); }
  const fig = doc.createElementNS(NS, 'g');
  [...svg.childNodes].forEach(n => { if (n.nodeType === 1 && (n.localName === 'defs' || n.localName === 'title')) return; fig.appendChild(n); });
  svg.appendChild(fig);
  const add = xml => { const d = new DOMParser().parseFromString(`<svg xmlns="${NS}">${xml}</svg>`, 'image/svg+xml').documentElement; [...d.childNodes].forEach(n => defs.appendChild(doc.importNode(n, true))); };
  const els = [...fig.querySelectorAll('*')];
  const stops = [...defs.querySelectorAll('stop')];
  const map = fn => {
    for (const el of els) for (const a of ['fill', 'stroke']) { const v = el.getAttribute(a); if (isHex(v)) el.setAttribute(a, fn(rgb(v), a, el)); }
    for (const st of stops) { const v = st.getAttribute('stop-color'); if (isHex(v)) st.setAttribute('stop-color', fn(rgb(v), 'fill', st)); }
  };
  const isOutline = el => { const s = el.getAttribute('stroke'); return isHex(s) && lum(rgb(s)) < .18; };
  return { doc, svg, defs, fig, els, add, map, isOutline };
}
const out = doc => URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(doc)], { type: 'image/svg+xml' }));

const STYLES = {
  riso(src) {
    const { doc, fig, els, add, map, isOutline } = prep(src);
    const I = { pink: '#FF48B0', blue: '#2E4FA3', yel: '#FFE14D', paper: '#F7F1E3', orange: '#FF7A5C', teal: '#00A99D' };
    els.forEach(el => { if (isOutline(el)) el.setAttribute('stroke-width', sw(el) * 1.1); });
    map(c => { const L = lum(c), [h, s] = hsl(c); if (L < .18) return I.blue; if (L > .82) return I.paper; if (s < .15) return L > .55 ? I.paper : I.blue; if (h < 18 || h >= 285) return I.pink; if (h < 45) return I.orange; if (h < 72) return I.yel; if (h < 175) return I.teal; return I.blue; });
    const plate = fig.cloneNode(true);
    plate.querySelectorAll('*').forEach(el => { if (el.getAttribute('fill')) el.setAttribute('fill', 'none'); if (el.getAttribute('stroke') && el.getAttribute('stroke') !== 'none') el.setAttribute('stroke', I.pink); });
    plate.setAttribute('transform', 'translate(7 5)'); plate.setAttribute('style', 'mix-blend-mode:multiply'); plate.setAttribute('opacity', '.85');
    add(`<filter id="riso" x="-5%" y="-5%" width="110%" height="110%">${speckle([.97, .95, .89], 10, -6.9, 'a')}<feMerge><feMergeNode in="SourceGraphic"/><feMergeNode in="spka"/></feMerge></filter>`);
    const wrap = doc.createElementNS(NS, 'g'); wrap.setAttribute('filter', 'url(#riso)');
    fig.parentNode.insertBefore(wrap, fig); wrap.appendChild(fig); wrap.appendChild(plate);
    return out(doc);
  },
  paper(src) {
    const { doc, fig, els, add, map } = prep(src);
    map((c, a) => { if (a === 'stroke' && lum(c) < .18) return '#FFFDF6'; const [h, s, l] = hsl(c); return fromHsl(h, s * .82, Math.min(.93, l * .9 + .08)); });
    add(`<filter id="cut" x="-10%" y="-10%" width="130%" height="130%"><feDropShadow dx="2" dy="3" stdDeviation="1.4" flood-color="#2B1A10" flood-opacity=".35"/></filter><filter id="pp" x="-10%" y="-10%" width="130%" height="130%"><feTurbulence type="fractalNoise" baseFrequency=".55" numOctaves="3" seed="7" result="n"/><feColorMatrix in="n" type="matrix" values="0.32 0 0 0 0.72  0.32 0 0 0 0.72  0.32 0 0 0 0.72  0 0 0 0 1" result="g"/><feComposite in="g" in2="SourceAlpha" operator="in" result="t"/><feBlend in="SourceGraphic" in2="t" mode="multiply" result="b"/><feDropShadow in="b" dx="7" dy="10" stdDeviation="6" flood-color="#2B1A10" flood-opacity=".35"/></filter>`);
    [...fig.children].forEach(el => { const f = el.getAttribute('fill'); if (el.localName === 'g' || (f && f !== 'none')) el.setAttribute('filter', 'url(#cut)'); });
    fig.setAttribute('filter', 'url(#pp)');
    return out(doc);
  },
  mono(src, ch) {
    const { doc, els, fig } = prep(src);
    const ink = '#232046', paper = '#FBF8F1', acc = rgb(ch.accent), accH = hsl(acc)[0];
    for (const el of els) {
      const f = el.getAttribute('fill'), st = el.getAttribute('stroke'), w = sw(el);
      if (f && f !== 'none') {
        if (isHex(f)) { const c = rgb(f), [h, s] = hsl(c); el.setAttribute('fill', lum(c) < .16 ? ink : (s > .35 && hueDist(h, accH) < 18) ? ch.accent : paper); }
        else el.setAttribute('fill', paper);
      }
      if (isHex(st)) {
        if (lum(rgb(st)) < .18) { el.setAttribute('stroke', ink); el.setAttribute('stroke-width', Math.min(w, 5)); }
        else if (w > 9) { const u = el.cloneNode(false); u.setAttribute('stroke', ink); u.setAttribute('stroke-width', w + 9); el.parentNode.insertBefore(u, el); el.setAttribute('stroke', paper); }
        else { el.setAttribute('stroke', ink); el.setAttribute('stroke-width', 3.5); }
      } else if (f && f !== 'none' && el.localName === 'path') { el.setAttribute('stroke', ink); el.setAttribute('stroke-width', 4); el.setAttribute('stroke-linejoin', 'round'); }
    }
    return out(doc);
  },
  hose(src) {
    const { doc, fig, els, add, map, isOutline } = prep(src);
    const K = '#1A1513';
    els.forEach(el => { if (isOutline(el)) el.setAttribute('stroke-width', sw(el) * 1.35); });
    map((c, a) => { const L = lum(c), [h, s] = hsl(c); if (L < .22) return K; if (L > .85) return '#FFFBF0'; if (s < .15) return L > .5 ? '#E8D9B8' : '#6B4430'; if (h < 18 || h >= 300) return '#C2332B'; if (h < 42) return L > .42 ? '#EDC096' : '#7A4A2E'; if (h < 72) return '#D89B2B'; if (h < 200) return '#4F7E78'; return '#33405E'; });
    add(`<filter id="ink" x="-8%" y="-8%" width="116%" height="116%"><feTurbulence type="fractalNoise" baseFrequency=".025" numOctaves="2" seed="3" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G" result="d"/><feMorphology in="d" operator="dilate" radius="5" result="dl"/><feFlood flood-color="${K}"/><feComposite in2="dl" operator="in" result="ct"/>${speckle([.96, .92, .82], 10, -6.9, 'h', 11)}<feMerge><feMergeNode in="ct"/><feMergeNode in="d"/><feMergeNode in="spkh"/></feMerge></filter>`);
    fig.setAttribute('filter', 'url(#ink)');
    return out(doc);
  },
  brut(src, ch) {
    const { fig, els, add, map, isOutline, doc } = prep(src);
    const accH = hsl(rgb(ch.accent))[0];
    els.forEach(el => { if (isOutline(el)) el.setAttribute('stroke-width', sw(el) * 1.4); });
    map((c, a) => { const L = lum(c), [h, s] = hsl(c); if (a === 'stroke' && L < .2) return '#000000'; if (s > .4 && L > .18 && L < .8 && hueDist(h, accH) < 22) return '#FF3D00'; if (L < .28) return '#000000'; if (L < .5) return '#7E7E7A'; if (L < .78) return '#C4C4BE'; return '#FFFFFF'; });
    add(`<filter id="blk" x="-5%" y="-5%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="3" result="a"/><feFlood flood-color="#000"/><feComposite in2="a" operator="in" result="o"/><feOffset in="o" dx="16" dy="16" result="sh"/><feMerge><feMergeNode in="sh"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    fig.setAttribute('filter', 'url(#blk)');
    return out(doc);
  },
  toon(src) {
    const { fig, els, add, map, isOutline, doc } = prep(src);
    els.forEach(el => { if (isOutline(el)) el.setAttribute('stroke-width', sw(el) * 1.7); });
    map((c, a) => { if (a === 'stroke' && lum(c) < .18) return '#120D1A'; const [h, s, l] = hsl(c); return fromHsl(h, Math.min(1, s * 1.3 + .05), l < .5 ? l * .95 : Math.min(.97, l * 1.03)); });
    add(`<filter id="toon" x="-8%" y="-8%" width="120%" height="120%"><feMorphology in="SourceAlpha" operator="dilate" radius="8" result="a"/><feFlood flood-color="#120D1A"/><feComposite in2="a" operator="in" result="o"/><feOffset in="o" dx="6" dy="7" result="sh"/><feFlood flood-color="#120D1A" flood-opacity=".35"/><feComposite in2="sh" operator="in" result="sh2"/><feMerge><feMergeNode in="sh2"/><feMergeNode in="o"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`);
    fig.setAttribute('filter', 'url(#toon)');
    return out(doc);
  }
};

const bbox = el => { const n = ((el.getAttribute('d') || '').match(/-?\d+\.?\d*/g) || []).map(Number); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i + 1 < n.length; i += 2) { x0 = Math.min(x0, n[i]); x1 = Math.max(x1, n[i]); y0 = Math.min(y0, n[i + 1]); y1 = Math.max(y1, n[i + 1]); } return { x0, y0, w: x1 - x0, h: y1 - y0 }; };
const mix = (a, b, t) => hex(rgb(a).map((v, i) => v + (rgb(b)[i] - v) * t));
const isSkin = c => { const [h, s, l] = hsl(c); return h >= 12 && h <= 42 && s > .2 && s < .8 && l > .2 && l < .85; };
function flat(src, ch, duo) {
  const { doc, fig, els, add, defs } = prep(src);
  const K = '#111111', F = ch.flat, T = mix(ch.flat, '#ffffff', .55);
  for (const el of els) {
    if (el.localName !== 'path') continue;
    const b = bbox(el), face = b.y0 > 330 && b.y0 + b.h < 620 && Math.max(b.w, b.h) < 90 && b.x0 > 430 && b.x0 + b.w < 650, small = Math.max(b.w, b.h) < 30 || face, shoe = b.y0 > 1225;
    const clipped = !!el.closest('[clip-path]');
    const f = el.getAttribute('fill'), st = el.getAttribute('stroke'), w = sw(el);
    if (small) { el.setAttribute('opacity', '0'); continue; }
    if (f && f !== 'none') el.setAttribute('fill', shoe ? K : (duo && isHex(f) && isSkin(rgb(f))) ? T : F);
    if (isHex(st)) {
      const dark = lum(rgb(st)) < .2;
      if (clipped || w < 3) el.setAttribute('stroke-opacity', '0');
      else if (dark) { el.setAttribute('stroke', K); el.setAttribute('stroke-width', Math.max(w * 1.25, 10)); }
      else if (w > 9) el.setAttribute('stroke', shoe ? K : (duo && isSkin(rgb(st))) ? T : F);
      else el.setAttribute('stroke-opacity', '0');
    }
  }
  defs.querySelectorAll('stop').forEach(s => s.setAttribute('stop-color', F));
  add(`<filter id="hand" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".035" numOctaves="2" seed="5" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="5" xChannelSelector="R" yChannelSelector="G"/></filter>`);
  fig.setAttribute('filter', 'url(#hand)');
  return out(doc);
}
STYLES.flat = (src, ch) => flat(src, ch, false);
STYLES.duo = (src, ch) => flat(src, ch, true);

const lin = v => { v /= 255; return v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); };
const oklab = c => { const [r, g, b] = c.map(lin); const l = Math.cbrt(.4122 * r + .5363 * g + .0514 * b), m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b), s = Math.cbrt(.0883 * r + .2817 * g + .6300 * b); return [.2105 * l + .7936 * m - .0041 * s, 1.978 * l - 2.4286 * m + .4506 * s, .0259 * l + .7828 * m - .8087 * s]; };
const POP = ['#111111', '#FFFFFF', '#037A44', '#E8177D', '#E5352B', '#FFC20E', '#1F4FD8', '#7EC8F0', '#7A3FC6', '#C9A7F0', '#5C2E0E', '#FFE9C7', '#00A99D', '#A6D63A', '#F28CB1', '#FF8A00', '#2A2F6B', '#B5B5B5'].map(h => [h, oklab(rgb(h))]);
const snap = c => { const p = oklab(c); let best = POP[0][0], d = 1e9; for (const [h, q] of POP) { const e = (p[0] - q[0]) ** 2 * 1.2 + (p[1] - q[1]) ** 2 * 2.2 + (p[2] - q[2]) ** 2 * 2.2; if (e < d) { d = e; best = h; } } return best; };
const skinTone = c => { const L = lum(c); return L > .62 ? '#F4A57A' : L > .4 ? '#EE7A00' : L > .25 ? '#A9520F' : '#5A2A12'; };
STYLES.pop = (src, ch) => {
  const { doc, els, defs } = prep(src);
  for (const el of els) {
    if (el.localName !== 'path') continue;
    const b = bbox(el), face = b.y0 > 330 && b.y0 + b.h < 620 && Math.max(b.w, b.h) < 90 && b.x0 > 430 && b.x0 + b.w < 650;
    const f = el.getAttribute('fill'), st = el.getAttribute('stroke'), w = sw(el);
    if (isHex(f)) {
      const c = rgb(f);
      if (face && lum(c) > .85) { el.setAttribute('opacity', '0'); continue; }
      el.setAttribute('fill', lum(c) < .16 ? '#111111' : isSkin(c) ? skinTone(c) : snap(c));
    }
    if (isHex(st)) {
      const c = rgb(st), dark = lum(c) < .2;
      if (dark) { if (face && w < 6) { el.setAttribute('stroke', '#111111'); el.setAttribute('stroke-width', 3.5); } else el.setAttribute('stroke-opacity', '0'); }
      else el.setAttribute('stroke', isSkin(c) ? skinTone(c) : snap(c));
    }
  }
  defs.querySelectorAll('stop').forEach(s => { const v = s.getAttribute('stop-color'); if (isHex(v)) s.setAttribute('stop-color', snap(rgb(v))); });
  return out(doc);
};
const POPBG = { ballerina: '#CFE3F7', disco: '#F9C9D8', hiphop: '#FFE3A3', clubber: '#D9CCF5', grunge: '#F3D9B8', glamrock: '#F6C8E8', pop80: '#BFEBDD', reggae: '#F7C2C2' };
/* ---------- reshaped rig (same schema as v5 vector.js: skeleton + tube layers + head-unit shapes) ---------- */
const r2 = n => Math.round(n * 100) / 100;
const vadd = (a, b) => [a[0] + b[0], a[1] + b[1]], vsub = (a, b) => [a[0] - b[0], a[1] - b[1]], vmul = (a, k) => [a[0] * k, a[1] * k];
const vlen = a => Math.hypot(a[0], a[1]), vnorm = a => { const l = vlen(a) || 1; return [a[0] / l, a[1] / l]; }, vlerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
const vrot = (a, deg) => { const r = deg * Math.PI / 180, c = Math.cos(r), s = Math.sin(r); return [a[0] * c - a[1] * s, a[0] * s + a[1] * c]; };
const chaikin = (p, it = 3) => { for (let k = 0; k < it; k++) { const q = [p[0]]; for (let i = 0; i < p.length - 1; i++) q.push(vlerp(p[i], p[i + 1], .25), vlerp(p[i], p[i + 1], .75)); q.push(p[p.length - 1]); p = q; } return p; };
const cumL = p => { const c = [0]; for (let i = 1; i < p.length; i++) c.push(c[i - 1] + vlen(vsub(p[i], p[i - 1]))); return c; };
const atL = (p, c, s) => { for (let i = 1; i < p.length; i++) if (c[i] >= s) return vlerp(p[i - 1], p[i], (s - c[i - 1]) / ((c[i] - c[i - 1]) || 1)); return p[p.length - 1]; };
const trim = (p, a, b) => { const c = cumL(p), L = c[c.length - 1], sa = a * L, sb = b * L, o = [atL(p, c, sa)]; for (let i = 1; i < p.length - 1; i++) if (c[i] > sa && c[i] < sb) o.push(p[i]); o.push(atL(p, c, sb)); return o; };
const prof = pr => typeof pr === 'function' ? pr : typeof pr === 'number' ? () => pr : t => { for (let i = 1; i < pr.length; i++) if (t <= pr[i][0]) { const [t0, w0] = pr[i - 1], [t1, w1] = pr[i]; return w0 + (w1 - w0) * (t - t0) / ((t1 - t0) || 1); } return pr[pr.length - 1][1]; };
const ptsD = pts => 'M' + pts.map(q => r2(q[0]) + ' ' + r2(q[1])).join('L') + 'Z';
function tube(p, pr, capS = 'r', capE = 'r') {
  if (p.length === 2) p = [p[0], vlerp(p[0], p[1], .5), p[1]];
  const wf = prof(pr), c = cumL(p), L = c[c.length - 1] || 1, n = p.length, Lp = [], Rp = [], N = [];
  for (let i = 0; i < n; i++) { const t = vnorm(vsub(p[Math.min(n - 1, i + 1)], p[Math.max(0, i - 1)])), nn = [-t[1], t[0]], w = wf(c[i] / L) / 2; N.push([nn, w]); Lp.push(vadd(p[i], vmul(nn, w))); Rp.push(vsub(p[i], vmul(nn, w))); }
  const cap = (ctr, nn, w) => { const a0 = Math.atan2(nn[1], nn[0]), r = []; for (let k = 1; k < 8; k++) { const a = a0 - Math.PI * k / 8; r.push([ctr[0] + Math.cos(a) * w, ctr[1] + Math.sin(a) * w]); } return r; };
  const [nE, wE] = N[n - 1], [n0, w0] = N[0];
  return ptsD([...Lp, ...(capE === 'r' ? cap(p[n - 1], nE, wE) : []), ...Rp.reverse(), ...(capS === 'r' ? cap(p[0], vmul(n0, -1), w0) : [])]);
}
function blob(pts) { const n = pts.length; let d = `M${r2(pts[0][0])} ${r2(pts[0][1])}`; for (let i = 0; i < n; i++) { const p0 = pts[(i - 1 + n) % n], p1 = pts[i], p2 = pts[(i + 1) % n], p3 = pts[(i + 2) % n]; d += `C${r2(p1[0] + (p2[0] - p0[0]) / 6)} ${r2(p1[1] + (p2[1] - p0[1]) / 6)} ${r2(p2[0] - (p3[0] - p1[0]) / 6)} ${r2(p2[1] - (p3[1] - p1[1]) / 6)} ${r2(p2[0])} ${r2(p2[1])}`; } return d + 'Z'; }
const circD = (x, y, r) => `M${r2(x - r)} ${r2(y)}a${r2(r)} ${r2(r)} 0 1 0 ${r2(2 * r)} 0a${r2(r)} ${r2(r)} 0 1 0 ${r2(-2 * r)} 0Z`;

const POSES = [
  { aL: [100, 160], aR: [100, 160], lL: [12, 4], lR: [8, -2], lean: 0, tilt: 5, sx: 0 },
  { aL: [70, 25], aR: [145, 172], lL: [22, -8], lR: [2, 5], lean: 6, tilt: -7, sx: 18 },
  { aL: [145, 175], aR: [60, 15], lL: [2, 6], lR: [26, -10], lean: -6, tilt: 8, sx: -18 },
  { aL: [35, -40], aR: [165, 178], lL: [14, 2], lR: [10, 0], lean: 3, tilt: -4, sx: 6 },
  { aL: [82, 95], aR: [62, 150], lL: [6, -6], lR: [16, 10], lean: -3, tilt: 6, sx: -6 },
  { aL: [125, 100], aR: [125, 100], lL: [24, -14], lR: [24, -14], lean: 0, tilt: 0, sx: 0 }
];
const lerpPose = (a, b, t) => { const o = {}; for (const k in a) o[k] = Array.isArray(a[k]) ? a[k].map((v, i) => v + (b[k][i] - v) * t) : a[k] + (b[k] - a[k]) * t; return o; };
const PA = { headR: 66, neck: 14, neckW: 42, torso: 300, upper: 175, fore: 160, thigh: 255, shin: 250, armRoot: 50, armDrop: 24, legRoot: 34, armW: 46, legW: 58, hip: 70, waist: 54, shoulder: 60 };
const PB = { headR: 44, neck: 32, neckW: 28, torso: 310, upper: 205, fore: 190, thigh: 300, shin: 285, armRoot: 54, armDrop: 16, legRoot: 36, armW: 36, legW: 64, hip: 84, waist: 58, shoulder: 60 };
const PANTS = { flare: [[[0, 1.5], [.45, 1.2], [1, 2.2]], .93], baggy: [[[0, 1.75], [.5, 1.65], [1, 1.6]], .95], straight: [[[0, 1.4], [1, 1.3]], .93], skinny: [[[0, 1.12], [.5, .95], [1, .9]], 1], cargo: [[[0, 1.7], [.55, 1.55], [1, 1.4]], .9], crop: [[[0, 1.6], [1, 1.5]], .8] };
const RESHAPE = {
  ballerina: { hair: 'bun', top: 'leotard', sleeve: null, bottom: null, tutu: true, shoe: 'pointe', seq: [0, 5, 3, 2, 1], b: { skin: '#F4A57A', hair: '#111111', top: '#E8177D', legs: '#F7C6D6', tutu: '#F28CB1', shoe: '#F28CB1', sole: '#E8177D' } },
  disco: { hair: 'afro', top: 'shirt', sleeve: [1, [[0, 1.35], [1, 2.1]]], vneck: true, bottom: 'flare', shoe: 'platform', glasses: true, seq: [3, 1, 4, 2, 0], b: { skin: '#7A3B12', hair: '#111111', top: '#FFC20E', bottom: '#E5352B', shoe: '#FFFFFF', sole: '#E8177D', acc: '#E8177D' } },
  hiphop: { hair: 'cap', top: 'tee', sleeve: [.5, 2.0], bottom: 'baggy', shoe: 'sneaker', seq: [4, 1, 5, 2, 0], b: { skin: '#A9520F', hair: '#111111', hat: '#1F4FD8', top: '#FFC20E', bottom: '#1F4FD8', shoe: '#FFFFFF', sole: '#E5352B' } },
  clubber: { hair: 'buns2', top: 'crop', sleeve: [.3, 1.5], bottom: 'cargo', shoe: 'sneaker', visor: true, seq: [5, 0, 2, 1, 4], b: { skin: '#F4A57A', hair: '#7A3FC6', top: '#A6D63A', bottom: '#2A2F6B', shoe: '#FFFFFF', sole: '#A6D63A', acc: '#00A99D' } },
  grunge: { hair: 'long', top: 'jacket', sleeve: [1, [[0, 1.5], [1, 1.45]]], bottom: 'straight', shoe: 'boot', seq: [1, 4, 0, 3, 2], b: { skin: '#F4A57A', hair: '#5C2E0E', top: '#E5352B', inner: '#111111', bottom: '#7EC8F0', shoe: '#111111', sole: '#111111' } },
  glamrock: { hair: 'wavy', top: 'jumpsuit', sleeve: [1, [[0, 1.3], [1, 1.9]]], vneck: true, bottom: 'flare', shoe: 'platform', glasses: true, seq: [0, 3, 5, 4, 1], b: { skin: '#F4A57A', hair: '#FFC20E', top: '#7A3FC6', bottom: '#7A3FC6', shoe: '#FFC20E', sole: '#E8177D', acc: '#00A99D' } },
  pop80: { hair: 'pony', top: 'leotard', sleeve: [.28, 1.45], bottom: 'skinny', warmers: true, shoe: 'sneaker', band: true, seq: [2, 0, 1, 5, 3], b: { skin: '#EE7A00', hair: '#111111', top: '#E8177D', bottom: '#00A99D', warm: '#FFC20E', shoe: '#FFFFFF', sole: '#E8177D', acc: '#00A99D' } },
  reggae: { hair: 'tam', top: 'tee', sleeve: [.38, 1.6], bottom: 'crop', shoe: 'sandal', seq: [4, 2, 0, 1, 3], b: { skin: '#7A3B12', hair: '#111111', hat: '#037A44', band: '#FFC20E', top: '#FFC20E', bottom: '#E5352B', shoe: '#111111', sole: '#111111' } }
};
const ease = x => x * x * (3 - 2 * x);
function figure(id, style, t, bpm, k) {
  const ch = RESHAPE[id], A = style === 'a', R = A ? PA : PB, one = FLAT[id][0];
  const C = A ? new Proxy({}, { get: (o, key) => (key === 'shoe' || key === 'sole') ? '#111111' : one }) : ch.b;
  const OL = 22, part = (d, f, sw = OL) => `<path d="${d}" fill="${f}"${A ? ` stroke="#111" stroke-width="${r2(sw)}" stroke-linejoin="round" paint-order="stroke"` : ''}/>`;
  const ph = t * bpm / 60 / 2 + k * .37, i0 = Math.floor(ph), fr = ease(Math.min(1, (ph - i0) * 1.6)), seq = ch.seq;
  const P = lerpPose(POSES[seq[((i0 % 5) + 5) % 5]], POSES[seq[(((i0 + 1) % 5) + 5) % 5]], fr);
  const dip = Math.pow(Math.abs(Math.cos(t * bpm / 60 * Math.PI)), 3);
  const lr = P.lean * Math.PI / 180, u = [Math.sin(lr), -Math.cos(lr)], v = [Math.cos(lr), Math.sin(lr)];
  const H = [500 + P.sx, 700], S = vadd(H, vmul(u, R.torso));
  const out = (side, deg) => { const r = deg * Math.PI / 180; return [side * Math.sin(r), Math.cos(r)]; };
  const arm = side => { const a = side < 0 ? P.aL : P.aR, sh = vsub(vadd(S, vmul(v, side * R.armRoot)), vmul(u, R.armDrop)), E = vadd(sh, vmul(out(side, a[0]), R.upper)), W = vadd(E, vmul(out(side, a[1]), R.fore)); return { sh, E, W, p: chaikin([sh, E, W]) }; };
  const leg = side => { const l = side < 0 ? P.lL : P.lR, b = dip * 9, hp = vadd(H, vmul(v, side * R.legRoot)), K = vadd(hp, vmul(out(side, l[0] + b), R.thigh)), An = vadd(K, vmul(out(side, l[1] - b), R.shin)); return { hp, K, An, p: chaikin([hp, K, An]) }; };
  const arms = [arm(-1), arm(1)], legs = [leg(-1), leg(1)];
  const sole = ch.shoe === 'platform' ? 62 : ch.shoe === 'pointe' ? 56 : 34;
  const dy = 1330 - Math.max(legs[0].An[1], legs[1].An[1]) - sole;
  const hw = prof([[0, R.hip], [.45, R.waist], [.85, R.shoulder], [1, R.shoulder * .92]]);
  const TP = (s, tt) => vadd(vadd(H, vmul(u, tt * R.torso)), vmul(v, s * hw(tt)));
  const torso = (a, b) => { const L = [], Rr = []; for (let i = 0; i <= 10; i++) { const tt = a + (b - a) * i / 10; L.push(TP(-1, tt)); Rr.push(TP(1, tt)); } const top = b >= 1 ? [TP(-.75, 1.07), TP(0, 1.1), TP(.75, 1.07)] : []; const bot = a <= 0 ? [TP(.6, -.06), TP(0, -.08), TP(-.6, -.06)] : []; return ptsD([...L, ...top, ...Rr.reverse(), ...bot]); };
  let s = '';
  const Hc = vadd(S, vmul(u, R.neck + R.headR * .95)), hdeg = P.lean + P.tilt;
  const headG = inner => `<g transform="translate(${r2(Hc[0])} ${r2(Hc[1])}) rotate(${r2(hdeg)}) scale(${R.headR})">${inner}</g>`;
  const hp = (d, f) => part(d, f, OL / R.headR);
  const sway = Math.sin(t * bpm / 60 * Math.PI) * .12;
  // back hair
  let back = '';
  if (ch.hair === 'afro') back = hp(circD(0, -.45, 1.7), C.hair);
  if (ch.hair === 'bun') back = hp(circD(0, -1.22, .5), C.hair);
  if (ch.hair === 'buns2') back = hp(circD(-.85, -.92, .46), C.hair) + hp(circD(.85, -.92, .46), C.hair);
  if (ch.hair === 'long') back = hp(blob([[-1.05, -.6], [-1.28, .6], [-1.25, 2.4 + sway], [-.6, 2.55], [.6, 2.55], [1.25, 2.4 - sway], [1.28, .6], [1.05, -.6], [0, -1.1]]), C.hair);
  if (ch.hair === 'wavy') back = hp(circD(0, -.15, 1.38), C.hair);
  if (ch.hair === 'pony') back = hp(tube(chaikin([[.75, -.8], [1.5, -1.05], [2.0, -.4], [1.95 + sway, .8], [1.6 + sway * 2, 2.0]], 2), [[0, .8], [1, .35]]), C.hair);
  if (ch.hair === 'tam') for (const x of [-.9, -.55, -.2, .2, .55, .9]) back += hp(tube(chaikin([[x, -.2], [x * 1.25, 1.2], [x * 1.35 + sway * 1.5, 2.7]], 2), [[0, .32], [1, .26]]), C.hair);
  s += headG(back);
  // legs
  const legSkin = ch.tutu ? C.legs : C.skin;
  for (const [i, L] of legs.entries()) {
    const side = i ? 1 : -1;
    s += part(tube(L.p, [[0, R.legW], [.5, R.legW * .8], [1, R.legW * .6]]), legSkin);
    if (ch.bottom) { const [pr, hem] = PANTS[ch.bottom]; s += part(tube(trim(L.p, 0, hem), pr.map(([a, w]) => [a, w * R.legW]), 'r', 'f'), C.bottom); }
    if (ch.warmers) s += part(tube(trim(L.p, .6, .93), R.legW * 1.3, 'f', 'f'), C.warm);
    const K = L.An, heel = vadd(K, [-side * 14, 18]), toe = vadd(K, [side * 64, 24]);
    if (ch.shoe === 'sneaker') { s += part(tube([heel, toe], [[0, 54], [1, 48]]), C.shoe); if (!A) for (const q of [.36, .56]) { const c = vlerp(heel, toe, q); s += part(tube([vadd(c, [-side * 8, -16]), vadd(c, [side * 8, 8])], 10), C.sole); } }
    if (ch.shoe === 'platform') { s += part(tube([vadd(heel, [0, 28]), vadd(toe, [0, 28])], 34, 'r', 'r'), C.sole); s += part(tube([heel, toe], 46), C.shoe); }
    if (ch.shoe === 'boot') { s += part(tube([vadd(K, [0, -95]), K], R.legW * 1.05, 'f', 'r'), C.shoe); s += part(tube([heel, toe], 52), C.shoe); }
    if (ch.shoe === 'pointe') s += part(tube([vadd(K, [0, -24]), vadd(K, [side * 6, 54])], [[0, 34], [1, 22]]), C.shoe);
    if (ch.shoe === 'sandal') { s += part(tube([heel, toe], 30), C.skin); s += part(tube([vadd(heel, [0, 18]), vadd(toe, [0, 18])], 12), C.sole); s += part(tube([vadd(K, [side * 6, -6]), vadd(K, [side * 30, 22])], 10), C.sole); }
  }
  // neck + torso
  s += part(tube([vsub(S, vmul(u, 20)), vadd(S, vmul(u, R.neck + 14))], R.neckW), C.skin);
  if (ch.top === 'crop') { s += part(torso(0, 1), C.skin); s += part(torso(0, .3), C.bottom); s += part(torso(.6, 1), C.top); }
  else if (ch.top === 'leotard') s += part(torso(0, 1), C.top);
  else if (ch.top === 'jumpsuit') s += part(torso(0, 1), C.top);
  else { s += part(torso(0, .36), C.bottom); s += part(torso(.3, 1), C.top); }
  if (!A && ch.vneck) s += `<path d="${ptsD([TP(-.38, 1.06), TP(0, .62), TP(.38, 1.06)])}" fill="${C.skin}"/>`;
  if (!A && ch.top === 'jacket') s += `<path d="${ptsD([TP(-.3, .3), TP(-.26, 1.05), TP(.26, 1.05), TP(.3, .3)])}" fill="${C.inner}"/>`;
  if (ch.tutu) { const c = TP(0, .1), pts = []; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2, rr = i % 2 ? 1 : .82; pts.push(vadd(c, vadd(vmul(v, Math.cos(a) * 165 * rr), vmul(u, Math.sin(a) * 42 * rr)))); } s += part(ptsD(pts), C.tutu); }
  // arms + hands
  for (const [i, Ar] of arms.entries()) {
    const side = i ? 1 : -1, d = vnorm(vsub(Ar.W, Ar.E));
    if (A) { const th = vadd(Ar.W, vmul(vrot(d, -side * 65), R.armW * .8)); s += part(tube([Ar.W, th], R.armW * .48), C.skin); }
    s += part(tube(Ar.p, [[0, R.armW], [1, R.armW * .82]]), C.skin);
    if (ch.sleeve) { const [len, w] = ch.sleeve; s += part(tube(trim(Ar.p, 0, len), typeof w === 'number' ? w * R.armW : w.map(([a, x]) => [a, x * R.armW]), 'r', 'f'), C.top); }
    if (A) s += part(tube([Ar.W, vadd(Ar.W, vmul(d, R.armW * .55))], R.armW * 1.3), C.skin);
    else { s += `<path d="${circD(Ar.W[0], Ar.W[1], R.armW * .55)}" fill="${C.skin}"/>`; for (const a of [-42, -15, 12, 38, -88]) { const fd = vrot(d, side * a), ln = a === -88 ? R.armW * 1.05 : R.armW * 1.6; s += `<path d="${tube([vadd(Ar.W, vmul(fd, R.armW * .2)), vadd(Ar.W, vmul(fd, ln))], R.armW * .3)}" fill="${C.skin}"/>`; } }
  }
  // head front
  let hd = '';
  if (!A) hd += `<path d="${circD(-1.0, .12, .2)}${circD(1.0, .12, .2)}" fill="${C.skin}"/>`;
  hd += hp(blob([[0, -1.03], [.78, -.7], [1.03, .02], [.8, .75], [0, 1.05], [-.8, .75], [-1.03, .02], [-.78, -.7]]), C.skin);
  if (!A) {
    hd += `<path d="${circD(-.36, -.04, .1)}${circD(.36, -.04, .1)}" fill="#111"/><path d="M.04 -.02L-.07 .3L.13 .32" fill="none" stroke="#111" stroke-width=".07" stroke-linecap="round" stroke-linejoin="round"/><path d="M-.26 .5Q0 .86 .26 .5Z" fill="#E8177D"/>`;
    if (ch.glasses) hd += `<path d="${blob([[-.75, -.28], [-.08, -.28], [-.12, .18], [-.68, .18]])}${blob([[.08, -.28], [.75, -.28], [.68, .18], [.12, .18]])}" fill="${C.acc}"/><path d="M-.1 -.18H.1" stroke="${C.acc}" stroke-width=".08"/>`;
    if (ch.visor) hd += `<path d="${tube([[-1.08, -.08], [0, -.16], [1.08, -.08]], .42)}" fill="${C.acc}"/>`;
  }
  const cap = [[-1.08, .2], [-1.05, -.5], [-.7, -.98], [0, -1.12], [.7, -.98], [1.05, -.5], [1.08, .2], [.9, -.2], [.55, -.5], [0, -.55], [-.55, -.5], [-.9, -.2]];
  const part2 = [[-1.12, .7], [-1.05, -.5], [-.6, -1.0], [0, -1.1], [.6, -1.0], [1.05, -.5], [1.12, .7], [.85, 0], [.45, -.6], [0, -.75], [-.45, -.6], [-.85, 0]];
  if (['bun', 'buns2', 'pony', 'afro'].includes(ch.hair)) hd += hp(blob(cap), C.hair);
  if (ch.hair === 'long') hd += hp(blob(part2), C.hair);
  if (ch.hair === 'wavy') { hd += hp(blob(cap), C.hair); for (const side of [-1, 1]) { const pts = []; for (let i = 0; i <= 16; i++) { const y = -.5 + i * .27; pts.push([side * (1.02 + i * .012) + side * .13 * Math.sin(i * 1.25 + t * 4), y]); } hd += hp(tube(pts, [[0, .72], [.85, .78], [1, .6]], 'r', 'f'), C.hair); } }
  if (ch.hair === 'cap') { hd += hp(blob([[-1.1, -.05], [-1.02, -.7], [-.5, -1.12], [.3, -1.15], [.95, -.75], [1.1, -.05], [0, -.2]]), C.hat); hd += hp(tube([[.85, -.3], [1.7, -.18]], .32), C.hat); }
  if (ch.hair === 'tam') { hd += hp(blob([[-1.2, -.4], [-1.3, -1.0], [-.6, -1.6], [.5, -1.72], [1.5, -1.2], [1.4, -.45], [0, -.55]]), C.hat); if (!A) hd += `<path d="${tube(chaikin([[-1.15, -.42], [0, -.52], [1.38, -.44]], 2), .3)}" fill="${C.band}"/>`; }
  if (ch.band && !A) hd += `<path d="${tube(chaikin([[-1.03, -.42], [0, -.74], [1.03, -.42]], 2), .26)}" fill="${C.acc}"/>`;
  s += headG(hd);
  const filt = A ? `<defs><filter id="wob${style}${k}" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="${Math.floor(t * 4) % 3}" result="w"/><feDisplacementMap in="SourceGraphic" in2="w" scale="7" xChannelSelector="R" yChannelSelector="G"/></filter></defs>` : '';
  return `<svg xmlns="${NS}" viewBox="-80 -60 1160 1560" width="100%" height="100%">${filt}<g transform="translate(0 ${r2(dy)})"${A ? ` filter="url(#wob${style}${k})"` : ''}>${s}</g></svg>`;
}
const FLAT = { ballerina: ['#F79BC0', '#2D4BD6'], disco: ['#FFC21A', '#D61F69'], hiphop: ['#2F5BFF', '#FFB21E'], clubber: ['#B6F03C', '#3A1E8C'], grunge: ['#E2683C', '#F2DFAE'], glamrock: ['#B23CF0', '#FFD23F'], pop80: ['#F0185E', '#3DD5A6'], reggae: ['#1E9E52', '#FFD84A'] };
const CHARS = [
  ['ballerina', 'Classical Ballerina', 'Move with grace.', false, '#F27BA6', '#C7E4F0'],
  ['disco', 'Disco', 'Own the dance floor.', false, '#DE1376', '#F5B817'],
  ['hiphop', 'Hip Hop', 'Find your flow.', false, '#1B5EF1', '#EFB01E'],
  ['clubber', 'Clubber', 'Turn it up.', true, '#B1E751', '#2E1F53'],
  ['grunge', "90's Grunge", 'Do it your way.', false, '#E8AE35', '#C76A47'],
  ['glamrock', 'Glam Rock', 'Born to shine.', true, '#FAC530', '#491949'],
  ['pop80', "80's Pop", 'Get energized.', false, '#F83695', '#00BFC0'],
  ['reggae', 'Reggae', 'Take it easy.', false, '#448E4E', '#F9D252']
].map(([id, name, tagline, premium, accent, bg], i) => ({ id, name, tagline, premium, accent, bg, no: String(i + 1).padStart(2, '0'), src: `characters/${id}.svg`, flat: FLAT[id][0], flatBg: FLAT[id][1], popBg: POPBG[id], figA: `a:${id}:${i}`, figB: `b:${id}:${i}` }));
