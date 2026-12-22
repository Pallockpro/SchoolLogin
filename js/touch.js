"use strict";
// =====================================================================
//  Touch controls: the joystick and buttons, and fingers on the world.
//    drag         look around (3D), pinch to zoom (2D)
//    tap          place, use or hit whatever is under your finger
//    hold         break the block under your finger; a ring fills up
//    a second finger can tap or break while the first one looks around
//    hold a hotbar slot to drop what is in it
//  Options > "Touch: Crosshair" aims with the middle of the screen instead.
// =====================================================================
function touchMode(on) { if (TOUCH === on) return; TOUCH = on; document.body.classList.toggle('touch', on); if (GAME3D) { GUI3.layout(); GUI3.drawLogo(); } }
const enableTouch = () => touchMode(true);
if (TOUCH) document.body.classList.add('touch');
// laptops with a touch screen can switch at any time
addEventListener('pointerdown', e => { if (e.pointerType !== 'mouse') touchMode(true); else if (TOUCH) touchMode(false); }, true);

const HOLD_MS = 230, MOVED = 10;
let worldTouch = null;                      // the finger that places and breaks
const looks = new Map(), taps = new Map();  // fingers that only look, and quick extra taps
let hotHold = null;                         // a finger resting on the hotbar
const tpts = new Map(); let pinch = null;
const tdist = () => { const [a, b] = [...tpts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };

// press a mouse button long enough for one game tick to see it, however slow the device is
const queued = { l: 0, r: 0 }, holdMode = { l: 'hold', r: 'bow' };
function pulse(btn) { mouse[btn] = mouse[btn + 'P'] = true; queued[btn] = performance.now(); }
function endPulses() { for (const b of ['l', 'r']) if (queued[b] && !mouse[b + 'P'] && performance.now() - queued[b] > 50) { queued[b] = 0; if (!worldTouch || worldTouch.mode !== holdMode[b]) mouse[b] = false; } }
function releaseTouch() { if (worldTouch && worldTouch.mode) mouse[worldTouch.mode === 'bow' ? 'r' : 'l'] = false; for (const b of ['l', 'r']) if (queued[b]) { queued[b] = 0; mouse[b] = mouse[b + 'P'] = false; } worldTouch = hotHold = null; looks.clear(); taps.clear(); if (G && G.is3D) GAME3D.aimAt(null); }
function cancelWorldTouch() { if (!worldTouch) return; if (worldTouch.mode === 'hold') mouse.l = false; if (worldTouch.mode === 'bow') { if (G && G.player) G.player.bow = 0; mouse.r = false; } worldTouch = null; }
const hostile = m => !!m && !m.d.home && (m.d.hostile || m.d.player);
// a tap in a 3D world: hit a creature, or use and place
function tap3(x, y) {
  if (GAME3D.tapping) GAME3D.pick(x, y); const m = GAME3D.aimMob(), p = G.player, it = p.held && ITEM[p.held.id], usable = it && ['food', 'bow', 'armor', 'boat'].includes(it.kind); p.placeCD = Math.min(p.placeCD, 0);
  pulse((m && !m.d.home) || (GAME3D.tapping && !m && !GAME3D.aim && !GAME3D.aimBoat() && !usable) ? 'l' : 'r');
}
canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType === 'mouse') return; initAudio(); if (chatOpen) { closeChat(); return; } const x = e.clientX, y = e.clientY, id = e.pointerId, now = performance.now();
  tpts.set(id, { x, y }); if (STATE !== 'playing' || invOpen || !G.player) return; const d3 = !!G.is3D;
  if (!d3 && tpts.size >= 2) { cancelWorldTouch(); hotHold = null; pinch = { d0: tdist(), z0: ZOOM }; return; }
  const hb = hotbarHit(x, y); if (hb >= 0) { G.player.sel = hb; sfx('click'); hotHold = { id, i: hb, s: G.player.inv[hb], t0: now, x, y }; return; }
  if (worldTouch) { if (!d3) return; if (worldTouch.moved && !worldTouch.mode) looks.set(worldTouch.id, { x: worldTouch.x, y: worldTouch.y }); else { taps.set(id, { x, y, stamp: e.timeStamp, moved: false }); return; } }
  mouse.x = x; mouse.y = y; if (!d3) { mouse.wx = G.cam.x + x * VIEW.dpr / VIEW.P; mouse.wy = G.cam.y + y * VIEW.dpr / VIEW.P; }
  const w = worldTouch = { id, t0: now, mode: null, sx: x, sy: y, x, y, moved: false, hit: false, stamp: e.timeStamp, frames: 0 }, h = G.player.held;
  if (h && ITEM[h.id].kind === 'bow' && !(d3 && GAME3D.aimMob() && GAME3D.aimMob().d.home)) { w.mode = 'bow'; mouse.r = true; mouse.rP = true; }
  else if (d3 && GAME3D.tapping) { GAME3D.pick(x, y); if (hostile(GAME3D.aimMob())) { w.hit = true; pulse('l'); } }   // monsters: do not wait for the finger to come up
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') return; const x = e.clientX, y = e.clientY, id = e.pointerId, w = worldTouch; if (tpts.has(id)) tpts.set(id, { x, y });
  if (pinch && tpts.size >= 2) { if (STATE === 'playing') setZoom(pinch.z0 * tdist() / pinch.d0); return; }
  if (hotHold && hotHold.id === id && Math.hypot(x - hotHold.x, y - hotHold.y) > 22) hotHold = null;
  const q = looks.get(id) || taps.get(id); if (q) { if (looks.has(id) || q.moved) GAME3D.look(x - q.x, y - q.y, .0062); else if (Math.hypot(x - q.x, y - q.y) > MOVED) q.moved = true; else return; q.x = x; q.y = y; return; }
  if (!w || id !== w.id) return; if (Math.hypot(x - w.sx, y - w.sy) > MOVED) w.moved = true;
  if (G.is3D) GAME3D.look(x - w.x, y - w.y, w.mode === 'hold' && GAME3D.tapping ? .0024 : .0062);   // turn slowly while breaking, so the finger stays on its block
  w.x = mouse.x = x; w.y = mouse.y = y;
});
const worldTouchEnd = e => {
  if (e.pointerType === 'mouse') return; const id = e.pointerId, off = e.type === 'pointercancel'; tpts.delete(id); looks.delete(id); if (hotHold && hotHold.id === id) hotHold = null;
  if (pinch) { if (tpts.size < 2) pinch = null; return; }
  const q = taps.get(id); if (q) { taps.delete(id); if (!off && !q.moved && STATE === 'playing' && e.timeStamp - q.stamp < 400) tap3(q.x, q.y); return; }
  if (!worldTouch || id !== worldTouch.id) return; const w = worldTouch; worldTouch = null;
  if (w.mode === 'bow') { mouse.r = false; if (off && G && G.player) G.player.bow = 0; return; } if (w.mode === 'hold') { mouse.l = false; if (e.timeStamp - w.stamp > HOLD_MS + 60 || w.moved) return; }   // it was a quick tap after all
  if (off || STATE !== 'playing' || w.hit) return;
  if (G.is3D) { if (!w.moved) tap3(w.x, w.y); return; } if (tpts.size) return; const m = hoverMob(); pulse(m && m.type !== 'villager' ? 'l' : 'r');
};
canvas.addEventListener('pointerup', worldTouchEnd); canvas.addEventListener('pointercancel', worldTouchEnd);
// every frame, after the game has ticked
function touchTick() {
  const now = performance.now(), w = worldTouch, d3 = !!(G && G.is3D); endPulses();
  // count frames as well as time, so that one slow frame does not turn a tap into a hold
  if (w && !w.mode && ++w.frames > 3 && !(d3 && w.moved) && now - w.t0 > HOLD_MS) { w.mode = 'hold'; mouse.l = true; mouse.lP = true; }
  if (d3 && TOUCH && !queued.l && !queued.r) { if (w && (w.mode === 'hold' || (!w.mode && !w.moved))) GAME3D.aimAt(w.x, w.y); else GAME3D.aimAt(null); }
  if (hotHold && (!hotHold.s || G.player.inv[hotHold.i] !== hotHold.s)) hotHold = null; if (hotHold && dropFill() >= 1) { hotHold = null; TINV.buzz(18); dropSelected(true); }
  const b = document.body.classList, pl = STATE === 'playing' && !invOpen;
  if (b.contains('playing') !== pl) b.toggle('playing', pl); const soft = !!(d3 && document.querySelector('.menu.show:not(#titleScreen):not(#gameOver)')); if (b.contains('soft') !== soft) b.toggle('soft', soft);
  if (!pl && (worldTouch || hotHold || looks.size || taps.size)) releaseTouch();
  if (sneakLock && (!d3 || !pl || G.player.fly || G.player.boat)) { sneakLock = false; keys.KeyC = false; $('tDown').classList.remove('on', 'lock'); }
}
const dropFill = () => hotHold ? clamp((performance.now() - hotHold.t0 - 380) / 900, 0, 1) : 0;

