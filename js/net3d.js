"use strict";
// =====================================================================
//  The connection to server.py: is it there, who am I, who is online,
//  Minecraft skins, and the multiplayer screens. What the messages of a
//  shared world mean is in js/share3d.js.
// =====================================================================
const SERVER_REPO = 'Pallockpro/SchoolLogin';   // server.py saves its address here, in the branch "server-address"
const NET = (() => {
// Where to look for the server. A page that came from server.py asks it directly. Everywhere else, the GitHub page
// above all, the address is read from the GitHub repository, where server.py puts it when it starts.
const PAGES = location.hostname.endsWith('.github.io'), OWN = /^https?:$/.test(location.protocol) && !PAGES ? location.origin : '';
let found = '', askedAt = -1e9;
async function published(now) { // GitHub answers 60 questions an hour; its file copy may be asked freely but can be 5 minutes old
  const t = performance.now(); if (t - askedAt < (now ? 4000 : 75000)) return found; askedAt = t; const file = 'server.json', branch = 'server-address';
  for (const [url, head] of [[`https://api.github.com/repos/${SERVER_REPO}/contents/${file}?ref=${branch}`, { Accept: 'application/vnd.github.raw+json' }], [`https://raw.githubusercontent.com/${SERVER_REPO}/${branch}/${file}`, {}]]) { try { const r = await fetch(url, { headers: head, cache: 'no-store' }); if (r.status === 404) { found = ''; return found; } if (!r.ok) continue; const u = String((await r.json()).url || ''); found = /^https:\/\/[a-z0-9.-]+(:\d+)?$/.test(u) ? u : ''; return found; } catch (e) { } } return found;
}
const ROUNDS = 20000, KEY = 'chasesCrafting.account', SKINKEY = 'chasesCrafting.skin';
let base = '', up = false, info = null, ws = null, me = null, saved = null, job = null, joined = '', opened = null, tries = 0, wanted = false, looked = false;
try { saved = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { }
const store = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v)); } catch (e) { } };

// ---------------------------------------------------------------------
//  Passwords stay here. The server only learns enough to check that we
//  know it (the way SCRAM does it). Browsers have this built in for https
//  pages only, so it is written out: SHA-256, HMAC and PBKDF2.
// ---------------------------------------------------------------------
const K = new Uint32Array(64), H0 = new Uint32Array(8);
{ let n = 0; const frac = x => (x - Math.floor(x)) * 4294967296 >>> 0; for (let c = 2; n < 64; c++) { let p = true; for (let i = 2; i * i <= c; i++) if (c % i === 0) { p = false; break; } if (!p) continue; if (n < 8) H0[n] = frac(Math.sqrt(c)); K[n++] = frac(Math.cbrt(c)); } }
const w = new Uint32Array(64);
function squeeze(h, m, at) {
  for (let i = 0; i < 16; i++) w[i] = m[at + i * 4] << 24 | m[at + i * 4 + 1] << 16 | m[at + i * 4 + 2] << 8 | m[at + i * 4 + 3];
  for (let i = 16; i < 64; i++) { const a = w[i - 15], b = w[i - 2]; w[i] = w[i - 16] + ((a >>> 7 | a << 25) ^ (a >>> 18 | a << 14) ^ a >>> 3) + w[i - 7] + ((b >>> 17 | b << 15) ^ (b >>> 19 | b << 13) ^ b >>> 10); }
  let [a, b, c, d, e, f, g, q] = h; for (let i = 0; i < 64; i++) { const t = q + ((e >>> 6 | e << 26) ^ (e >>> 11 | e << 21) ^ (e >>> 25 | e << 7)) + (e & f ^ ~e & g) + K[i] + w[i] | 0, u = ((a >>> 2 | a << 30) ^ (a >>> 13 | a << 19) ^ (a >>> 22 | a << 10)) + (a & b ^ a & c ^ b & c) | 0; q = g; g = f; f = e; e = d + t | 0; d = c; c = b; b = a; a = t + u | 0; }
  h[0] += a; h[1] += b; h[2] += c; h[3] += d; h[4] += e; h[5] += f; h[6] += g; h[7] += q;
}
const out = h => { const o = new Uint8Array(32); for (let i = 0; i < 8; i++) { o[i * 4] = h[i] >>> 24; o[i * 4 + 1] = h[i] >>> 16; o[i * 4 + 2] = h[i] >>> 8; o[i * 4 + 3] = h[i]; } return o; };
// start is the state after `before` bytes that were already taken in
function finish(start, data, before) { const h = start.slice(), n = data.length, size = (n + 9 + 63 >> 6) << 6, m = new Uint8Array(size), bits = (n + before) * 8; m.set(data); m[n] = 128; m[size - 4] = bits >>> 24; m[size - 3] = bits >>> 16; m[size - 2] = bits >>> 8; m[size - 1] = bits; for (let i = 0; i < size; i += 64) squeeze(h, m, i); return out(h); }
const sha = data => finish(H0, data, 0);
function keyed(key) { if (key.length > 64) key = sha(key); const a = new Uint8Array(64).fill(0x36), b = new Uint8Array(64).fill(0x5c); key.forEach((v, i) => { a[i] ^= v; b[i] ^= v; }); const i = H0.slice(), o = H0.slice(); squeeze(i, a, 0); squeeze(o, b, 0); return data => finish(o, finish(i, data, 64), 64); }
const bytes = s => new TextEncoder().encode(s), hex = b => [...b].map(v => v.toString(16).padStart(2, '0')).join(''), unhex = s => new Uint8Array(s.match(/../g).map(v => parseInt(v, 16)));
function derive(pw, salt, rounds) { const f = keyed(bytes(pw)), s = unhex(salt), first = new Uint8Array(s.length + 4); first.set(s); first[s.length + 3] = 1; let u = f(first); const t = u.slice(); for (let i = 1; i < rounds; i++) { u = f(u); for (let k = 0; k < 32; k++) t[k] ^= u[k]; } const client = keyed(t)(bytes('Client Key')); return { client, key: sha(client) }; }

