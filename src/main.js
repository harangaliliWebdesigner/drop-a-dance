import { idle, demoDance, pack, poseAt, blendPose } from "./pose.js";
import { PoseFilter } from "./tracker.js";
import { setGlow } from "./vector.js";
import { loadCard, renderCard, designsConfig } from "./card.js";
import { loadRig, normOf, liveNorm, drawRig } from "./rig.js";
import { loadModel, startCamera, stopCamera, detect, stats as trkStats } from "./tracking.js";
import * as FACE from "./face.js";
import { exportVideo } from "./export.js";
import { MusicPlayer, renderMusic } from "./music.js";

const $ = id => document.getElementById(id), RM = matchMedia("(prefers-reduced-motion:reduce)").matches, Q = new URLSearchParams(location.search), FAST = +Q.get("fast") || 1; setGlow(Q.get("glow") !== "0");
const DEMO_ASPECT = .5625, DEMO_NORM = { ref: { x: .28125, y: .58 }, torso: .26 };
let T, chars, styles, STR, player = new MusicPlayer({}), screen = "home", views = [];
const rigs = {}, ST = { char: null, cardId: null, greetId: null, dur: 60, hl: null, headline: "", message: "", touched: false, music: true, result: null, camTrack: null, includeCam: false }, st = { camOn: false, demo: false, L: null, lost: 99, nrm: {}, counting: false, cdT: 0, sess: null, last: 0 };
let heroS = null, slides = [], selIdx = 0, studioS = null, edS = null, hlS = null, sheetS = null, sheetCh = null, cardIds = [];
export function trackEvent(e, p) { (window.__dadEvents = window.__dadEvents || []).push({ e, p, ts: Date.now() }); console.debug("[drop-a-dance]", e, p || ""); if (window.DROPADANCE_ANALYTICS) try { window.DROPADANCE_ANALYTICS(e, p); } catch (_) {} }
const isPremium = () => T.dev.premiumOverride || Q.get("dev") === "premium", locked = ch => ch.premium && !isPremium();
const lum = h => { const c = [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16) / 255).map(v => v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4)); return .2126 * c[0] + .7152 * c[1] + .0722 * c[2]; };
function palette(ch) {
  const r = document.documentElement.style, set = (bg, ac) => { const dark = lum(bg) <= .3; r.setProperty("--bg", bg); r.setProperty("--accent", ac); r.setProperty("--onbg", dark ? "#FFF7E6" : "#111111"); r.setProperty("--onacc", lum(ac) > .3 ? "#111111" : "#FFF7E6"); };
  document.body.classList.toggle("px", !!ch && ch.series === "pixel");
  set("#F2EEE6", ch ? ch.palette.accent : "#FFC20E"); // v6.7: every screen sits on paper, so the coloured cards stand out like on the sheet
}
const defText = c => T.defaultLang === "en" ? { h: c.text.headline.presetEn, m: c.text.message.presetEn } : { h: c.text.headline.presetHe, m: c.text.message.presetHe };
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
const demoPose = (t, ph = 0) => ({ L: idle(t + ph, RM ? 0 : 1), aspect: DEMO_ASPECT, norm: DEMO_NORM }); // previews: standing, arms at the sides
const DEBUG = Q.get("debug") === "1";
const getRig = async ch => rigs[ch.id] || (rigs[ch.id] = await loadRig(ch.rig));
async function mkScene(cardId, ch, over = {}) { const { card, img } = await loadCard(cardId), rig = await getRig(ch); return { card, img, rig, headline: "", message: "", brand: true, brandLine: { prefix: T.card.line, name: T.card.name }, pal: ch.palette, motion: RM ? 0 : 1, charScale: (T.characterScale || {})[over.mode === "studio" ? "studio" : "card"] ?? 1, ...over }; }
function draw(cv, S, t, p, ox = 0, oy = 0, k) { const ctx = cv.getContext("2d"); k = k || cv.width / 1080; ctx.setTransform(k, 0, 0, k, ox, oy); renderCard(ctx, S, t, p.L, p.aspect, p.norm); }

/* ---------- navigation ---------- */
function show(id) {
  if (screen === "studio" && id !== "studio") leaveStudio(); if (screen === "chars" && id !== "chars") { player.stop(); setHear(false); }
  screen = id; views = []; document.querySelectorAll(".scr").forEach(s => s.classList.toggle("on", s.id === id));
  palette(["home", "making"].includes(id) ? null : ST.char); if (id !== "trim") trimStop();
  ({ home: enterHome, chars: enterChars, studio: enterStudio, trim: enterTrim, hl: enterHl, editor: enterEditor }[id] || (() => {}))();
}
document.querySelectorAll("[data-back]").forEach(b => b.onclick = () => show(b.dataset.back));
const txt = (id, k) => $(id).textContent = STR[k];

/* ---------- home ---------- */
// Home hero: two greeting cards side by side, one per style (10a editorial, 10c pixel), dancing. Every few seconds the next character and occasion take over.
const HERO_STEP = 4, OCCS = ["birthday", "love", "thanks", "congrats"];
async function enterHome() {
  if (heroS) return; const rows = { flat: chars.filter(c => (c.series || "flat") === "flat"), pixel: chars.filter(c => c.series === "pixel") };
  heroS = { rows, scenes: {}, cv: [0, 1].map(() => Object.assign(document.createElement("canvas"), { width: 324, height: 486 })) };
  const want = k => [[rows.flat[k % rows.flat.length], ["poster", "arch"][Math.floor(k / 4) % 2] + "-" + OCCS[k % 4]], [rows.pixel[(k + 3) % rows.pixel.length], ["party", "night"][Math.floor(k / 4) % 2] + "-" + OCCS[(k + 2) % 4]]];
  heroS.want = want; const prep = async k => { for (const [ch, id] of want(k)) if (ch && !heroS.scenes[ch.id + id]) { const S = await mkScene(id, ch, { brand: false }); S.headline = defText(S.card).h; heroS.scenes[ch.id + id] = S; } };
  heroS.prep = prep; await prep(0); prep(1);
}
function drawHero(t) {
  if (!heroS) return; const cv = $("cHero"), ctx = cv.getContext("2d"), k = RM ? 0 : Math.floor(t / HERO_STEP), W = cv.width, H = cv.height;
  if (heroS.k !== k) { heroS.k = k; heroS.prep(k + 1); }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, W, H);
  heroS.want(k).forEach(([ch, id], i) => {
    let S = ch && heroS.scenes[ch.id + id]; if (!S) { const [pc, pid] = heroS.want(Math.max(0, k - 1))[i]; S = pc && heroS.scenes[pc.id + pid]; } if (!S) return;
    const c = heroS.cv[i], p = RM ? demoPose(t, i) : { L: demoDance(t + i * 1.9, 1), aspect: DEMO_ASPECT, norm: DEMO_NORM }; draw(c, S, t + i, p);
    const w = W * .5, h = w * 1.5, x = i ? W * .72 : W * .28, y = H * .5 + (i ? 14 : -14), tilt = (i ? 4.5 : -4.5) * Math.PI / 180;
    ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.fillStyle = "rgba(17,17,17,.14)"; ctx.fillRect(-w / 2 + 10, -h / 2 + 14, w, h);
    ctx.beginPath(); ctx.roundRect ? ctx.roundRect(-w / 2, -h / 2, w, h, i ? 0 : 18) : ctx.rect(-w / 2, -h / 2, w, h); ctx.clip(); ctx.drawImage(c, -w / 2, -h / 2, w, h); ctx.restore();
    if (i) { ctx.save(); ctx.translate(x, y); ctx.rotate(tilt); ctx.strokeStyle = "#111"; ctx.lineWidth = 6; ctx.strokeRect(-w / 2, -h / 2, w, h); ctx.restore(); }
  });
}
$("bGo").onclick = () => { trackEvent("lets_dance_clicked"); show("chars"); };

