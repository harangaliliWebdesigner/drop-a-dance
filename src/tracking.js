// Camera + MediaPipe pose landmarker. Returns RAW landmarks; all robustness (partial body, dropouts, smoothing) lives in tracker.js.
let M = null, FS = null, CFG = null, lmk = null, variant = "", delegate = "GPU", stream = null, lastVT = -1, lastTs = 0, switching = false;
export const mp = () => (M && FS ? { M, FS, cfg: CFG } : null);
export const stats = { ms: 0, n: 0, sum: 0, fps: 0, variant: "", delegate: "", _t: 0, _c: 0, errors: 0 };
async function urlFor(v) { const c = CFG.variants[v]; try { if ((await fetch(c.local, { method: "HEAD" })).ok) return c.local; } catch (_) {} return c.cdn; }
const START_MS = 15000;
// Phones (iPhone and iPad included, which report themselves as Mac with touch) start with the "full" model: the heavy one can stall there
const MOBILE = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const BUF = new Map(); // downloaded model files, so a fallback or retry never downloads twice
async function modelBytes(v, onP) {
  if (BUF.has(v)) { onP(1); return BUF.get(v); }
  const url = await urlFor(v), r = await fetch(url); if (!r.ok) throw new Error("model " + r.status);
  const total = +r.headers.get("content-length") || CFG.variants[v].size || 0; let buf;
  if (r.body && r.body.getReader) { const rd = r.body.getReader(), parts = []; let got = 0; for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got += value.length; onP(total ? Math.min(.99, got / total) : 1 - Math.exp(-got / 8e6)); } buf = new Uint8Array(got); let o = 0; for (const p of parts) { buf.set(p, o); o += p.length; } }
  else buf = new Uint8Array(await r.arrayBuffer());
  onP(1); BUF.set(v, buf); return buf;
}
async function create(v, del, onP = () => {}) {
  const buf = await modelBytes(v, onP), mk = d => M.PoseLandmarker.createFromOptions(FS, { baseOptions: { modelAssetBuffer: buf, delegate: d }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: CFG.minConfidence, minPosePresenceConfidence: CFG.minConfidence, minTrackingConfidence: CFG.minConfidence });
  // Model start can hang without an error (seen on iPhone with the 30 MB heavy model on the GPU): give it a time limit, then try the CPU.
  const limit = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error("model start timed out")), ms))]);
  let l; try { l = await limit(mk(del), START_MS); } catch (e) { if (del === "GPU") { del = "CPU"; l = await limit(mk("CPU"), START_MS); } else throw e; }
  lmk = l; variant = v; delegate = del; Object.assign(stats, { variant: v, delegate: del, n: 0, sum: 0 });
}
// onP(0..1) reports the whole start-up: script (0-12%), model download (12-85%, real bytes), model start (85-100%)
export async function loadModel(cfg, onP = () => {}) {
  if (window.__DAD_MOCK_TRACKER || lmk) { onP(1); return; } CFG = cfg; onP(.02); M = await import(cfg.lib); onP(.1); FS = await M.FilesetResolver.forVisionTasks(cfg.wasm); onP(.12);
  const q = new URLSearchParams(location.search).get("model"), pref = cfg.preferred || "lite", first = q === "full" || q === "lite" || q === "heavy" ? q : (pref === "heavy" && MOBILE ? (cfg.mobilePreferred || "full") : pref);
  // download 12-85%, then model start 85-99%: the bar keeps creeping during the start so it never looks frozen
  let creep = 0; const dl = p => { onP(.12 + p * .73); if (p >= 1 && !creep) { let k = 0; creep = setInterval(() => onP(.85 + .14 * (1 - Math.exp(-(++k) / 12))), 250); } };
  try { try { await create(first, "GPU", dl); } catch (e) { console.warn(first + " model failed, using lite", e); await create("lite", "GPU", dl); } } finally { clearInterval(creep); }
  onP(1);
}
export async function startCamera(video) {
  video.setAttribute("playsinline", ""); video.muted = true;
  stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user", width: { ideal: 480 }, height: { ideal: 640 } }, audio: false });
  video.srcObject = stream; await video.play(); lastVT = -1; lastTs = 0;
}
export function stopCamera(video) { if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; if (video) video.srcObject = null; }
function recover() { if (switching) return; stats.errors++; switching = true; (async () => { try { await create(variant || "lite", "CPU"); } catch (_) { try { await create("lite", "CPU"); } catch (e) { console.error("pose model unavailable", e); } } switching = false; })(); }
// Returns {lm, ms} for a NEW camera frame (lm may be null = no person found), or null if there is no new frame yet.
export function detect(video, ts) {
  const mock = window.__DAD_MOCK_TRACKER; if (video.readyState < 2 || video.currentTime === lastVT) return null; if (!mock && (!lmk || switching)) return null;
  lastVT = video.currentTime; ts = Math.max(ts, lastTs + 1); lastTs = ts; const t0 = performance.now(); let res;
  try { res = mock ? { landmarks: [mock(ts)], worldLandmarks: window.__DAD_MOCK_WORLD ? [window.__DAD_MOCK_WORLD(ts)] : [] } : lmk.detectForVideo(video, ts); } catch (e) { console.warn("pose inference error", e); recover(); return null; }
  const ms = performance.now() - t0; stats.ms = stats.ms * .8 + ms * .2; stats._c++; if (ts - stats._t > 1000) { stats.fps = stats._c * 1000 / (ts - stats._t); stats._c = 0; stats._t = ts; }
  if (!mock && variant !== "lite" && !switching) { stats.n++; stats.sum += ms; if (stats.n === 60 && stats.sum / 60 > (variant === "heavy" ? 70 : 55)) { switching = true; create(variant === "heavy" ? "full" : "lite", delegate).catch(() => {}).finally(() => switching = false); } } // slow device: heavy -> full -> lite (each step is checked again over 60 frames)
  return { lm: (res.landmarks && res.landmarks[0]) || null, wl: (res.worldLandmarks && res.worldLandmarks[0]) || null, ms }; // wl = 3D world landmarks (metres, origin at the hips), used only with ?3d=1
}