// ---------------------------------------------------------------------
//  Connection
// ---------------------------------------------------------------------
async function look(now) { // is there a server?
  if (ws && ws.readyState === 1) return true; for (const place of [() => OWN, () => published(now)]) { const b = await place(); if (!b) continue; try { const c = new AbortController(), t = setTimeout(() => c.abort(), 5000), r = await fetch(b + '/api/status', { signal: c.signal, cache: 'no-store' }); clearTimeout(t); const j = r.ok && (r.headers.get('content-type') || '').includes('json') && await r.json(); if (j && j.game === 'chases-crafting') { base = b; info = j; up = true; return true; } } catch (e) { } } up = false; return false;
}
function connect() {
  if (ws && ws.readyState === 1) return Promise.resolve(); return new Promise((ok, no) => { const s = new WebSocket(base.replace(/^http/, 'ws') + '/play'), t = setTimeout(() => s.close(), 9000); s.binaryType = 'arraybuffer';
    s.onopen = () => { clearTimeout(t); ws = s; ok(); }; s.onclose = () => { clearTimeout(t); no(new Error('The server does not answer.')); if (ws === s) { ws = null; lost(); } };
    s.onmessage = e => { const d = typeof e.data === 'string' ? e.data : new TextDecoder().decode(e.data); if (d[0] === '<') { const i = d.indexOf('|'); try { SHARE.take(+d.slice(1, i), JSON.parse(d.slice(i + 1))); } catch (err) { console.error(err); } return; } hear(JSON.parse(d)); }; });
}
const post = m => { if (ws && ws.readyState === 1) ws.send(JSON.stringify(m)); };
// one question at a time; the answer is the next message of that kind, or a refusal
function ask(m, kind) { return new Promise((ok, no) => { if (!ws || ws.readyState !== 1) { no(new Error('Not connected.')); return; } if (job) { job.no(new Error('Cancelled.')); clearTimeout(job.t); } const j = job = { kind, ok, no, t: setTimeout(() => { if (job === j) { job = null; no(new Error('The server did not answer.')); } }, 12000) }; post(m); }); }
const relay = (to, m, loose) => { if (ws && ws.readyState === 1 && !(loose && ws.bufferedAmount > 90000)) ws.send((loose ? '~' : '>') + to + '|' + JSON.stringify(m)); };
let lag = -1;   // milliseconds to the server and back
function hear(m) {
  if (m.t === 'pong') { const d = performance.now() - m.c; if (d >= 0) lag = lag < 0 ? d : lag * .6 + d * .4; return; }
  if (job && (m.t === job.kind || m.t === 'no') && !(m.t === 'skin' && !m.me)) { const j = job; job = null; clearTimeout(j.t); if (m.t === 'no') { j.no(new Error(m.why)); return; } j.ok(m); if (m.t !== 'skin') return; }
  if (m.t === 'came') SHARE.came(m); else if (m.t === 'left') SHARE.left(m.id, m.name); else if (m.t === 'say') { say(`<${m.name}> ${m.text}`); sfx('click'); }
  else if (m.t === 'skin') { if (!m.me) SHARE.meet(m); } else if (m.t === 'wait') wait(m.why); else if (m.t === 'back') { SHARE.guest({ me: SHARE.me, host: m.host, members: m.members }); }
  else if (m.t === 'shut') { if (m.final) { wanted = false; me = null; } joined = ''; opened = null; ended(m.why); }
}
// the server may have been updated while this page was open: ask again what it can do
async function fresh() { try { const j = await (await fetch(base + '/api/status', { cache: 'no-store' })).json(); if (j && j.game === 'chases-crafting') info = j; } catch (e) { } }
function entered(m) { me = { id: m.id, name: m.name, skin: m.skin, slim: m.slim }; if (m.token) store(KEY, saved = { name: m.name, token: m.token, at: base }); wanted = true; tries = 0; chip(); setTimeout(() => fresh().then(() => CLOUD.sync()).catch(() => { }), 300); }
async function create(name, pw) { await connect(); const salt = hex(crypto.getRandomValues(new Uint8Array(16))), k = derive(pw, salt, ROUNDS); entered(await ask({ t: 'new', name, salt, rounds: ROUNDS, key: hex(k.key) }, 'in')); }
async function login(name, pw) { await connect(); const s = await ask({ t: 'salt', name }, 'salt'), k = derive(pw, s.salt, s.rounds), mask = keyed(k.key)(bytes(s.nonce + s.name.toLowerCase())); entered(await ask({ t: 'proof', name: s.name, proof: hex(k.client.map((v, i) => v ^ mask[i])) }, 'in')); }
async function resume() { await connect(); if (me && wanted && ws.known) return; try { entered(await ask({ t: 'token', name: saved.name, token: saved.token }, 'in')); ws.known = true; } catch (e) { if (e.message === 'again') { store(KEY, saved = null); me = null; } throw e; } }
function logout() { wanted = false; store(KEY, saved = null); me = null; if (ws) ws.close(); chip(); }
// the line went dead: try to get back, and into the same world
async function lost() {
  if (!wanted || !saved) { ended(SHARE.role ? 'The connection was lost.' : ''); return; } const room = joined, mine = opened, n = ++tries; if (room || mine) wait(mine ? 'Connection lost. Your world goes on, trying to get back...' : 'Connection lost. Trying to get back...'); if (mine) wait('');
  if (n > 7) { tries = 0; joined = ''; opened = null; ended('The server is gone.'); return; } await new Promise(r => setTimeout(r, Math.min(6000, 500 * 2 ** n))); if (!wanted) return;
  try { if (n > 2) await look(true); await resume(); if (mine) { SHARE.host(Object.assign(await ask({ t: 'open', title: mine.title, mode: mine.mode }, 'opened'))); say('Connected again', 'sys'); } else if (room) { await enter(room); } wait(''); tries = 0; } catch (e) { if (!ws) lost(); else if (room) ended(e.message); }
}

