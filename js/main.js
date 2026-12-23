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
let tapW = 0;
addEventListener('keydown', e => {
  if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) { if (e.code === 'Escape') { e.target.blur(); menuBack(); } return; }
  if (['F1', 'F3'].includes(e.code) && G && G.is3D && STATE === 'playing') { e.preventDefault(); if (!e.repeat) e.code === 'F3' ? GUI3.toggleInfo() : GUI3.toggleHud(); return; }
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault();
  const in3 = STATE === 'playing' && G && G.is3D, code = in3 ? KEYS3.canon(e.code) : e.code; if (in3 && (e.code === 'Tab' || (e.ctrlKey && ['KeyW', 'KeyS', 'KeyD'].includes(e.code)))) e.preventDefault();
  const first = !keys[code]; keys[code] = true; if (code === 'Tab' && first && in3) NET.tabList(true);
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
    if ((code === 'KeyT' || e.code === 'Slash') && !invOpen) { e.preventDefault(); openChat(e.code === 'Slash' ? '/' : ''); return; }
    if (G.is3D && invOpen && GUI3.key(code)) return;
    if (G.is3D && code === 'KeyG' && !invOpen) { GOALS3.show(); return; }
    if (G.is3D && !invOpen) GAME3D.key(code); if (code === 'KeyW' && G.is3D) { const n = performance.now(); if (n - tapW < 260) keys.dash = true; tapW = n; }   // tap forward twice to sprint
    if (code === 'KeyE') { invOpen ? closeInventory() : openInventory(null); }
    else if (e.code === 'Escape') { invOpen ? closeInventory() : pauseGame(); }
    else if (/^Digit[1-9]$/.test(code)) { G.player.sel = +code.slice(5) - 1; if (invOpen) renderInventory(); }
    else if (code === 'KeyQ' && !invOpen) dropSelected(e.ctrlKey);
  } else if (e.code === 'Escape' || (KEYS3.canon(e.code) === 'KeyG' && GOALS3.open)) menuBack();
  else if (STATE === 'title' && e.code === 'Enter' && $('titleScreen').classList.contains('show') && e.target === document.body) openWorlds();
});
addEventListener('keyup', e => { keys[e.code] = false; const c = KEYS3.canon(e.code); keys[c] = false; if (c === 'Tab') NET.tabList(false); });
addEventListener('blur', () => NET.tabList(false));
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
$('oRaw').onclick = () => changeOption(o => { o.raw = o.raw === 0 ? 1 : 0; }); $('oBob').onclick = () => changeOption(o => { o.bob = o.bob ? 0 : 1; }); $('oJump').onclick = () => changeOption(o => { o.jump = GAME3D.autoJump ? 0 : 1; });
for (const [id, k] of [['setSfx', 'sfx'], ['setMusic', 'music'], ['setVoice', 'voice']]) $(id).oninput = e => { initAudio(); VOL[k] = +e.target.value / 100; setVol(); syncSettings(); };
$('setSfx').onchange = () => sfx('dig', 'stone');
$('oSubs').onclick = () => { VOL.subs = !VOL.subs; setVol(); syncSettings(); };
$('oTap').onclick = () => changeOption(o => { o.tap = o.tap === 0 ? 1 : 0; });
$('setBtn').oninput = e => changeOption(o => { o.tb = +e.target.value; applyButtons(); });
$('oFull').onclick = () => fullScreen(); document.addEventListener('fullscreenchange', syncSettings);
$('oTut').onclick = () => changeOption(o => { o.tut = o.tut === 0 ? 1 : 0; }); $('oSkin').onclick = () => NET.skinScreen(() => { hideAll(); $('settings').classList.add('show'); });
$('oKeys').onclick = () => { hideAll(); KEYS3.draw(); $('binds').classList.add('show'); }; $('keysDone').onclick = menuBack; $('keysReset').onclick = () => KEYS3.resetAll();
$('btnGoals').onclick = () => GOALS3.show(); $('goalsX').onclick = () => GOALS3.hide();
$('btnIntro').onclick = () => { resumeGame(); VOICE3.after('start'); }; $('btnSkip').onclick = () => { VOICE3.hush(); GOALS3.skip(true); resumeGame(); };
$('goalsSkip').onclick = () => { GOALS3.skip(); GOALS3.hide(); };
$('btnKeep').onclick = resumeGame; $('btnFinQuit').onclick = leaveWorld;
addEventListener('pagehide', () => saveNow());
document.addEventListener('visibilitychange', () => { if (document.hidden) { if (STATE === 'playing') pauseGame(); else saveNow(); setTimeout(() => CLOUD.saved(true), 60); } });
$('muteBtn').onclick = () => { initAudio(); toggleMute(); };
$('btnSound').onclick = () => { initAudio(); toggleMute(); };
document.addEventListener('click', e => { if (e.target.closest('.bt,.wplay,.kind,.seg,.tabs button')) sfx('press'); }, true);


// ---------------------------------------------------------------------
//  Main loop
// ---------------------------------------------------------------------
let lastT = performance.now(), acc = 0;
function frame(now) {
  // menus on a phone do not need every frame: saves battery and heat
  const rest = !TOUCH || CREDITS.film ? 0 : STATE === 'paused' ? 60 : STATE === 'title' || invOpen ? 30 : 0; if (rest && now - lastT < rest) { requestAnimationFrame(frame); return; }
  const dt = Math.min(.1, (now - lastT) / 1000); lastT = now;
  acc += dt; let n = 0;
  try {
    while (acc >= 1 / 60 && n < 5) { update(1 / 60); acc -= 1 / 60; n++; }
    if (n >= 5) acc = 0;
    if (STATE === 'victory') drawFX(dt);
    else if (G && G.is3D) { GAME3D.render(dt, acc * 60); GUI3.hud(dt); if (invOpen) GUI3.tick(); if (STATE === 'loading') loadTick(dt); else VOICE3.tick(dt); }
    else if (G) { renderScene(G, dt); if (!G.isTitle) drawHUD(dt); }
    if (STATE === 'playing' && !invOpen) drawTouch(ctx, VIEW.dpr, dt);
    autosave(dt);
    musicTick(dt); touchTick();
  } catch (err) { console.error(err); }
  requestAnimationFrame(frame);
}