/* ---------- character carousel ---------- */
let hearing = false;
function setHear(on) { hearing = on; $("bHear").querySelector("svg use").setAttribute("href", on ? "#i-pause" : "#i-music"); $("cMusic").textContent = (on ? STR["chars.stop"] + " · " : STR["chars.preview"] + " · ") + (ST.char ? ST.char.musicLabel : ""); }
let fcount = 0, pageNow = 0, pageLock = 0; const ROWS = [], rowSel = [], rowIdx = [], cars = []; // one full-screen page per style series (chars.json "series"); swipe sideways for characters, scroll down for more styles
const rowOf = ch => ROWS.indexOf(ch.series || "flat");
function setPage(r, byUser) {
  pageNow = r; const dots = $("pgDots").children; for (let i = 0; i < dots.length; i++) dots[i].classList.toggle("on", i === r); $("bMore").classList.toggle("off", r >= ROWS.length - 1);
  if (byUser && slides.length && rowOf(chars[selIdx]) !== r) pick(rowSel[r] ?? rowIdx[r][0]);
}
async function enterChars() {
  const pages = $("pages"); if (!slides.length) {
    for (const ch of chars) { const k = ch.series || "flat"; if (!ROWS.includes(k)) ROWS.push(k); }
    ROWS.forEach((k, r) => { const pg = document.createElement("div"), lb = document.createElement("div"), car = document.createElement("div"), dot = document.createElement("i"); pg.className = "page"; lb.className = "rowlbl"; lb.textContent = STR["chars.row." + k] || k; car.className = "car"; pg.append(lb, car); pages.append(pg); $("pgDots").append(dot); cars[r] = car; rowIdx[r] = []; });
    chars.forEach((ch, i) => { const r = rowOf(ch), b = document.createElement("button"), cv = document.createElement("canvas"); cv.width = 360; cv.height = 540; b.className = "slide"; b.setAttribute("aria-label", ch.name); b.append(cv);
      if (ch.premium) { const bd = document.createElement("span"); bd.className = "badge"; bd.innerHTML = '<svg><use href="#i-lock"/></svg>PLUS'; b.append(bd); }
      b.onclick = () => { if (selIdx !== i) { pick(i, true); } else if (locked(ch)) openSheet(ch, "character"); }; cars[r].append(b); slides.push({ b, cv, ch, S: null, row: r }); rowIdx[r].push(i); });
    cars.forEach((car, r) => { rowSel[r] = rowIdx[r][0]; let tm; car.addEventListener("scroll", () => { clearTimeout(tm); tm = setTimeout(() => { const mid = car.scrollLeft + car.clientWidth / 2; let bi = rowIdx[r][0], bd = 1e9; for (const i of rowIdx[r]) { const s = slides[i], d = Math.abs(s.b.offsetLeft + s.b.offsetWidth / 2 - mid); if (d < bd) { bd = d; bi = i; } } if (screen !== "chars") return; if (bi !== selIdx) pick(bi); else rowSel[r] = bi; }, 60); }); });
    let ptm; pages.addEventListener("scroll", () => { clearTimeout(ptm); ptm = setTimeout(() => { if (screen !== "chars" || performance.now() < pageLock) return; const r = Math.round(pages.scrollTop / Math.max(1, pages.clientHeight)); if (r !== pageNow) setPage(r, true); }, 90); });
    $("bMore").onclick = () => pages.scrollTo({ top: (pageNow + 1) * pages.clientHeight, behavior: RM ? "auto" : "smooth" });
    $("pgDots").hidden = $("bMore").hidden = ROWS.length < 2;
  }
  txt("cTitle", "chars.title"); txt("cMore", "chars.more"); pick(Math.max(0, chars.indexOf(ST.char)), "instant");
}
// The pixel theme changes fonts, so the page can shift while the pages are scroll-snapped. Hold the scroll handler for a moment and snap back to the
// page that was picked, otherwise the shift reads as "scrolled to the other page" and the two themes keep swapping (flicker, then a stuck screen).
function realign(r) { pageLock = performance.now() + 700; const pages = $("pages"), go = () => { const top = r * pages.clientHeight; if (Math.abs(pages.scrollTop - top) > 2) pages.scrollTo({ top, behavior: "instant" }); }; requestAnimationFrame(() => { go(); requestAnimationFrame(go); }); setTimeout(go, 350); }
async function pick(i, scroll) {
  selIdx = i; const ch = chars[i], r = rowOf(ch); rowSel[r] = i; ST.char = ch; ST.cardId = ch.card; greetFor(ch); const wasPx = document.body.classList.contains("px"); palette(ch); setPage(r, false); if (wasPx !== document.body.classList.contains("px")) realign(r);
  slides.forEach((s, j) => s.b.classList.toggle("sel", j === i)); if (scroll) slides[i].b.scrollIntoView({ inline: "center", block: "nearest", behavior: RM || scroll === "instant" ? "auto" : "smooth" });
  $("cName").textContent = ch.name; $("cTag").textContent = ch.tagline; $("bPick").textContent = locked(ch) ? STR["chars.locked"] : `${STR["chars.dance"]} ${ch.name}`; setHear(hearing); player.preload(ch.music); if (hearing) player.play(ch.music);
  trackEvent("character_selected", { id: ch.id }); for (let k = 0; k < rowIdx.length; k++) { const c = rowSel[k], pos = rowIdx[k].indexOf(c); for (const j of [rowIdx[k][pos - 1], c, rowIdx[k][pos + 1]]) if (slides[j] && !slides[j].S) mkScene(slides[j].ch.card, slides[j].ch, { brand: false, mode: "studio" }).then(S => { slides[j].S = S; draw(slides[j].cv, S, 0, demoPose(0, j * .7)); }); }
  slides.forEach((s, j) => { if (!s.S && !s.loading) { s.loading = true; setTimeout(() => mkScene(s.ch.card, s.ch, { brand: false, mode: "studio" }).then(S => { if (!s.S) { s.S = S; draw(s.cv, S, 0, demoPose(0, j * .7)); } }), 400 + j * 120); } }); // fill in the remaining cards quietly
}
$("bHear").onclick = () => { if (hearing) { player.stop(); setHear(false); } else { player.unlock(); player.play(ST.char.music); setHear(true); trackEvent("music_preview", { id: ST.char.id }); } };
$("bPick").onclick = () => { if (locked(ST.char)) { trackEvent("premium_character_clicked", { id: ST.char.id }); openSheet(ST.char, "character"); } else { trackEvent("dance_started_pick", { id: ST.char.id }); show("studio"); } };