// ---------------------------------------------------------------------
//  Worlds
// ---------------------------------------------------------------------
async function enter(who) { const m = await ask({ t: 'join', who }, 'joined'); joined = (m.members.find(q => q.id === m.host) || {}).name || who; SHARE.guest(m); }
async function open() { if (!G || !G.is3D || SHARE.role) return; await resume(); const mode = G.creative ? 'creative' : 'survival', title = CUR ? CUR.name : 'World', m = await ask({ t: 'open', title, mode }, 'opened'); opened = { title, mode }; SHARE.host(m); say('Your world is open. Friends can join by typing your name: ' + me.name, 'sys'); }
// a new name while friends are here: the list on the server and everybody's screen follow
function renamed(title) { if (SHARE.role !== 'host' || !opened) return; opened.title = title; post({ t: 'open', title, mode: opened.mode }); SHARE.named(title); }
function close() { SHARE.farewell(); if (SHARE.role) post({ t: 'leave' }); joined = ''; opened = null; SHARE.stop(); }
// the shared world is over for us
function ended(why) { wait(''); const was = SHARE.role; if (was === 'guest' || SHARE.loading) { SHARE.stop(); leaveWorld().then(() => { if (why) { showMulti(); note(why); } }); } else if (was) { SHARE.stop(); if (why) say(why, 'bad'); } else if (why && !$('multi').classList.contains('show')) toastTitle(why); chip(); }
const toastTitle = t => { const e = $('bestTime'); if (e && G && G.isTitle) e.textContent = t; };
function wait(text) { $('netWait').classList.toggle('show', !!text); $('netWhy').textContent = text; if (text && STATE === 'playing') pauseGame(); }