// ---------------------------------------------------------------------
//  The ring around the finger, and the hotbar slot that is about to drop
// ---------------------------------------------------------------------
const ring = { a: 0, p: 0, pop: 1, x: 0, y: 0 }, PARTS = 24;
function drawTouch(c, d, dt) {
  if (!TOUCH || !G || !G.player) return; const w = worldTouch, p = G.player, m = p.mine.p, hold = w && w.mode === 'hold', busy = hold && m > 0 && !G.creative;
  const soon = w && !w.mode && !w.moved && !w.hit && !G.creative && performance.now() - w.t0 > 110 && G.is3D && GAME3D.aim && !GAME3D.aimMob();   // the empty ring shows just before breaking starts
  if (hold && ring.p > .7 && m < ring.p - .4) ring.pop = 0; if (w) { ring.x = w.x; ring.y = w.y; } ring.p = busy ? m : hold ? 0 : ring.p; ring.a += ((busy || soon ? 1 : 0) - ring.a) * Math.min(1, dt * 16); ring.pop = Math.min(1, ring.pop + dt * 5);
  c.setTransform(d, 0, 0, d, 0, 0); c.lineCap = 'butt'; const R = 40, step = TAU / PARTS, gap = .045, arc = (i, r, lw, col, len = 1) => { const a = -Math.PI / 2 + i * step; c.lineWidth = lw; c.strokeStyle = col; c.beginPath(); c.arc(ring.x, ring.y, r, a + gap, a + gap + (step - gap * 2) * len); c.stroke(); };
  if (ring.a > .03) { c.globalAlpha = ring.a; for (let i = 0; i < PARTS; i++) { arc(i, R, 11, 'rgba(8,9,14,.55)'); arc(i, R, 6, 'rgba(255,255,255,.22)'); const f = clamp(ring.p * PARTS - i, 0, 1); if (f > 0 && !soon) arc(i, R, 6, '#ffffff', f); } }
  if (ring.pop < 1) { c.globalAlpha = (1 - ring.pop) * .9; for (let i = 0; i < PARTS; i++) arc(i, R + ring.pop * 16, 6 * (1 - ring.pop) + 1, '#ffffff'); }
  const f = dropFill(); if (f > 0) { const r = G.is3D ? GUI3.cell(hotHold.i) : (q => ({ x: q.hbx + 8 * q.u + hotHold.i * (q.ss + q.gap), y: q.hby, s: q.ss }))(hotbarLayout()); c.globalAlpha = .62; c.fillStyle = '#ffffff'; c.fillRect(r.x, r.y + r.s * (1 - f), r.s, r.s * f); } c.globalAlpha = 1;
}

