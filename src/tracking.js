// Camera + MediaPipe pose landmarker. Returns RAW landmarks; all robustness (partial body, dropouts, smoothing) lives in tracker.js.
let M = null, FS = null, CFG = null, lmk = null, variant = "", delegate = "GPU", stream = null, lastVT = -1, lastTs = 0, switching = false;
export const mp = () => (M && FS ? { M, FS, cfg: CFG } : null);
export const stats = { ms: 0, n: 0, sum: 0, fps: 0, variant: "", delegate: "", _t: 0, _c: 0, errors: 0 };
async function urlFor(v) { const c = CFG.variants[v]; try { if ((await fetch(c.local, { method: "HEAD" })).ok) return c.local; } catch (_) {} return c.cdn; }
async function create(v, del) {
  const path = await urlFor(v), mk = d => M.PoseLandmarker.createFromOptions(FS, { baseOptions: { modelAssetPath: path, delegate: d }, runningMode: "VIDEO", numPoses: 1, minPoseDetectionConfidence: CFG.minConfidence, minPosePresenceConfidence: CFG.minConfidence, minTrackingConfidence: CFG.minConfidence });
  let l; try { l = await mk(del); } catch (e) { if (del === "GPU") { del = "CPU"; l = await mk("CPU"); } else throw e; }
  lmk = l; variant = v; delegate = del; Object.assign(stats, { variant: v, delegate: del, n: 0, sum: 0 });
}
export async function loadModel(cfg) {
  if (window.__DAD_MOCK_TRACKER || lmk) return; CFG = cfg; M = await import(cfg.lib); FS = await M.FilesetResolver.forVisionTasks(cfg.wasm);
  try { const q = new URLSearchParams(location.search).get("model"); await create(q === "full" || q === "lite" ? q : (cfg.preferred || "lite"), "GPU"); } catch (e) { console.warn("full model failed, using lite", e); await create("lite", "GPU"); }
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
  try { res = mock ? { landmarks: [mock(ts)] } : lmk.detectForVideo(video, ts); } catch (e) { console.warn("pose inference error", e); recover(); return null; }
  const ms = performance.now() - t0; stats.ms = stats.ms * .8 + ms * .2; stats._c++; if (ts - stats._t > 1000) { stats.fps = stats._c * 1000 / (ts - stats._t); stats._c = 0; stats._t = ts; }
  if (!mock && variant === "full" && !switching) { stats.n++; stats.sum += ms; if (stats.n === 60 && stats.sum / 60 > 55) { switching = true; create("lite", delegate).catch(() => {}).finally(() => switching = false); } } // slow device: drop to the lighter model
  return { lm: (res.landmarks && res.landmarks[0]) || null, ms };
}