// ---------------------------------------------------------------------
//  Skins
// ---------------------------------------------------------------------
const cache = new Map();
const picture = src => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => ok(i); i.onerror = () => no(new Error('That picture could not be opened.')); i.src = src; });
// any Minecraft skin, old (64x32) or new (64x64), as a clean 64x64 picture
function tidy(img) {
  const W = img.width, H = img.height; if (W !== 64 || (H !== 64 && H !== 32)) throw new Error(`Minecraft skins are 64x64 pixels. This picture is ${W}x${H}.`); const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0);
  if (H === 32) { const flip = (sx, sy, w0, h0, dx, dy) => { x.save(); x.translate(dx + w0, dy); x.scale(-1, 1); x.drawImage(img, sx, sy, w0, h0, 0, 0, w0, h0); x.restore(); }; for (const [a, b] of [[[0, 16], [16, 48]], [[40, 16], [32, 48]]]) for (const [sx, sy, dx, dy, w0, h0] of [[4, 0, 4, 0, 4, 4], [8, 0, 8, 0, 4, 4], [8, 4, 0, 4, 4, 12], [4, 4, 4, 4, 4, 12], [0, 4, 8, 4, 4, 12], [12, 4, 12, 4, 4, 12]]) flip(a[0] + sx, a[1] + sy, w0, h0, b[0] + dx, b[1] + dy); }
  const d = x.getImageData(0, 0, 64, 64), A = d.data, solid = (X, Y, w0, h0) => { for (let j = Y; j < Y + h0; j++) for (let i = X; i < X + w0; i++) if (A[(j * 64 + i) * 4 + 3] < 128) return false; return true; };
  if (H === 32 && solid(32, 0, 32, 16)) for (let j = 0; j < 16; j++) for (let i = 32; i < 64; i++) A[(j * 64 + i) * 4 + 3] = 0;   // old skins without a hat fill that part
  let slim = H === 64; for (let j = 20; j < 32 && slim; j++) if (A[(j * 64 + 54) * 4 + 3] > 10) slim = false; for (const [X, Y, w0, h0] of [[0, 0, 32, 16], [0, 16, 64, 16], [16, 48, 32, 16]]) for (let j = Y; j < Y + h0; j++) for (let i = X; i < X + w0; i++) if (A[(j * 64 + i) * 4 + 3] > 0) A[(j * 64 + i) * 4 + 3] = 255;
  x.putImageData(d, 0, 0); return { canvas: c, slim };
}
function skinFor(p) { if (!p.skin) return Promise.resolve(null); const k = p.name.toLowerCase() + p.skin + p.slim; if (!cache.has(k)) cache.set(k, picture(`${base}/skin/${p.name.toLowerCase()}.png?v=${p.skin}`).then(i => { const c = tidy(i).canvas, k = GAME3D.makeSkin(c, p.slim); k.face = c; return k; }).catch(e => { console.error(e); cache.delete(k); return null; })); return cache.get(k); }
let own = null; try { own = JSON.parse(localStorage.getItem(SKINKEY) || 'null'); } catch (e) { }   // { url, slim, of: whose, v: the server's version it is }
let face = null;
async function wear(skin) { own = skin; store(SKINKEY, skin); if (!GAME3D) return; if (!skin) { GAME3D.mySkin = null; face = null; } else try { const c = tidy(await picture(skin.url)).canvas; GAME3D.mySkin = GAME3D.makeSkin(c, skin.slim); face = c; } catch (e) { own = null; store(SKINKEY, null); GAME3D.mySkin = null; face = null; } chip(); }
async function share() { if (!me || !ws) return; const m = await ask({ t: 'skin', png: own ? own.url.split(',')[1] : '', slim: !!(own && own.slim) }, 'skin'); me.skin = m.skin; me.slim = m.slim; if (own) store(SKINKEY, own = { url: own.url, slim: own.slim, of: me.name, v: me.skin }); }