/* ---------- premium sheet ---------- */
async function openSheet(ch, reason) {
  sheetCh = ch; const sh = $("sheet"), r = sh.style; r.setProperty("--bg", ch.palette.bg); r.setProperty("--accent", ch.palette.accent); r.setProperty("--onbg", lum(ch.palette.bg) > .3 ? "#111111" : "#FFF7E6");
  txt("shT", "plus.title"); txt("shS", "plus.sub"); $("shPerks").innerHTML = STR["plus.perks"].map(p => `<li><svg><use href="#i-check"/></svg>${p}</li>`).join(""); $("bShCta").textContent = `${STR["plus.cta"]} — ${T.plus.price}`; txt("bShWait", "plus.waitlist"); txt("bShLater", "plus.later"); $("shThanks").hidden = true;
  $("sheetBg").hidden = false; $("bShCta").focus(); sheetS = await mkScene(ch.card, ch, { brand: false, mode: "studio" }); trackEvent("premium_sheet_opened", { id: ch.id, reason });
}
const closeSheet = () => { $("sheetBg").hidden = true; sheetS = null; };
function interest(kind) { try { const a = JSON.parse(localStorage.getItem("dropadance.plusInterest") || "[]"); a.push({ kind, ch: sheetCh && sheetCh.id, ts: Date.now() }); localStorage.setItem("dropadance.plusInterest", JSON.stringify(a)); } catch (_) {} $("shThanks").textContent = STR["plus.thanks"]; $("shThanks").hidden = false; }
$("bShCta").onclick = () => { trackEvent("premium_cta_clicked", { id: sheetCh && sheetCh.id }); interest("cta"); }; $("bShWait").onclick = () => { trackEvent("premium_waitlist_clicked", { id: sheetCh && sheetCh.id }); interest("waitlist"); };
$("bShLater").onclick = closeSheet; $("sheetBg").onclick = e => { if (e.target === $("sheetBg")) closeSheet(); }; addEventListener("keydown", e => { if (e.key === "Escape" && !$("sheetBg").hidden) closeSheet(); });

