"use strict";
// ---------------------------------------------------------------------
//  Input
// ---------------------------------------------------------------------
function dropSelected(all) {
  const p = G.player, s = p.held; if (!s) return;
  if (G.is3D) { const k = all ? s.n : 1; GAME3D.throwItem(Object.assign({}, s, { n: k })); s.n -= k; if (s.n <= 0) p.inv[p.sel] = null; sfx('pop'); return; }
  const n = all ? s.n : 1, d = new Drop(p.cx + p.face * .5, p.y + .6, Object.assign({}, s, { n }), p.face * 5.5, -3.5); d.delay = 1.5; G.drops.push(d);
  s.n -= n; if (s.n <= 0) p.inv[p.sel] = null; sfx('pop');
}
addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.code === 'Escape') { e.target.blur(); menuBack(); } return; }
  if (['F1', 'F3'].includes(e.code) && G && G.is3D && STATE === 'playing') { e.preventDefault(); if (!e.repeat) e.code === 'F3' ? GUI3.toggleInfo() : GUI3.toggleHud(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  const in3 = STATE === 'playing' && G && G.is3D, code = in3 ? KEYS3.canon(e.code) : e.code; if (in3 && (e.code === 'Tab' || (e.ctrlKey && ['KeyW', 'KeyS', 'KeyD'].includes(e.code)))) e.preventDefault();
  const first = !keys[code]; keys[code] = true;
  const zk = { Equal: 1.12, NumpadAdd: 1.12, Minus: 1 / 1.12, NumpadSubtract: 1 / 1.12 }[e.code];
  const flatPlay = STATE === 'playing' && !G.is3D;
  if ((zk || ((e.ctrlKey || e.metaKey) && (e.code === 'Digit0' || e.code === 'Numpad0'))) && flatPlay) {
    e.preventDefault(); if (zk) setZoom(ZOOM * zk); else setZoom(1); return;
  }
  if ((e.code === 'Digit0' || e.code === 'Numpad0') && flatPlay) { setZoom(1); return; }
  if (code === 'KeyM' && first) toggleMute();
  if (!first) return;
  if (STATE === 'playing') {
    initAudio();
    if ((code === 'KeyT' || e.code === 'Slash') && !invOpen && G.is3D) { e.preventDefault(); openChat(e.code === 'Slash' ? '/' : ''); return; }
    if (G.is3D && invOpen && GUI3.key(code)) return;
    if (G.is3D && code === 'KeyG' && !invOpen) { GOALS3.show(); return; }
    if (G.is3D && !invOpen) GAME3D.key(code);
    if (code === 'KeyE') { invOpen ? closeInventory() : openInventory(null); }
    else if (e.code === 'Escape') { invOpen ? closeInventory() : pauseGame(); }
    else if (/^Digit[1-9]$/.test(code)) { G.player.sel = +code.slice(5) - 1; if (invOpen) renderInventory(); }
    else if (code === 'KeyQ' && !invOpen) dropSelected(e.ctrlKey);
  } else if (e.code === 'Escape' || (KEYS3.canon(e.code) === 'KeyG' && GOALS3.open)) menuBack();
  else if (STATE === 'title' && e.code === 'Enter' && $('titleScreen').classList.contains('show') && e.target === document.body) openWorlds();
});
addEventListener('keyup', e => { keys[e.code] = false; keys[KEYS3.canon(e.code)] = false; });
canvas.addEventListener('mousedown', e => { initAudio(); if (chatOpen) { closeChat(); return; } if (G && G.is3D && STATE === 'playing' && !invOpen && GAME3D.wantLock()) return; if (e.button === 0) { mouse.l = true; mouse.lP = true; } if (e.button === 2) { mouse.r = true; mouse.rP = true; } if (e.button === 1 && G && G.is3D && STATE === 'playing' && !invOpen) { e.preventDefault(); GAME3D.pickBlock(); } });
addEventListener('mouseup', e => { if (e.button === 0) mouse.l = false; if (e.button === 2) { mouse.r = false; mouse.rR = true; } });
addEventListener('mousemove', e => { mouse.x = e.clientX; mouse.y = e.clientY; if (cursorSlot) { elHeld.style.left = e.clientX + 'px'; elHeld.style.top = e.clientY + 'px'; } });
canvas.addEventListener('contextmenu', e => e.preventDefault());
canvas.addEventListener('wheel', e => {
  if (STATE !== 'playing' || invOpen) return; e.preventDefault();
  if ((e.ctrlKey || e.metaKey) && !G.is3D) { setZoom(ZOOM * Math.exp(-clamp(e.deltaY, -60, 60) * .006)); return; }
  const d = Math.sign(e.deltaY); if (d) G.player.sel = (G.player.sel + d + 9) % 9;
}, { passive: false });
addEventListener('wheel', e => { if (e.ctrlKey) e.preventDefault(); }, { passive: false });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; if (STATE === 'playing') pauseGame(); });
$('btnStart').onclick = () => { initAudio(); openWorlds(); };
$('btnHow').onclick = () => { initAudio(); showMenu('howTo', 'titleScreen'); };
$('btnSettings').onclick = () => { initAudio(); showMenu('settings', 'titleScreen'); };
$('btnResume').onclick = resumeGame;
$('btnPauseHow').onclick = () => showMenu('howTo', 'pause');
$('btnPauseSet').onclick = () => showMenu('settings', 'pause');
$('btnQuit').onclick = leaveWorld;
$('btnAgain').onclick = () => { hideAll(); if (G.is3D) { GAME3D.respawn(); STATE = 'playing'; GAME3D.lock(); } else { respawn2D(); STATE = 'playing'; } saveNow(); };
$('btnAgain2').onclick = () => { hideAll(); FX = null; leaveEnd(); saveNow(); };
$('btnMenu1').onclick = leaveWorld;
$('btnMenu2').onclick = () => { FX = null; leaveWorld(); };
for (const b of document.querySelectorAll('[data-back]')) b.onclick = menuBack;
for (const b of document.querySelectorAll('.tabs button')) b.onclick = () => howTab(b.dataset.tab);
for (const r of document.querySelectorAll('#newWorld input[type=radio]')) r.onchange = syncNew;
$('newWorld').onsubmit = e => { e.preventDefault(); createWorld(); };
$('setRd').oninput = e => { if (GAME3D) GAME3D.rd = +e.target.value; syncSettings(); };
$('setFov').oninput = e => changeOption(o => { o.fov = +e.target.value; });
$('setSens').oninput = e => changeOption(o => { o.sens = +e.target.value / 100; });
$('oGfx').onclick = () => changeOption(o => { o.gfx = GFX[(GFX.indexOf(o.gfx) + 1) % 4]; if (o.gfx === 'auto') delete o.auto; GAME3D.applyGfx(); });
$('oGui').onclick = () => { changeOption(o => { o.gui = ((+o.gui || 0) + 1) % 5; }); GUI3.layout(); GUI3.drawLogo(); };
$('oBob').onclick = () => changeOption(o => { o.bob = o.bob ? 0 : 1; });
for (const [id, k] of [['setSfx', 'sfx'], ['setMusic', 'music'], ['setVoice', 'voice']]) $(id).oninput = e => { initAudio(); VOL[k] = +e.target.value / 100; setVol(); syncSettings(); };
$('setSfx').onchange = () => sfx('dig', 'stone');
$('oSubs').onclick = () => { VOL.subs = !VOL.subs; setVol(); syncSettings(); };
$('oKeys').onclick = () => { hideAll(); KEYS3.draw(); $('binds').classList.add('show'); }; $('keysDone').onclick = menuBack; $('keysReset').onclick = () => KEYS3.resetAll();
$('btnGoals').onclick = () => GOALS3.show(); $('goalsX').onclick = () => GOALS3.hide();
$('btnIntro').onclick = () => { resumeGame(); VOICE3.after('start'); };
$('btnKeep').onclick = resumeGame; $('btnFinQuit').onclick = leaveWorld;
addEventListener('pagehide', () => saveNow());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (STATE === 'playing') pauseGame(); else saveNow(); } });
$('muteBtn').onclick = () => { initAudio(); toggleMute(); };
$('btnSound').onclick = () => { initAudio(); toggleMute(); };
document.addEventListener('click', e => { if (e.target.closest('.bt,.wplay,.kind,.seg,.tabs button')) sfx('press'); }, true);