// ---------------------------------------------------------------------
//  Joystick: drag and hold to move, push to the edge to sprint; in 2D push up to jump
// ---------------------------------------------------------------------
const tJoy = $('tJoy'), knob = tJoy.querySelector('.knob');
function joySet(e) {
  const r = tJoy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * .4;
  let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy); if (d > R) { dx = dx / d * R; dy = dy / d * R; } JOY.x = dx / R; JOY.y = dy / R;
  knob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
  tJoy.classList.toggle('run', G && G.is3D ? d > R * .95 && JOY.y < -.6 : Math.abs(JOY.x) > .93); tJoy.classList.toggle('jump', !(G && G.is3D) && JOY.y < -.6);
}
function joyEnd(e) {
  if (e && e.pointerId !== JOY.id) return; JOY.active = false; JOY.id = null; JOY.x = JOY.y = 0;
  knob.style.transition = 'transform .14s cubic-bezier(.3,1.6,.5,1)'; knob.style.transform = 'translate(-50%,-50%)'; tJoy.classList.remove('run', 'jump', 'on');
}
tJoy.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); if (JOY.active) return; JOY.active = true; JOY.id = e.pointerId; try { tJoy.setPointerCapture(e.pointerId); } catch (_) { }
  knob.style.transition = 'none'; tJoy.classList.add('on'); joySet(e);
});
tJoy.addEventListener('pointermove', e => { if (e.pointerId === JOY.id) joySet(e); });
tJoy.addEventListener('pointerup', joyEnd); tJoy.addEventListener('pointercancel', joyEnd);