/* ---------- studio ---------- */
async function enterStudio() {
  if (locked(ST.char)) { show("chars"); openSheet(ST.char, "character"); return; }
  Object.assign(st, { camOn: false, demo: false, L: null, lost: 99, nrm: {}, counting: false, sess: null, out: null, lastDet: 0, demoT0: 0, filter: new PoseFilter({ mode: Q.get("filter") === "ema" ? "ema" : "fusion" }) }); $("camBox").classList.remove("off"); studioS = null; $("cam").srcObject = null;
  txt("iH", "studio.intro"); $("iP").textContent = ""; txt("iPriv", "studio.privacy"); $("iErr").textContent = ""; $("ld").hidden = true; txt("bAllow", "studio.allow"); txt("bDemo", "studio.demo"); $("intro").style.display = "flex"; $("camBox").style.display = "none"; $("pill").textContent = "";
  $("iH").textContent = STR["studio.intro"]; buildDurs(); setStartBtn(); $("tTime").textContent = fmt(ST.dur / FAST); mute(false, true);
  const S = await mkScene(ST.char.card, ST.char, { brand: false, mode: "studio" }); if (screen === "studio") studioS = S; closeCam();
}
function buildDurs() {
  const box = $("durs"); box.replaceChildren(); T.durations.forEach(d => { const b = document.createElement("button"), lk = d.premium && !isPremium(); b.className = "chip" + (ST.dur === d.seconds ? " on" : ""); b.innerHTML = (lk ? '<svg class="lk"><use href="#i-lock"/></svg>' : "") + d.label; b.setAttribute("aria-label", d.label + (lk ? " (Drop-a-Dance Plus)" : ""));
    b.onclick = () => { if (st.sess) return; if (lk) { trackEvent("premium_duration_clicked", { seconds: d.seconds }); openSheet(ST.char, "duration"); return; } ST.dur = d.seconds; buildDurs(); $("tTime").textContent = fmt(d.seconds / FAST); }; box.append(b); });
}
function setStartBtn() { const b = $("bStart"); b.textContent = st.sess ? STR["studio.stop"] : STR["studio.start"]; b.disabled = !(st.camOn || st.demo) && !st.sess; }
function leaveStudio() { cancelCount(); st.sess = null; stopCamera($("cam")); st.camOn = false; player.stop(); }
$("bBackStudio").onclick = () => show("chars"); $("bDemo").onclick = () => { st.demo = true; st.demoT0 = performance.now(); $("intro").style.display = "none"; setStartBtn(); };
const ldSet = p => { const v = Math.max(0, Math.min(1, p)); $("ldFill").style.width = (v * 100).toFixed(0) + "%"; $("ldTxt").textContent = STR["studio.loading"] + " " + (v * 100).toFixed(0) + "%"; };
$("bAllow").onclick = async () => {
  $("iErr").textContent = ""; try { await startCamera($("cam")); } catch (e) { $("iErr").textContent = e.name === "NotFoundError" ? "No camera found. Try demo moves." : "Camera blocked. Allow it in your browser, or try demo moves."; return; }
  trackEvent("camera_permission_granted"); $("iErr").textContent = ""; $("ld").hidden = false; ldSet(0);
  try { await loadModel(T.poseModel, ldSet); } catch (e) { stopCamera($("cam")); $("ld").hidden = true; $("iErr").textContent = "Couldn’t load tracking. Check your connection or try demo moves."; return; }
  $("ld").hidden = true;
  st.camOn = true; st.filter = new PoseFilter({ mode: Q.get("filter") === "ema" ? "ema" : "fusion", turn: T.tracking && T.tracking.turn, world: Q.get("3d") !== "0" }); FACE.reset(); FACE.init().catch(() => {}); st.lastDet = performance.now(); $("iErr").textContent = ""; $("intro").style.display = "none"; $("camBox").style.display = "block"; setStartBtn();
};
$("bCamHide").onclick = e => { const b = $("bCamHide"), off = !b.dataset.off; b.dataset.off = off ? "1" : ""; b.querySelector("use").setAttribute("href", off ? "#i-eyeoff" : "#i-eye"); $("camBox").classList.toggle("off", off); }; // hide visually only: a display:none video can stop delivering frames (Safari)
function mute(m, silent) { player.setMuted(m); $("bMute").querySelector("use").setAttribute("href", m ? "#i-mute" : "#i-sound"); $("bMute").dataset.m = m ? "1" : ""; }
$("bMute").onclick = () => mute(!$("bMute").dataset.m); $("vol").oninput = e => player.setVolume(+e.target.value);
const cdEl = $("cd");
$("bStart").onclick = () => {
  if (st.sess) { if (performance.now() - st.sess.t0 < 3000 / (FAST > 1 ? FAST : 1)) { $("pill").textContent = STR["studio.short"]; return; } return finishSession(); }
  if (st.counting) return cancelCount(); player.unlock(); st.counting = true; let n = 3; const sp = cdEl.firstElementChild; cdEl.classList.add("on");
  const tick = () => { if (!st.counting) return; sp.textContent = n > 0 ? n : "GO!"; sp.style.animation = "none"; void sp.offsetWidth; sp.style.animation = "";
    if (n === 0) { st.cdT = setTimeout(() => { if (!st.counting) return; cdEl.classList.remove("on"); st.counting = false; beginSession(); }, 450); return; } n--; st.cdT = setTimeout(tick, 900); }; tick();
};
function cancelCount() { st.counting = false; clearTimeout(st.cdT); cdEl.classList.remove("on"); }
function beginSession() { closeCam(); ST.rec = null; st.sess = { t0: performance.now(), times: [], frames: [], ok: [], cam: [], aspect: DEMO_ASPECT, dur: ST.dur * 1000 / FAST }; player.play(ST.char.music); setStartBtn(); trackEvent("dance_started", { seconds: ST.dur, char: ST.char.id }); }
function studioTick(ts) {
  if (!studioS) return; const t = ts / 1000, cam = $("cam"); let L, aspect = DEMO_ASPECT, status = "", okNow = true;
  if (st.camOn) {
    if (cam.videoWidth) aspect = cam.videoWidth / cam.videoHeight;
    st.filter.extras = FACE.state; const d = detect(cam, ts); if (d) { const lm = d.lm, ok = i => lm && lm[i] && (lm[i].visibility ?? 1) > .4; st.wr = { L: ok(15) ? { x: lm[15].x, y: lm[15].y } : null, R: ok(16) ? { x: lm[16].x, y: lm[16].y } : null }; }
    FACE.tick(cam, ts, st.wr || { L: null, R: null }); if (d) { st.lastDet = ts; st.out = st.filter.update(d.lm, ts, aspect, d.wl); if (DEBUG) debugDraw(d); } else if (!st.out || ts - st.lastDet > 700) { st.out = st.filter.update(null, ts, aspect); st.lastDet = ts - 400; }
    L = st.out.L; okNow = st.out.state !== "lost"; status = st.out.state === "good" ? STR["studio.body"] : st.out.state === "upper" ? STR["studio.upper"] : STR["studio.noBody"];
  } else if (st.demo) { L = demoDance(t, Math.min(1, (ts - st.demoT0) / 1500)); status = STR["studio.demoMode"]; }
  else L = idle(t, 0);
  { const dtS = Math.min(.25, Math.max(0, t - (st.prevT ?? t))); st.prevT = t; st.lostT = st.camOn && !okNow ? (st.lostT || 0) + dtS : 0; // not tracked: after a short hold the character walks back to a centred, still standing pose
    const k = Math.min(1, Math.max(0, (st.lostT - .3) / .5)), kk = k * k * (3 - 2 * k); if (kk > 0) L = blendPose(L, idle(t, 0), kk); }
  const norm = liveNorm(st.nrm, L, aspect), s = st.sess;
  if (s) { const e = ts - s.t0; if (st.camOn) capCam(s, e); if (e - (s.last || -99) >= 50 || !s.frames.length) { s.last = e; s.times.push(e); s.frames.push(pack(L)); s.ok.push(okNow ? 1 : 0); s.aspect = aspect; } if (okNow) status = STR["studio.dancing"]; $("tTime").textContent = fmt(Math.max(0, (s.dur - e) / 1000)); if (e >= s.dur) finishSession(); }
  if (!st.counting) $("pill").textContent = status; draw($("cStudio"), studioS, t, { L, aspect, norm });
  if (DEBUG) debugText();
}
function debugText() { let el = $("dbg"); if (!el) { el = document.createElement("pre"); el.id = "dbg"; el.style.cssText = "position:fixed;top:4px;left:4px;z-index:90;margin:0;padding:4px 6px;font:11px monospace;background:rgba(0,0,0,.7);color:#7CFF7C;pointer-events:none;white-space:pre"; document.body.append(el); }
  const o = st.out; el.textContent = `state ${o ? o.state : "-"}  shoulders ${o ? o.vs.toFixed(2) : "-"}  hips ${o ? o.hv.toFixed(2) : "-"}\nface ${FACE.info.status} ${FACE.info.faceMs.toFixed(0)}/${FACE.info.handMs.toFixed(0)} ms  jaw ${FACE.state.jaw.toFixed(2)} g ${FACE.state.gL},${FACE.state.gR}\nmodel ${trkStats.variant}/${trkStats.delegate}  ${trkStats.ms.toFixed(0)} ms  ${trkStats.fps.toFixed(0)} fps  errors ${trkStats.errors}  frame ${(window.__frameMs||0).toFixed(1)} ms` + turnLine(); }
