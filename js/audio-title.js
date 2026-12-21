"use strict";
// =====================================================================
//  Audio (synthesized), title scene, menus, input, main loop
// =====================================================================
let AC = null, master = null, musicBus = null, muted = false, musicT = 4;
const lastSfx = {};
function initAudio() {
  if (AC) { if (AC.state === 'suspended') AC.resume(); return; }
  try {
    AC = new (window.AudioContext || window.webkitAudioContext)();
    master = AC.createGain(); master.gain.value = muted ? 0 : .55; master.connect(AC.destination);
    musicBus = AC.createGain(); musicBus.gain.value = .9;
    const dl = AC.createDelay(1), fb = AC.createGain(), wet = AC.createGain();
    dl.delayTime.value = .38; fb.gain.value = .38; wet.gain.value = .35;
    musicBus.connect(master); musicBus.connect(dl); dl.connect(fb); fb.connect(dl); dl.connect(wet); wet.connect(master);
  } catch (e) { AC = null; }
}
function tone(freq, dur, type = 'sine', vol = .2, slide = 0, delay = 0, dest) {
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t); if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * slide), t + dur);
  g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + Math.min(.02, dur * .2)); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g); g.connect(dest || master); o.start(t); o.stop(t + dur + .05);
}
let NOISEBUF = null;
function noise(dur, vol = .2, freq = 1000, type = 'lowpass', delay = 0, slideTo = 0, q = 1) {
  if (!NOISEBUF) { NOISEBUF = AC.createBuffer(1, AC.sampleRate * 2, AC.sampleRate); const d = NOISEBUF.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const t = AC.currentTime + delay, s = AC.createBufferSource(), f = AC.createBiquadFilter(), g = AC.createGain();
  s.buffer = NOISEBUF; f.type = type; f.frequency.setValueAtTime(freq, t); if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur); f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random() * 1.5); s.stop(t + dur + .05);
}
function sfx(name) {
  if (!AC || muted) return;
  const now = AC.currentTime; if (lastSfx[name] && now - lastSfx[name] < .035) return; lastSfx[name] = now;
  try {
    switch (name) {
      case 'dig': noise(.07, .1, 700 + Math.random() * 900); break;
      case 'step': noise(.05, .045, 420 + Math.random() * 260); break;
      case 'break': noise(.16, .2, 1100); tone(110, .08, 'square', .04, .6); break;
      case 'place': noise(.06, .16, 550); tone(170, .06, 'triangle', .09); break;
      case 'pickup': tone(620 + Math.random() * 120, .08, 'sine', .1, 1.6); break;
      case 'hit': noise(.08, .22, 750); tone(150, .1, 'square', .06, .5); break;
      case 'hitSoft': noise(.07, .14, 900); break;
      case 'hurt': tone(330, .2, 'square', .08, .55); noise(.08, .1, 900); break;
      case 'death': tone(300, .9, 'sawtooth', .1, .25); tone(200, 1.1, 'triangle', .08, .3, .1); break;
      case 'pop': tone(480, .09, 'sine', .12, 2.2); break;
      case 'explode': noise(1.2, .55, 1000, 'lowpass', 0, 70); tone(70, .8, 'sine', .25, .4); break;
      case 'boom': noise(.6, .35, 1200, 'lowpass', 0, 120); break;
      case 'craft': tone(660, .12, 'triangle', .1); tone(990, .16, 'triangle', .08, 0, .07); break;
      case 'eat': for (let i = 0; i < 3; i++) noise(.06, .12, 1600, 'bandpass', i * .09); break;
      case 'chest': tone(200, .14, 'triangle', .09, 1.5); noise(.12, .07, 500); break;
      case 'click': tone(880, .035, 'sine', .05); break;
      case 'equip': noise(.12, .12, 2600, 'bandpass'); tone(620, .08, 'triangle', .06); break;
      case 'portal': tone(160, 1.8, 'sine', .14, 4); tone(240, 1.8, 'triangle', .06, 3); noise(1.5, .08, 400, 'bandpass', 0, 3200, 2); break;
      case 'eye': tone(880, .35, 'sine', .09); tone(1320, .5, 'sine', .07, 0, .12); tone(1760, .5, 'sine', .04, 0, .24); break;
      case 'roar': noise(1.6, .32, 420, 'lowpass', 0, 140); tone(92, 1.4, 'sawtooth', .1, .55); tone(61, 1.4, 'square', .05, .7); break;
      case 'dragonHurt': tone(170, .28, 'sawtooth', .08, .6); noise(.2, .13, 650); break;
      case 'fireball': noise(.5, .13, 600, 'bandpass', 0, 1600, 2); tone(220, .4, 'sine', .05, 2); break;
      case 'breath': noise(1.4, .12, 800, 'bandpass', 0, 400, 1.5); break;
      case 'bow': noise(.09, .14, 2200, 'highpass'); tone(380, .12, 'triangle', .07, .5); break;
      case 'draw': noise(.35, .05, 1200, 'bandpass', 0, 2600, 3); break;
      case 'thunk': noise(.05, .1, 500); break;
      case 'fuse': noise(1.5, .1, 3200, 'highpass'); break;
      case 'villager': tone(230, .12, 'triangle', .1, 1.3); tone(190, .16, 'triangle', .09, .8, .12); break;
      case 'village': [523, 659, 784].forEach((f, i) => tone(f, .5, 'sine', .06, 0, i * .12, musicBus)); break;
      case 'night': tone(220, 1.4, 'sine', .07, 0, 0, musicBus); tone(165, 1.8, 'sine', .06, 0, .35, musicBus); break;
      case 'victory': [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, .9, 'triangle', .09, 0, i * .13, musicBus)); break;
    }
  } catch (e) { }
}
function musicTick(dt) {
  if (!AC || muted) return;
  musicT -= dt; if (musicT > 0) return;
  musicT = 6 + Math.random() * 9;
  const end = G && G.world && G.world.kind === 'end', night = G && G.isNight;
  const scale = end ? [110, 130.8, 146.8, 164.8, 196, 220] : night ? [220, 261.6, 293.7, 329.6, 392, 440] : [261.6, 293.7, 329.6, 392, 440, 523.3, 587.3];
  const n = 3 + (Math.random() * 3 | 0); let idx = Math.random() * scale.length | 0;
  for (let i = 0; i < n; i++) {
    idx = clamp(idx + ((Math.random() * 5 | 0) - 2), 0, scale.length - 1);
    const f = scale[idx] * (end ? 1 : 1), d = i * (.45 + Math.random() * .2);
    tone(f, 2.2, 'sine', .045, 0, d, musicBus); tone(f * 2, 1.2, 'triangle', .012, 0, d, musicBus);
  }
}
function toggleMute() { muted = !muted; if (master) master.gain.value = muted ? 0 : .55; document.getElementById('muteBtn').textContent = muted ? '🔇' : '🔊'; document.getElementById('btnSound').textContent = muted ? 'Sound: Off' : 'Sound: On'; }