// ---------------------------------------------------------------------
//  Touch controls
// ---------------------------------------------------------------------
function enableTouch() { if (TOUCH) return; TOUCH = true; document.body.classList.add('touch'); }
if (TOUCH) document.body.classList.add('touch');
addEventListener('touchstart', enableTouch, { passive: true });
let worldTouch = null;
function releaseTouch() { if (worldTouch) { if (worldTouch.mode === 'hold') mouse.l = false; if (worldTouch.mode === 'bow') mouse.r = false; worldTouch = null; } }
function pulse(btn) {
  if (btn === 'l') { mouse.l = true; mouse.lP = true; setTimeout(() => { if (!worldTouch || worldTouch.mode !== 'hold') mouse.l = false; }, 60); }
  else { mouse.r = true; mouse.rP = true; setTimeout(() => { if (!worldTouch || worldTouch.mode !== 'bow') mouse.r = false; }, 60); }
}
canvas.addEventListener('touchstart', e => e.preventDefault(), { passive: false });
const tpts = new Map(); let pinch = null;
const tdist = () => { const [a, b] = [...tpts.values()]; return Math.hypot(a.x - b.x, a.y - b.y) || 1; };
function cancelWorldTouch() { if (!worldTouch) return; if (worldTouch.mode === 'hold') mouse.l = false; if (worldTouch.mode === 'bow') { if (G && G.player) G.player.bow = 0; mouse.r = false; } worldTouch = null; }
canvas.addEventListener('pointerdown', e => {
  if (e.pointerType !== 'touch') return;
  enableTouch(); initAudio();
  tpts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (STATE !== 'playing' || invOpen || !G.player) return;
  if (tpts.size >= 2 && G.is3D) return;
  if (tpts.size >= 2) { cancelWorldTouch(); pinch = { d0: tdist(), z0: ZOOM }; return; }
  const hb = hotbarHit(e.clientX, e.clientY);
  if (hb >= 0) { G.player.sel = hb; sfx('click'); return; }
  if (worldTouch) return;
  mouse.x = e.clientX; mouse.y = e.clientY;
  if (!G.is3D) { mouse.wx = G.cam.x + mouse.x * VIEW.dpr / VIEW.P; mouse.wy = G.cam.y + mouse.y * VIEW.dpr / VIEW.P; }
  worldTouch = { id: e.pointerId, t0: performance.now(), mode: null, sx: e.clientX, sy: e.clientY, moved: false };
  const h = G.player.held;
  if (h && ITEM[h.id].kind === 'bow') { worldTouch.mode = 'bow'; mouse.r = true; mouse.rP = true; }
});
canvas.addEventListener('pointermove', e => {
  if (e.pointerType !== 'touch') return;
  if (tpts.has(e.pointerId)) tpts.set(e.pointerId, { x: e.clientX, y: e.clientY });
  if (pinch && tpts.size >= 2) { if (STATE === 'playing') setZoom(pinch.z0 * tdist() / pinch.d0); return; }
  if (worldTouch && e.pointerId === worldTouch.id && G.is3D) { if (Math.hypot(e.clientX - worldTouch.sx, e.clientY - worldTouch.sy) > 10) worldTouch.moved = true; GAME3D.look(e.clientX - mouse.x, e.clientY - mouse.y, .0062); }
  if (worldTouch && e.pointerId === worldTouch.id) { mouse.x = e.clientX; mouse.y = e.clientY; }
});
const worldTouchEnd = e => {
  if (e.pointerType !== 'touch') return;
  tpts.delete(e.pointerId);
  if (pinch) { if (tpts.size < 2) pinch = null; return; }
  if (!worldTouch || e.pointerId !== worldTouch.id) return;
  const wt = worldTouch; worldTouch = null;
  if (wt.mode === 'bow') { mouse.r = false; return; }
  if (wt.mode === 'hold') { mouse.l = false; return; }
  if (e.type === 'pointercancel' || STATE !== 'playing' || tpts.size) return;
  if (G.is3D) { if (!wt.moved) pulse(GAME3D.aimMob() ? 'l' : 'r'); return; }
  const m = hoverMob();
  pulse(m && m.type !== 'villager' ? 'l' : 'r');
};
canvas.addEventListener('pointerup', worldTouchEnd); canvas.addEventListener('pointercancel', worldTouchEnd);
function touchTick() {
  if (worldTouch && !worldTouch.mode && !(G.is3D && worldTouch.moved) && performance.now() - worldTouch.t0 > 230) { worldTouch.mode = 'hold'; mouse.l = true; mouse.lP = true; }
  const b = document.body.classList, pl = STATE === 'playing' && !invOpen;
  if (b.contains('playing') !== pl) b.toggle('playing', pl); const soft = !!(G && G.is3D && document.querySelector('.menu.show:not(#titleScreen):not(#gameOver)')); if (b.contains('soft') !== soft) b.toggle('soft', soft);
  if (!pl && worldTouch) releaseTouch();
}
// joystick: drag & hold to move, push to the edge to sprint, push up to jump
const tJoy = $('tJoy'), knob = tJoy.querySelector('.knob');
function joySet(e) {
  const r = tJoy.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, R = r.width * .4;
  let dx = e.clientX - cx, dy = e.clientY - cy; const d = Math.hypot(dx, dy);
  if (d > R) { dx = dx / d * R; dy = dy / d * R; }
  JOY.x = dx / R; JOY.y = dy / R;
  knob.style.transform = `translate(calc(-50% + ${dx.toFixed(1)}px), calc(-50% + ${dy.toFixed(1)}px))`;
  tJoy.classList.toggle('run', Math.abs(JOY.x) > .93); tJoy.classList.toggle('jump', JOY.y < -.6);
}
function joyEnd(e) {
  if (e && e.pointerId !== JOY.id) return;
  JOY.active = false; JOY.id = null; JOY.x = JOY.y = 0;
  knob.style.transition = 'transform .14s cubic-bezier(.3,1.6,.5,1)'; knob.style.transform = 'translate(-50%,-50%)';
  tJoy.classList.remove('run', 'jump', 'on');
}
tJoy.addEventListener('pointerdown', e => {
  e.preventDefault(); initAudio(); if (JOY.active) return;
  JOY.active = true; JOY.id = e.pointerId; try { tJoy.setPointerCapture(e.pointerId); } catch (_) { }
  knob.style.transition = 'none'; tJoy.classList.add('on'); joySet(e);
});
tJoy.addEventListener('pointermove', e => { if (e.pointerId === JOY.id) joySet(e); });
tJoy.addEventListener('pointerup', joyEnd); tJoy.addEventListener('pointercancel', joyEnd);
addEventListener('blur', () => joyEnd(null));
for (const el of document.querySelectorAll('#touchUI .tbtn[data-key]')) {
  let k = el.dataset.key, pid = null;
  el.addEventListener('pointerdown', e => { e.preventDefault(); initAudio(); pid = e.pointerId; try { el.setPointerCapture(e.pointerId); } catch (_) { } k = G && G.is3D && el.dataset.key === 'KeyS' ? 'KeyC' : el.dataset.key; keys[k] = true; if (G && G.is3D) GAME3D.key(k); el.classList.add('on'); });
  const up = e => { if (e.pointerId !== pid) return; pid = null; keys[k] = false; el.classList.remove('on'); };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
$('tInv').addEventListener('pointerdown', e => { e.preventDefault(); if (STATE === 'playing') { invOpen ? closeInventory() : openInventory(null); } });
$('tPause').addEventListener('pointerdown', e => { e.preventDefault(); pauseGame(); });
$('invClose').addEventListener('click', () => closeInventory());
document.addEventListener('contextmenu', e => { if (TOUCH) e.preventDefault(); });
let gz0 = 1;
document.addEventListener('gesturestart', e => { e.preventDefault(); gz0 = ZOOM; });
document.addEventListener('gesturechange', e => { e.preventDefault(); if (STATE === 'playing' && !pinch && !invOpen) setZoom(gz0 * e.scale); });
document.addEventListener('gestureend', e => e.preventDefault());
// zoom buttons
const zoomStep = f => { if (STATE === 'playing') setZoom(ZOOM * f); };
$('zIn').addEventListener('click', () => zoomStep(1.2));
$('zOut').addEventListener('click', () => zoomStep(1 / 1.2));
$('zIn').addEventListener('dblclick', e => e.preventDefault()); $('zOut').addEventListener('dblclick', e => e.preventDefault());

// ---------------------------------------------------------------------
//  Main loop
// ---------------------------------------------------------------------
let lastT = performance.now(), acc = 0;
function frame(now) {
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  acc += dt; let n = 0;
  try {
    while (acc >= 1 / 60 && n < 5) { update(1 / 60); acc -= 1 / 60; n++; }
    if (n >= 5) acc = 0;
    if (STATE === 'victory') drawFX(dt);
    else if (G && G.is3D) { GAME3D.render(dt, acc * 60); GUI3.hud(dt); if (invOpen) GUI3.tick(); if (STATE === 'loading') loadTick(dt); else VOICE3.tick(dt); }
    else if (G) { renderScene(G, dt); if (!G.isTitle) drawHUD(dt); }
    autosave(dt);
    musicTick(dt); touchTick();
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
