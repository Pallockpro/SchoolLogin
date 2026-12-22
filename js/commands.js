"use strict";
// =====================================================================
//  Chat & commands   (3D worlds: press T or / while playing)
// =====================================================================
let chatOpen = false, chatHist = [], chatAt = 0;
const slug = s => s.toLowerCase().trim().replace(/[\s_-]+/g, '_');
const ITEM_NAMES = () => ITEM.filter(i => i && i.n && i.n !== '?' && !i.old).map(i => slug(i.n));
function findItem(q) { q = slug(q); if (!q) return null; const all = ITEM.filter(i => i && i.n && i.n !== '?' && !i.old); return all.find(i => slug(i.n) === q) || all.find(i => slug(i.n).startsWith(q)) || all.find(i => slug(i.n).includes(q)) || null; }
const TIMES = { sunrise: .02, day: .12, noon: .28, sunset: .54, night: .66, midnight: .78 };
const mobKinds = () => GAME3D.mobKinds;
class CmdError extends Error { }
const need = (v, msg) => { if (v === undefined || v === null || v === '' || Number.isNaN(v)) throw new CmdError(msg); return v; };
// a coordinate: 12, or ~ / ~5 relative to where you stand
const coord = (t, cur) => { need(t, 'Missing a coordinate.'); const v = t[0] === '~' ? cur + (+t.slice(1) || 0) : +t; if (!Number.isFinite(v)) throw new CmdError(`“${t}” is not a coordinate.`); return clamp(v, -1e6, 1e6); };
const setMode = c => { G.creative = c; if (CUR) CUR.mode = c ? 'creative' : 'survival'; const p = G.player; if (!c) { p.fly = false; p.noFall = true; } if (cursorSlot) cursorSlot = null; };
const COMMANDS = {
  kick: { use: '<player>', d: 'Remove a player from your world', args: () => [[...PLAYERS3.list].map(o => o.name)], run([n]) { const o = [...PLAYERS3.list].find(q => q.name.toLowerCase() === String(n || '').toLowerCase()); if (SHARE.role !== 'host' || !o) throw new CmdError('There is no player with that name here.'); NET.post({ t: 'kick', id: o.id }); return `Removed ${o.name}.`; } },
  help: { use: '[command]', d: 'List the commands', args: () => [Object.keys(COMMANDS)], run([c]) { if (c && COMMANDS[c]) return [`/${c} ${COMMANDS[c].use}`, COMMANDS[c].d]; return Object.entries(COMMANDS).map(([k, v]) => `/${k} ${v.use} — ${v.d}`); } },
  gamemode: { use: '<survival|creative>', d: 'Switch game mode', args: () => [['survival', 'creative']], run([m]) { m = (m || '').toLowerCase(); const c = /^(c|creative|1)$/.test(m) ? true : /^(s|survival|0)$/.test(m) ? false : null; if (c === null) throw new CmdError('Use /gamemode survival or /gamemode creative.'); setMode(c); return c ? 'You are now in creative mode. Double-tap jump to fly.' : 'You are now in survival mode.'; } },
  give: { use: '<item> [amount]', d: 'Get any item', args: () => [ITEM_NAMES()], run(a) { a = a.filter(t => t[0] !== '@' && t !== 'me'); let n = 1; if (a.length > 1 && /^\d+$/.test(a[a.length - 1])) n = clamp(+a.pop(), 1, 999); const it = findItem(a.join('_')); if (!it) throw new CmdError(a.length ? `There is no item called “${a.join(' ')}”.` : 'Which item? Try /give diamond 5.'); let left = n; while (left > 0) { const k = Math.min(left, it.stack), r = addToSlots(G.player.inv, it.id, k, INV_ORDER); left -= k; if (r) { left += r; break; } } const got = n - left; if (!got) throw new CmdError('Your inventory is full.'); sfx('pickup'); return `Gave you ${got} × ${it.n}.`; } },
  clear: { use: '[item]', d: 'Empty your inventory', args: () => [ITEM_NAMES()], run(a) { const it = a.length ? findItem(a.join('_')) : null; if (a.length && !it) throw new CmdError(`There is no item called “${a.join(' ')}”.`); const inv = G.player.inv; let n = 0; for (let i = 0; i < 36; i++) if (inv[i] && (!it || inv[i].id === it.id)) { n += inv[i].n; inv[i] = null; } return `Removed ${n} item${n === 1 ? '' : 's'}.`; } },
  time: { use: 'set <day|noon|night|midnight>', d: 'Change the time of day', args: () => [['set'], Object.keys(TIMES)], run(a) { const t = (a[0] === 'set' ? a[1] : a[0]) || ''; if (!(t in TIMES)) throw new CmdError('Use /time set day, noon, sunset, night, midnight or sunrise.'); G.time = TIMES[t]; return `Time set to ${t}.`; } },
  tp: { use: '<x> <y> <z> or <player>', d: 'Teleport (~ means “from here”)', args: () => [[...PLAYERS3.list].map(o => o.name)], run(a) { if (a.length === 1) { const o = [...PLAYERS3.list].find(q => q.seen && q.name.toLowerCase() === a[0].toLowerCase()); if (!o) throw new CmdError('There is no player with that name here.'); GAME3D.tp(o.x, o.y, o.z); return `Teleported to ${o.name}.`; } const p = G.player, x = coord(a[0], p.x), y = coord(a[1], p.y), z = coord(a[2], p.z); GAME3D.tp(x, y, z); return `Teleported to ${x.toFixed(0)} ${y.toFixed(0)} ${z.toFixed(0)}.`; } },
  spawn: { use: '', d: 'Go back to where you started', args: () => [], run() { const s = G.world.home; GAME3D.tp(s.x, s.y, s.z); return 'Welcome back to spawn.'; } },
  locate: { use: '<place>', d: 'Find a landmark', args: () => [GAME3D.PLACES], run([w]) { w = (w || 'tower').toLowerCase(); if (!GAME3D.PLACES.includes(w)) throw new CmdError(`Places: ${GAME3D.PLACES.join(', ')}.`); const r = GAME3D.locate(w); if (!r) throw new CmdError('There is none anywhere near here.'); return `${r.n}: ${r.x} ${r.y} ${r.z} (${r.d} blocks away). Go there with /tp ${r.x} ${r.y} ${r.z}`; } },
  summon: { use: '<creature> [amount]', d: 'Call a creature', args: () => [mobKinds()], run([t, n]) { t = slug(t || ''); if (!mobKinds().includes(t)) throw new CmdError(`Creatures: ${mobKinds().join(', ')}.`); n = clamp(parseInt(n) || 1, 1, 20); GAME3D.summon(t, n); return `Summoned ${n} × ${t}.`; } },
  setblock: { use: '<x> <y> <z> <block>', d: 'Place a block anywhere nearby', args: () => [[], [], [], ['air', ...ITEM.filter(i => i && i.kind === 'block').map(i => slug(i.n))]], run(a) { const p = G.player, at = [p.x, p.y, p.z], c = [0, 1, 2].map(i => Math.floor(coord(a[i], at[i]))), nm = slug(a.slice(3).join('_')); need(nm, 'Which block? Try /setblock ~ ~3 ~ glow_lamp.'); let id = 0; if (nm !== 'air') { const it = findItem(nm); if (!it || it.kind !== 'block') throw new CmdError(`“${nm}” is not a block.`); id = it.place; } if (!GAME3D.command.set(...c, id)) throw new CmdError('That spot is out of range.'); return `Set ${id ? BLOCK[id].n : 'air'} at ${c.join(' ')}.`; } },
  kill: { use: '[creatures]', d: 'Defeat yourself, or every creature nearby', args: () => [['creatures']], run([w]) { if (w) { let n = 0; for (const m of G.mobs) { m.dead = true; n++; } return `Removed ${n} creature${n === 1 ? '' : 's'}.`; } GAME3D.command.kill(); return 'Ouch.'; } },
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
  if (!c) { say(`Unknown command “/${name}”. Type /help for the list.`, 'bad'); return; }
  try { const r = c.run(a); for (const l of [].concat(r)) say(l, 'ok'); if (invOpen) renderInventory(); } catch (e) { if (!(e instanceof CmdError)) console.error(e); say(e instanceof CmdError ? e.message : 'That command did not work.', 'bad'); }
}
function suggest() {
  const v = $('chatIn').value; if (v[0] !== '/') return []; const parts = v.slice(1).split(/\s+/), last = parts[parts.length - 1].toLowerCase();
  if (parts.length === 1) return Object.keys(COMMANDS).filter(k => k.startsWith(last)).map(k => ['/' + k, `/${k} ${COMMANDS[k].use}`]);
  const c = COMMANDS[parts[0].toLowerCase()]; if (!c) return []; const opt = c.args()[parts.length - 2]; if (!opt) return [];
  const pre = '/' + parts.slice(0, -1).join(' ') + ' '; return opt.filter(o => o.startsWith(last)).concat(opt.filter(o => !o.startsWith(last) && last && o.includes(last))).map(o => [pre + o, o]);
}
function drawSuggest() { const s = suggest().slice(0, 8), box = $('chatSug'); box.textContent = ''; box.hidden = !s.length; for (const [full, label] of s) { const b = document.createElement('button'); b.type = 'button'; b.textContent = label; b.onmousedown = e => { e.preventDefault(); $('chatIn').value = full + ' '; $('chatIn').focus(); drawSuggest(); }; box.append(b); } }
function openChat(text = '') { if (STATE !== 'playing' || !G.is3D || invOpen || chatOpen) return; chatOpen = true; for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; GAME3D.unlock(); $('chat').classList.add('open'); const i = $('chatIn'); i.value = text; chatAt = chatHist.length; i.focus(); drawSuggest(); $('chatLog').scrollTop = 1e6; }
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
