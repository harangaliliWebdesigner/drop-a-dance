// Optional expression + hand-gesture channels for the puppet. Two extra MediaPipe models (face landmarker with blendshapes, gesture recognizer)
// run a few times per second AFTER the body model is up. Everything here is best-effort: any failure or a slow device switches this module off and the
// character keeps working from the body pose alone (expressions then come from the pose, see puppet.js pickFace).
// Output (state): jaw 0..1 (-1 unknown), smile 0..1, blinkL/blinkR 0..1, gL/gR gesture ids (-1 unknown): 0 relaxed,1 open,2 fist,3 point,4 thumb,5 peace,6 rock,7 snap,8 dance point.
import { mp } from "./tracking.js";
export const state = { jaw: -1, smile: 0, blinkL: 0, blinkR: 0, gL: -1, gR: -1 };
export const info = { status: "off", faceMs: 0, handMs: 0, error: "" };
let face = null, hands = null, off = false, lastF = -1e9, lastH = -1e9, turn = 0, slow = 0, cand = { L: [-1, 0], R: [-1, 0] }, hold = { L: -1e9, R: -1e9 };
const GID = { Open_Palm: 1, Closed_Fist: 2, Pointing_Up: 3, Thumb_Up: 4, Thumb_Down: 2, Victory: 5, ILoveYou: 6 };
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
async function urlFor(c) { try { if ((await fetch(c.local, { method: "HEAD" })).ok) return c.local; } catch (_) {} return c.cdn; }
export async function init() {
  const q = new URLSearchParams(location.search).get("face"); if (q === "0") { off = true; info.status = "disabled (?face=0)"; return; }
  if (window.__DAD_MOCK_FACE) { info.status = "mock"; return; }
  const m = mp(); if (!m || !m.cfg) return; const cfg = m.cfg;
  try {
    info.status = "loading";
    if (cfg.face && cfg.face.enabled) face = await m.M.FaceLandmarker.createFromOptions(m.FS, { baseOptions: { modelAssetPath: await urlFor(cfg.face), delegate: "GPU" }, runningMode: "VIDEO", numFaces: 1, outputFaceBlendshapes: true });
    if (cfg.hands && cfg.hands.enabled) hands = await m.M.GestureRecognizer.createFromOptions(m.FS, { baseOptions: { modelAssetPath: await urlFor(cfg.hands), delegate: "GPU" }, runningMode: "VIDEO", numHands: 2 });
    info.status = face || hands ? "on" : "off";
  } catch (e) { console.warn("face/hand models unavailable; using pose-only expressions", e); info.status = "unavailable"; info.error = String(e && e.message || e); off = true; face = hands = null; }
}
export function reset() { Object.assign(state, { jaw: -1, smile: 0, blinkL: 0, blinkR: 0, gL: -1, gR: -1 }); cand = { L: [-1, 0], R: [-1, 0] }; }
const bs = (list, name) => { const c = list.find(x => x.categoryName === name); return c ? c.score : 0; };
function applyFace(res) {
  const b = res && res.faceBlendshapes && res.faceBlendshapes[0] && res.faceBlendshapes[0].categories;
  if (!b) { state.jaw = -1; return; }
  const jaw = clamp(bs(b, "jawOpen") / .55, 0, 1), smile = clamp(((bs(b, "mouthSmileLeft") + bs(b, "mouthSmileRight")) / 2) / .55, 0, 1);
  const k = .55; state.jaw = state.jaw < 0 ? jaw : state.jaw + (jaw - state.jaw) * k; state.smile += (smile - state.smile) * k; // face is mirrored for the avatar: the person's left eye is the avatar's viewer-left eye
  state.blinkL += (clamp(bs(b, "eyeBlinkLeft") / .7, 0, 1) - state.blinkL) * .6; state.blinkR += (clamp(bs(b, "eyeBlinkRight") / .7, 0, 1) - state.blinkR) * .6;
}
function applyHands(res, wr, now) {
  // assign each detected hand to the avatar hand whose tracked wrist (raw image coords) is nearest
  const seen = { L: -1, R: -1 };
  if (res && res.landmarks) res.landmarks.forEach((lm, i) => {
    const w = lm[0]; let best = null, bd = .2; for (const s of ["L", "R"]) { const p = wr[s]; if (!p) continue; const d = Math.hypot(w.x - p.x, w.y - p.y); if (d < bd) { bd = d; best = s; } } if (!best) return;
    const cat = res.gestures && res.gestures[i] && res.gestures[i][0]; let id = cat && cat.score > .55 ? (GID[cat.categoryName] ?? -1) : -1;
    if (id === 3) { const t = lm[8], dx = t.x - w.x, dy = t.y - w.y; if (Math.abs(Math.atan2(dx, -dy)) > .7) id = 8; } // index finger not pointing up: "dance point"
    seen[best] = id;
  });
  for (const s of ["L", "R"]) {
    const id = seen[s]; if (id >= 0) { if (cand[s][0] === id) cand[s][1]++; else cand[s] = [id, 1]; hold[s] = now; if (cand[s][1] >= 2) state[s === "L" ? "gL" : "gR"] = id; }
    else { cand[s] = [-1, 0]; if (now - hold[s] > 350) state[s === "L" ? "gL" : "gR"] = -1; }
  }
}
// Called every rendered frame while the camera is on. wrists: {L:{x,y}|null,R:...} raw image coords of the tracked wrists (landmarks 15 and 16).
export function tick(video, ts, wrists) {
  const mock = window.__DAD_MOCK_FACE; if (mock) { Object.assign(state, mock(ts)); return; }
  if (off || (!face && !hands) || video.readyState < 2) return;
  const cfg = mp() && mp().cfg; if (!cfg) return; const fe = cfg.face && cfg.face.everyMs || 90, he = cfg.hands && cfg.hands.everyMs || 110;
  const doFace = face && ts - lastF >= fe * (1 + slow), doHand = !doFace && hands && ts - lastH >= he * (1 + slow); if (!doFace && !doHand) return;
  const t0 = performance.now();
  try {
    if (doFace) { lastF = ts; applyFace(face.detectForVideo(video, ts + .5)); info.faceMs = info.faceMs * .8 + (performance.now() - t0) * .2; }
    else { lastH = ts; applyHands(hands.recognizeForVideo(video, ts + .25), wrists, ts); info.handMs = info.handMs * .8 + (performance.now() - t0) * .2; }
  } catch (e) { console.warn("face/hand inference error", e); if (++turn > 3) { off = true; info.status = "stopped (errors)"; reset(); } return; }
  const ms = performance.now() - t0; if (ms > 28) slow = Math.min(4, slow + .15); else slow = Math.max(0, slow - .02); // too slow on this device: run less often
  if (slow >= 4 && info.faceMs + info.handMs > 70) { off = true; info.status = "stopped (slow device)"; reset(); }
}
