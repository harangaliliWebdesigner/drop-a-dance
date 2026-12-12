// Video export. Preferred: offline frame-by-frame render + WebCodecs (H.264 video, AAC audio when available) muxed into an MP4.
// Fallback: real-time canvas recording with MediaRecorder (no soundtrack).
import { Mp4Muxer } from "./mp4.js";
const sleep = ms => new Promise(r => setTimeout(r, ms));
export async function exportVideo({ draw, duration, fps, w, h, onProgress, audio }) {
  if (typeof VideoEncoder !== "undefined" && typeof VideoFrame !== "undefined") {
    for (const codec of ["avc1.640028", "avc1.42001f"]) {
      let ok = false; try { ok = (await VideoEncoder.isConfigSupported({ codec, width: w, height: h, bitrate: 4e6, framerate: fps, avc: { format: "avc" } })).supported; } catch (_) {}
      if (!ok) continue;
      try { return await encodeMp4({ draw, duration, fps, w, h, onProgress, codec, audio }); } catch (e) { console.warn("WebCodecs export failed, falling back:", e); break; }
    }
  }
  return realtime({ draw, duration, fps, w, h, onProgress });
}
async function encodeAudio(mux, buf) {
  if (!buf || typeof AudioEncoder === "undefined" || typeof AudioData === "undefined") return false;
  const cfg = { codec: "mp4a.40.2", sampleRate: buf.sampleRate, numberOfChannels: 2, bitrate: 128000 };
  try { if (!(await AudioEncoder.isConfigSupported(cfg)).supported) return false; } catch (_) { return false; }
  let err = null; const enc = new AudioEncoder({ output: (c, m) => mux.addAudio(c, m), error: e => err = e }); enc.configure(cfg);
  const L = buf.getChannelData(0), R = buf.numberOfChannels > 1 ? buf.getChannelData(1) : L, N = 1024;
  for (let i = 0; i + N <= L.length; i += N) {
    const data = new Float32Array(N * 2); data.set(L.subarray(i, i + N), 0); data.set(R.subarray(i, i + N), N);
    const ad = new AudioData({ format: "f32-planar", sampleRate: buf.sampleRate, numberOfFrames: N, numberOfChannels: 2, timestamp: Math.round(i * 1e6 / buf.sampleRate), data }); enc.encode(ad); ad.close();
    if (enc.encodeQueueSize > 30) await sleep(2); if (err) return false;
  }
  await enc.flush(); enc.close(); return !err && mux.a.length > 0;
}
async function encodeMp4({ draw, duration, fps, w, h, onProgress, codec, audio }) {
  const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const ctx = cv.getContext("2d"), mux = new Mp4Muxer(w, h, fps); let err = null;
  const enc = new VideoEncoder({ output: (c, m) => mux.add(c, m), error: e => err = e });
  enc.configure({ codec, width: w, height: h, bitrate: 4e6, framerate: fps, avc: { format: "avc" } });
  const n = Math.round(duration * fps);
  for (let i = 0; i < n; i++) {
    if (err) throw err; draw(i / fps, ctx, w);
    const f = new VideoFrame(cv, { timestamp: Math.round(i * 1e6 / fps), duration: Math.round(1e6 / fps) }); enc.encode(f, { keyFrame: i % fps === 0 }); f.close();
    while (enc.encodeQueueSize > 6) await sleep(5);
    if (i % 3 === 0) { onProgress(0.9 * i / n); await sleep(0); }
  }
  await enc.flush(); if (err) throw err; enc.close();
  let hasAudio = false; try { hasAudio = await encodeAudio(mux, audio); } catch (e) { console.warn("audio encode failed, exporting silent video", e); mux.a = []; }
  onProgress(1); return { blob: mux.finish(), ext: "mp4", method: "webcodecs", audio: hasAudio };
}
function realtime({ draw, duration, fps, w, h, onProgress }) {
  return new Promise((resolve, reject) => {
    if (!window.MediaRecorder) return reject(new Error("Video recording isn’t supported in this browser."));
    const cv = document.createElement("canvas"); cv.width = w; cv.height = h; const ctx = cv.getContext("2d");
    const mime = ["video/mp4;codecs=avc1", "video/mp4", "video/webm;codecs=vp9", "video/webm;codecs=vp8", "video/webm"].find(m => MediaRecorder.isTypeSupported(m)) || "";
    const rec = new MediaRecorder(cv.captureStream(fps), mime ? { mimeType: mime, videoBitsPerSecond: 4e6 } : {}), chunks = [];
    rec.ondataavailable = e => e.data.size && chunks.push(e.data); rec.onerror = e => reject(e.error || new Error("recording failed"));
    rec.onstop = () => { const type = rec.mimeType || mime || "video/webm"; resolve({ blob: new Blob(chunks, { type }), ext: /mp4/.test(type) ? "mp4" : "webm", method: "realtime", audio: false }); };
    const t0 = performance.now(); rec.start(250);
    (function loop() { const t = (performance.now() - t0) / 1000; if (t >= duration) { onProgress(1); return rec.stop(); } draw(t, ctx, w); onProgress(t / duration); requestAnimationFrame(loop); })();
  });
}