// ---------------------------------------------------------------------
//  Title scene
// ---------------------------------------------------------------------
let TITLE = null;
const SPLASHES = ['Now in 2D and 3D!', 'Punch trees!', 'Mind the creepers!', 'Speedrun it!', 'Find the portal!', '100% blocky!', 'Beat the dragon!', 'Random every time!', 'Torches = safety!', 'Ender Eyes x3!', 'Day and night!', 'Clean pixels!'];
function makeTitle() {
  const w = genOverworld((Math.random() * 1e9) | 0, { w: 720 });
  TITLE = { world: w, cam: { x: 60, y: 30 }, time: .12, daylight: 1, mobs: [], drops: [], proj: [], parts: [], clouds: [], toasts: [], player: null, crystals: null, dragon: null, shake: 0, isTitle: true };
  for (const s of w.spawns) { const m = new Mob(s.t, s.x, s.y - (MOB[s.t].h - 1)); m.y = w.topSolid(Math.floor(s.x)) - m.h; TITLE.mobs.push(m); }
}
function enterTitle() {
  closeInventory(true);
  if (!TITLE) makeTitle();
  G = TITLE; chunks.reset(G.world, VIEW.P); STATE = 'title';
  hideAll(); $('titleScreen').classList.add('show');
  $('splash').textContent = SPLASHES[Math.random() * SPLASHES.length | 0];
  const b = loadBest(); $('bestTime').textContent = b ? `🏆 Best time: ${fmtTime(b.total)}` : '';
}
function updateTitle(dt) {
  const S = TITLE; if (!S) return;
  S.time = (S.time + dt / 70) % 1; S.daylight = dayCurve(S.time);
  S.cam.x += dt * 3.2; if (S.cam.x > S.world.w - VIEW.tw - 50) S.cam.x = 50;
  let sum = 0, n = 0; for (let x = Math.floor(S.cam.x); x < S.cam.x + VIEW.tw; x += 2) { sum += S.world.surf[clamp(x, 0, S.world.w - 1)]; n++; }
  const ty = sum / n - VIEW.th * .66; S.cam.y = lerp(S.cam.y, ty, Math.min(1, dt * .9));
}