function turnLine() { const c = st.filter && st.filter.cmpStats && st.filter.cmpStats(); if (!c) return ""; const f = x => x ? `${(x.mean * 57.3).toFixed(0)}° ±${(x.std * 57.3).toFixed(1)}` : "-"; return `\nturn  2D+z ${f(c.N)}   world ${f(c.W)}   using ${Q.get("3d") !== "0" ? "world" : "2D+z"}`; }
function debugDraw(d) { let c = $("cDbg"); if (!c) { c = document.createElement("canvas"); c.id = "cDbg"; c.width = 120; c.height = 160; c.style.cssText = "position:absolute;inset:0;width:100%;height:100%;transform:scaleX(-1);pointer-events:none"; $("camBox").append(c); } const x = c.getContext("2d"); x.clearRect(0, 0, 120, 160); if (!d.lm) return; d.lm.forEach((p, i) => { x.fillStyle = (p.visibility ?? 1) > .5 ? "#0f0" : (p.visibility ?? 1) > .25 ? "#fc0" : "#f33"; x.fillRect(p.x * 120 - 1.5, p.y * 160 - 1.5, 3, 3); }); }
// Camera window for the greeting: small JPEG snapshots of the camera, kept in memory on this device only while you are on the dance/greeting screens.
// Nothing is uploaded. They only end up in the video if the user switches "Camera window" on.
function capCam(s, e) {
  const cw = T.camWindow, v = $("cam"); if (s.capBusy || !v.videoWidth || e - (s.lastCam ?? -1e9) < 1000 / cw.fps) return; s.lastCam = e; s.capBusy = true;
  const cv = s.capCv || (s.capCv = document.createElement("canvas")); cv.width = cw.width; cv.height = cw.height; const x = cv.getContext("2d"), k = Math.max(cw.width / v.videoWidth, cw.height / v.videoHeight), dw = v.videoWidth * k, dh = v.videoHeight * k;
  x.drawImage(v, (cw.width - dw) / 2, (cw.height - dh) / 2, dw, dh); cv.toBlob(b => { s.capBusy = false; if (b && s.cam) s.cam.push({ t: e, blob: b }); }, "image/jpeg", cw.quality);
}
function closeCam() { const c = ST.camTrack; ST.camTrack = null; ST.includeCam = false; if (c) c.frames.forEach(f => f.bmp.close && f.bmp.close()); refreshCamUI(); }
async function buildCamTrack(s, hl) {
  if (!s.cam || s.cam.length < 6) return null; const from = hl.from * 1000, to = from + hl.duration * 1000 + 250, sel = s.cam.filter(c => c.t >= from - 250 && c.t <= to); if (sel.length < 6) return null;
  const bm = await Promise.all(sel.map(c => createImageBitmap(c.blob).catch(() => null))), frames = sel.map((c, i) => ({ t: c.t - from, bmp: bm[i] })).filter(f => f.bmp); return frames.length >= 6 ? { frames } : null;
}
function camFrameAt(tr, ms) { if (!tr) return null; const F = tr.frames; let lo = 0, hi = F.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (F[m].t <= ms) lo = m; else hi = m; } return (Math.abs(F[lo].t - ms) <= Math.abs(F[hi].t - ms) ? F[lo] : F[hi]).bmp; }
function refreshCamUI() {
  const has = !!ST.camTrack; for (const [b, n] of [["bHlCam", "hlCamNote"], ["bEdCam", "edCamNote"]]) { const el = $(b), note = $(n); if (!el) continue; el.hidden = !has; note.hidden = !has; el.classList.toggle("on", has && ST.includeCam); el.querySelector("span").textContent = STR[ST.includeCam ? "hl.camOn" : "hl.camOff"]; note.textContent = STR["hl.camNote"]; }
}
function toggleCam() { if (!ST.camTrack) return; ST.includeCam = !ST.includeCam; refreshCamUI(); trackEvent("camera_window_toggled", { on: ST.includeCam }); }
$("bHlCam").onclick = toggleCam; $("bEdCam").onclick = toggleCam;
function placeLink(a, S) { // the brand name in the card sentence, as a real link over the preview (not working until publicUrl is set)
  const r = S && S.linkRect; if (!r) { a.style.display = "none"; return; } a.style.display = "block"; a.style.left = r.x / 1080 * 100 + "%"; a.style.top = r.y / 1620 * 100 + "%"; a.style.width = r.w / 1080 * 100 + "%"; a.style.height = r.h / 1620 * 100 + "%"; a.setAttribute("aria-label", T.card.name);
  if (T.publicUrl) { a.href = T.publicUrl; a.removeAttribute("aria-disabled"); a.title = T.publicUrl; } else { a.removeAttribute("href"); a.setAttribute("aria-disabled", "true"); a.title = STR["ed.link"]; }
}
function energyOf(s) { const n = s.frames.length, A = s.aspect, e = new Float32Array(n); for (let i = 1; i < n; i++) { let d = 0; for (let j = 0; j < 15; j++) d += Math.hypot((s.frames[i][2 * j] - s.frames[i - 1][2 * j]) * A, s.frames[i][2 * j + 1] - s.frames[i - 1][2 * j + 1]); e[i] = d * s.ok[i]; } return e; }
function pickRange(s, secs) { // the most energetic window of `secs` seconds (indices [i, j))
  const n = s.frames.length, Tm = s.times, e = energyOf(s), pre = new Float32Array(n + 1), okp = new Float32Array(n + 1);
  for (let i = 0; i < n; i++) { pre[i + 1] = pre[i] + e[i]; okp[i + 1] = okp[i] + s.ok[i]; }
  let bi = 0, bj = n, best = -1; if (Tm[n - 1] > secs * 1000) { let j = 0; for (let i = 0; i < n; i++) { while (j < n && Tm[j] - Tm[i] <= secs * 1000) j++; if (Tm[j - 1] - Tm[i] < secs * 1000 * .9) break; const okf = (okp[j] - okp[i]) / (j - i), sc = (pre[j] - pre[i]) * okf * okf; if (sc > best) { best = sc; bi = i; bj = j; } } }
  return [bi, bj];
}
function makeTrack(s, bi, bj) { const frames = s.frames.slice(bi, bj), times = s.times.slice(bi, bj).map(x => x - s.times[bi]); return { aspect: s.aspect, frames, times, norm: normOf(frames, s.aspect), duration: times[times.length - 1] / 1000, from: s.times[bi] / 1000 }; }
const lowerBound = (a, v) => { let lo = 0, hi = a.length; while (lo < hi) { const m = (lo + hi) >> 1; if (a[m] < v) lo = m + 1; else hi = m; } return lo; };
function finishSession() {
  const s = st.sess; st.sess = null; player.stop(); if (!s || s.frames.length < 20) { setStartBtn(); return; }
  closeCam(); ST.rec = s; ST.hl = null; trackEvent("dance_completed", { seconds: Math.round(s.times[s.times.length - 1] / 1000) }); show("trim");
}

