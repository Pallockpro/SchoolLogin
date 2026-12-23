"use strict";
// ---------------------------------------------------------------------
//  Saved worlds (IndexedDB, with an in-memory fallback)
// ---------------------------------------------------------------------
let DB = null, dbReady = null, saveOK = true, CUR = null, saveT = 0;
const MEMDB = { meta: new Map(), data: new Map() };
function openStore() {
  if (dbReady) return dbReady;
  return dbReady = new Promise(res => {
    let done = false; const end = d => { if (done) return; done = true; DB = d; saveOK = !!d; res(d); };
    try {
      const q = indexedDB.open('chasesCrafting', 1);
      q.onupgradeneeded = () => { q.result.createObjectStore('meta', { keyPath: 'id' }); q.result.createObjectStore('data'); };
      q.onsuccess = () => end(q.result); q.onerror = q.onblocked = () => end(null); setTimeout(() => end(null), 3000);
    } catch (e) { end(null); }
  });
}
const idb = (mode, fn) => new Promise((res, rej) => { const t = DB.transaction(['meta', 'data'], mode), r = fn(t.objectStore('meta'), t.objectStore('data')); t.oncomplete = () => res(r && r.result); t.onerror = t.onabort = () => rej(t.error); });
async function listWorlds() { await openStore(); const a = DB ? await idb('readonly', m => m.getAll()) : [...MEMDB.meta.values()]; return a.sort((x, y) => y.played - x.played); }
async function getWorld(id) { return DB ? idb('readonly', (m, d) => d.get(id)) : MEMDB.data.get(id); }
async function deleteWorld(id) { const w = (await listWorlds()).find(q => q.id === id); CLOUD.removed(w); if (DB) await idb('readwrite', (m, d) => { m.delete(id); d.delete(id); }); else { MEMDB.meta.delete(id); MEMDB.data.delete(id); } }
// ---- names: what you and your friends see in the lists
const NAMEMAX = 28, tidyName = t => [...String(t).replace(/[\u0000-\u001f\u007f-\u009f\u202a-\u202e\u2066-\u2069]/g, ' ').replace(/\s+/g, ' ').trim()].slice(0, NAMEMAX).join('').trim();
async function renameWorld(id, name) {
  const named = Date.now(); if (CUR && CUR.id === id) { CUR.name = name; CUR.named = named; NET.renamed(name); await saveNow(); CLOUD.saved(true); return; }
  if (DB) await idb('readwrite', m => { const q = m.get(id); q.onsuccess = () => { if (q.result) m.put(Object.assign(q.result, { name, named })); }; }); else if (MEMDB.meta.has(id)) Object.assign(MEMDB.meta.get(id), { name, named }); CLOUD.sync(id).catch(() => { });
}
// type over a name where it stands. Enter or clicking away keeps it, Escape does not. An empty name changes nothing.
function editName(label, card, id, done) {
  if (label.dataset.editing) return; label.dataset.editing = 1; const old = label.textContent, i = document.createElement('input'); i.className = 'tx'; i.maxLength = NAMEMAX; i.value = old; i.spellcheck = false; i.autocomplete = 'off'; i.setAttribute('aria-label', 'World name');
  if (card) { label.style.visibility = 'hidden'; card.append(i); } else { label.style.display = 'none'; label.after(i); } let over = false;
  const end = async keep => { if (over) return; over = true; const name = tidyName(i.value), change = keep && name && name !== old; i.remove(); delete label.dataset.editing; label.style.visibility = label.style.display = ''; if (!change) return; label.textContent = name; if (done) done(name); try { await renameWorld(id, name); } catch (e) { saveFail(e); label.textContent = old; if (done) done(old); } };
  i.onkeydown = e => { e.stopPropagation(); if (e.isComposing) return; if (e.key === 'Enter') { e.preventDefault(); end(true); } else if (e.key === 'Escape') { e.preventDefault(); end(false); } }; i.onkeyup = e => e.stopPropagation(); i.onblur = () => end(true); i.focus(); i.select();
}
function saveNow() {
  if (!CUR || !G || G.isTitle || !G.player || STATE === 'transition' || STATE === 'loading') return Promise.resolve();
  saveT = 0; saveNow.last = Date.now(); const meta = Object.assign(CUR, { played: Date.now(), day: G.dayCount, dirty: 1 });
  try {
    const data = G.is3D ? GAME3D.save() : save2D();
    if (!DB) { MEMDB.meta.set(meta.id, Object.assign({}, meta)); MEMDB.data.set(meta.id, structuredClone(data)); CLOUD.saved(); return Promise.resolve(); }
    return idb('readwrite', (m, d) => { m.put(meta); d.put(data, meta.id); }).then(() => { CLOUD.saved(); }, saveFail);
  } catch (e) { saveFail(e); return Promise.resolve(); }
}
function saveFail(e) { console.error(e); toast('This world could not be saved — storage may be full', '#fca5a5', 6); }
function autosave(dt) { if (STATE !== 'playing' || !CUR) return; saveT += dt; if (saveT > 20) saveNow(); }