// ---------------------------------------------------------------------
//  Screens
// ---------------------------------------------------------------------
function hideAll() { for (const id of ['titleScreen', 'worlds', 'settings', 'howTo', 'pause', 'gameOver', 'victory']) $(id).classList.remove('show'); }
function loadBest() { try { return JSON.parse(localStorage.getItem('chasesCrafting.best') || 'null'); } catch (e) { return null; } }
function saveBest(b) { try { localStorage.setItem('chasesCrafting.best', JSON.stringify(b)); } catch (e) { } }
const CAUSES = { 'a Creeper': 'Blown up by a Creeper', 'a long fall': 'Fell from a high place', 'the Void': 'Fell into the void', 'starvation': 'Starved to death', 'a Cactus': 'Poked to death by a cactus', 'the deep water': 'Ran out of air underwater', 'a Boomcap': 'Blown up by a Boomcap', 'your own command': 'Typed /kill', 'Dragon breath': 'Engulfed by dragon breath', 'an exploding crystal': 'Caught in a crystal explosion' };
function statBox(v, l) { return `<div class="stat"><div class="v">${v}</div><div class="l">${l}</div></div>`; }
function showGameOver() {
  if (STATE !== 'dead') return;
  $('deathCause').textContent = CAUSES[G.deathCause] || ('Slain by ' + G.deathCause);
  const total = G.toEnd !== null ? G.toEnd + G.bossRun : G.run;
  $('deathStats').innerHTML = statBox(fmtTime(total), 'Time survived') + statBox(G.dim === 'end' ? 'The End' : 'Day ' + G.dayCount, 'Reached') + statBox(G.stats.kills, 'Mobs defeated') + statBox(G.stats.mined, 'Blocks mined');
  $('gameOver').classList.add('show');
}
function showVictory() {
  hideAll(); $('victory').classList.add('show');
  const toEnd = G.toEnd, boss = G.bossDone || G.bossRun, total = toEnd + boss;
  const best = loadBest(); const isBest = !best || total < best.total;
  if (isBest) saveBest({ total, toEnd });
  $('vStats').innerHTML = (isBest ? '<div class="newBest">★ New best time! ★</div>' : `<div style="color:#c4b5fd;margin-bottom:12px">Best: ${fmtTime(best.total)}</div>`) +
    `<div class="statCard">${statBox(fmtTime(toEnd), 'Reached the End')}${statBox(fmtTime(boss), 'Boss fight')}${statBox('<span style="color:#fde68a">' + fmtTime(total) + '</span>', 'Total time')}${statBox(G.stats.kills, 'Mobs defeated')}${statBox(G.stats.mined, 'Blocks mined')}${statBox(G.dayCount, 'Days')}</div>`;
  for (const id of ['vTitle', 'vSub', 'vStats', 'vBtns']) { $(id).classList.remove('reveal'); $(id).style.opacity = 0; }
  [[300, 'vTitle'], [1300, 'vSub'], [2100, 'vStats'], [2900, 'vBtns']].forEach(([t, id]) => setTimeout(() => $(id).classList.add('reveal'), t));
  startFX();
}