// ---------------------------------------------------------------------
//  Screens
// ---------------------------------------------------------------------
const showing = id => $(id).classList.contains('show'), only = id => { hideAll(); $(id).classList.add('show'); };
const note = (t, id = 'multiNote') => { $(id).textContent = t || ''; };
// the head of a skin, front side with its hat; without a skin it is Chase
function drawFace(cv, f) { const x = cv.getContext('2d'); x.imageSmoothingEnabled = false; x.clearRect(0, 0, 8, 8); if (f) { x.drawImage(f, 8, 8, 8, 8, 0, 0, 8, 8); x.drawImage(f, 40, 8, 8, 8, 0, 0, 8, 8); return; } for (const [c, l] of [['#eebb8b', [[0, 0, 8, 8]]], ['#5c3a1d', [[0, 0, 8, 3], [0, 3, 1, 2], [7, 3, 1, 2]]], ['#fff', [[1, 4, 2, 1], [5, 4, 2, 1]]], ['#2f62bd', [[2, 4, 1, 1], [5, 4, 1, 1]]], ['#a5604a', [[3, 6, 2, 1]]]]) { x.fillStyle = c; for (const r of l) x.fillRect(...r); } }
// five bars for the connection, like a phone: fewer and redder when slower
function bars(ms) { const n = ms < 0 ? 0 : ms < 90 ? 5 : ms < 170 ? 4 : ms < 300 ? 3 : ms < 600 ? 2 : 1, c = n > 3 ? '#5fe04a' : n === 3 ? '#e6d440' : '#ff5a43'; return `<svg class="lag" viewBox="0 0 10 8" shape-rendering="crispEdges" role="img" aria-label="${ms < 0 ? 'Lag unknown' : Math.round(ms) + ' milliseconds'}">${[0, 1, 2, 3, 4].map(i => `<path fill="#111" d="M${i * 2} ${6 - i}h2v${i + 2}h-2z"/><path fill="${i < n ? c : '#4a4a4a'}" d="M${i * 2} ${6 - i}h1v${i + 1}h-1z"/>`).join('')}</svg>`; }
// one line of the player list: head, name, connection
function member(name, f, ms, host) { const d = document.createElement('div'), c = document.createElement('canvas'), s = document.createElement('span'); d.className = 'who'; c.width = c.height = 8; drawFace(c, f); s.textContent = name; d.append(c, s); if (host) { const h = document.createElement('i'); h.textContent = 'host'; d.append(h); } d.insertAdjacentHTML('beforeend', bars(ms)); return d; }
const roster = () => [{ id: SHARE.me, name: me ? me.name : 'You', face, ms: lag }, ...[...PLAYERS3.list].map(o => ({ id: o.id, name: o.name, face: o.skin && o.skin.face, ms: o.lag, o }))].sort((a, b) => (b.id === SHARE.hostId) - (a.id === SHARE.hostId) || a.name.localeCompare(b.name));
// hold Tab: who is here
let tabT = 0;
function tabList(on) { const box = $('tabList'); clearInterval(tabT); if (!on || !SHARE.role || SHARE.loading) { box.classList.remove('show'); return; } const draw = () => { const l = $('tabRows'); l.textContent = ''; for (const q of roster()) l.append(member(q.name, q.face, q.ms, q.id === SHARE.hostId)); l.classList.toggle('two', l.children.length > 6); }; $('tabName').textContent = G.remote ? G.remote.name : CUR ? CUR.name : ''; draw(); box.classList.add('show'); tabT = setInterval(draw, 500); }
function chip() { // the button with your name and face on the title screen
  const e = $('meChip'), q = $('hero'), s = $('netState'); $('btnMulti').hidden = !up; e.hidden = q.hidden = !GAME3D; $('heroName').textContent = me ? me.name : saved ? saved.name : own ? 'You' : 'Chase'; q.classList.toggle('fresh', !own); s.classList.toggle('on', up); s.textContent = !looked ? '' : up ? me ? `Online as ${me.name}` : 'Server is online' : 'Server is off, singleplayer only'; e.querySelector('span').textContent = me ? me.name : saved && up ? saved.name : 'Skin'; drawFace(e.querySelector('canvas'), face);
  $('btnShare').hidden = !(up && G && G.is3D && !G.isTitle && SHARE.role !== 'guest'); $('btnShare').textContent = SHARE.role === 'host' ? 'Close to Friends' : 'Open to Friends';
}
let mode = 'new', after = null;
function account(then) { after = then || null; mode = saved ? 'old' : 'new'; tab(mode); only('account'); $('acName').value = saved ? saved.name : ''; $('acPass').value = $('acPass2').value = ''; note('', 'acNote'); if (!TOUCH) $('acName').focus(); }
function tab(m) { mode = m; for (const b of document.querySelectorAll('#acTabs button')) b.setAttribute('aria-pressed', b.dataset.m === m); $('acRow2').hidden = m !== 'new'; $('acGo').textContent = m === 'new' ? 'Create Account' : 'Log In'; $('acPass').autocomplete = m === 'new' ? 'new-password' : 'current-password'; note('', 'acNote'); }
async function submit() {
  const name = $('acName').value.trim(), pw = $('acPass').value, go = $('acGo'); if (!/^[A-Za-z0-9_]{3,16}$/.test(name)) { note('Names have 3 to 16 letters, numbers or _.', 'acNote'); return; } if (mode === 'new' && pw.length < 6) { note('Use at least 6 characters for the password.', 'acNote'); return; } if (mode === 'new' && pw !== $('acPass2').value) { note('The two passwords are not the same.', 'acNote'); return; }
  go.disabled = true; note('One moment...', 'acNote'); await new Promise(r => setTimeout(r, 40)); try { const fresh = mode === 'new'; await (fresh ? create : login)(name, pw); ws.known = true; $('acPass').value = $('acPass2').value = ''; if (fresh) { if (own && !own.of) await share(); else if (own) await wear(null); skinScreen(after || enterTitleMenu); } else { await fetchOwn(); (after || enterTitleMenu)(); } } catch (e) { note(e.message, 'acNote'); } go.disabled = false;
}
const enterTitleMenu = () => { only('titleScreen'); chip(); };
// Your skin belongs to your account too: what the server has counts. Only a skin that you changed here while the server was
// off goes there, unless somebody changed it on the server in the meantime.
async function fetchOwn() {
  if (!me) return; const mine = own && (!own.of || own.of === me.name); if (own && mine && own.v === me.skin && own.slim === me.slim) return;
  if (own && mine && own.changed && (own.was || '') === (me.skin || '')) { await share().catch(() => { }); return; }
  if (!me.skin) { if (own && !own.of) await share().catch(() => { }); else if (own) await wear(null); return; }
  try { const c = tidy(await picture(`${base}/skin/${me.name.toLowerCase()}.png?v=${me.skin}`)).canvas; await wear({ url: c.toDataURL('image/png'), slim: me.slim, of: me.name, v: me.skin }); } catch (e) { console.error(e); }
}
let listT = 0;
async function showMulti() {
  if (!me) { try { await resume(); } catch (e) { if (!saved) { account(showMulti); return; } } } if (!me) { only('multi'); note('The server does not answer.'); return; } only('multi'); note(''); $('mName').textContent = me.name; refresh(); clearInterval(listT); listT = setInterval(() => { if (showing('multi')) refresh(); else clearInterval(listT); }, 4000);
  const box = $('mMine'), l = (await listWorlds().catch(() => [])).filter(q => q.kind === '3d' && CLOUD.mine(q)); box.textContent = ''; $('mCount').textContent = l.length > 3 ? ` (${l.length})` : ''; for (const q of l) box.append(row(q.name, [`${q.mode === 'creative' ? 'Creative' : 'Survival'}, day ${+q.day || 1}`], 'Host', async () => { hostNext = true; playWorld((await listWorlds()).find(w => w.id === q.id) || q); }, q.id)); if (!l.length) { const p = document.createElement('p'); p.className = 'soft'; p.textContent = 'You have no 3D worlds yet. Make one under Singleplayer first.'; box.append(p); } fitMine(); box.scrollTop = 0;
}
// the list of your worlds gets a frame, and can be reached with Tab, once it is long enough to scroll
function fitMine() { const b = $('mMine'); if (!b.clientHeight) return; b.classList.remove('more'); const m = b.scrollHeight > b.clientHeight + 2; b.classList.toggle('more', m); if (m) b.tabIndex = 0; else b.removeAttribute('tabindex'); }
addEventListener('resize', fitMine);
let hostNext = false;
function row(name, lines, button, f, id) { const d = document.createElement('div'), t = document.createElement('div'), b = document.createElement('b'), k = document.createElement('button'); d.className = 'mrow'; b.textContent = b.title = name; t.append(b); for (const l of lines) { const s = document.createElement('span'); s.textContent = s.title = l; t.append(s); } k.type = 'button'; k.className = 'bt'; k.textContent = button; k.onclick = f; d.append(t); if (id) { const r = document.createElement('button'); r.type = 'button'; r.className = 'mini'; r.textContent = 'Rename'; r.onclick = () => editName(b, null, id, n => { b.title = n; }); d.append(r); } d.append(k); return d; }
async function refresh() { try { const m = await ask({ t: 'who' }, 'who'), box = $('mOpen'); box.textContent = ''; for (const q of m.worlds) if (q.host !== me.name) box.append(row(q.title || 'World', [`Hosted by ${q.host}`, `${q.mode === 'creative' ? 'Creative' : 'Survival'}, ${q.n}/${q.max} players`], 'Join', () => join(q.host))); if (!box.children.length) { const p = document.createElement('p'); p.className = 'soft'; p.textContent = 'Nobody has opened a world yet.'; box.append(p); } const o = m.online.filter(q => q !== me.name); $('mOnline').textContent = o.length ? 'Online: ' + o.join(', ') : 'No friends online right now'; } catch (e) { } }
async function join(who) { who = who.trim(); if (!who) { note('Type the username of a friend.'); return; } note('Joining...'); try { await resume(); await enter(who); note('Loading the world...'); } catch (e) { note(e.message); } }
// ---- trying on skins
let trying = null, leave = null, shown = null;
function skinScreen(then) { leave = then || enterTitleMenu; trying = own; only('skin'); note('', 'skinNote'); paint(); }
async function paint() { let k = null; if (trying) k = GAME3D.makeSkin(tidy(await picture(trying.url)).canvas, trying.slim); if (!showing('skin')) { GAME3D.freeSkin(k); return; } const o = shown; shown = k; GAME3D.figure = { canvas: $('skinCv'), skin: k }; GAME3D.freeSkin(o); $('skinArms').hidden = !trying; $('skinArms').textContent = 'Arms: ' + (trying && trying.slim ? 'Slim' : 'Classic'); $('skinOff').hidden = !trying; }
async function pickSkin(file) { if (!file) return; try { if (file.size > 300000) throw new Error('That file is too big for a skin.'); const url = await new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(r.result); r.onerror = () => no(new Error('That file could not be read.')); r.readAsDataURL(file); }), t = tidy(await picture(url)); trying = { url: t.canvas.toDataURL('image/png'), slim: t.slim }; note('', 'skinNote'); paint(); } catch (e) { note(e.message, 'skinNote'); } }
async function skinDone() { const same = JSON.stringify(trying) === JSON.stringify(own); if (!same) { const was = own ? own.v || own.was || '' : me ? me.skin : ''; await wear(trying && { url: trying.url, slim: trying.slim, of: saved ? saved.name : undefined, changed: 1, was }); try { await share(); } catch (e) { note(e.message, 'skinNote'); return; } } GAME3D.figure = null; GAME3D.freeSkin(shown); shown = null; const f = leave; leave = null; f(); }
function people(box) { box.textContent = ''; if (!SHARE.role) return; for (const q of roster()) { const d = member(q.name, q.face, q.ms, q.id === SHARE.hostId); d.classList.add('mrow'); if (q.o && SHARE.role === 'host') { const b = document.createElement('button'); b.type = 'button'; b.className = 'bt'; b.textContent = 'Remove'; b.onclick = () => { post({ t: 'kick', id: q.id }); setTimeout(() => people(box), 400); }; d.append(b); } if (q.o || PLAYERS3.count) box.append(d); } if (!box.children.length) { const p = document.createElement('p'); p.className = 'soft'; p.textContent = `Nobody is here yet. Friends join by typing “${me ? me.name : ''}”.`; box.append(p); } }