// ---------------------------------------------------------------------
//  World menu
// ---------------------------------------------------------------------
const WORLD_A = ['Sunny', 'Mossy', 'Copper', 'Windy', 'Hidden', 'Maple', 'Starlit', 'Amber', 'Rocky', 'Misty'], WORLD_B = ['Hollow', 'Ridge', 'Harbor', 'Valley', 'Meadow', 'Summit', 'Island', 'Cove', 'Grove', 'Falls'];
const pickName = () => WORLD_A[Math.random() * 10 | 0] + ' ' + WORLD_B[Math.random() * 10 | 0];
const seedOf = t => { t = t.trim(); if (!t) return (Math.random() * 2 ** 31) | 0; if (/^-?\d{1,10}$/.test(t)) return +t | 0 || 1; let h = 7; for (const c of t) h = Math.imul(h, 31) + c.codePointAt(0) | 0; return h || 1; };
// little postcard of a world, drawn from its seed
function worldArt(cv, kind, seed) {
  const W = cv.width = 208, H = cv.height = 132, c = cv.getContext('2d'), h = i => hash2(i, 3, seed), warm = h(1) < .35, pink = h(2) < .3;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, warm ? '#e8825a' : '#4a9be0'); g.addColorStop(1, warm ? '#ffd9a0' : '#c9ecfa'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.fillStyle = warm ? '#fff0c2' : '#fff6cf'; c.beginPath(); c.arc(30 + h(4) * 140, 26, 11, 0, TAU); c.fill(); c.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 3; i++) { const x = h(5 + i) * 170, y = 14 + h(8 + i) * 26; c.fillRect(x, y, 34, 7); c.fillRect(x + 8, y - 5, 17, 6); }
  const leaf = pink ? '#f2a0c0' : '#4c9c39', leaf2 = pink ? '#dc7ea5' : '#3b812d';
  if (kind === '2d') {
    const s = 13; for (let x = 0; x < 16; x++) { const y = Math.round(5.6 + noise1(x / 4.2, seed) * 2), wet = y > 6; for (let k = Math.min(y, 6); k < 11; k++) { c.fillStyle = k < y ? '#3f86dd' : k === y ? (wet ? '#e9d79b' : '#67bf45') : k < y + 2 ? '#8b5a3c' : (hash2(x, k, seed) < .1 ? '#ffd23f' : hash2(x, k, seed) < .2 ? '#5b6068' : '#8e939b'); c.fillRect(x * s, k * s, s, s); c.fillStyle = 'rgba(0,0,0,.10)'; c.fillRect(x * s, k * s + s - 2, s, 2); c.fillRect(x * s + s - 1, k * s, 1, s); }
      if (!wet && x % 5 === (seed & 3) + 1) { c.fillStyle = '#7a5232'; c.fillRect(x * s + 4, (y - 3) * s, 5, 3 * s); c.fillStyle = leaf; rra(c, (x - 1) * s, (y - 5) * s, 3 * s, 2.3 * s, 7); c.fill(); } }
  } else {
    const s = 11, cube = (x, y, z, t, l, r) => { const X = W / 2 + (x - z) * s, Y = 78 + (x + z) * s * .5 - y * s; const q = (col, p) => { c.fillStyle = col; c.beginPath(); p.forEach(([a, b]) => c.lineTo(X + a * s, Y + b * s)); c.closePath(); c.fill(); }; q(t, [[0, -1], [1.03, -.5], [0, 0], [-1.03, -.5]]); q(l, [[-1.03, -.5], [0, 0], [0, 1.03], [-1.03, .53]]); q(r, [[1.03, -.5], [0, 0], [0, 1.03], [1.03, .53]]); };
    const n = 4; for (let x = -n; x <= n; x++) for (let z = -n; z <= n; z++) { const d = Math.max(Math.abs(x), Math.abs(z)); const hh = d === n ? 0 : Math.max(0, Math.round((1 - d / n) * 1.6 + noise2(x / 2.4, z / 2.4, seed) * 1.7)); if (d === n && hash2(x, z, seed) < .25) continue;
      if (hh <= 0) { cube(x, -.2, z, '#58a3ee', '#3f86dd', '#3473c4'); continue; } for (let y = 0; y <= hh; y++) y === hh ? cube(x, y, z, '#74c64d', '#8b5a3c', '#6e452d') : cube(x, y, z, '#8b5a3c', '#8b5a3c', '#6e452d');
      if (d < 3 && hash2(x, z, seed + 9) < .14) { cube(x, hh + 1, z, '#7a5232', '#7a5232', '#5c3b22'); for (const [a, b, e] of [[0, 2, 0], [0, 3, 0]]) cube(x + a, hh + b, z + e, leaf, leaf, leaf2); } }
  }
}
const ago = t => { const m = (Date.now() - t) / 6e4; return m < 2 ? 'just now' : m < 60 ? `${m | 0} min ago` : m < 1440 ? `${m / 60 | 0} h ago` : m < 2880 ? 'yesterday' : `${m / 1440 | 0} days ago`; };
// the worlds of whoever is logged in; those of other accounts on this browser stay out of the way
async function showWorlds() {
  let list = []; try { list = await listWorlds(); } catch (e) { console.error(e); } const own = NET.user ? list.filter(CLOUD.mine) : list;
  renderWorlds(own); $('saveNote').textContent = saveOK ? '' : 'This browser is blocking storage, so worlds only last until you close the page.'; $('cloudNote').textContent = CLOUD.status(list.length - own.length);
}
async function openWorlds() {
  hideAll(); $('worlds').classList.add('show');
  $('nwName').value = ''; $('nwName').placeholder = pickName(); $('nwSeed').value = ''; syncNew();
  showWorlds(); if (CLOUD.ready) CLOUD.sync().then(c => { if (c && $('worlds').classList.contains('show') && !document.querySelector('#worldList .tx')) showWorlds(); }, () => { });
  if (!TOUCH) $('nwName').focus();
}
function renderWorlds(list) {
  $('worldPanel').classList.toggle('two2', list.length > 0); $('myWorlds').hidden = !list.length; $('worldCount').textContent = `(${list.length})`;
  const box = $('worldList'); box.textContent = '';
  for (const w of list) {
    const el = document.createElement('div'); el.className = 'wcard'; el.dataset.id = w.id;
    el.innerHTML = '<button class="wplay" type="button"><canvas aria-hidden="true"></canvas><span class="wtx"><b></b><span class="wmeta"></span><span class="wago"></span></span></button><span class="wacts"><button class="wname" type="button">Rename</button><button class="wdel" type="button">Delete</button></span>';
    if (w.shot) { const im = new Image(); im.alt = ''; im.src = w.shot; el.querySelector('canvas').replaceWith(im); } else worldArt(el.querySelector('canvas'), w.kind, w.seed); el.querySelector('b').textContent = w.name; el.querySelector('.wname').onclick = () => editName(el.querySelector('b'), el, w.id, n => { w.name = n; el.querySelector('.wplay').setAttribute('aria-label', 'Play ' + n); });
    el.querySelector('.wmeta').innerHTML = `<i class="${w.kind === '3d' ? 'k3' : 'k2'}">${w.kind === '3d' ? '3D' : '2D'}</i>${w.mode === 'creative' ? 'Creative' : 'Survival'}, day ${+w.day || 1}`; el.querySelector('.wago').textContent = 'Played ' + ago(w.played);
    el.querySelector('.wplay').setAttribute('aria-label', 'Play ' + w.name); el.querySelector('.wplay').onclick = () => playWorld(w);
    const del = el.querySelector('.wdel'); let t = 0;
    del.onclick = async () => { if (!del.classList.contains('sure')) { del.classList.add('sure'); del.textContent = 'Delete forever?'; t = setTimeout(() => { del.classList.remove('sure'); del.textContent = 'Delete'; }, 3500); return; } clearTimeout(t); await deleteWorld(w.id); showWorlds(); };
    box.append(el);
  }
}
const radio = n => document.querySelector(`#newWorld input[name=${n}]:checked`).value;
let artSeed = (Math.random() * 1e6) | 0;
function syncNew() {
  const k = radio('kind'); $('modeRow').hidden = k !== '3d'; $('kindNote').textContent = k === '3d' ? (radio('mode') === 'creative' ? 'Fly around with every block and nothing to hurt you.' : 'Mine, craft, build, survive the nights and beat the Ender Dragon.') : 'Side-on. Explore villages, open the Ancient Portal and beat the Void Dragon.';
  worldArt($('art2'), '2d', artSeed); worldArt($('art3'), '3d', artSeed + 1);
}
function createWorld() {
  const kind = radio('kind'); if (kind === '3d' && !GAME3D) { $('kindNote').textContent = 'This browser cannot run 3D worlds (WebGL 2 is missing). Try a 2D world instead.'; return; }
  const name = tidyName($('nwName').value) || $('nwName').placeholder;
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});   // ask the browser not to clear worlds when space runs low
  launch({ id: Date.now().toString(36) + (Math.random() * 1e6 | 0).toString(36), name, kind, mode: kind === '3d' ? radio('mode') : 'survival', seed: seedOf($('nwSeed').value), gen: 3, created: Date.now(), played: Date.now(), day: 1 }, null);
}
async function playWorld(w) {
  if (w.kind === '3d' && !GAME3D) { $('saveNote').textContent = 'This browser cannot run 3D worlds (WebGL 2 is missing).'; return; }
  if (CLOUD.ready) { $('saveNote').textContent = 'Opening...'; w = await CLOUD.before(w); $('saveNote').textContent = ''; } let data = null; try { data = await getWorld(w.id); } catch (e) { console.error(e); }
  if (!data) { $('saveNote').textContent = `“${w.name}” could not be opened.`; return; } launch(w, data);
}
let launching = false;
const TIPS = ['Monsters stay away from bright places. Torches keep a home safe.', 'Hold right click to eat. A full stomach heals you over time.', 'Press V to see your character, and again to go back. Shift+V shows your face.', 'Press G to see all of your goals.', 'Boomcaps only light their fuse when they can see you. Walls work!', 'Middle click picks the block you are looking at.', 'Sleep in a bedroll to skip the night.', 'Iron needs a stone pickaxe. Diamonds need an iron one.', 'Ender Walkers only fight you when you look them in the eye.', 'Too slow? Try Fancy or Fast graphics in Options.'];
function launch(meta, data) {
  if (launching) return; launching = true; initAudio(); hideAll(); document.activeElement && document.activeElement.blur(); VOICE3.hush(); const d3 = meta.kind === '3d', fade = $('fade'), L0 = $('loading');
  if (d3) { $('loadName').textContent = meta.name; $('loadWhat').textContent = meta.remote ? 'Joining the world' : data ? 'Opening your world' : 'Building terrain'; $('loadBar').style.width = '0'; $('loadTip').textContent = TIPS[Math.random() * TIPS.length | 0]; L0.classList.remove('bye'); L0.classList.add('show'); GAME3D.lock(); }
  else { fade.textContent = data ? `Opening ${meta.name}...` : `Creating ${meta.name}...`; fade.style.transition = 'opacity .25s'; fade.style.opacity = 1; }
  setTimeout(() => {
    try {
      CUR = meta.remote ? null : meta; document.body.classList.toggle('mode3d', d3); $('chatLog').textContent = ''; if (d3) { VOICE3.forget(); GUI3.reset(); $('pops').textContent = ''; GAME3D.start(meta, data); if (meta.remote) { G.fresh = false; G.remote = meta; SHARE.started(); } } else { if (GAME3D) GAME3D.stop(); newGame(meta.seed, data); saveNow(); }
    } catch (e) { console.error(e); CUR = null; L0.classList.remove('show'); enterTitle(); }
    launching = false; if (!d3) setTimeout(() => { fade.style.transition = 'opacity .9s'; fade.style.opacity = 0; }, 60);
  }, d3 ? 60 : 280);
}
// called every frame while a 3D world is loading
function loadTick(dt) {
  G.loadT += dt; const f = GAME3D.loaded(); $('loadBar').style.width = Math.round(f * 100) + '%'; if (f < .995 && G.loadT < 40) return; GAME3D.begin(); const L0 = $('loading'); L0.classList.add('bye'); setTimeout(() => L0.classList.remove('show', 'bye'), 450); saveNow(); if (!G.remote && NET.hostNext) NET.open().then(NET.chip).catch(e => say(e.message, 'bad'));
  if (G.fresh && !G.creative && GOALS3.skipWanted()) { GOALS3.skip(true); GAME3D.lock(); } else if (G.fresh && !G.creative) { STATE = 'paused'; GAME3D.unlock(); $('introPics').innerHTML = `<img src="${iconURL(I.EYE)}" alt=""><img src="${iconURL(T.EGG)}" alt=""><img src="${iconURL(I.EYE)}" alt="">`; $('intro').classList.add('show'); VOICE3.say('intro', true); } else { GAME3D.lock(); if (G.fresh) VOICE3.say('creative'); }
}
async function leaveWorld() { if (G && G.is3D) GAME3D.unlock(); VOICE3.hush(); await saveNow(); CLOUD.saved(true); NET.close(); CUR = null; if (GAME3D) GAME3D.stop(); document.body.classList.remove('mode3d'); $('pops').textContent = ''; enterTitle(); NET.chip(); }

