"use strict";
// =====================================================================
//  Chat & commands   (press T or / while playing; 2D worlds have the few in FLAT)
// =====================================================================
let chatOpen = false, chatHist = [], chatAt = 0;
const slug = s => s.toLowerCase().trim().replace(/[\s_-]+/g, '_');
const ITEM_NAMES = () => ITEM.filter(i => i && i.n && i.n !== '?' && !i.old).map(i => slug(i.n));
function findItem(q) { q = slug(q); if (!q) return null; const all = ITEM.filter(i => i && i.n && i.n !== '?' && !i.old); return all.find(i => slug(i.n) === q) || all.find(i => slug(i.n).startsWith(q)) || all.find(i => slug(i.n).includes(q)) || null; }
const TIMES = { sunrise: .02, day: .12, noon: .28, sunset: .54, night: .66, midnight: .78 };
const CALLED = { zombie_piglin: 'zpig', ashen_guard: 'ashen', magma_cube: 'magma', small_magma_cube: 'magmini', ender_walker: 'ender' }, mobKinds = () => GAME3D.mobKinds.map(k => Object.keys(CALLED).find(n => CALLED[n] === k) || k);
class CmdError extends Error { }
const need = (v, msg) => { if (v === undefined || v === null || v === '' || Number.isNaN(v)) throw new CmdError(msg); return v; };
// a coordinate: 12, or ~ / ~5 relative to where you stand
const coord = (t, cur) => { need(t, 'Missing a coordinate.'); const v = t[0] === '~' ? cur + (+t.slice(1) || 0) : +t; if (!Number.isFinite(v)) throw new CmdError(`“${t}” is not a coordinate.`); return clamp(v, -1e6, 1e6); };
const setMode = c => { G.creative = c; if (CUR) CUR.mode = c ? 'creative' : 'survival'; const p = G.player; if (!c) { p.fly = false; p.noFall = true; } if (cursorSlot) cursorSlot = null; };
// places /tp knows by name
const SPOTS = () => G.is3D ? ['portal', 'end', 'nether', 'village', 'spawn', ...GAME3D.PLACES.filter(w => w !== 'village' && w !== 'portal')] : ['portal', 'village', 'spawn'];
function goTo(w) {
  if (!G.is3D) return goTo2(w); if (w === 'spawn') { const s = G.world.home; GAME3D.tp(s.x, s.y, s.z); return 'Welcome back to spawn.'; }
  if (w === 'end') { const q = END3.GATE; GAME3D.tp(q.x, q.y, q.z); G.player.yaw = q.yaw; return 'Welcome to the End.'; } if (END3.inside(G.player) && !['portal', 'city', 'ship'].includes(w)) throw new CmdError('First leave the End, for example with /spawn.');
  if (w === 'nether') { NETHER3.enter(); return 'Welcome to the Nether. The portal behind you leads home.'; } if (NETHER3.inside(G.player) && !NETHER3.KIND[w] && w !== 'portal') throw new CmdError('First leave the Nether, for example with /spawn.');
  const r = GAME3D.locate(w); if (!r) throw new CmdError(`There is no ${w} anywhere near here.`); GAME3D.tp(r.x + .5, r.y + (w === 'portal' ? .02 : 0), r.z + .5); if (r.yaw !== undefined) { G.player.yaw = r.yaw; G.player.pitch = -.15; }
  return w === 'portal' ? `This is the End portal. ${G.eyes >= 3 ? 'It is open, jump in!' : `It needs ${3 - G.eyes} more Ender Eye${G.eyes === 2 ? '' : 's'}.`}` : `Teleported to the nearest ${r.n.toLowerCase()}, ${r.d} blocks away.`;
}
function goTo2(w) {
  if (G.dim !== 'over') throw new CmdError('That does not work in the End.'); const p = G.player, W = G.world; let to = { x: W.spawnX - p.w / 2, y: W.spawnY }, text = 'Welcome back to spawn.';
  if (w === 'portal') { if (!W.portal) throw new CmdError('This world has no Ancient Portal.'); const v = W.villages[W.portal.vi]; to = portalSide(W); text = `The Ancient Portal is right here${v ? ', in ' + v.name : ''}. It needs ${EYES_NEEDED} Ender Eyes.`; }
  else if (w === 'village') {
    let v = null; for (const q of W.villages) if (!v || Math.abs(q.cx - p.cx) < Math.abs(v.cx - p.cx)) v = q; if (!v) throw new CmdError('This world has no villages.');
    let at = Math.round(v.cx), low = 1e9; for (let i = 0; i < (v.x1 - v.x0) / 2 - 2; i++) for (const x of [Math.round(v.cx) + i, Math.round(v.cx) - i]) { const off = Math.abs(W.topSolid(x) - v.g); if (off < low) { low = off; at = x; } }   // the street, not a roof
    to = { x: at + .15, y: W.topSolid(at) - 2 }; text = `Welcome to ${v.name}${v.portal ? ', home of the Ancient Portal' : ''}.`;
  }
  Object.assign(p, { x: to.x, y: to.y, vx: 0, vy: 0, fallStart: to.y, invul: Math.max(p.invul || 0, 1) }); G.cam = { x: p.cx - VIEW.tw / 2, y: p.cy - VIEW.th / 2 }; return text;
}
const FLAT = ['tp', 'village', 'portal', 'spawn', 'kill', 'help'], usable = () => Object.keys(COMMANDS).filter(k => G.is3D || FLAT.includes(k));
const COMMANDS = {
  kick: { use: '<player>', d: 'Remove a player from your world', args: () => [[...PLAYERS3.list].map(o => o.name)], run([n]) { const o = [...PLAYERS3.list].find(q => q.name.toLowerCase() === String(n || '').toLowerCase()); if (SHARE.role !== 'host' || !o) throw new CmdError('There is no player with that name here.'); NET.post({ t: 'kick', id: o.id }); return `Removed ${o.name}.`; } },
  help: { use: '[command]', d: 'List the commands', args: () => [usable()], run([c]) { if (c && usable().includes(c)) return [`/${c} ${COMMANDS[c].use}`, COMMANDS[c].d]; return usable().map(k => `/${k} ${COMMANDS[k].use} — ${COMMANDS[k].d}`); } },
  gamemode: { use: '<survival|creative>', d: 'Switch game mode', args: () => [['survival', 'creative']], run([m]) { m = (m || '').toLowerCase(); const c = /^(c|creative|1)$/.test(m) ? true : /^(s|survival|0)$/.test(m) ? false : null; if (c === null) throw new CmdError('Use /gamemode survival or /gamemode creative.'); setMode(c); return c ? 'You are now in creative mode. Double-tap jump to fly.' : 'You are now in survival mode.'; } },
  give: { use: '<item> [amount]', d: 'Get any item', args: () => [ITEM_NAMES()], run(a) { a = a.filter(t => t[0] !== '@' && t !== 'me'); let n = 1; if (a.length > 1 && /^\d+$/.test(a[a.length - 1])) n = clamp(+a.pop(), 1, 999); const it = findItem(a.join('_')); if (!it) throw new CmdError(a.length ? `There is no item called “${a.join(' ')}”.` : 'Which item? Try /give diamond 5.'); let left = n; while (left > 0) { const k = Math.min(left, it.stack), r = addToSlots(G.player.inv, it.id, k, INV_ORDER); left -= k; if (r) { left += r; break; } } const got = n - left; if (!got) throw new CmdError('Your inventory is full.'); sfx('pickup'); return `Gave you ${got} × ${it.n}.`; } },
  clear: { use: '[item]', d: 'Empty your inventory', args: () => [ITEM_NAMES()], run(a) { const it = a.length ? findItem(a.join('_')) : null; if (a.length && !it) throw new CmdError(`There is no item called “${a.join(' ')}”.`); const inv = G.player.inv; let n = 0; for (let i = 0; i < 36; i++) if (inv[i] && (!it || inv[i].id === it.id)) { n += inv[i].n; inv[i] = null; } return `Removed ${n} item${n === 1 ? '' : 's'}.`; } },
  time: { use: 'set <day|noon|night|midnight>', d: 'Change the time of day', args: () => [['set'], Object.keys(TIMES)], run(a) { const t = (a[0] === 'set' ? a[1] : a[0]) || ''; if (!(t in TIMES)) throw new CmdError('Use /time set day, noon, sunset, night, midnight or sunrise.'); G.time = TIMES[t]; return `Time set to ${t}.`; } },
  tp: { get use() { return G && !G.is3D ? '<portal|village|spawn>' : '<x> <y> <z>, <player> or <place>'; }, d: 'Teleport to a place', args: () => [[...(G.is3D ? [...PLAYERS3.list].map(o => o.name) : []), ...SPOTS()]], run(a) { const w = (a[0] || '').toLowerCase(); if (!G.is3D) { if (!SPOTS().includes(w)) throw new CmdError('Use /tp portal, /tp village or /tp spawn.'); return goTo(w); } if (a.length === 1) { const o = [...PLAYERS3.list].find(q => q.seen && q.name.toLowerCase() === w); if (!o && SPOTS().includes(w)) return goTo(w); if (!o) throw new CmdError(`There is no player or place called “${a[0]}”. Places: ${SPOTS().join(', ')}.`); GAME3D.tp(o.x, o.y, o.z); return `Teleported to ${o.name}.`; } const p = G.player, x = coord(a[0], p.x), y = coord(a[1], p.y), z = coord(a[2], p.z); GAME3D.tp(x, y, z); return `Teleported to ${x.toFixed(0)} ${y.toFixed(0)} ${z.toFixed(0)}.`; } },
  village: { use: '', d: 'Teleport to the nearest village', args: () => [], run: () => goTo('village') },
  portal: { use: '', d: 'Teleport to the End portal', args: () => [], run: () => goTo('portal') },
  nether: { use: '', d: 'Go to the Nether, with a portal back home', args: () => [], run: () => goTo('nether') },
  credits: { use: '[film]', d: 'Watch the end credits again, or only the film', args: () => [['film']], run([w]) { setTimeout(() => CREDITS.start(/^film$/i.test(w || '') ? 'film' : '', true), 60); return 'Enjoy the show.'; } },
  spawn: { use: '', d: 'Go back to where you started', args: () => [], run: () => goTo('spawn') },
  locate: { use: '<place>', d: 'Find a landmark', args: () => [GAME3D.PLACES], run([w]) { w = (w || 'tower').toLowerCase(); if (!GAME3D.PLACES.includes(w)) throw new CmdError(`Places: ${GAME3D.PLACES.join(', ')}.`); const r = GAME3D.locate(w); if (!r) throw new CmdError('There is none anywhere near here.'); return `${r.n}: ${r.x} ${r.y} ${r.z} (${r.d} blocks away). Go there with /tp ${r.x} ${r.y} ${r.z}`; } },
  summon: { use: '<creature> [amount]', d: 'Call a creature', args: () => [mobKinds()], run([t, n]) { t = slug(t || ''); if (!mobKinds().includes(t)) throw new CmdError(`Creatures: ${mobKinds().join(', ')}.`); n = clamp(parseInt(n) || 1, 1, 20); GAME3D.summon(CALLED[t] || t, n); return `Summoned ${n} × ${t}.`; } },
  setblock: { use: '<x> <y> <z> <block>', d: 'Place a block anywhere nearby', args: () => [[], [], [], ['air', ...ITEM.filter(i => i && i.kind === 'block').map(i => slug(i.n))]], run(a) { const p = G.player, at = [p.x, p.y, p.z], c = [0, 1, 2].map(i => Math.floor(coord(a[i], at[i]))), nm = slug(a.slice(3).join('_')); need(nm, 'Which block? Try /setblock ~ ~3 ~ glow_lamp.'); let id = 0; if (nm !== 'air') { const it = findItem(nm); if (!it || it.kind !== 'block') throw new CmdError(`“${nm}” is not a block.`); id = it.place; } if (!GAME3D.command.set(...c, id)) throw new CmdError('That spot is out of range.'); return `Set ${id ? BLOCK[id].n : 'air'} at ${c.join(' ')}.`; } },
  kill: { get use() { return G && !G.is3D ? 'dragon' : '[dragon|creatures]'; }, d: 'Beat the dragon at once, or every creature nearby, or yourself', args: () => [G.is3D ? ['dragon', 'creatures'] : ['dragon']], run([w]) {
    if (/^(dragon|boss)$/i.test(w || '')) { if (G.is3D) { if (!END3.slay()) throw new CmdError('The Ender Dragon is already beaten.'); return 'The Ender Dragon is beaten. The portal in the middle of the End is lit.'; } const D = G.dragon; if (!D || D.dead || D.state === 'dying') throw new CmdError('There is no dragon here. It lives in the End.'); D.inv = 0; D.hurt(1e6, 'melee'); return 'The Void Dragon is beaten.'; }
    if (!G.is3D) throw new CmdError('Use /kill dragon.'); if (w) { let n = 0; for (const m of G.mobs) if (!m.d.own) { m.dead = true; n++; } return `Removed ${n} creature${n === 1 ? '' : 's'}.`; } GAME3D.command.kill(); return 'Ouch.'; } },
  heal: { use: '', d: 'Fill up health and hunger', args: () => [], run() { G.player.hp = 20; G.player.food = 20; return 'You feel great.'; } },
  seed: { use: '', d: 'Show the world seed', args: () => [], run: () => `Seed: ${G.seed}` },
};
COMMANDS.gm = Object.assign({}, COMMANDS.gamemode); Object.defineProperty(COMMANDS, 'gm', { enumerable: false });
function say(text, kind = '') { const el = document.createElement('div'); el.className = 'line ' + kind; el.textContent = text; const log = $('chatLog'); log.append(el); while (log.children.length > 60) log.firstChild.remove(); log.scrollTop = 1e6; setTimeout(() => el.classList.add('old'), 9000); }
function runChat(raw) {
  const t = raw.trim(); if (!t) return; if (chatHist[chatHist.length - 1] !== t) chatHist.push(t);
  if (t[0] !== '/') { if (SHARE.role) NET.post({ t: 'say', text: t }); else say('You: ' + t); return; }
  const [name, ...a] = t.slice(1).split(/\s+/), c = COMMANDS[name.toLowerCase()];
  if (c && SHARE.role === 'guest' && name.toLowerCase() !== 'help') { say('Only the host can use commands in this world.', 'bad'); return; }
  if (c && !G.is3D && !FLAT.includes(name.toLowerCase())) { say(`/${name} only works in 3D worlds. Type /help for the list.`, 'bad'); return; }
  if (!c) { say(`Unknown command “/${name}”. Type /help for the list.`, 'bad'); return; }
  try { const r = c.run(a); for (const l of [].concat(r)) say(l, 'ok'); if (invOpen) renderInventory(); } catch (e) { if (!(e instanceof CmdError)) console.error(e); say(e instanceof CmdError ? e.message : 'That command did not work.', 'bad'); }
}
function suggest() {
  const v = $('chatIn').value; if (v[0] !== '/') return []; const parts = v.slice(1).split(/\s+/), last = parts[parts.length - 1].toLowerCase();
  if (parts.length === 1) return usable().filter(k => k.startsWith(last)).map(k => ['/' + k, `/${k} ${COMMANDS[k].use}`]);
  const c = COMMANDS[parts[0].toLowerCase()]; if (!c || (!G.is3D && !FLAT.includes(parts[0].toLowerCase()))) return []; const opt = c.args()[parts.length - 2]; if (!opt) return [];
  const pre = '/' + parts.slice(0, -1).join(' ') + ' '; return opt.filter(o => o.startsWith(last)).concat(opt.filter(o => !o.startsWith(last) && last && o.includes(last))).map(o => [pre + o, o]);
}
function drawSuggest() { const s = suggest().slice(0, 8), box = $('chatSug'); box.textContent = ''; box.hidden = !s.length; for (const [full, label] of s) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onmousedown = e => { e.preventDefault(); $('chatIn').value = full + ' '; $('chatIn').focus(); drawSuggest(); }; box.append(b); } }
function openChat(text = '') { if (STATE !== 'playing' || invOpen || chatOpen) return; chatOpen = true; for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; if (G.is3D) GAME3D.unlock(); $('chat').classList.add('open'); const i = $('chatIn'); i.value = text; chatAt = chatHist.length; i.focus(); drawSuggest(); $('chatLog').scrollTop = 1e6; }
function closeChat(relock = true) { if (!chatOpen) return; chatOpen = false; $('chat').classList.remove('open'); $('chatIn').blur(); $('chatIn').value = ''; if (relock && G && G.is3D && STATE === 'playing') GAME3D.lock(); }
$('chatForm').addEventListener('submit', e => { e.preventDefault(); const v = $('chatIn').value; closeChat(!/^\/kill\s*$/.test(v)); runChat(v); });
$('chatIn').addEventListener('input', drawSuggest);
$('chatIn').addEventListener('keydown', e => {
  e.stopPropagation(); const i = $('chatIn');
  if (e.code === 'Escape') { e.preventDefault(); closeChat(); }
  else if (e.code === 'Tab') { e.preventDefault(); const s = suggest()[0]; if (s) { i.value = s[0] + ' '; drawSuggest(); } }
  else if (e.code === 'ArrowUp' || e.code === 'ArrowDown') { e.preventDefault(); chatAt = clamp(chatAt + (e.code === 'ArrowUp' ? -1 : 1), 0, chatHist.length); i.value = chatHist[chatAt] || ''; drawSuggest(); }
});
$('tChat').addEventListener('pointerdown', e => { e.preventDefault(); openChat('/'); });
