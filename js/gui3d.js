"use strict";
// =====================================================================
//  Screens for 3D worlds: HUD, inventory, recipe book, chests, creative
//  tabs, and the pixel-art look shared by all menus. Everything is laid
//  out in "GUI pixels"; --k is how big one of them is on this screen.
// =====================================================================
const GUI3 = (() => {
function cv0(rows, pal) { // letters to pixels
  const w = Math.max(...rows.map(r => r.length)), c = document.createElement('canvas'); c.width = w; c.height = rows.length; const x = c.getContext('2d'); rows.forEach((r, b) => [...r].forEach((ch, a) => { if (pal[ch]) { x.fillStyle = pal[ch]; x.fillRect(a, b, 1, 1); } })); return c; }

// ---------------------------------------------------------------------
//  Scale
// ---------------------------------------------------------------------
let k = 2; // CSS pixels per GUI pixel
function layout() {
  const w = innerWidth, h = innerHeight, d = window.devicePixelRatio || 1, fit = TOUCH ? Math.min(w / 186, h / 196) : Math.min(w / 330, h / 236), lim = Math.max(1, Math.floor(fit * d) / d); let v = Math.min(lim, TOUCH ? 3 : 4);
  if (!TOUCH) v = Math.max(1, Math.floor(v)); const want = GAME3D && +GAME3D.OPT.gui; if (want) v = Math.min(want, Math.max(1, lim)); k = v; document.documentElement.style.setProperty('--k', k + 'px'); document.body.classList.toggle('slim', w < 330 * k);
}
addEventListener('resize', () => { layout(); drawLogo(); placeHero(); });
// Where the character stands on the title screen: right of the logo, as tall as fits. The menu makes room for it by moving
// a little to the left. Upright phones get it under the buttons. Tiny windows keep the small button with your face.
const beside = () => innerWidth >= 330 * k && innerWidth > innerHeight * 1.05;   // is there room next to the buttons?
function placeHero() {
  const t = $('titleScreen'), e = $('hero'), w = innerWidth, h = innerHeight; if (!t.clientWidth) return; const side = beside(), below = !side && h >= 300 * k, W = parseFloat($('logoCv').style.width) || 200 * k, C = t.querySelector('.col'); t.dataset.hero = side ? 'side' : below ? 'below' : 'none'; e.style.cssText = t.style.paddingRight = '';
  if (below) { e.style.width = 130 * k + 'px'; e.style.height = Math.round(clamp(h - $('logoCv').offsetHeight - C.offsetHeight - 84 * k, 110 * k, 215 * k)) + 'px'; return; } if (!side) return;
  // T: name and hint, S: how wide the character is for its height, m: free space beside the logo, s: how far the menu moves
  const T = 30 * k, S = .46, m = (w - Math.max(W, 200 * k)) / 2, best = Math.min(h * .84, 330 * k), s = clamp(S * (best - T) + 16 * k - m, 0, Math.max(0, m - 4 * k)), H = Math.min(best, (m + s - 16 * k) / S + T); t.style.paddingRight = s > 1 ? Math.round(s * 2 + 6 * k) + 'px' : '';
  const wide = Math.max(S * (H - T), 116 * k), x = Math.min(w - 2 * k - wide / 2, w - 4 * k - S * (H - T) / 2 - Math.max(0, m + s - 16 * k - S * (H - T)) * .4), low = h * .965; Object.assign(e.style, { left: Math.round(x - wide / 2) + 'px', width: Math.round(wide) + 'px', top: Math.round(low - H) + 'px', height: Math.round(H) + 'px' });
}
{ const o = new ResizeObserver(placeHero); for (const n of [$('titleScreen'), document.querySelector('#titleScreen .col'), $('logoCv')]) o.observe(n); }

// ---------------------------------------------------------------------
//  HUD pictures
// ---------------------------------------------------------------------
const HEART = ['.kkk.kkk.', 'krrrkrrrk', 'krRrrrrrk', 'krrrrrrrk', 'kdrrrrrdk', '.kdrrrdk.', '..kdrdk..', '...kdk...', '....k....'];
const ROAST = ['...kkkkk.', '..kLHbbbk', '.kLHBbbbk', '.kLBBbbdk', '.kBbbbddk', '.kkbdddk.', 'kwWkkkk..', 'kWwsk....', '.ksk.....'], BUB = ['..kkkkk..', '.kbbbbbk.', 'kbwwbbbbk', 'kbwbbbbbk', 'kbbbbbbbk', 'kbbbbbbbk', 'kbbbbbdbk', '.kbbbdbk.', '..kkkkk..'];
const SHIRT = ['kk.....kk', 'kakkkkkak', 'kaaaaaaak', 'kkaaaaakk', '.kaaaaak.', '.kabbbak.', '.kaaaaak.', '.kaaaaak.', '.kkkkkkk.'], DIA = ['...k...', '..kck..', '.kcwck.', 'kcwwwck', '.kcwck.', '..kck..', '...k...'];
const pics = { heart: cv0(HEART, { k: '#160405', r: '#e02a24', R: '#ffb3a8', d: '#a31512' }), heartW: cv0(HEART, { k: '#ffffff', r: '#e02a24', R: '#ffb3a8', d: '#a31512' }), heart0: cv0(HEART, { k: '#160405', r: '#33201f', R: '#33201f', d: '#2a1918' }), food: cv0(ROAST, { k: '#1c0c04', L: '#f0b46c', H: '#ffe3b0', B: '#d98c46', b: '#b9692c', d: '#86431a', w: '#e9dcc2', W: '#ffffff', s: '#b7a68a' }), food0: cv0(ROAST, { k: '#1c0c04', L: '#43301f', H: '#4a3624', B: '#3a291b', b: '#33241a', d: '#2a1c13', w: '#4a4037', W: '#544a40', s: '#3b332b' }), bub: cv0(BUB, { k: '#143a72', b: '#5fa9f0', w: '#e8f6ff', d: '#3f86d6' }), arm: cv0(SHIRT, { k: '#1c1d20', a: '#d8dce0', b: '#a5abb2' }), armD: cv0(SHIRT, { k: '#0c3436', a: '#4fe0dc', b: '#26a5a6' }), armN: cv0(SHIRT, { k: '#141013', a: '#7a6f75', b: '#4a4247' }) };
const dot = c => pics['d' + c] || (pics['d' + c] = cv0(DIA, { k: '#0b0d14', c, w: '#ffffff' }));

// ---------------------------------------------------------------------
//  HUD (drawn on the flat canvas over the 3D view)
// ---------------------------------------------------------------------
let selX = null, nameT = 0, nameSel = -1, nameId = 0, hpWas = 20, hpT = 0, info = false, fps = 0, fpsT = 0, fpsN = 0, hideHud = false, trackY = 0, trackWas = -1, goalWas = '', goalIn = 1; const pops = new Array(9).fill(0), stacks = new Array(9).fill(null);
const barK = () => { const cw = VIEW.cw, d = VIEW.dpr; if (!TOUCH) return k; const narrow = cw < 640; return Math.max(1, Math.min(k * 1.2, Math.floor((narrow ? cw - 14 : cw - 344) / 182 * d) / d)); };
function bar() { const b = barK(), w = 182 * b, x = Math.round((VIEW.cw - w) / 2), narrow = TOUCH && VIEW.cw < 640; return { b, x, y: VIEW.ch - 22 * b - (narrow ? 166 : TOUCH ? 6 : 0) - 1 * b, w }; }
function hit(x, y) { const B = bar(); if (y < B.y - 4 || y > B.y + 22 * B.b + 6) return -1; const i = Math.floor((x - B.x - B.b) / (20 * B.b)); return i >= 0 && i < 9 ? i : -1; }
function text(c, str, x, y, K, col = '#fff', align = 'left', shade = true) { c.font = `${8 * K}px ChasePixel, monospace`; c.textAlign = align; c.textBaseline = 'alphabetic'; x = Math.round(x); y = Math.round(y + 7 * K); if (shade) { c.fillStyle = 'rgba(0,0,0,.72)'; c.fillText(str, x + K, y + K); } c.fillStyle = col; c.fillText(str, x, y); }
function wrap(c, str, K, max) { c.font = `${8 * K}px ChasePixel, monospace`; const out = []; let l = ''; for (const w of str.split(' ')) { const t = l ? l + ' ' + w : w; if (c.measureText(t).width > max && l) { out.push(l); l = w; } else l = t; } if (l) out.push(l); return out; }
function slotPic(c, s, x, y, K, sq = 0) { const n = 16 * K, w = n * (1 + sq * .16), h = n * (1 - sq * .2 + Math.sin(sq * Math.PI) * .3); c.drawImage(getIcon(s.id), Math.round(x + (n - w) / 2), Math.round(y + n - h), Math.round(w), Math.round(h)); if (s.d !== undefined && s.d < ITEM[s.id].dur) { const f = s.d / ITEM[s.id].dur; c.fillStyle = '#000'; c.fillRect(x + 2 * K, y + 13 * K, 13 * K, 2 * K); c.fillStyle = `hsl(${f * 120} 100% 50%)`; c.fillRect(x + 2 * K, y + 13 * K, Math.max(K, Math.round(13 * f) * K), K); } if (s.n > 1) text(c, String(s.n), x + 17 * K + K, y + 9 * K, K, '#fff', 'right'); }
function hud(dt) {
  const c = ctx, W = canvas.width, H = canvas.height, d = VIEW.dpr, p = G.player; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, W, H); if (G.isTitle || STATE === 'loading') return; skyClock += dt; c.imageSmoothingEnabled = false; const K = Math.max(1, Math.round(k * d)), B = bar(), b = Math.max(1, Math.round(B.b * d)), X = Math.round(W / 2 - 91 * b), Y = Math.round((B.y + B.b) * d);
  fpsT += dt; fpsN++; if (fpsT > .5) { fps = Math.round(fpsN / fpsT); fpsT = fpsN = 0; }
  // hurt and low-health glow at the edges
  const low = p.alive && !G.creative && p.hp <= 6 ? .2 + Math.sin(skyClock * 5) * .1 : 0, vig = Math.max(G.hurtFlash, low); if (vig > 0) { const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .38, W / 2, H / 2, Math.max(W, H) * .72); g.addColorStop(0, 'rgba(255,0,0,0)'); g.addColorStop(1, `rgba(190,0,0,${Math.min(.55, vig)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (hideHud || STATE === 'paused') return; const free = p.alive && !invOpen && STATE === 'playing';
  if (free) marker(c, K, W, H, dt); tracker(c, K, dt); if (TOUCH && trackY !== trackWas) { trackWas = trackY; subsEl.style.top = `calc(${Math.round(trackY / K)}*var(--k) + ${4 * k}px)`; }
  bossBar(c, K, W);
  if (free) { cross(c, K, W, H, p); names(c, K, W, H); }
  // hotbar
  c.fillStyle = 'rgba(16,16,20,.62)'; c.fillRect(X + b, Y + b, 180 * b, 20 * b); c.fillStyle = '#101013'; c.fillRect(X + b, Y, 180 * b, b); c.fillRect(X + b, Y + 21 * b, 180 * b, b); c.fillRect(X, Y + b, b, 20 * b); c.fillRect(X + 181 * b, Y + b, b, 20 * b);
  for (let i = 0; i < 9; i++) { const x = X + (1 + i * 20) * b; c.fillStyle = '#8f9196'; c.fillRect(x, Y + b, 20 * b, b); c.fillRect(x, Y + b, b, 20 * b); c.fillStyle = '#55575c'; c.fillRect(x, Y + 20 * b, 20 * b, b); c.fillRect(x + 19 * b, Y + b, b, 20 * b); }
  selX = selX === null ? p.sel : lerp(selX, p.sel, Math.min(1, dt * 22)); if (Math.abs(selX - p.sel) < .02) selX = p.sel;
  for (let i = 0; i < 9; i++) { const s = p.inv[i], o = stacks[i]; if (s && (!o || o.id !== s.id || o.n < s.n)) pops[i] = 1; stacks[i] = s ? { id: s.id, n: s.n } : null; pops[i] = Math.max(0, pops[i] - dt * 4.2); if (s) slotPic(c, s, X + (3 + i * 20) * b, Y + 3 * b, b, pops[i]); }
  { const x = Math.round(X + (selX * 20 - 1) * b), y = Y - b; c.fillStyle = '#0b0b0e'; for (const [q, r, w, h] of [[0, 0, 24, 1], [0, 23, 24, 1], [0, 0, 1, 24], [23, 0, 1, 24], [3, 3, 18, 1], [3, 20, 18, 1], [3, 3, 1, 18], [20, 3, 1, 18]]) c.fillRect(x + q * b, y + r * b, w * b, h * b); c.fillStyle = '#ffffff'; for (const [q, r, w, h] of [[1, 1, 22, 2], [1, 1, 2, 22]]) c.fillRect(x + q * b, y + r * b, w * b, h * b); c.fillStyle = '#b9bcc4'; for (const [q, r, w, h] of [[2, 21, 21, 2], [21, 2, 2, 21]]) c.fillRect(x + q * b, y + r * b, w * b, h * b); }
  // direction strip: where the goal, your bed and the others are
  strip(c, X, Y - 8 * b, b, p);
  // hearts, food, armour, air
  if (!G.creative) {
    const y = Y - 18 * b; if (Math.ceil(p.hp) < hpWas) hpT = .5; hpWas = Math.ceil(p.hp); hpT = Math.max(0, hpT - dt); const white = p.invul > 0 && hpT > 0 && Math.floor(hpT * 12) % 2 === 0, wave = p.regenT > 1.7 && p.hp < 20 ? Math.floor((p.regenT - 1.7) * 22) : -1;
    for (let i = 0; i < 10; i++) { const v = p.hp - i * 2, j = p.hp <= 4 ? Math.round(Math.sin(skyClock * 27 + i * 2.1)) * b : 0, o = i === wave ? -2 * b : 0, x = X + i * 8 * b; c.drawImage(pics.heart0, x, y + j + o, 9 * b, 9 * b); if (v > 0) { const w = v >= 2 ? 9 : 5; c.drawImage(white ? pics.heartW : pics.heart, 0, 0, w, 9, x, y + j + o, w * b, 9 * b); } }
    for (let i = 0; i < 10; i++) { const v = p.food - i * 2, j = p.food < 6 && Math.sin(skyClock * 9 + i * 3) > .93 ? b : 0, x = X + (173 - i * 8) * b; c.drawImage(pics.food0, x, y + j, 9 * b, 9 * b); if (v > .4) { const w = v >= 1.4 ? 9 : 5; c.drawImage(pics.food, 9 - w, 0, w, 9, x + (9 - w) * b, y + j, w * b, 9 * b); } }
    if (p.guard) { const n = Math.max(1, Math.round(p.guard * 12.5)), best = Math.max(...p.arm.map(a => a ? ITEM[a.id].set : -1)); for (let i = 0; i < n; i++) c.drawImage(best === 4 ? pics.armN : best > 1 ? pics.armD : pics.arm, X + i * 8 * b, y - 10 * b, 9 * b, 9 * b); }
    if (p.air < 9.6) for (let i = 0; i < Math.ceil(p.air); i++) c.drawImage(pics.bub, X + (173 - i * 8) * b, y - 10 * b, 9 * b, 9 * b);
  }
  // name of the item you picked, then short messages
  const id = p.held ? p.held.id : 0; if (p.sel !== nameSel || id !== nameId) { nameSel = p.sel; nameId = id; nameT = 2; } nameT -= dt; const up = Y - (G.creative ? 22 : 40) * b;
  if (nameT > 0 && id) { c.globalAlpha = Math.min(1, nameT * 2.5); text(c, ITEM[id].n, W / 2, up, b, '#fff', 'center'); c.globalAlpha = 1; }
  if (!TOUCH && subsEl.classList.contains('show')) { if (subText !== subsEl.textContent) { subText = subsEl.textContent; subTall = subsEl.offsetHeight; } } else subText = '';   // messages stand above the subtitle, however many lines it has
  let ty = subText ? Math.min(up - 14 * b, H - 66 * K - subTall * d - 11 * b) : up - 14 * b; for (let i = G.toasts.length - 1; i >= Math.max(0, G.toasts.length - 3); i--) { const t = G.toasts[i]; c.globalAlpha = clamp(Math.min(t.t * 2.5, (t.max - t.t) * 6 + .1), 0, 1); for (const l of wrap(c, t.text, b, W - 16 * b).reverse()) { text(c, l, W / 2, ty, b, t.color, 'center'); ty -= 11 * b; } } c.globalAlpha = 1;
  if (free && !TOUCH && !chatOpen && !GAME3D.locked() && !GAME3D.free) { const t = 'Click to look around', w = c.measureText(t).width; c.font = `${8 * K}px ChasePixel`; const q = c.measureText(t).width; c.fillStyle = 'rgba(0,0,0,.66)'; c.fillRect(W / 2 - q / 2 - 6 * K, H * .6 - 5 * K, q + 12 * K, 17 * K); text(c, t, W / 2, H * .6, K, '#fff', 'center'); }
  if (info) { const q = p, a = GAME3D.aim, L0 = [`${fps} fps  ·  ${['Fast', 'Fancy', 'Shaders'][GAME3D.tier]} graphics at ${Math.round(GAME3D.scale * 100)}%`, `X ${q.x.toFixed(1)}  Y ${q.y.toFixed(1)}  Z ${q.z.toFixed(1)}`, `${GAME3D.placeName()}  ·  Day ${G.dayCount}`, `${GAME3D.chunks} chunks  ·  ${G.mobs.length} creatures`, `Seed ${G.seed}`, TOUCH ? '' : `Mouse: ${MOUSE3.raw ? 'raw' : 'system'} input  ·  ${MOUSE3.ignored} false step${MOUSE3.ignored === 1 ? '' : 's'} left out${MOUSE3.worst ? `, biggest ${MOUSE3.worst}` : ''}`, a ? `Looking at ${BLOCK[a.id].n}  ${a.x} ${a.y} ${a.z}` : '']; L0.forEach((l, i) => { if (!l) return; c.font = `${8 * K}px ChasePixel`; const w = c.measureText(l).width; c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(4 * K, trackY + (4 + i * 11) * K, w + 4 * K, 11 * K); text(c, l, 6 * K, trackY + (6 + i * 11) * K, K, '#e8e8e8'); }); }
}
// the dragon's health, top middle (below the goal on narrow screens)
let bossK = 1, subText = '', subTall = 0;
function bossBar(c, K, W) {
  const D = END3.boss(); if (!D) return; const k = clamp(D.hp / D.d.hp, 0, 1); bossK += (k - bossK) * .12; const small = VIEW.cw < 700, w = Math.min(182 * K, W * (small ? .7 : .4)), x = Math.round(W / 2 - w / 2), y = (small ? trackY : 0) + 14 * K;
  text(c, 'Ender Dragon', W / 2, y - 10 * K, K, '#f3d6ff', 'center'); c.fillStyle = '#0b0710'; c.fillRect(x - K, y - K, w + 2 * K, 7 * K); c.fillStyle = '#3a1d4f'; c.fillRect(x, y, w, 5 * K); c.fillStyle = '#ffffff'; c.fillRect(x, y, Math.round(w * bossK), 5 * K); c.fillStyle = '#b24be8'; c.fillRect(x, y, Math.round(w * k), 5 * K); c.fillStyle = '#dd9cff'; c.fillRect(x, y, Math.round(w * k), K); c.fillStyle = 'rgba(11,7,16,.55)'; for (let i = 1; i < 10; i++) c.fillRect(Math.round(x + w * i / 10), y, K, 5 * K); if (small) trackY = y + 8 * K;
}
function cross(c, K, W, H, p) {
  const x = Math.round(W / 2), y = Math.round(H / 2), hot = GAME3D.aimMob(), q = Math.max(1, Math.round(K * .75)), r = 4 * q; if (!GAME3D.tapping) { c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(x - r - q, y - q, 2 * r + 3 * q, 3 * q); c.fillRect(x - q, y - r - q, 3 * q, 2 * r + 3 * q); c.fillStyle = hot ? '#ffb0a2' : '#ffffff'; c.fillRect(x - r, y, 2 * r + q, q); c.fillRect(x, y - r, q, 2 * r + q); }
  if (p.bow > 0) { c.fillStyle = 'rgba(0,0,0,.6)'; c.fillRect(x - 9 * q, y + 8 * q, 19 * q, 4 * q); c.fillStyle = p.bow >= 1 ? '#ffd75a' : '#ffffff'; c.fillRect(x - 8 * q, y + 9 * q, Math.round(17 * p.bow) * q, 2 * q); }
  if (hot && hot.hp < hot.d.hp) { const s = GAME3D.project(hot.x, hot.y + hot.h + .4, hot.z); if (s) { const w = 26 * K, X = Math.round(s[0] * W - w / 2), Y = Math.round(s[1] * H); c.fillStyle = '#101013'; c.fillRect(X - K, Y - K, w + 2 * K, 5 * K); c.fillStyle = '#4a1512'; c.fillRect(X, Y, w, 3 * K); c.fillStyle = '#e0362c'; c.fillRect(X, Y, Math.round(w * clamp(hot.hp / hot.d.hp, 0, 1)), 3 * K); } }
}
// name tags of other players
function names(c, K, W, H) { for (const o of PLAYERS3.list) { if (!o.seen || !o.alive) continue; const p = G.player, D = Math.hypot(o.x - p.x, o.y - p.y, o.z - p.z), s = D < 48 && GAME3D.project(o.x, o.y + (o.sneak ? 1.95 : 2.2), o.z); if (!s || !GAME3D.inSight(o.x, o.y + 1.5, o.z)) continue; const q = Math.max(1, Math.round(K * clamp(9 / D, .5, 1))); c.font = `${8 * q}px ChasePixel`; const w = c.measureText(o.name).width, X = Math.round(s[0] * W), Y = Math.round(s[1] * H) - 12 * q; c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(X - w / 2 - 2 * q, Y - q, w + 4 * q, 11 * q); text(c, o.name, X, Y, q, o.sneak ? '#b9bcc4' : '#ffffff', 'center'); } }
const wrapPi = a => a - Math.round(a / TAU) * TAU;
function strip(c, X, Y, b, p) {
  c.fillStyle = '#101013'; c.fillRect(X, Y, 182 * b, 5 * b); c.fillStyle = 'rgba(70,74,84,.85)'; c.fillRect(X + b, Y + b, 180 * b, 3 * b); c.fillStyle = 'rgba(255,255,255,.18)'; c.fillRect(X + b, Y + b, 180 * b, b); c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(X + 91 * b - (b >> 1), Y, b, 5 * b);
  const w = G.world, t = GOALS3.target(), L0 = []; if (w.spawn !== w.home && !END3.inside(p) && !NETHER3.inside(p)) L0.push([w.spawn.x, w.spawn.z, '#ff8a7a']); if (t) L0.push([t.x, t.z, t.c]); for (const o of PLAYERS3.list) if (o.seen) L0.push([o.x, o.z, '#ffffff']);
  for (const [x, z, col] of L0) { const a = wrapPi(Math.atan2(-(x - p.x), -(z - p.z)) - p.yaw + (GAME3D.third === 2 ? Math.PI : 0)), f = clamp(-a / 1.15, -1, 1); c.globalAlpha = Math.abs(f) === 1 ? .55 : 1; c.drawImage(dot(col), Math.round(X + (91 + f * 86) * b - 3.5 * b), Y - b, 7 * b, 7 * b); } c.globalAlpha = 1;
}
// floating marker over the place your goal points at
function marker(c, K, W, H, dt) {
  const t = GOALS3.target(); if (!t || !G.player.alive) return; const p = G.player, D = Math.hypot(t.x - p.x, t.z - p.z); if (D < 7) return; const s = GAME3D.project(t.x, t.y, t.z), m = 14 * K; let x = s ? s[0] * W : W / 2, y = s ? s[1] * H : H / 2, off = !s || x < m || x > W - m || y < m * 2.4 || y > H * .74;
  if (off) { const a = wrapPi(Math.atan2(-(t.x - p.x), -(t.z - p.z)) - p.yaw + (GAME3D.third === 2 ? Math.PI : 0)); x = Math.abs(a) > .7 || !s ? (a > 0 ? m : W - m) : clamp(x, m, W - m); y = clamp(s ? y : H * .42, m * 2.6, H * .7); if (Math.abs(a) > .7) y = H * .42; }
  const bob = Math.sin(skyClock * 3) * K; c.globalAlpha = .95; const z = 9 * K; c.drawImage(dot(t.c), Math.round(x - z / 2), Math.round(y - z / 2 + bob), z, z); text(c, `${t.n} ${Math.round(D)}m`, clamp(x, 34 * K, W - 34 * K), y + 7 * K, K, '#ffffff', 'center'); c.globalAlpha = 1;
}
// current goal, top left
function tracker(c, K, dt) {
  trackY = 2 * K; if (invOpen && !TOUCH) return; const g = GOALS3.current(), crea = G.creative; if (!g && !crea && !GOALS3.done('win')) return; const id = g ? g.id : 'x'; if (id !== goalWas) { goalWas = id; goalIn = 0; } goalIn = Math.min(1, goalIn + dt * 2.6);
  const max = Math.min(168 * K, canvas.width * (VIEW.cw < 640 ? .62 : .42)), title = crea ? 'Creative world' : g ? g.t : 'You beat the dragon!', hint = crea ? (TOUCH ? 'Double tap jump to fly. The backpack has every block.' : 'E: every block. Space twice: fly. T: commands.') : g ? g.h() : 'Explore, build and finish the extras (G).', lines = wrap(c, hint, K, max - 26 * K), n = g ? Math.min(g.n, g.p()) : 0, tl = wrap(c, title, K, max - 26 * K), h = (8 + tl.length * 10 + lines.length * 10 + (g && g.n > 1 ? 7 : 0)) * K;
  c.font = `${8 * K}px ChasePixel`; const w = Math.max(...tl.map(l => c.measureText(l).width), ...lines.map(l => c.measureText(l).width), 60 * K) + 28 * K, e = 1 - Math.pow(1 - goalIn, 3), x = Math.round(4 * K - (1 - e) * (w + 8 * K)), y = 4 * K; c.fillStyle = 'rgba(10,11,16,.62)'; c.fillRect(x, y, w, h); c.fillStyle = GOALS3.bump > 0 ? '#ffe27a' : '#e2ae3a'; c.fillRect(x, y, K, h);
  c.drawImage(getIcon(crea ? T.GRASS : g ? g.ic : T.EGG), x + 5 * K, y + 5 * K, 16 * K, 16 * K); let yy = y + 5 * K; for (const l of tl) { text(c, l, x + 25 * K, yy, K, '#ffe27a'); yy += 10 * K; } for (const l of lines) { text(c, l, x + 25 * K, yy, K, '#d9dce4'); yy += 10 * K; }
  if (g && g.n > 1) { const bw = w - 31 * K - 24 * K; c.fillStyle = '#05060a'; c.fillRect(x + 25 * K, yy, bw, 4 * K); c.fillStyle = '#6fce4a'; c.fillRect(x + 26 * K, yy + K, Math.round((bw - 2 * K) * n / g.n), 2 * K); text(c, `${n}/${g.n}`, x + w - 4 * K, yy - 2 * K, K, '#ffffff', 'right'); }
  trackY = y + h;
}

// ---------------------------------------------------------------------
//  Inventory, crafting, furnace, chest and creative screens
// ---------------------------------------------------------------------
const subsEl = $('subs'), root = $('inv3'), wrapEl = $('iwrap'), grid = new Array(9).fill(null), book = { tab: 'all', only: false, page: 0, on: true, ghost: null };
let mode = { kind: 'inv', key: null }, next = null, view = '', ctab = 'build', find = '', hover = null, drag = null, lastTap = { k: '', t: 0 };
const at = (x, y, w, h) => `left:calc(${x}*var(--k));top:calc(${y}*var(--k));` + size(w, h), size = (w, h) => w ? `width:calc(${w}*var(--k));height:calc(${h}*var(--k));` : '';
const inner = s => !s ? '' : `<img src="${iconURL(s.id)}" alt="">` + (s.n > 1 ? `<b>${s.n}</b>` : '') + (s.d !== undefined && ITEM[s.id].dur && s.d < ITEM[s.id].dur ? `<u><i style="width:${Math.max(8, s.d / ITEM[s.id].dur * 100)}%;background:hsl(${s.d / ITEM[s.id].dur * 120} 100% 45%)"></i></u>` : '');
const slot = (s, key, x, y, cls = '', ghost = '') => `<div class="s3 ${cls}" data-k="${key}" style="${at(x, y)}">${s ? inner(s) : ghost}</div>`;
const TABS = { all: [T.TABLE, 'Everything', () => true], tool: [I.IPICK, 'Tools and armor', id => ['tool', 'armor', 'bow', 'striker'].includes(ITEM[id].kind) || id === I.ARROW], block: [T.BRICK, 'Blocks', id => ITEM[id].kind === 'block' && !ITEM[id].furn], furn: [T.ODOOR, 'Furniture and light', id => USE.includes(id) || ITEM[id].furn], food: [I.APPLE, 'Food and materials', id => ['food', 'mat', 'boat', 'rocket'].includes(ITEM[id].kind) && id !== I.ARROW] };
const CTABS = { build: [T.BRICKS, 'Building blocks'], nature: [T.GRASS, 'Nature'], use: [T.LANTERN, 'Furniture and light'], tool: [I.DPICK, 'Tools and armor'], mat: [I.APPLE, 'Food and materials'], find: [I.EYE, 'Search'], inv: [T.CHEST, 'Your inventory'] };
const NATURE = [T.GRASS, T.DIRT, T.SAND, T.GRAVEL, T.STONE, T.SNOWGRASS, T.SNOW, T.ICE, T.CLAY, T.LEAVES, T.SLEAVES, T.PLEAVES, T.CACTUS, T.FLOWER_R, T.FLOWER_Y, T.TALLGRASS, T.WHEAT, T.PATH, T.COAL_ORE, T.IRON_ORE, T.GOLD_ORE, T.DIAMOND_ORE, T.LOG, T.STRUNK, T.BLOG, T.NRACK, T.CNYL, T.WNYL, T.SOUL, T.BASALT, T.BLACKST, T.GLOW, T.SHROOM, T.NQUARTZ, T.NGOLDO, T.DEBRIS, T.CSTEM, T.WSTEM, T.CWART, T.WWART], USE = [T.TABLE, T.FURNACE, T.CHEST, T.TORCH, T.LAMP, T.LADDER, T.BEDROLL, T.BOOKSHELF];
const ctabOf = i => i.furn || USE.includes(i.id) ? 'use' : NATURE.includes(i.id) ? 'nature' : i.kind === 'block' ? 'build' : ['tool', 'bow', 'armor', 'striker'].includes(i.kind) || i.id === I.ARROW ? 'tool' : 'mat', all = () => ITEM.filter(i => i && i.n && i.n !== '?' && !i.old);
const X = () => '<button type="button" class="x" data-x aria-label="Close">✕</button>', BOOKSVG = '<svg viewBox="0 0 12 11" shape-rendering="crispEdges"><path fill="#1d3a12" d="M0 1h12v9H0z"/><path fill="#4f9a35" d="M1 2h4v7H1zM7 2h4v7H7z"/><path fill="#7cc85a" d="M1 2h4v1H1zM7 2h4v1H7z"/><path fill="#f2ead2" d="M5 2h2v7H5zM2 4h2v1H2zM8 4h2v1H8z"/></svg>', bookBtn = (x, y) => `<button type="button" class="bookb" id="bookB" data-tip2="Recipe book" aria-label="Recipe book" style="${at(x, y, 20, 18)}">${BOOKSVG}</button>`;
const ghostArm = i => `<img class="gh" src="${iconURL(I.IRONSET + i)}" alt="">`, furnace = () => mode.kind === 'furnace' ? G.world.furn.get(mode.key) : null, big = () => mode.kind === 'table', cells = () => big() ? [0, 1, 2, 3, 4, 5, 6, 7, 8] : [0, 1, 3, 4];
// put equal things together and in order. Works for the bag and for an open chest.
function tidy(arr, a, b) { const all = []; for (let i = a; i < b; i++) { let s = arr[i]; arr[i] = null; if (!s) continue; if (!ITEM[s.id].dur) for (const q of all) if (q.id === s.id && q.n < maxStack(s.id)) { const n = Math.min(maxStack(s.id) - q.n, s.n); q.n += n; s = Object.assign({}, s, { n: s.n - n }); if (!s.n) break; } if (s.n) all.push(Object.assign({}, s)); } const kind = s => ['tool', 'bow', 'armor', 'food', 'block'].indexOf(ITEM[s.id].kind) + 1 || 9; all.sort((x, y) => kind(x) - kind(y) || x.id - y.id || y.n - x.n || (y.d || 0) - (x.d || 0)); all.forEach((s, i) => { arr[a + i] = s; }); }
const sortBtn = (what, x, y) => `<button type="button" class="sortb" data-sort="${what}" style="${at(x, y, 11, 9)}" data-tip2="Sort" aria-label="Sort"><svg viewBox="0 0 11 9" shape-rendering="crispEdges"><path fill="#3f3f3f" d="M2 2h7v1H2zM2 4h5v1H2zM2 6h3v1H2z"/></svg></button>`;
function bag(y, sx = 158) { const p = G.player; let h = sortBtn('bag', sx, y - 11); for (let i = 0; i < 27; i++) h += slot(p.inv[i + 9], 'i' + (i + 9), 7 + i % 9 * 18, y + (i / 9 | 0) * 18); for (let i = 0; i < 9; i++) h += slot(p.inv[i], 'i' + i, 7 + i * 18, y + 58, i === p.sel ? 'cur' : ''); return h; }
// what a slot key points at, for the shared click code. null means it is an ordinary slot.
function ref(key) {
  const i = +key.slice(1), c = key[0]; if (c === 'x') return { get: () => grid[i], set: v => { grid[i] = v; book.ghost = null; }, accept: () => true }; if (c === 'a') return { get: () => G.player.arm[i], set: v => { G.player.arm[i] = v; if (v) sfx('equip'); }, accept: s => ITEM[s.id].slot === i };
  if (c === 'f') { const f = furnace(), n = ['in', 'fuel', 'out'][i]; return { get: () => f && f[n], set: v => { if (f) f[n] = v; }, accept: s => i === 0 || (i === 1 && BLOCKS3.fuel(s.id) > 0) }; } return null;
}
// shift click: send a stack to the most useful place. true when handled here
function quick(key, r, s) {
  const p = G.player, put = (arr, order) => { const left = stow(arr, s, order); if (left) s.n = left; else r.set(null); return !left; };
  if (key[0] !== 'i') { if (key[0] === 'c') return false; put(p.inv, INV_ORDER); return true; }
  if (ITEM[s.id].kind === 'armor' && !p.arm[ITEM[s.id].slot]) { p.arm[ITEM[s.id].slot] = s; r.set(null); sfx('equip'); return true; }
  const f = furnace(); if (f) { for (const n of BLOCKS3.SMELT[s.id] ? ['in', 'fuel'] : ['fuel']) { if (n === 'fuel' && !BLOCKS3.fuel(s.id)) continue; const o = f[n]; if (!o) { f[n] = s; r.set(null); return true; } if (o.id === s.id && o.n < maxStack(s.id)) { const k = Math.min(maxStack(s.id) - o.n, s.n); o.n += k; s.n -= k; if (s.n <= 0) r.set(null); return true; } } } return false;
}
const result = () => BLOCKS3.match(grid);
function takeResult(many, bag = many) {
  let r = result(), n = 0; if (!r) return; const id = r.out[0];
  while (r && r.out[0] === id && n < (many ? 64 : 1)) {
    if (bag) { if (!canFit(G.player, id)) { if (!n) { toast('Your inventory is full', '#fca5a5', 2.5); sfx('no'); } break; } const left = addToSlots(G.player.inv, id, r.out[1], INV_ORDER); if (left) GAME3D.throwItem(newSlot(id, left)); } else { if (cursorSlot && (cursorSlot.id !== id || ITEM[id].dur || cursorSlot.n + r.out[1] > maxStack(id))) break; if (cursorSlot) cursorSlot.n += r.out[1]; else cursorSlot = newSlot(id, r.out[1]); }
    for (let i = 0; i < 9; i++) if (grid[i] && --grid[i].n <= 0) grid[i] = null; n++; G.stats.crafted++; GOALS3.on('craft', { id, n: r.out[1] }); r = result();
  } if (n) { sfx('craft'); render(); }
}
function emptyGrid() { for (let i = 0; i < 9; i++) if (grid[i]) { const s = grid[i], left = stow(G.player.inv, s, INV_ORDER); if (left) GAME3D.throwItem(Object.assign({}, s, { n: left })); grid[i] = null; } }
const slim = () => document.body.classList.contains('slim');
// recipe book: lay the ingredients out for you
function lay(r, many) {
  const same = result() === r; book.ghost = null; if (r.big && !big()) { emptyGrid(); book.ghost = r; sfx('no'); if (slim()) book.on = false; render(); return; } if (!same) emptyGrid(); let n = 0;
  while (n < (many ? 64 : 1)) { const q = BLOCKS3.plan(r, G.player.inv); if (!q || q.some((id, i) => id !== null && grid[i] && (grid[i].id !== id || grid[i].n >= maxStack(id)))) break; q.forEach((id, i) => { if (id === null) return; removeItem(G.player.inv, id, 1); if (grid[i]) grid[i].n++; else grid[i] = { id, n: 1 }; }); n++; }
  if (!n && !same) { book.ghost = r; sfx('no'); } else sfx('click'); if (slim()) book.on = false; render();
}
function render() {
  if (!invOpen) return; const p = G.player, ch = chestKey && G.world.chests.get(chestKey); if (ch) mode = { kind: 'chest' }; const v = mode.kind; let h = ''; const pan = (w, t, b, cls = '') => `<div class="pan ${cls}" style="${size(w, t)}">${b}${X()}</div>`;
  if (v === 'chest') h = pan(176, 168, `<span class="t" style="${at(8, 6)}">Chest</span>${sortBtn('box', 146, 5)}${ch.map((s, i) => slot(s, 'c' + i, 7 + i % 9 * 18, 17 + (i / 9 | 0) * 18)).join('')}<span class="t" style="${at(8, 74)}">Inventory</span>${bag(85)}`);
  else if (v === 'furnace') { const f = furnace(); h = pan(176, 166, `<span class="t mid">Furnace</span>${slot(f && f.in, 'f0', 55, 16)}<i class="flame" style="${at(56, 36, 14, 14)}"><i id="fFire"></i></i>${slot(f && f.fuel, 'f1', 55, 52)}<i class="arr long" style="${at(79, 34, 24, 17)}"><i id="fArr"></i></i><div class="s3 res ok" data-k="f2" style="${at(115, 34)}">${inner(f && f.out)}</div><span class="t" style="${at(8, 72)}">Inventory</span>${bag(83)}`); }
  else if (v === 'table') h = (book.on ? bookHTML() : '') + pan(176, 166, `<span class="t" style="${at(29, 6)}">Crafting</span>${gridHTML(29, 16, 3)}${arrow(90, 35)}${resHTML(123, 34)}${bookBtn(5, 34)}<span class="t" style="${at(8, 72)}">Inventory</span>${bag(83)}`, 'main');
  else if (v === 'creative') {
    const tabs = Object.entries(CTABS).map(([id, [ic, n]]) => `<button type="button" class="ctab${id === ctab ? ' on' : ''}" data-tip2="${n}" data-c="${id}" aria-label="${n}"><img src="${iconURL(ic)}" alt=""></button>`).join('');
    let body; if (ctab === 'inv') { let q = ''; for (let i = 0; i < 27; i++) q += slot(p.inv[i + 9], 'i' + (i + 9), 8 + i % 9 * 18, 54 + (i / 9 | 0) * 18); body = `<div class="dollbox" style="${at(73, 6, 32, 43)}"><canvas id="charCv3"></canvas></div>${[0, 1, 2, 3].map(i => slot(p.arm[i], 'a' + i, i % 2 ? 108 : 53, i < 2 ? 6 : 31, '', ghostArm(i))).join('')}<div class="s3 bin" data-k="bin" data-tip2="Throw away" style="${at(171, 111)}">✕</div>${q}`; }
    else { const L0 = all().filter(i => ctab === 'find' ? i.n.toLowerCase().includes(find.toLowerCase()) : ctabOf(i) === ctab); body = (ctab === 'find' ? `<input class="srch" id="cFind" placeholder="Search" aria-label="Search items" value="${find.replace(/["&<]/g, '')}">` : `<span class="t" style="${at(8, 6)}">${CTABS[ctab][1]}</span>`) + `<div class="scroll" id="cGrid" style="${at(8, 17, 178, 90)}">${L0.map(i => `<div class="s3 st" data-k="g${i.id}">${inner({ id: i.id, n: 1 })}</div>`).join('')}</div>`; }
    let hot = ''; for (let i = 0; i < 9; i++) hot += slot(p.inv[i], 'i' + i, 8 + i * 18, 111, i === p.sel ? 'cur' : ''); h = `<div class="cre"><div class="ctabs">${tabs}</div>${pan(195, 136, body + hot)}</div>`;
  } else h = (book.on ? bookHTML() : '') + pan(176, 166, `${[0, 1, 2, 3].map(i => slot(p.arm[i], 'a' + i, 7, 7 + i * 18, '', ghostArm(i))).join('')}<div class="dollbox" style="${at(27, 8, 49, 70)}"><canvas id="charCv3"></canvas></div><span class="t" style="${at(97, 6)}">Crafting</span>${gridHTML(97, 17, 2)}${arrow(135, 28)}${resHTML(155, 26, 1)}${bookBtn(104, 60)}${shards()}${bag(83, 84)}`, 'main');
  const keep = $('cGrid') ? $('cGrid').scrollTop : 0, same = view === v + ctab; view = v + ctab; wrapEl.className = 'iwrap ' + v + (book.on && (v === 'inv' || v === 'table') ? ' hasbook' : ''); wrapEl.innerHTML = h; if (same && $('cGrid')) $('cGrid').scrollTop = keep; if (hover) { const k0 = hover.dataset && hover.dataset.k; hover = k0 ? wrapEl.querySelector(`[data-k="${k0}"]`) : null; } tick(); held(); tip(hover); TINV.mark();
}
const shards = () => { if (G.creative) return ''; const n = Math.min(3, countItem(G.player.inv, I.EYE) + G.eyes); return `<div class="shs" data-tip2="Ender Eyes: ${n} of 3" style="${at(130, 62)}">${[0, 1, 2].map(i => `<img class="${i < n ? '' : 'no'}" src="${iconURL(I.EYE)}" alt="">`).join('')}</div>`; };
const gridHTML = (x, y, n) => { const g = book.ghost && !(book.ghost.big && !big()) ? BLOCKS3.layoutOf(book.ghost) : null; let h = ''; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const i = b * 3 + a, o = g && g[i]; h += slot(grid[i], 'x' + i, x + a * 18, y + b * 18, o && !grid[i] ? 'want' : '', o ? `<img src="${iconURL(o[0])}" alt="">` : ''); } return h; };
const arrow = (x, y) => `<i class="arr${result() ? ' ok' : ''}" style="${at(x, y, 16, 13)}"></i>`, resHTML = (x, y, small) => { const r = result(), g = book.ghost; return `<div class="s3 res${r ? ' ok' : ''}${small ? ' sm' : ''}" data-res="1" style="${at(x, y)}">${r ? inner({ id: r.out[0], n: r.out[1] }) : g ? inner({ id: g.out[0], n: g.out[1] }) : ''}</div>` + (!r && g ? `<span class="t need" style="${at(small ? 97 : 88, small ? 55 : 60)}">${g.big && !big() ? 'Needs a table' : 'Missing items'}</span>` : ''); };
function bookHTML() {
  const inv = G.player.inv, L0 = BLOCKS3.RC.map((r, i) => [r, i]).filter(([r]) => TABS[book.tab][2](r.out[0])).map(([r, i]) => [r, i, (!r.big || big()) && !!BLOCKS3.plan(r, inv, grid)]).filter(q => !book.only || q[2]); L0.sort((a, b) => b[2] - a[2]); const pages = Math.max(1, Math.ceil(L0.length / 20)); book.page = clamp(book.page, 0, pages - 1);
  return `<div class="pan book" style="${size(147, 166)}"><div class="btabs">${Object.entries(TABS).map(([id, [ic, n]]) => `<button type="button" class="btab${id === book.tab ? ' on' : ''}" data-b="${id}" data-tip2="${n}" aria-label="${n}"><img src="${iconURL(ic)}" alt=""></button>`).join('')}</div><div class="bin2"><span class="t" style="${at(4, 4)}">Recipes</span><button type="button" class="only${book.only ? ' on' : ''}" id="bOnly" style="${at(64, 2, 66, 12)}">${book.only ? 'Can make' : 'Show all'}</button>
    <div class="rgrid">${L0.slice(book.page * 20, book.page * 20 + 20).map(([r, i, ok]) => `<div class="rc${ok ? ' ok' : ''}${r === book.ghost || r === result() ? ' on' : ''}" data-r="${i}">${inner({ id: r.out[0], n: r.out[1] })}</div>`).join('') || '<p>Nothing to make yet. Gather some wood!</p>'}</div>
    <div class="pg"><button type="button" data-p="-1" aria-label="Previous page"${book.page ? '' : ' disabled'}>◀</button><span>${book.page + 1}/${pages}</span><button type="button" data-p="1" aria-label="Next page"${book.page < pages - 1 ? '' : ' disabled'}>▶</button></div></div>${slim() ? '<button type="button" class="x" id="bookB" aria-label="Close the recipe book">✕</button>' : ''}</div>`;
}
// moving parts of an open furnace; called every frame
function tick() { const f = furnace(); if (!f || !invOpen || !$('fArr')) return; if (f.dirty) { f.dirty = false; render(); return; } $('fArr').style.width = f.cook / BLOCKS3.COOK * 100 + '%'; $('fFire').style.height = (f.burn > 0 ? Math.max(12, f.burn / f.max * 100) : 0) + '%'; }
function held() { if (cursorSlot) { elHeld.style.display = 'block'; elHeld.querySelector('img').src = iconURL(cursorSlot.id); elHeld.querySelector('.n').textContent = cursorSlot.n > 1 ? cursorSlot.n : ''; elHeld.style.left = mouse.x + 'px'; elHeld.style.top = mouse.y + 'px'; } else elHeld.style.display = 'none'; }
let peeking = false; // a finger resting on a recipe
function tip(e) {
  if (!e || cursorSlot || !e.isConnected || (TOUCH && !peeking)) { elTip.style.display = 'none'; return; } let t = '', d = ''; const about = id => `<span>${BLOCKS3.desc(id)}</span>`;
  if (e.dataset.tip2) t = e.dataset.tip2; else if (e.dataset.res) { const r = result(); if (r) { t = ITEM[r.out[0]].n; d = about(r.out[0]); } }
  else if (e.dataset.r !== undefined) { const r = BLOCKS3.RC[e.dataset.r], need = new Map(); for (const c of BLOCKS3.layoutOf(r)) if (c) { const k0 = c.join(); need.set(k0, { c, n: (need.get(k0) || { n: 0 }).n + 1 }); } t = ITEM[r.out[0]].n + (r.out[1] > 1 ? ` x${r.out[1]}` : ''); for (const { c, n } of need.values()) { const have = c.reduce((q, id) => q + countItem(G.player.inv, id), 0), nm = c.length > 1 ? c === BLOCKS3.PLANKS || c.includes(T.PLANKS) ? 'any planks' : c.includes(T.LOG) ? 'any log' : 'any wool' : ITEM[c[0]].n; d += `<span class="${have >= n ? 'y' : 'n'}">${n} ${nm}</span>`; } if (r.big && !big()) d += '<span class="n">Needs a crafting table</span>'; }
  else if (e.dataset.k && e.dataset.k !== 'bin') { const s = (ref(e.dataset.k) || slotRef(e.dataset.k)).get(); if (s) { t = ITEM[s.id].n; d = about(s.id) + (s.d !== undefined && s.d < ITEM[s.id].dur ? `<span>${s.d} of ${ITEM[s.id].dur} uses left</span>` : '') + (mode.kind === 'furnace' && BLOCKS3.SMELT[s.id] ? `<span class="y">Cooks into ${ITEM[BLOCKS3.SMELT[s.id]].n}</span>` : '') + (mode.kind === 'furnace' && BLOCKS3.fuel(s.id) ? `<span class="y">Fuel for ${Math.round(BLOCKS3.fuel(s.id) / BLOCKS3.COOK * 10) / 10} items</span>` : ''); } else if (e.dataset.k === 'f0') t = 'Put food or ore here'; else if (e.dataset.k === 'f1') t = 'Put fuel here: coal or wood'; }
  if (!t) { elTip.style.display = 'none'; return; } elTip.querySelector('.t').textContent = t; elTip.querySelector('.d').innerHTML = d; elTip.style.display = 'block'; const w = elTip.offsetWidth, h = elTip.offsetHeight; elTip.style.left = clamp(mouse.x + 12 + w > innerWidth ? mouse.x - w - 10 : mouse.x + 12, 4, Math.max(4, innerWidth - w - 4)) + 'px'; elTip.style.top = clamp(mouse.y - 12, 4, Math.max(4, innerHeight - h - 4)) + 'px';
}
const sameKind = (a, b) => a && b && a.id === b.id && !ITEM[a.id].dur, refOf = key => ref(key) || slotRef(key);
root.addEventListener('mousedown', e => {
  mouse.x = e.clientX; mouse.y = e.clientY; const s = e.target.closest('.s3,.rc'), b = e.target.closest('button'); if (e.target.closest('input')) return; if (b || s) e.preventDefault(); if (b) return;
  if (s && s.dataset.r !== undefined) { if (e.button === 0) lay(BLOCKS3.RC[s.dataset.r], e.shiftKey); return; } if (s && s.dataset.res) { if (e.button === 0) takeResult(e.shiftKey); return; }
  if (s && s.dataset.k === 'bin') { if (cursorSlot) cursorSlot = null; else if (e.shiftKey) G.player.inv.fill(null); render(); sfx('pop'); return; }
  if (s && s.dataset.k === 'f2') { const f = furnace(), o = f && f.out; if (!o) return; if (e.shiftKey) quick('f2', ref('f2'), o); else if (!cursorSlot) { cursorSlot = o; f.out = null; } else if (sameKind(o, cursorSlot)) { const n = Math.min(maxStack(o.id) - cursorSlot.n, o.n); cursorSlot.n += n; o.n -= n; if (o.n <= 0) f.out = null; } GOALS3.on('craft', { id: o.id, n: o.n || 1 }); sfx('click'); render(); return; }
  if (s && s.dataset.k) {
    const key = s.dataset.k, now = performance.now(), dbl = e.button === 0 && lastTap.k === key && now - lastTap.t < 260; lastTap = { k: key, t: now };
    if (dbl && cursorSlot && !ITEM[cursorSlot.id].dur) { gather(); return; } if (cursorSlot && key[0] !== 'g' && (e.button === 0 || e.button === 2) && !e.shiftKey) { drag = { b: e.button, keys: [key], el: [s] }; return; } clickSlot(key, e.button, e.shiftKey); return; }
  if (e.target === root || e.target === wrapEl || e.target.classList.contains('cre')) { if (cursorSlot) { const n = e.button === 2 ? 1 : cursorSlot.n; GAME3D.throwItem(Object.assign({}, cursorSlot, { n })); cursorSlot.n -= n; if (cursorSlot.n <= 0) cursorSlot = null; sfx('pop'); render(); } else closeInventory(); }
});
root.addEventListener('contextmenu', e => e.preventDefault());
root.addEventListener('mousemove', e => {
  mouse.x = e.clientX; mouse.y = e.clientY; const el = e.target.closest('.s3,.rc,[data-tip2]'); hover = el; tip(el);
  if (drag && cursorSlot && el && el.dataset.k && !drag.keys.includes(el.dataset.k) && drag.keys.length < cursorSlot.n) { const key = el.dataset.k, r = key[0] === 'g' || key === 'bin' || key === 'f2' ? null : refOf(key), s = r && r.get(); if (r && r.accept(cursorSlot) && !ITEM[cursorSlot.id].dur && (!s || (sameKind(s, cursorSlot) && s.n < maxStack(s.id)))) { drag.keys.push(key); drag.el.push(el); drag.el.forEach(q => q.classList.add('drop')); const each = drag.b === 0 ? Math.max(1, Math.floor(cursorSlot.n / drag.keys.length)) : 1; SLOTFX.preview(SLOTFX.shares(drag.keys, cursorSlot.n, each).plan, cursorSlot.id); } }
});
root.addEventListener('mouseleave', () => { hover = null; tip(null); });
addEventListener('mouseup', () => {
  if (!drag) return; const g = drag; drag = null; SLOTFX.preview(null); if (!invOpen || !cursorSlot) return; if (g.keys.length === 1) { clickSlot(g.keys[0], g.b, false); return; }
  const each = g.b === 0 ? Math.max(1, Math.floor(cursorSlot.n / g.keys.length)) : 1; for (const key of g.keys) { if (!cursorSlot || cursorSlot.n <= 0) break; const r = refOf(key), s = r.get(), room = s ? maxStack(s.id) - s.n : maxStack(cursorSlot.id), n = Math.min(each, room, cursorSlot.n); if (n <= 0) continue; if (s) s.n += n; else r.set({ id: cursorSlot.id, n }); cursorSlot.n -= n; } if (cursorSlot && cursorSlot.n <= 0) cursorSlot = null; sfx('click'); render();
});
// double click: collect everything of the same kind onto the pointer
function gather() { const max = maxStack(cursorSlot.id), take = arr => { for (let i = 0; i < arr.length && cursorSlot.n < max; i++) { const s = arr[i]; if (!sameKind(s, cursorSlot)) continue; const n = Math.min(max - cursorSlot.n, s.n); cursorSlot.n += n; s.n -= n; if (s.n <= 0) arr[i] = null; } }; const ch = chestKey && G.world.chests.get(chestKey); if (ch) take(ch); take(grid); take(G.player.inv); sfx('click'); render(); }
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; if (b.dataset.x !== undefined) { closeInventory(); return; } sfx('press'); if (b.dataset.sort) { const c = b.dataset.sort === 'box' && chestKey && G.world.chests.get(chestKey); if (c) tidy(c, 0, 27); else tidy(G.player.inv, 9, 36); render(); return; }
  if (b.dataset.b) { book.tab = b.dataset.b; book.page = 0; } else if (b.dataset.p) book.page += +b.dataset.p; else if (b.id === 'bOnly') { book.only = !book.only; book.page = 0; } else if (b.id === 'bookB') book.on = !book.on; else if (b.dataset.c) { ctab = b.dataset.c; if (ctab === 'find') { render(); $('cFind').focus(); return; } } render();
});
root.addEventListener('input', e => { if (e.target.id !== 'cFind') return; find = e.target.value; const at0 = e.target.selectionStart; render(); const i = $('cFind'); i.focus(); i.setSelectionRange(at0, at0); });
// number keys move things to the hotbar, Q drops from a slot
function key(code) {
  if (!hover || !hover.dataset || !hover.dataset.k || ['bin', 'f2'].includes(hover.dataset.k)) return false; const key0 = hover.dataset.k, r = refOf(key0), m = /^Digit([1-9])$/.exec(code), inv = G.player.inv;
  if (m) { const i = +m[1] - 1, a = r.get(); if (key0[0] === 'g') { inv[i] = newSlot(a.id, maxStack(a.id)); } else { const b = inv[i]; if (b && !r.accept(b)) return true; r.set(b); inv[i] = a; } sfx('click'); render(); return true; }
  if (code === 'KeyQ' && key0[0] !== 'g') { const s = r.get(); if (s) { const n = keys.ControlLeft || keys.ControlRight ? s.n : 1; GAME3D.throwItem(Object.assign({}, s, { n })); s.n -= n; if (s.n <= 0) r.set(null); sfx('pop'); render(); } return true; } return false;
}
// ask for a table or furnace screen the next time the inventory opens
function use(kind, k0) { next = { kind, key: k0 }; }
function open() { root.classList.add('show'); hover = drag = null; mode = next || { kind: G.creative ? 'creative' : 'inv' }; next = null; book.ghost = null; book.page = 0; if (slim()) book.on = false; render(); }
function close() { if (G && G.is3D && G.player && G.player.inv && G.player.alive) emptyGrid(); root.classList.remove('show'); hover = drag = next = null; elTip.style.display = 'none'; }