/* ---------- trim: pick the best part of the recording ---------- */
const TR = { S: null, a: 0, b: 0, total: 0, playing: true, clock: 0, last: 0, scrub: null, track: null, dirty: true, bars: null, drag: null, minL: 2000, maxL: 15000 };
const secFmt = ms => (ms / 1000).toFixed(1), tFmt = ms => fmt(ms / 1000);
function trimStop() { TR.drag = null; }
async function enterTrim() {
  const s = ST.rec; if (!s) { show("studio"); return; }
  txt("trT", "trim.title"); txt("trS", "trim.sub"); $("bTrOk").textContent = STR["trim.ok"]; $("bTrAuto").querySelector("span").textContent = STR["trim.auto"]; trPlayLabel(); $("bTrBack").setAttribute("aria-label", STR["trim.again"]);
  const X = T.export, tot = s.times[s.times.length - 1]; TR.total = tot; TR.minL = Math.min(X.minTrimSeconds * 1000, tot); TR.maxL = Math.min(X.maxTrimSeconds * 1000, tot);
  if (ST.trimFor !== s) { const [i, j] = pickRange(s, Math.min(X.highlightSeconds, tot / 1000)); TR.a = s.times[i]; TR.b = s.times[j - 1]; ST.trimFor = s; TR.auto = [TR.a, TR.b]; }
  TR.playing = true; TR.clock = 0; TR.dirty = true; TR.scrub = null; TR.bars = null; TR.S = null;
  requestAnimationFrame(() => { drawTl(); trLayout(); });
  const S = await mkScene(ST.char.card, ST.char, { headline: "", message: "", brand: false }); if (screen !== "trim") return; TR.S = S;
  views = [{ cv: $("cTrim"), S, pose: trPose }];
}
function trSet(a, b) { // keep the window inside the recording, between the min and max clip length
  const tot = TR.total, minL = TR.minL, maxL = TR.maxL; a = Math.max(0, a); b = Math.min(tot, b); if (b - a < minL) { if (TR.drag && TR.drag.mode === "l") a = b - minL; else b = a + minL; } if (b - a > maxL) { if (TR.drag && TR.drag.mode === "l") a = b - maxL; else b = a + maxL; }
  if (a < 0) { b -= a; a = 0; } if (b > tot) { a -= b - tot; b = tot; } TR.a = Math.max(0, a); TR.b = Math.min(tot, b); TR.dirty = true; trLayout();
}
function trLayout() {
  const tl = $("tl"), w = tl.clientWidth; if (!w || !TR.total) return; const xa = TR.a / TR.total * w, xb = TR.b / TR.total * w, win = $("tlWin").style;
  win.left = xa + "px"; win.width = Math.max(8, xb - xa) + "px"; $("tlDl").style.width = xa + "px"; $("tlDr").style.width = Math.max(0, w - xb) + "px";
  $("trFrom").textContent = tFmt(TR.a); $("trTo").textContent = tFmt(TR.b); $("trLen").textContent = STR["trim.len"].replace("{s}", secFmt(TR.b - TR.a));
  for (const [id, v] of [["hdL", TR.a], ["hdR", TR.b]]) { const h = $(id); h.setAttribute("aria-valuemin", 0); h.setAttribute("aria-valuemax", Math.round(TR.total / 100) / 10); h.setAttribute("aria-valuenow", Math.round(v / 100) / 10); }
}
function drawTl() { // the strength of the movement over time: tall bars = you were really dancing, grey = the camera had lost you
  const s = ST.rec, cv = $("cTl"), w = cv.clientWidth, h = cv.clientHeight; if (!s || !w) return; const dpr = Math.min(2, devicePixelRatio || 1); cv.width = Math.round(w * dpr); cv.height = Math.round(h * dpr);
  const n = Math.max(20, Math.floor(w / 5)), e = energyOf(s), val = new Float32Array(n), lost = new Float32Array(n), cnt = new Float32Array(n), tot = TR.total;
  for (let i = 0; i < s.frames.length; i++) { const k = Math.min(n - 1, Math.floor(s.times[i] / tot * n)); val[k] += e[i]; cnt[k]++; lost[k] += s.ok[i] ? 0 : 1; }
  let mx = 0; for (let k = 0; k < n; k++) { val[k] = cnt[k] ? val[k] / cnt[k] : 0; mx = Math.max(mx, val[k]); }
  const ctx = cv.getContext("2d"); ctx.scale(dpr, dpr); ctx.clearRect(0, 0, w, h); const bw = w / n;
  for (let k = 0; k < n; k++) { const isLost = cnt[k] && lost[k] / cnt[k] > .5, hh = isLost ? 4 : 5 + (mx ? Math.pow(val[k] / mx, .6) : 0) * (h - 16); ctx.fillStyle = isLost ? "rgba(60,15,43,.25)" : "#FD2B8E"; ctx.beginPath(); ctx.roundRect ? ctx.roundRect(k * bw + 1, (h - hh) / 2, Math.max(1.5, bw - 2), hh, 2) : ctx.rect(k * bw + 1, (h - hh) / 2, Math.max(1.5, bw - 2), hh); ctx.fill(); }
}
function trPose(t) {
  const s = ST.rec; if (!s) return { L: idle(t, 0), aspect: DEMO_ASPECT, norm: DEMO_NORM, t }; if (TR.dirty || !TR.track) { const i = lowerBound(s.times, TR.a), j = Math.max(i + 2, lowerBound(s.times, TR.b) + 1); TR.track = makeTrack(s, i, Math.min(j, s.frames.length)); TR.dirty = false; }
  const now = performance.now(), dt = Math.min(.1, (now - (TR.last || now)) / 1000); TR.last = now; const len = (TR.b - TR.a) / 1000; let at;
  if (TR.scrub != null) at = TR.scrub; else { if (TR.playing) TR.clock = (TR.clock + dt) % Math.max(.1, len); at = TR.clock; }
  const ms = TR.a + Math.min(at, len) * 1000, w = $("tl").clientWidth; $("tlPh").style.left = (ms / TR.total * w) + "px"; $("tlPh").style.display = TR.playing || TR.scrub != null ? "block" : "none";
  return { L: poseAt(TR.track, Math.min(at, TR.track.duration)), aspect: TR.track.aspect, norm: TR.track.norm, t };
}
function trPlayLabel() { const b = $("bTrPlay"); b.querySelector("use").setAttribute("href", TR.playing ? "#i-pause" : "#i-play"); b.querySelector("span").textContent = STR[TR.playing ? "trim.pause" : "trim.play"]; }
$("bTrPlay").onclick = () => { TR.playing = !TR.playing; trPlayLabel(); };
$("bTrAuto").onclick = () => { if (TR.auto) { TR.drag = null; trSet(TR.auto[0], TR.auto[1]); TR.clock = 0; trackEvent("trim_auto_clicked"); } };
$("bTrBack").onclick = () => { trackEvent("dance_again_clicked"); show("studio"); };
$("bTrOk").onclick = () => {
  const s = ST.rec; if (!s) return; const i = lowerBound(s.times, TR.a), j = Math.min(s.frames.length, Math.max(i + 2, lowerBound(s.times, TR.b) + 1)); ST.hl = makeTrack(s, i, j); closeCam();
  buildCamTrack(s, ST.hl).then(c => { if (c && ST.hl && ST.rec === s) { ST.camTrack = c; refreshCamUI(); } }).catch(() => {}); ST.touched = ST.touched; trackEvent("trim_confirmed", { from: ST.hl.from, seconds: +ST.hl.duration.toFixed(1), total: Math.round(TR.total / 1000) }); show("hl");
};
{ // pointer + keyboard handling for the timeline
  const tl = $("tl"), xToMs = x => x / tl.clientWidth * TR.total, grab = 24;
  tl.addEventListener("pointerdown", e => {
    const r = tl.getBoundingClientRect(), x = e.clientX - r.left, w = r.width, xa = TR.a / TR.total * w, xb = TR.b / TR.total * w; let mode;
    if (e.target.id === "hdL" || Math.abs(x - xa) <= grab && x <= (xa + xb) / 2) mode = "l"; else if (e.target.id === "hdR" || Math.abs(x - xb) <= grab) mode = "r"; else if (x > xa && x < xb) mode = "m"; else { mode = "m"; const half = (TR.b - TR.a) / 2, c = xToMs(x); trSet(c - half, c + half); }
    TR.drag = { mode, x0: x, a0: TR.a, b0: TR.b }; tl.setPointerCapture(e.pointerId); TR.scrub = mode === "r" ? Math.max(0, (TR.b - TR.a) / 1000 - .05) : 0; e.preventDefault();
  });
  tl.addEventListener("pointermove", e => {
    const d = TR.drag; if (!d) return; const x = e.clientX - tl.getBoundingClientRect().left, dm = xToMs(x - d.x0);
    if (d.mode === "m") trSet(d.a0 + dm, d.b0 + dm); else if (d.mode === "l") trSet(d.a0 + dm, d.b0); else trSet(d.a0, d.b0 + dm);
    TR.scrub = d.mode === "r" ? Math.max(0, (TR.b - TR.a) / 1000 - .05) : 0; // while a handle is moving, the preview shows the frame under it
  });
  const end = () => { if (!TR.drag) return; TR.drag = null; TR.scrub = null; TR.clock = 0; trackEvent("trim_adjusted", { from: +(TR.a / 1000).toFixed(1), seconds: +((TR.b - TR.a) / 1000).toFixed(1) }); };
  tl.addEventListener("pointerup", end); tl.addEventListener("pointercancel", end);
  for (const [id, side] of [["hdL", "l"], ["hdR", "r"]]) $(id).addEventListener("keydown", e => { const k = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (!k) return; const d = k * (e.shiftKey ? 1000 : 100); TR.drag = { mode: side }; if (side === "l") trSet(TR.a + d, TR.b); else trSet(TR.a, TR.b + d); TR.drag = null; TR.clock = 0; e.preventDefault(); });
  addEventListener("resize", () => { if (screen === "trim") { drawTl(); trLayout(); } });
}

