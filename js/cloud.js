"use strict";
// =====================================================================
//  Worlds belong to your account: server.py keeps them, this browser has
//  a copy so that you can go on when the server is off.
//
//  Every world on the server has a number, rev, that goes up with each
//  save. A copy here remembers which rev it comes from, and whether you
//  played on since (dirty). When the two meet again:
//    same rev, played here        → the server gets it
//    server is newer              → this browser gets it
//    both went on separately      → the server's version counts; the one
//                                   from here stays as a world of its own
//  So nothing is ever thrown away. An older server without this keeps
//  working: then worlds are only saved in the browser, as before.
// =====================================================================
const CLOUD = (() => {
// ---- a saved world as text: JSON that also knows maps, sets and number arrays
const KIND = { Uint8Array, Int8Array, Uint8ClampedArray, Uint16Array, Int16Array, Uint32Array, Int32Array, Float32Array, Float64Array };
const b64 = b => { let s = ''; for (let i = 0; i < b.length; i += 32768) s += String.fromCharCode.apply(null, b.subarray(i, i + 32768)); return btoa(s); }, un64 = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
const pack = v => JSON.stringify(v, (k, q) => q instanceof Map ? { $map: [...q] } : q instanceof Set ? { $set: [...q] } : ArrayBuffer.isView(q) ? { $num: q.constructor.name, b: b64(new Uint8Array(q.buffer, q.byteOffset, q.byteLength)) } : q === undefined ? { $un: 1 } : typeof q === 'number' && !Number.isFinite(q) ? { $n: String(q) } : q);
const unpack = t => JSON.parse(t, (k, q) => { if (!q || typeof q !== 'object') return q; if (q.$map) return new Map(q.$map); if (q.$set) return new Set(q.$set); if (q.$num && KIND[q.$num]) return new KIND[q.$num](un64(q.b).buffer); if (q.$n) return Number(q.$n); return q; });
// JSON cannot give back "undefined" from inside its own reader, so that is done afterwards
function holes(v) { if (v && typeof v === 'object') { if (v instanceof Map) { for (const [k, q] of v) if (q && q.$un) v.set(k, undefined); else holes(q); } else if (!ArrayBuffer.isView(v)) for (const k in v) if (v[k] && v[k].$un) v[k] = undefined; else holes(v[k]); } return v; }
const zip = typeof CompressionStream !== 'undefined', run = async (data, s) => new Uint8Array(await new Response(new Blob([data]).stream().pipeThrough(s)).arrayBuffer());
async function squeeze(v) { const t = pack(v); return zip ? run(t, new CompressionStream('gzip')) : new TextEncoder().encode(t); }
async function open(b) { const gz = b[0] === 0x1f && b[1] === 0x8b; if (gz && !zip) throw new Error('This browser is too old to open worlds from the server.'); return holes(unpack(new TextDecoder().decode(gz ? await run(b, new DecompressionStream('gzip')) : b))); }

// ---- talking to the server
const ready = () => NET.saves && !!NET.user, mine = w => !w.owner || w.owner === NET.user;
async function call(method, path, body, base, ms = 60000) {
  const c = new AbortController(), t = setTimeout(() => c.abort(), ms), h = { Authorization: `Bearer ${NET.user}.${NET.token}` }; if (base !== undefined) h['X-Base'] = String(base);
  try { return await fetch(NET.base + '/api/worlds' + path, { method, headers: h, body, signal: c.signal, cache: 'no-store' }); } finally { clearTimeout(t); }
}
let last = { at: -1e9, id: '', worlds: new Map(), gone: new Set() }, full = '';
async function index() { const r = await call('GET', '', undefined, undefined, 12000); if (!r.ok) throw new Error('no list'); const j = await r.json(); last = { at: performance.now(), id: j.server, worlds: new Map(j.worlds.map(w => [w.id, w])), gone: new Set(j.gone) }; return last; }

// ---- the copy in this browser
const change = (id, f) => DB ? idb('readwrite', m => { const q = m.get(id); q.onsuccess = () => { if (q.result) { f(q.result); m.put(q.result); } }; }) : (MEMDB.meta.has(id) && f(MEMDB.meta.get(id)), Promise.resolve());
const both = async (id, f) => { if (CUR && CUR.id === id) f(CUR); await change(id, f); };
const put = (meta, data) => DB ? idb('readwrite', (m, d) => { m.put(meta); if (data !== undefined) d.put(data, meta.id); }) : (MEMDB.meta.set(meta.id, meta), data !== undefined && MEMDB.data.set(meta.id, data), Promise.resolve());
const fresh = () => Date.now().toString(36) + (Math.random() * 1e6 | 0).toString(36);
const tell = m => ({ id: m.id, name: m.name, named: m.named || 0, kind: m.kind, mode: m.mode, seed: m.seed, gen: m.gen || 1, created: m.created, played: m.played, day: m.day || 1, shot: m.shot || '' });
const body = (meta, data) => new Blob([JSON.stringify(meta), '\n', data]);

// send one world. Says 'ok', 'newer' (somebody saved it from elsewhere) or 'no'.
async function send(w, base) {
  const data = await getWorld(w.id); if (!data) return 'no'; const stamp = w.played, r = await call('PUT', '/' + w.id, body(tell(w), await squeeze(data)), base); if (r.status === 409) return 'newer';
  if (!r.ok) { const j = await r.json().catch(() => ({})); if (r.status === 413 && j.why && j.why !== full) { full = j.why; toast(j.why + ' It is saved in this browser.', '#fca5a5', 7); } return 'no'; }
  const { rev } = await r.json(), id = last.id; full = ''; await both(w.id, m => { m.srv = id; m.rev = rev; m.owner = NET.user; if (m.played === stamp) m.dirty = 0; }); return 'ok';
}
// fetch one world into this browser
async function fetchOne(r) {
  const q = await call('GET', '/' + r.id); if (!q.ok) throw new Error('not there'); const b = new Uint8Array(await q.arrayBuffer()), cut = b.indexOf(10), meta = JSON.parse(new TextDecoder().decode(b.subarray(0, cut))), data = await open(b.subarray(cut + 1));
  await put({ id: meta.id, name: meta.name, named: meta.named, kind: meta.kind, mode: meta.mode, seed: meta.seed, gen: meta.gen, created: meta.created, played: meta.played, day: meta.day, shot: meta.shot || undefined, srv: last.id, rev: meta.rev, owner: NET.user, dirty: 0 }, data);
}
// the version from this browser goes on as a world of its own
async function aside(w) { const data = await getWorld(w.id); if (!data) return; const c = Object.assign({}, w, { id: fresh(), name: tidyName(w.name.slice(0, 18) + ' (copy)'), named: Date.now(), dirty: 1, owner: NET.user }); delete c.srv; delete c.rev; await put(c, data); copies.push(c); }

// ---- bring both sides together
let line = Promise.resolve(), note = ''; const copies = [];
const turn = f => { const p = line.then(f, f); line = p.catch(() => { }); return p; };   // one thing at a time
const drops = () => { try { return JSON.parse(localStorage.getItem('chasesCrafting.deleted') || '[]'); } catch (e) { return []; } }, setDrops = l => { try { localStorage.setItem('chasesCrafting.deleted', JSON.stringify(l.slice(-200))); } catch (e) { } };
async function one(w, x) { // w: the copy here, x: the server's list. Says whether something changed here.
  const r = x.worlds.get(w.id), ours = w.srv === x.id;
  if (!r) { if (ours && x.gone.has(w.id)) { if (w.dirty) await aside(w); await dropHere(w.id); return true; } await send(Object.assign(w, { srv: x.id }), 0); return false; }
  if (ours && w.rev === r.rev) { if (w.dirty) await send(w, w.rev); if ((w.named || 0) > (r.named || 0)) await call('POST', '/' + w.id, JSON.stringify({ name: w.name, named: w.named }) + '\n'); else if ((r.named || 0) > (w.named || 0)) { await change(w.id, m => { m.name = r.name; m.named = r.named; }); return true; } return false; }
  if (!ours && w.played === r.played) { await change(w.id, m => { m.srv = x.id; m.rev = r.rev; m.owner = NET.user; m.dirty = 0; }); return false; }
  if (w.dirty || !ours) { await aside(w); toast(`“${w.name}” was also played somewhere else. The server's version counts, yours is kept as a copy.`, '#fde68a', 9); } await fetchOne(r); return true;
}
const dropHere = async id => { if (DB) await idb('readwrite', (m, d) => { m.delete(id); d.delete(id); }); else { MEMDB.meta.delete(id); MEMDB.data.delete(id); } };
function sync(only) {
  return turn(async () => {
    if (!ready()) return false; const x = await index(); let changed = false;
    const left = []; for (const q of drops()) { if (q.owner !== NET.user || q.srv !== x.id) { left.push(q); continue; } const r = await call('DELETE', '/' + q.id); if (r.ok) { x.worlds.delete(q.id); x.gone.add(q.id); } else left.push(q); } setDrops(left);
    const here = new Set(); for (const w of await listWorlds()) { here.add(w.id); if (!mine(w) || (only && w.id !== only) || (CUR && CUR.id === w.id)) continue; try { changed = await one(w, x) || changed; } catch (e) { console.warn('world not synced', e); } }
    for (const r of x.worlds.values()) if (!here.has(r.id) && (!only || r.id === only)) try { await fetchOne(r); changed = true; } catch (e) { console.warn('world not fetched', e); }
    while (copies.length) { const c = copies.pop(); c.srv = x.id; await send(c, 0); changed = true; } return changed;
  });
}

// ---- while you play
let pushed = 0, forked = '';
// after every save here. The server gets it once a minute, and at once when you stop.
function saved(now) { const w = CUR; if (!w || !ready() || (!now && Date.now() - pushed < 60000)) return Promise.resolve(); pushed = Date.now(); return push(w); }
function push(w) {
  return turn(async () => {
    if (!ready() || !mine(w)) return; if (!last.id || (w.srv && w.srv !== last.id)) await index(); if (w.srv !== last.id) { if (last.worlds.has(w.id)) return; w.srv = last.id; w.rev = 0; }
    if (await send(w, w.rev || 0) !== 'newer' || forked === w.id) return; const was = w.id; // played on another device at the same time: from now on this is a world of its own
    if (CUR !== w) return; forked = w.id = fresh(); w.name = tidyName(w.name.slice(0, 18) + ' (copy)'); w.named = Date.now(); delete w.srv; delete w.rev; w.owner = NET.user; await dropHere(was); await saveNow(); toast('This world was also played somewhere else. What you do here is saved as a copy.', '#fde68a', 9);
  }).catch(e => console.warn('not saved on the server', e));
}
// before a world opens: is there something newer?
async function before(w) { if (!ready() || !mine(w) || performance.now() - last.at < 4000) return w; note = 'Looking for the newest version of this world...'; try { await Promise.race([sync(w.id), new Promise((ok, no) => setTimeout(() => no(new Error('slow')), 9000))]); } catch (e) { } note = ''; return (await listWorlds()).find(q => q.id === w.id) || w; }
async function removed(w) { if (!w || !w.srv) return; setDrops([...drops(), { id: w.id, srv: w.srv, owner: w.owner }]); if (ready()) sync(w.id).catch(() => { }); }
// one sentence for the world list
function status(hidden) {
  const who = NET.user, more = hidden ? ` ${hidden} world${hidden > 1 ? 's' : ''} of other accounts ${hidden > 1 ? 'are' : 'is'} hidden.` : ''; if (!who) return '';
  if (NET.saves && NET.online) return `Saved to your account ${who}, and in this browser.` + more; return (NET.up && NET.online ? 'This server is older and cannot keep worlds yet, so they are saved in this browser.' : 'The server is off. Worlds are saved in this browser and go to your account when it is back.') + more;
}
return { pack, unpack: t => holes(unpack(t)), squeeze, open, sync, saved, push, before, removed, status, mine, get ready() { return ready(); }, get note() { return note; }, get last() { return last; } };
})();