// ---------------------------------------------------------------------
//  Menu look: stone buttons, dirt backdrop, block-letter logo
// ---------------------------------------------------------------------
function skins() {
  const L = ART3D.LAYER, url = (l, f) => { const s = ART3D.tile(L[l]), c = document.createElement('canvas'); c.width = c.height = 16; const x = c.getContext('2d'); x.drawImage(s, 0, 0); if (f) { x.fillStyle = f; x.fillRect(0, 0, 16, 16); } return `url(${c.toDataURL()})`; }, st = document.documentElement.style;
  st.setProperty('--stone', url('stone', 'rgba(58,58,60,.42)')); st.setProperty('--stoneD', url('stone', 'rgba(8,8,10,.72)')); st.setProperty('--dirt', url('dirt', 'rgba(8,6,6,.66)')); st.setProperty('--slate', url('stone', 'rgba(20,20,24,.45)'));
}
const LET = { C: ['.###', '#...', '#...', '#...', '.###'], H: ['#..#', '#..#', '####', '#..#', '#..#'], A: ['.##.', '#..#', '####', '#..#', '#..#'], S: ['.###', '#...', '.##.', '...#', '###.'], E: ['####', '#...', '###.', '#...', '####'], "'": ['#', '#', '.', '.', '.'], R: ['###.', '#..#', '###.', '#.#.', '#..#'], F: ['####', '#...', '###.', '#...', '#...'], T: ['###', '.#.', '.#.', '.#.', '.#.'], I: ['#', '#', '#', '#', '#'], N: ['#..#', '##.#', '#.##', '#..#', '#..#'], G: ['.###', '#...', '#.##', '#..#', '.###'] };
function drawLogo() {
  const c = $('logoCv'), row = w => [...w].reduce((n, l) => n + LET[l][0].length + 1, -1), W1 = "CHASE'S", W2 = 'CRAFTING', B = 6, sm = 4, wide = row(W2) * B + 10, w1 = row(W1) * sm, H = 5 * sm + 5 * B + 20; c.width = wide; c.height = H; const x = c.getContext('2d'), L = ART3D.LAYER, px = (l, a, b) => { const d = ART3D.layers[L[l]], i = ((b & 15) * 16 + (a & 15)) * 4; return [d[i], d[i + 1], d[i + 2]]; };
  const word = (str, X, Y, s, side, dep) => { const on = new Set(); let q = 0; for (const l of str) { LET[l].forEach((r, b) => [...r].forEach((ch, a) => { if (ch === '#') for (let i = 0; i < s; i++) for (let j = 0; j < s; j++) on.add((X + (q + a) * s + i) + ',' + (Y + b * s + j)); })); q += LET[l][0].length + 1; } const P = [...on].map(v => v.split(',').map(Number));
    x.fillStyle = '#17120d'; for (const [a, b] of P) x.fillRect(a - 1, b - 1, 3, 3 + dep); for (let d = dep; d > 0; d--) for (const [a, b] of P) { const t = px(side, a, b + d); x.fillStyle = `rgb(${t.map(v => v * .42 | 0)})`; x.fillRect(a, b + d, 1, 1); }
    for (const [a, b] of P) { const has = (i, j) => on.has(i + ',' + j); let t = px(side, a, b), top = 0; while (top < 4 && has(a, b - top - 1)) top++; if (side === 'dirt' && top < 2 + ((a * 7 + 3) % 3 ? 0 : 1)) t = px('gtop1', a, b).map(v => Math.min(255, v * 1.12)); const f = !has(a, b - 1) ? 1.22 : !has(a - 1, b) ? 1.12 : !has(a + 1, b) || !has(a, b + 1) ? .74 : side === 'dirt' ? 1.12 : 1.05; x.fillStyle = `rgb(${t.map(v => Math.min(255, v * f) | 0)})`; x.fillRect(a, b, 1, 1); } };
  word(W1, Math.round((wide - w1) / 2), 2, sm, 'stone', 3); word(W2, 5, 5 * sm + 10, B, 'dirt', 5); const z = Math.max(1, Math.min((beside() ? innerWidth - 118 * k : innerWidth) * .92 / wide, innerHeight * .34 / H, k * 1.6)); c.style.width = wide * z + 'px'; c.style.height = H * z + 'px'; c.parentElement.style.setProperty('--z', z + 'px');
}
return { pics, get open3() { return invOpen && mode.kind === 'furnace' ? mode.key : ''; }, takeFromGrid(id, n) { for (let i = 0; i < 9 && n > 0; i++) if (grid[i] && grid[i].id === id) { const c = Math.min(n, grid[i].n); grid[i].n -= c; n -= c; if (!grid[i].n) grid[i] = null; } }, takeResult, pick(i) { lay(BLOCKS3.RC[i], false); }, page(d) { book.page += d; sfx('click'); render(); }, peek(el, x, y) { peeking = !!el; if (el) { mouse.x = x; mouse.y = y - 60; } tip(el); }, loose: () => [cursorSlot, ...grid].filter(Boolean), cell(i) { const B = bar(); return { x: B.x + (3 + i * 20) * B.b, y: B.y + 4 * B.b, s: 16 * B.b }; }, hud, layout, hit, open, close, render, tick, ref, quick, use, key, skins, drawLogo, held, get k() { return k; }, toggleInfo() { info = !info; }, toggleHud() { hideHud = !hideHud; }, reset() { stacks.fill(null); pops.fill(0); selX = null; goalWas = ''; hpWas = 20; }, book };
})();