// ---------------------------------------------------------------------
//  Buttons
// ---------------------------------------------------------------------
let sneakLock = false, sneakAt = 0;
for (const el of document.querySelectorAll('#touchUI .tbtn[data-key]')) {
  let k = el.dataset.key, pid = null, lx = 0, ly = 0;
  el.addEventListener('pointerdown', e => {
    e.preventDefault(); initAudio(); if (pid !== null) return; pid = e.pointerId; lx = e.clientX; ly = e.clientY; try { el.setPointerCapture(pid); } catch (_) { } const d3 = G && G.is3D; k = d3 && el.dataset.key === 'KeyS' ? 'KeyC' : el.dataset.key;
    if (k === 'KeyC') { const now = performance.now(), p = G.player; sneakLock = !sneakLock && now - sneakAt < 300 && !p.fly && !p.boat; sneakAt = now; el.classList.toggle('lock', sneakLock); }   // tap twice to stay crouched
    keys[k] = true; if (d3) GAME3D.key(k); el.classList.add('on');
  });
  el.addEventListener('pointermove', e => { if (e.pointerId !== pid || k !== 'Space' || !G || !G.is3D) return; GAME3D.look(e.clientX - lx, e.clientY - ly, .0062); lx = e.clientX; ly = e.clientY; });   // turn while jumping
  const up = e => { if (e.pointerId !== pid) return; pid = null; if (k === 'KeyC' && sneakLock) return; keys[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); addEventListener('blur', () => { pid = null; el.classList.remove('on', 'lock'); sneakLock = false; });
}
addEventListener('blur', () => joyEnd(null));
$('tInv').addEventListener('pointerdown', e => { e.preventDefault(); if (STATE === 'playing') { invOpen ? closeInventory() : openInventory(null); } });
$('tPause').addEventListener('pointerdown', e => { e.preventDefault(); pauseGame(); });
$('tView').addEventListener('pointerdown', e => { e.preventDefault(); if (G && G.is3D && STATE === 'playing') { GAME3D.key('KeyV'); sfx('click'); } });
$('invClose').addEventListener('click', () => closeInventory());
document.addEventListener('contextmenu', e => { if (TOUCH) e.preventDefault(); });
let gz0 = 1;
document.addEventListener('gesturestart', e => { e.preventDefault(); gz0 = ZOOM; });
document.addEventListener('gesturechange', e => { e.preventDefault(); if (STATE === 'playing' && !pinch && !invOpen && !G.is3D) setZoom(gz0 * e.scale); });
document.addEventListener('gestureend', e => e.preventDefault());
// zoom buttons (2D)
const zoomStep = f => { if (STATE === 'playing') setZoom(ZOOM * f); };
$('zIn').addEventListener('click', () => zoomStep(1.2)); $('zOut').addEventListener('click', () => zoomStep(1 / 1.2));
for (const id of ['zIn', 'zOut']) $(id).addEventListener('dblclick', e => e.preventDefault());