/* ---------- highlight ---------- */
async function enterHl() {
  refreshCamUI(); txt("hlT", "hl.title"); $("bHlTrim").querySelector("span").textContent = STR["hl.trim"]; txt("hlS", "hl.sub"); txt("bHlCard", "hl.card"); txt("bHlShare", "hl.share"); txt("bHlAgain", "hl.again"); const S = await mkScene(ST.char.card, ST.char);
  if (screen === "hl") { hlS = S; views = [{ cv: $("cHl"), S, link: $("lnHl"), pose: t => { const d = clipDur(), tt = t % d; S.camFrame = ST.includeCam ? camFrameAt(ST.camTrack, tt * 1000) : null; return { L: poseAt(ST.hl, tt), aspect: ST.hl.aspect, norm: ST.hl.norm, t: tt }; } }]; }
}
const clipDur = () => Math.max(1, ST.hl ? ST.hl.duration : 6); $("bHlTrim").onclick = () => { trackEvent("trim_reopened"); show("trim"); };
$("bHlCard").onclick = () => show("editor"); $("bHlAgain").onclick = () => { trackEvent("dance_again_clicked"); show("studio"); }; $("bHlShare").onclick = () => runExport(false);

/* ---------- editor ---------- */
async function enterEditor() {
  txt("eT", "ed.title"); txt("eH", "ed.headline"); txt("eM", "ed.message"); txt("eTpl", "ed.templates"); txt("bSend", "ed.cta");
  const card = (await loadCard(ST.greetId)).card; if (!ST.touched) { ST.headline = defText(card).h; ST.message = defText(card).m; }
  $("inHead").value = ST.headline; $("inMsg").value = ST.message; musicLabel(); presets(); refreshCamUI(); await templates(); await rebuildEd();
}
async function rebuildEd() { edS = await mkScene(ST.greetId, ST.char, { headline: ST.headline, message: ST.message }); if (screen === "editor") views = [{ cv: $("cEd"), S: edS, link: $("lnEd"), pose: t => { const d = clipDur(), tt = t % d; edS.camFrame = ST.includeCam ? camFrameAt(ST.camTrack, tt * 1000) : null; return { L: poseAt(ST.hl, tt), aspect: ST.hl.aspect, norm: ST.hl.norm, t: tt }; } }]; }
function presets() { for (const [id, list] of [["prE", T.presets.en], ["prH", T.presets.he]]) { const box = $(id); box.replaceChildren(); list.forEach(p => { const b = document.createElement("button"); b.className = "chip"; b.textContent = p; b.onclick = () => { ST.headline = p; ST.touched = true; $("inHead").value = p; if (edS) edS.headline = p; }; box.append(b); }); } }
// Card design: the two layouts of the character's series (10a: Poster, Arch · 10c: Party level, Night show), each in four occasions
async function templates() {
  const box = $("tpls"), D = await designsConfig(), series = ST.char.series || "flat", ids = []; box.replaceChildren();
  for (const [lk, L] of Object.entries(D.layouts)) if (L.series === series) for (const o of Object.keys(D.occasions)) ids.push(lk + "-" + o);
  for (const id of ids) {
    const S = await mkScene(id, ST.char, { noChar: true }), b = document.createElement("button"), cv = document.createElement("canvas"); cv.width = 144; cv.height = 216;
    const c = S.card, h = defText(c).h; S.headline = h; S.message = ""; draw(cv, S, 0, demoPose(0));
    b.className = "tpl" + (id === ST.greetId ? " on" : ""); b.setAttribute("aria-label", c.name); b.title = c.name; b.append(cv);
    b.onclick = async () => { const was = (await loadCard(ST.greetId)).card; ST.greetId = id; const wasH = defText(was).h; if (!ST.touched || ST.headline === wasH) { ST.headline = defText(c).h; if (!ST.touched) ST.message = defText(c).m; $("inHead").value = ST.headline; $("inMsg").value = ST.message; } box.querySelectorAll(".tpl").forEach(x => x.classList.remove("on")); b.classList.add("on"); trackEvent("template_selected", { id }); rebuildEd(); };
    box.append(b);
  }
}
function greetFor(ch) { const series = ch.series || "flat", cur = ST.greetId || "", lay = cur.split("-")[0], D = greetFor.D; if (!D) return; if (!cur || (D.layouts[lay] || {}).series !== series) { ST.greetId = D.defaults[series] || D.defaults.flat; } }
$("inHead").oninput = e => { ST.headline = e.target.value; ST.touched = true; if (edS) edS.headline = ST.headline; }; $("inMsg").oninput = e => { ST.message = e.target.value; ST.touched = true; if (edS) edS.message = ST.message; };
function musicLabel() { $("eMu").textContent = `${STR["ed.music"]}: ${ST.music ? "On" : "Off"}`; $("bEdMusic").classList.toggle("on", ST.music); }
$("bEdMusic").onclick = () => { ST.music = !ST.music; musicLabel(); }; $("bSend").onclick = () => runExport(true);