// ---------------------------------------------------------------------
//  Start-up
// ---------------------------------------------------------------------
async function start() {
  if (own) await wear(own); chip(); const first = await look(); looked = true; chip(); if (first && GAME3D) { if (!saved) { if (STATE === 'title' && showing('titleScreen')) account(); } else resume().then(() => { chip(); fetchOwn(); }).catch(() => { chip(); if (!saved && STATE === 'title' && showing('titleScreen')) account(); }); }
  setInterval(async () => { if (STATE !== 'title' && !(STATE === 'paused' && !SHARE.role)) return; if (document.hidden || (ws && ws.readyState === 1)) return; const was = up; await look(); if (was !== up) { chip(); if (up && saved) CLOUD.sync().catch(() => { }); } }, 12000); let beats = 0; setInterval(() => { if (SHARE.role || beats++ % 5 === 0) post({ t: 'ping', c: performance.now() }); }, 2500);
}
$('btnMulti').onclick = () => { initAudio(); showMulti(); }; $('meChip').onclick = () => { initAudio(); skinScreen(); };
// a click on your character asks for a skin at once; the screen behind it has the rest (arms, back to Chase). A skin can be dropped on it too.
{ const h = $('hero'), stop = e => e.preventDefault(); h.onclick = () => { initAudio(); sfx('click'); skinScreen(); $('skinFile').click(); }; h.onpointerenter = h.onfocus = () => GAME3D && GAME3D.wave(); $('titleScreen').addEventListener('dragover', stop); $('titleScreen').addEventListener('drop', e => { stop(e); const f = GAME3D && e.dataTransfer.files[0]; if (f) { skinScreen(); pickSkin(f); } }); }
for (const b of document.querySelectorAll('#acTabs button')) b.onclick = () => tab(b.dataset.m); $('acForm').onsubmit = e => { e.preventDefault(); submit(); };
$('mForm').onsubmit = e => { e.preventDefault(); join($('mWho').value); }; $('mBack').onclick = () => enterTitleMenu(); $('mOut').onclick = () => { logout(); account(showMulti); };
$('skinFile').onchange = e => { pickSkin(e.target.files[0]); e.target.value = ''; }; $('skinUp').onclick = () => $('skinFile').click(); $('skinArms').onclick = () => { trying.slim = !trying.slim; paint(); }; $('skinOff').onclick = () => { trying = null; paint(); }; $('skinDone').onclick = skinDone;
$('skin').addEventListener('dragover', e => e.preventDefault()); $('skin').addEventListener('drop', e => { e.preventDefault(); pickSkin(e.dataTransfer.files[0]); });
$('btnShare').onclick = async () => { if (SHARE.role === 'host') close(); else { if (!me && !saved) { toast('Create an account first: Multiplayer on the title screen', '#fca5a5', 4); return; } try { await open(); } catch (e) { say(e.message, 'bad'); $('pauseNet').textContent = e.message; } } chip(); people($('pausePeople')); };
$('netQuit').onclick = () => { wanted = !!saved; close(); wait(''); leaveWorld(); };
return { get base() { return base; }, get saves() { return !!(up && info && info.saves); }, get token() { return saved ? saved.token : ''; }, get user() { return saved ? saved.name : ''; }, wait, tabList, renamed, get lag() { return lag; }, start, relay, post, ask, close, skinFor, open, chip, people, showMulti, skinScreen, account, join, wear, tidy, derive, sha: s => hex(sha(bytes(s))), get up() { return up; }, get name() { return me ? me.name : 'You'; }, get me() { return me; }, get online() { return !!(ws && ws.readyState === 1); }, get hostNext() { const h = hostNext; hostNext = false; return h; }, drop() { if (ws) ws.close(); } };
})();