// ---------------------------------------------------------------------
//  Victory animation (warp starfield + fireworks)
// ---------------------------------------------------------------------
let FX = null;
function startFX() {
  const cv = $('fx'); cv.width = innerWidth * VIEW.dpr; cv.height = innerHeight * VIEW.dpr;
  FX = { cv, c: cv.getContext('2d'), t: 0, stars: Array.from({ length: 420 }, () => ({ x: (Math.random() - .5) * 2, y: (Math.random() - .5) * 2, z: Math.random() })), rockets: [], sparks: [], next: .8 };
}
const FWC = ['#fde047', '#f472b6', '#a78bfa', '#5eead4', '#fb923c', '#60a5fa', '#4ade80', '#ffffff'];
function drawFX(dt) {
  if (!FX) return; const { c, cv } = FX, W = cv.width, H = cv.height, d = VIEW.dpr; FX.t += dt;
  c.globalCompositeOperation = 'source-over'; c.fillStyle = 'rgba(5,3,13,.32)'; c.fillRect(0, 0, W, H);
  const g = c.createRadialGradient(W / 2, H * 1.1, 0, W / 2, H * 1.1, H); g.addColorStop(0, 'rgba(126,34,206,.08)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const speed = .08 + 2.2 * Math.exp(-FX.t * .9);
  c.globalCompositeOperation = 'lighter';
  for (const s of FX.stars) {
    const pz = s.z; s.z -= dt * speed; if (s.z <= .02) { s.z = 1; s.x = (Math.random() - .5) * 2; s.y = (Math.random() - .5) * 2; continue; }
    const sx = W / 2 + s.x / s.z * W * .3, sy = H / 2 + s.y / s.z * W * .3, px = W / 2 + s.x / pz * W * .3, py = H / 2 + s.y / pz * W * .3;
    c.strokeStyle = `rgba(230,220,255,${Math.min(1, (1 - s.z) * 1.4)})`; c.lineWidth = (1 - s.z) * 2.4 * d; c.beginPath(); c.moveTo(px, py); c.lineTo(sx, sy); c.stroke();
  }
  FX.next -= dt;
  if (FX.next <= 0 && FX.t > 1.2) { FX.next = .35 + Math.random() * .6; FX.rockets.push({ x: W * (.15 + Math.random() * .7), y: H, vx: (Math.random() - .5) * 60 * d, vy: -(H * (.9 + Math.random() * .4)), col: FWC[Math.random() * FWC.length | 0], fuse: .7 + Math.random() * .5 }); }
  for (const r of FX.rockets) {
    r.fuse -= dt; r.x += r.vx * dt; r.y += r.vy * dt; r.vy += H * .9 * dt;
    c.fillStyle = '#fff7d6'; c.beginPath(); c.arc(r.x, r.y, 2.2 * d, 0, TAU); c.fill();
    if (r.fuse <= 0) {
      r.dead = true; const n = 70, col2 = FWC[Math.random() * FWC.length | 0];
      for (let i = 0; i < n; i++) { const a = i / n * TAU, sp = (120 + Math.random() * 160) * d; FX.sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1.4 + Math.random() * .6, col: i % 3 ? r.col : col2 }); }
      if (AC && !muted && Math.random() < .7) { noise(.5, .18, 900, 'lowpass', 0, 150); }
    }
  }
  FX.rockets = FX.rockets.filter(r => !r.dead);
  for (const s of FX.sparks) {
    s.life -= dt; s.vx *= 1 - dt * 1.6; s.vy = s.vy * (1 - dt * 1.6) + 90 * d * dt; s.x += s.vx * dt; s.y += s.vy * dt;
    c.globalAlpha = Math.max(0, Math.min(1, s.life)); c.fillStyle = s.col; c.beginPath(); c.arc(s.x, s.y, 2.2 * d, 0, TAU); c.fill();
  }
  c.globalAlpha = 1; FX.sparks = FX.sparks.filter(s => s.life > 0);
}