/* ---------- export & result ---------- */
async function runExport(withText) {
  show("making"); txt("mkT", "make.title"); $("barFill").style.width = "0%"; $("mkMsg").textContent = "";
  try {
    const S = await mkScene(withText ? ST.greetId : ST.cardId, ST.char, { headline: withText ? ST.headline : "", message: withText ? ST.message : "" }), e = T.export, dur = clipDur(), tr = ST.hl, t0 = performance.now(); let audio = null;
    if (ST.music) try { audio = await renderMusic(styles[ST.char.music], dur); } catch (err) { console.warn("music render failed", err); }
    const res = await exportVideo({ duration: dur, fps: e.fps, w: e.width, h: e.height, audio, onProgress: p => { $("barFill").style.width = Math.round(p * 100) + "%"; },
      draw: (t, ctx, W) => { const k = W / 1080; ctx.setTransform(k, 0, 0, k, 0, 0); S.camFrame = ST.includeCam ? camFrameAt(ST.camTrack, t * 1000) : null; renderCard(ctx, S, t, poseAt(tr, Math.min(t, tr.duration)), tr.aspect, tr.norm); } });
    res.ms = Math.round(performance.now() - t0); res.withText = withText; ST.result = res; trackEvent("video_exported", { method: res.method, ext: res.ext, audio: res.audio, ms: res.ms, camWindow: !!(ST.includeCam && ST.camTrack) }); if (withText) trackEvent("greeting_created", { card: ST.greetId, char: ST.char.id }); showResult();
  } catch (err) { console.error(err); show(withText ? "editor" : "hl"); alert("Sorry, we couldn’t make the video: " + err.message); }
}
function showResult() {
  const v = $("rv"), r = ST.result; if (v.src) URL.revokeObjectURL(v.src); v.src = URL.createObjectURL(r.blob); v.play().catch(() => {}); show("result");
  txt("rsT", "res.title"); txt("bShare", "res.share"); txt("bDl", "res.dl"); txt("bEdit", "res.edit"); txt("bAgain2", "res.again");
  const notes = []; if (r.ext !== "mp4") notes.push(STR["res.webm"]); if (ST.music && !r.audio) notes.push("This browser couldn’t add the music, so the video has no sound."); $("rsMsg").textContent = notes.join(" ");
}
const fileOf = () => new File([ST.result.blob], `drop-a-dance-${ST.char.id}.${ST.result.ext}`, { type: ST.result.blob.type });
const shareText = () => T.share.text + (T.publicUrl ? " " + T.publicUrl : ""); // the link is added as soon as publicUrl is set in config/theme.json
function download() { const a = document.createElement("a"); a.href = URL.createObjectURL(ST.result.blob); a.download = fileOf().name; document.body.append(a); a.click(); a.remove(); trackEvent("video_downloaded"); }
$("bDl").onclick = download;
$("bShare").onclick = async () => { trackEvent("share_initiated"); const f = fileOf(); try { if (navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: shareText() }); else { download(); try { await navigator.clipboard.writeText(shareText()); } catch (e) {} $("rsMsg").textContent = "Sharing isn’t supported here. The video was downloaded and the message copied. Paste it when you send the video."; } } catch (e) { if (e.name !== "AbortError") $("rsMsg").textContent = "Couldn’t open sharing. Try Download."; } };
$("bEdit").onclick = () => show(ST.result && ST.result.withText ? "editor" : "hl"); $("bAgain2").onclick = () => { trackEvent("dance_again_clicked"); show("studio"); };

/* ---------- loop & boot ---------- */
let warned = false;
function frame(ts) {
  requestAnimationFrame(frame); const f0 = performance.now(); // keep the loop alive no matter what happens below
  try {
    const t = ts / 1000; for (const v of views) { const p = v.pose(t); draw(v.cv, v.S, p.t != null ? p.t : t, p); if (v.link) placeLink(v.link, v.S); }
    if (screen === "home") drawHero(t); else if (screen === "chars") { const live = new Set(), near = new Set(); fcount++; const k = rowOf(chars[selIdx]), c = rowSel[k], pos = rowIdx[k].indexOf(c); live.add(c); near.add(rowIdx[k][pos - 1]); near.add(rowIdx[k][pos + 1]); slides.forEach((s, i) => { if (s.S && (live.has(i) || (near.has(i) && fcount % 3 === 0))) draw(s.cv, s.S, t, demoPose(t, i * .7)); }); } /* only the page on screen animates: centre card every frame, its neighbours at a third of the rate */ else if (screen === "studio") studioTick(ts);
    if (!$("sheetBg").hidden && sheetS) draw($("cSheet"), sheetS, t, demoPose(t));
    window.__frameMs = (window.__frameMs || 0) * .9 + (performance.now() - f0) * .1;
  } catch (e) { if (!warned) { warned = true; console.error("frame error", e); } }
}
async function boot() {
  [T, { characters: chars }, styles] = await Promise.all(["config/theme.json", "config/characters.json", "config/music.json"].map(u => fetch(u).then(r => r.json()))); STR = T.strings; player = new MusicPlayer(styles); cardIds = chars.map(c => c.card);
  const r = document.documentElement.style; r.setProperty("--display", `"${T.fonts.display}","Rubik","Arial Black",Georgia,serif`); r.setProperty("--ui", `"${T.fonts.ui}",system-ui,sans-serif`);
  $("hH1").textContent = STR["home.h1"]; $("hSub").textContent = STR["home.sub"]; $("hSub2").textContent = STR["home.sub2"]; $("bGo").textContent = STR["home.cta"]; $("hSteps").innerHTML = STR["home.steps"].map((s, i) => `<li><i><svg><use href="#${["i-choose", "i-dance", "i-share"][i]}"/></svg></i>${s}</li>`).join("");
  for (const f of ["400 20px \"Archivo Black\"", "700 20px \"Silkscreen\"", "700 20px \"Space Mono\""]) document.fonts.load(f).catch(() => {}); // load the UI fonts up front so a theme switch does not reflow later
  greetFor.D = await designsConfig(); ST.char = chars[0]; ST.cardId = chars[0].card; greetFor(chars[0]); trackEvent("app_opened"); show("home"); requestAnimationFrame(frame); window.__dad = { ST, st, show, chars, get T() { return T; }, trackEvent };
}
boot().catch(e => { document.body.innerHTML = "<p style='padding:24px;font-family:sans-serif'>Couldn’t start the app: " + e.message + "</p>"; console.error(e); });