// ---------------------------------------------------------------------
//  Menu navigation
// ---------------------------------------------------------------------
let backTo = 'titleScreen';
function showMenu(id, from) { backTo = from; hideAll(); $(id).classList.add('show'); if (id === 'settings') syncSettings(); if (id === 'howTo') howTab(from === 'pause' && !G.is3D ? '2d' : '3d'); }
function menuBack() {
  const on = id => $(id).classList.contains('show');
  if (on('credits')) { CREDITS.finish(); return; } if (on('account')) return; if (on('skin')) { $('skinDone').click(); return; } if (on('multi')) { $('mBack').click(); return; }
  if (on('binds')) { KEYS3.stop(); hideAll(); $('settings').classList.add('show'); return; } if (on('goals3')) { GOALS3.hide(); return; } if (on('intro')) { $('btnIntro').click(); return; }
  if (on('howTo') || on('settings')) { hideAll(); $(backTo).classList.add('show'); } else if (on('worlds')) { hideAll(); $('titleScreen').classList.add('show'); } else if (STATE === 'paused') resumeGame();
}
function howTab(k) { for (const b of document.querySelectorAll('.tabs button')) b.setAttribute('aria-pressed', b.dataset.tab === k); $('how2').hidden = k !== '2d'; $('how3').hidden = k !== '3d'; }
// ---- options
const GFX = ['auto', 'fast', 'fancy', 'shaders'], GFXN = { auto: 'Auto', fast: 'Fast', fancy: 'Fancy', shaders: 'Shaders' };
const PC = v => v ? Math.round(v * 100) + '%' : 'OFF', set = (id, t) => { $(id).textContent = t; };
function syncSettings() {
  set('btnSound', muted ? 'Sound: Off' : 'Sound: On'); $('setSfx').value = VOL.sfx * 100; set('outSfx', 'Sounds: ' + PC(VOL.sfx)); $('setMusic').value = VOL.music * 100; set('outMusic', 'Music: ' + PC(VOL.music)); $('setVoice').value = VOL.voice * 100; set('outVoice', 'Voice: ' + PC(VOL.voice)); set('oSubs', 'Subtitles: ' + (VOL.subs ? 'ON' : 'OFF')); if (!GAME3D) return;
  const O = GAME3D.OPT; $('setRd').value = GAME3D.rd; set('outRd', `View Distance: ${GAME3D.rd} chunks`); $('setFov').value = O.fov; set('outFov', `Field of View: ${O.fov}`); $('setSens').value = Math.round(O.sens * 100); set('outSens', `Camera Sensitivity: ${Math.round(O.sens * 100)}%`);
  set('oGfx', `Graphics: ${GFXN[O.gfx]}${O.gfx === 'auto' && GAME3D.tier >= 0 ? ` (${GFXN[GFX[GAME3D.tier + 1]]})` : ''}`); set('oGui', 'GUI Scale: ' + (+O.gui || 'Auto')); set('oBob', 'View Bobbing: ' + (O.bob ? 'ON' : 'OFF')); set('oJump', 'Auto-Jump: ' + (GAME3D.autoJump ? 'ON' : 'OFF')); $('oRaw').hidden = TOUCH; set('oRaw', 'Mouse Input: ' + (O.raw === 0 ? 'System' : 'Raw'));
  set('oTap', 'Touch: ' + (O.tap === 0 ? 'Crosshair' : 'Tap Anywhere')); $('setBtn').value = O.tb || 100; set('outBtn', `Button Size: ${O.tb || 100}%`); $('oFull').hidden = !document.fullscreenEnabled; set('oFull', 'Full Screen: ' + (document.fullscreenElement ? 'ON' : 'OFF'));
  set('oTut', 'Tutorial: ' + (O.tut === 0 ? 'OFF' : 'ON'));
  set('gfxNote', 'These settings are for 3D worlds. If the game feels slow, pick Fancy or Fast graphics, or a shorter view distance.');
}
const applyButtons = () => document.documentElement.style.setProperty('--tb', (GAME3D && GAME3D.OPT.tb || 100) / 100);
function fullScreen() { const el = document.documentElement; if (document.fullscreenElement) { document.exitFullscreen(); return; } el.requestFullscreen({ navigationUI: 'hide' }).then(() => { if (TOUCH && screen.orientation && screen.orientation.lock) screen.orientation.lock('landscape').catch(() => {}); }).catch(() => {}); }
// The graphics chip was taken away: save, and offer to come straight back to the same world
async function graphicsLost() {
  const id = CUR && G && G.is3D ? CUR.id : ''; if (STATE === 'playing') pauseGame(); await saveNow(); STATE = 'lost'; hideAll(); GAME3D.unlock();
  $('lostNote').textContent = id ? `This happens when the device needs its graphics chip for something else. “${CUR.name}” is saved. Continue to go on where you were.` : 'This happens when the device needs its graphics chip for something else.'; $('lost').classList.add('show');
  $('btnLost').onclick = () => { try { if (id) sessionStorage.setItem('chasesCrafting.resume', id); } catch (e) { } location.reload(); };
}
$('btnName').onclick = () => { if (!CUR) return; $('btnName').hidden = true; editName($('pauseName'), null, CUR.id); const i = $('pauseName').nextElementSibling; i.addEventListener('blur', () => { $('btnName').hidden = !CUR; }); };
async function resumeWorld() { let id = null; try { id = sessionStorage.getItem('chasesCrafting.resume'); sessionStorage.removeItem('chasesCrafting.resume'); } catch (e) { } if (!id) return; const w = (await listWorlds().catch(() => [])).find(q => q.id === id); if (w) playWorld(w); }
function changeOption(fn) { if (GAME3D) { fn(GAME3D.OPT); GAME3D.saveOpt(); } syncSettings(); }
function pauseGame() {
  if (STATE !== 'playing') return; closeInventory(true); STATE = 'paused'; closeChat(false); mouse.l = mouse.r = false; if (G.is3D) { GAME3D.unlock(); snapWorld(); } saveNow();
  $('pauseName').textContent = CUR ? CUR.name : G.remote ? G.remote.name : ''; $('btnName').hidden = !CUR; $('btnQuit').textContent = G.remote ? 'Leave this World' : 'Save and Quit to Title'; $('pauseNet').textContent = ''; NET.chip(); NET.people($('pausePeople')); const p = G.player; $('btnGoals').parentElement.classList.toggle('solo', !G.is3D); $('btnGoals').hidden = !G.is3D;
  $('pauseInfo').textContent = `Day ${G.dayCount}  ·  ${G.is3D ? `X ${Math.floor(p.x)}  Y ${Math.floor(p.y)}  Z ${Math.floor(p.z)}` : 'Time ' + fmtTime(G.toEnd ?? G.run)}  ·  Seed ${G.seed}`; hideAll(); $('pause').classList.add('show');
}
// a small picture of what you were looking at, for the world list
function snapWorld() { const m = CUR; GAME3D.shot(u => { if (!m) return; m.shot = u; if (CUR === m) saveNow(); }); }
function resumeGame() { if (STATE !== 'paused') return; hideAll(); STATE = 'playing'; if (G.is3D) GAME3D.lock(); }
