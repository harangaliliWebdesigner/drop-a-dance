// Music engine: plays the supplied recordings (looped with a crossfade) or, for styles without a file, original procedurally generated placeholder music. The same code is used live and for the exported video.
const mtof = m => 440 * Math.pow(2, (m - 69) / 12);
const cache = new WeakMap();
function noiseBuf(ctx) { let b = cache.get(ctx); if (!b) { b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; cache.set(ctx, b); } return b; }
const dcurve = (() => { const n = 256, c = new Float32Array(n); for (let i = 0; i < n; i++) { const x = i * 2 / n - 1; c[i] = Math.tanh(3.2 * x); } return c; })();
function tone(ctx, dst, t, freq, dur, o) {
  const g = ctx.createGain(), f = ctx.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.cutoff || 3000; g.gain.setValueAtTime(0.0001, t);
  const a = o.attack || 0.006, pk = o.gain; g.gain.linearRampToValueAtTime(pk, t + a); g.gain.setTargetAtTime(0.0001, t + Math.max(a + 0.01, dur * 0.8), Math.max(0.03, dur * 0.18));
  let node = f; if (o.dist) { const w = ctx.createWaveShaper(); w.curve = dcurve; f.connect(w); node = w; } node.connect(g); g.connect(dst);
  const dets = o.det ? [-o.det, o.det] : [0];
  for (const d of dets) { const os = ctx.createOscillator(); os.type = o.wave || "sawtooth"; os.frequency.value = freq; os.detune.value = d; os.connect(f); os.start(t); os.stop(t + dur + 0.6); }
}
function noise(ctx, dst, t, dur, gain, type, freq) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf(ctx); f.type = type; f.frequency.value = freq; g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random() * 0.2); s.stop(t + dur + 0.02); }
function kick(ctx, dst, t, v = 0.9) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.26); o.connect(g); g.connect(dst); o.start(t); o.stop(t + 0.28); }
function snare(ctx, dst, t, v = 0.5) { noise(ctx, dst, t, 0.17, v, "highpass", 1800); const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.setValueAtTime(220, t); o.frequency.exponentialRampToValueAtTime(130, t + 0.1); g.gain.setValueAtTime(v * 0.6, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.12); o.connect(g); g.connect(dst); o.start(t); o.stop(t + 0.14); }
const on = (p, i) => p && p[i % p.length] && p[i % p.length] !== ".";
// Schedules one bar of style S starting at time t0. bus = {drum, inst, pumpTargets}
export function scheduleBar(ctx, dst, S, bar, t0) {
  const spb = 60 / S.bpm, bd = spb * S.bpb, sd = bd / S.steps, chord = S.prog[bar % S.prog.length], root = chord[0];
  const T = i => t0 + i * sd + (i % 2 === 1 ? S.swing * sd : 0), D = S.drums || {};
  const pump = (g, i) => { g.gain.setValueAtTime(0.25, T(i)); g.gain.linearRampToValueAtTime(1, T(i) + spb * 0.45); };
  const mk = () => { const g = ctx.createGain(); g.connect(dst); return g; };
  const needPump = ["bass", "chord", "lead"].some(k => S[k] && S[k].pump), pbus = needPump ? mk() : dst;
  if (needPump) for (let i = 0; i < S.steps; i += S.steps / S.bpb) pump(pbus, i);
  let li = 0;
  for (let i = 0; i < S.steps; i++) {
    const t = T(i);
    if (on(D.k, i)) kick(ctx, dst, t); if (on(D.s, i)) snare(ctx, dst, t); if (on(D.g, i)) snare(ctx, dst, t, 0.14);
    if (on(D.c, i)) { for (let k = 0; k < 3; k++) noise(ctx, dst, t + k * 0.011, 0.09, 0.28, "bandpass", 1500); }
    if (on(D.h, i)) noise(ctx, dst, t, 0.05, i % 4 === 2 ? 0.13 : 0.09, "highpass", 7500); if (on(D.o, i)) noise(ctx, dst, t, 0.18, 0.1, "highpass", 6500);
    const b = S.bass; if (b && on(b.pat, i)) { const w = b.walk ? b.walk[i % b.walk.length] : 0; tone(ctx, b.pump ? pbus : dst, t, mtof(root + b.oct * 12 + w + 24 * (b.oct < -1 ? 0 : 0)), sd * 1.8, b); }
    const c = S.chord; if (c && on(c.pat, i)) chord.forEach(n => tone(ctx, c.pump ? pbus : dst, t, mtof(n + (c.dist ? -12 : 0)), sd * (c.dur || 1) * 0.95, c));
    const l = S.lead; if (l && on(l.pat, i)) { const n = chord[l.arp[li++ % l.arp.length] % chord.length] + 12 * l.oct; tone(ctx, l.pump ? pbus : dst, t, mtof(n), sd * (l.dur || 1) * 0.9, l); }
  }
  const r = S.riff; if (r) for (const [st, semi, len] of r.notes) tone(ctx, dst, T(st), mtof(root + semi + 12 * (r.oct - 1) - 12 * 0), sd * len, r);
  const p = S.pad; if (p) chord.forEach(n => tone(ctx, dst, t0, mtof(n), bd * 0.98, p));
}
// Real recordings (S.file) are decoded once and looped with a short crossfade; styles without a file are generated procedurally.
const bufs = new Map();
function loadBuffer(ctx, url) { if (!bufs.has(url)) bufs.set(url, fetch(url).then(r => { if (!r.ok) throw new Error("music file missing: " + url); return r.arrayBuffer(); }).then(b => new Promise((res, rej) => { const p = ctx.decodeAudioData(b, res, rej); if (p && p.catch) p.catch(rej); })).catch(e => { bufs.delete(url); throw e; })); return bufs.get(url); }
function loopFile(ctx, dst, buf, t0, until, onlyAhead) { // schedules crossfaded repeats of buf from t0 until `until`; returns next start time
  const xf = Math.min(1.2, buf.duration * .15); let t = t0, i = 0;
  while (t < until) { const src = ctx.createBufferSource(), g = ctx.createGain(); src.buffer = buf; src.connect(g); g.connect(dst);
    g.gain.setValueAtTime(i === 0 && !onlyAhead ? 1 : 0, t); if (i > 0 || onlyAhead) g.gain.linearRampToValueAtTime(1, t + xf); g.gain.setValueAtTime(1, t + buf.duration - xf); g.gain.linearRampToValueAtTime(0, t + buf.duration);
    src.start(t); src.stop(t + buf.duration + .05); t += buf.duration - xf; i++; }
  return t;
}
export class MusicPlayer {
  constructor(styles) { this.styles = styles; this.vol = 0.8; this.muted = false; this.id = null; this.tok = 0; }
  _ctx() { if (!this.ctx) { const C = window.AudioContext || window.webkitAudioContext; if (!C) return null; this.ctx = new C(); this.out = this.ctx.createGain(); const comp = this.ctx.createDynamicsCompressor(); this.out.connect(comp); comp.connect(this.ctx.destination); this._apply(); } return this.ctx; }
  _apply() { if (this.out) this.out.gain.value = this.muted ? 0 : this.vol * 0.9; }
  unlock() { const c = this._ctx(); if (c) c.resume(); }
  setVolume(v) { this.vol = v; this._apply(); } setMuted(m) { this.muted = m; this._apply(); }
  preload(id) { const S = this.styles[id], c = this._ctx(); if (S && S.file && c) loadBuffer(c, S.file).catch(() => {}); }
  play(id) { // must be called from a user gesture the first time
    this.stop(); const ctx = this._ctx(); if (!ctx) return; ctx.resume(); const S = this.styles[id]; if (!S || typeof S !== "object") return; this.id = id; const tok = ++this.tok;
    this.bus = ctx.createGain(); this.bus.gain.value = S.level || 1; this.bus.connect(this.out);
    if (S.file) { loadBuffer(ctx, S.file).then(buf => { if (tok !== this.tok || !this.bus) return; const bus = this.bus; let next = loopFile(ctx, bus, buf, ctx.currentTime + 0.05, ctx.currentTime + 0.06);
      this.timer = setInterval(() => { if (tok !== this.tok) return; while (next < ctx.currentTime + 2) next = loopFile(ctx, bus, buf, next, next + 0.01, true); }, 250); }).catch(e => console.warn(e.message)); return; }
    this.bar = 0; this.next = ctx.currentTime + 0.08; const bd = 60 / S.bpm * S.bpb;
    const pump = () => { while (this.next < ctx.currentTime + 0.5) { scheduleBar(ctx, this.bus, S, this.bar++, this.next); this.next += bd; } };
    pump(); this.timer = setInterval(pump, 120);
  }
  stop() { this.tok++; clearInterval(this.timer); if (this.bus) { const b = this.bus, t = this.ctx.currentTime; b.gain.setTargetAtTime(0, t, 0.05); setTimeout(() => b.disconnect(), 400); this.bus = null; } this.id = null; }
}
export async function renderMusic(S, seconds, sr = 44100) { // returns an AudioBuffer (stereo) for export
  if (typeof OfflineAudioContext === "undefined") return null; const ctx = new OfflineAudioContext(2, Math.ceil(sr * seconds), sr), out = ctx.createGain(), comp = ctx.createDynamicsCompressor(); out.gain.value = (S.file ? 0.85 : 0.72) * (S.level || 1); out.connect(comp); comp.connect(ctx.destination);
  if (S.file) { const buf = await loadBuffer(ctx, S.file); loopFile(ctx, out, buf, 0, seconds + .01); }
  else { const bd = 60 / S.bpm * S.bpb; for (let b = 0; b * bd < seconds; b++) scheduleBar(ctx, out, S, b, b * bd); }
  const buf = await ctx.startRendering(), fade = Math.floor(sr * 0.25); for (let c = 0; c < buf.numberOfChannels; c++) { const d = buf.getChannelData(c); for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade; } return buf;
}
