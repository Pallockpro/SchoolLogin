"use strict";
// =====================================================================
//  Fingers in the inventory, for 3D and 2D worlds.
//    drag            carry a stack to another slot and let go
//    hold            lift half of it
//    tap, then tap   choose a stack, then the slot it should go to
//    tap twice       send it to the other side (hotbar, chest, furnace...)
//    choose + swipe  spread it over the empty slots you cross
//  The All / Half / One buttons decide how much each move takes.
//  A mouse keeps using the click code in game.js and gui3d.js.
// =====================================================================
const TINV = (() => {
const HOLD = 340, SLOP = 9, REACH = 12, NAMES = { all: 'All', half: 'Half', one: 'One' };
let amt = 'all';      // how much one move takes
let sel = null;       // chosen slot: { k, how }
let g = null;         // the finger that is down
let last = { k: '', t: 0 };
const bars = [], in3 = () => !!(G && G.is3D), rootNow = () => in3() ? $('inv3') : elInv;
const buzz = ms => { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { } };
const palette = k => k[0] === 'g', share = (n, how) => how === 'one' ? 1 : how === 'half' ? Math.ceil(n / 2) : n;

// ---------------------------------------------------------------------
//  Moving things between slots
// ---------------------------------------------------------------------
const peek = k => k === 'bin' || k === 'res' ? null : palette(k) ? newSlot(+k.slice(1), maxStack(+k.slice(1))) : slotRef(k).get() || null;
// lift n items out of a slot. The creative list never runs out.
function take(k, n) {
  if (palette(k)) return newSlot(+k.slice(1), n);
  const r = slotRef(k), s = r.get(); if (!s) return null; if (n >= s.n) { r.set(null); return s; } s.n -= n; return Object.assign({}, s, { n });
}
// put as much of a stack into a slot as fits; returns what is left, or null
function give(k, s) {
  const r = slotRef(k), o = r.get(); if (!r.accept(s)) return s; if (!o) { r.set(s); return null; }
  if (o.id !== s.id || ITEM[s.id].dur) return s; const n = Math.min(maxStack(s.id) - o.n, s.n); o.n += n; s.n -= n; return s.n > 0 ? s : null;
}
const landed = (from, to, id, n) => { if (from === 'f2') GOALS3.on('craft', { id, n }); if (from[0] === 'c' && to[0] !== 'c' && id === I.EYE) onPickup(id, n); };
// can the things in two slots change places?
const canSwap = (from, s, to, o) => !palette(from) && slotRef(from).accept(o) && slotRef(to).accept(s);
// returns how many items moved
function move(from, to, how) {
  const s = peek(from); if (!s || from === to || palette(to)) return 0; const n = share(s.n, how), id = s.id; if (to === 'bin') { if (!palette(from)) take(from, n); return n; }
  const r = slotRef(to), o = r.get(); if (!r.accept(s)) return 0;
  if (o && (o.id !== id || ITEM[id].dur)) {
    if (how !== 'all') return 0; if (palette(from)) { r.set(s); return s.n; } if (!canSwap(from, s, to, o)) return 0; slotRef(from).set(o); r.set(s); landed(from, to, id, s.n); return s.n;
  }
  const m = Math.min(n, maxStack(id) - (o ? o.n : 0)); if (m <= 0) return 0; give(to, take(from, m)); landed(from, to, id, m); return m;
}
// something could not be put down: back where it came from, or anywhere there is room
function back(from, s) {
  if (palette(from)) return; if (from !== 'res' && slotRef(from).accept(s)) s = give(from, s); else if (from === 'f2') { const r = slotRef(from), o = r.get(); if (!o) { r.set(s); return; } if (o.id === s.id) { o.n += s.n; return; } }
  if (!s) return; const n = stow(G.player.inv, s, INV_ORDER); if (n) throwOut(Object.assign({}, s, { n }));
}
function throwOut(s) { if (in3()) GAME3D.throwItem(s); else { const p = G.player, d = new Drop(p.cx + p.face * .5, p.y + .6, s, p.face * 5.5, -3.5); d.delay = 1.5; G.drops.push(d); } }

// ---------------------------------------------------------------------
//  What is under the finger
// ---------------------------------------------------------------------
const keyOf = el => el.dataset.res ? 'res' : el.dataset.k;
// the slot at a point, or the nearest one within a fingertip
function slotAt(x, y) {
  const root = rootNow(), at = document.elementFromPoint(x, y), el = at && root.contains(at) && at.closest('[data-k],[data-res]'); if (el) return keyOf(el); let best = '', bd = REACH;
  for (const q of root.querySelectorAll('[data-k],[data-res]')) { const b = q.getBoundingClientRect(); if (!b.width) continue; const box = q.parentElement.classList.contains('scroll') ? q.parentElement.getBoundingClientRect() : null; if (box && (b.bottom < box.top || b.top > box.bottom)) continue; const d = Math.hypot(Math.max(b.left - x, 0, x - b.right), Math.max(b.top - y, 0, y - b.bottom)); if (d < bd) { bd = d; best = keyOf(q); } } return best;
}
const elOf = k => k && rootNow().querySelector(k === 'res' ? '[data-res]' : `[data-k="${k}"]`);
const outside = (x, y) => { const at = document.elementFromPoint(x, y); return !at || !at.closest('.pan,.invCol,.tbar,.btabs,.ctabs'); };
function glow(keys) { const root = rootNow(); for (const q of root.querySelectorAll('.drop')) q.classList.remove('drop'); for (const k of keys) { const q = elOf(k); if (q) q.classList.add('drop'); } }
const fits = (k, s) => { if (!k || !s || k === 'res' || k === 'bin' || palette(k)) return false; const r = slotRef(k), o = r.get(); return r.accept(s) && (!o || (o.id === s.id && !ITEM[s.id].dur && o.n < maxStack(s.id))); };

// ---------------------------------------------------------------------
//  Gestures
// ---------------------------------------------------------------------
function tap(k) {
  const now = g.at, quick = last.k === k && now - last.t < 340; last = { k: '', t: 0 };
  if (k === 'res') { GUI3.takeResult(false, true); return; } if (k === 'f2') { sel = null; send(k); return; }
  if (cursorSlot) { if (k === 'bin') { cursorSlot = null; renderInventory(); } else clickSlot(k, 0, false); return; }   // a mouse is holding something
  const s = peek(k);
  if (sel && sel.k !== k && peek(sel.k)) {
    const how = sel.how || amt; if (move(sel.k, k, how)) { if (how !== 'one' || !peek(sel.k)) sel = null; else sel.how = how; sfx('click'); renderInventory(); return; } if (!s) { sfx('no'); return; }
  } else if (sel && sel.k === k) { sel = null; if (quick && s) send(k); else { sfx('click'); renderInventory(); } return; }
  sel = s ? { k } : null; if (s) { last = { k, t: now }; sfx('click'); } renderInventory();
}
// the same as shift click with a mouse
function send(k) { const s = peek(k); if (!s) return; const id = s.id, n = s.n; clickSlot(k, 0, true); if (k === 'f2') landed(k, 'i0', id, n); }
function lift(k, n) {
  sel = null; SLOTFX.uncharge(g && g.half); if (k === 'res') { GUI3.takeResult(false); if (!cursorSlot) { g.mode = 'none'; return; } } else cursorSlot = take(k, n);
  g.mode = 'drag'; carry(); renderInventory(); carry();
}
// the carried stack floats just above the finger, so you can see it
function carry() { mouse.x = g.x; mouse.y = g.y - 30; if (cursorSlot) { elHeld.style.left = mouse.x + 'px'; elHeld.style.top = mouse.y + 'px'; } const k = slotAt(g.x, g.y); glow(k && k !== g.k && (fits(k, cursorSlot) || k === 'bin') ? [k] : []); }
function putDown() {
  const from = g.k, s = cursorSlot; cursorSlot = null; if (!s) { renderInventory(); return; } const k = slotAt(g.x, g.y), id = s.id, n = s.n; let left = s;
  if (k && k !== from && k !== 'res') {
    if (k === 'bin' || palette(k)) left = G.creative ? null : s;
    else { left = give(k, s); const o = slotRef(k).get(); if (left && left.n === n && o && from !== 'res' && !palette(from) && !peek(from) && canSwap(from, s, k, o)) { slotRef(from).set(o); slotRef(k).set(s); left = null; } else if (left && palette(from) && left.n === n && o && o.id !== id && slotRef(k).accept(s)) { slotRef(k).set(s); left = null; } }
    const m = n - (left ? left.n : 0); if (m) landed(from, k, id, m);
  } else if (!k && outside(g.x, g.y)) { if (!palette(from)) { throwOut(s); sfx('pop'); } left = null; }
  const stayed = k === from && g.half && n > 1; if (left) { if (k !== from && from !== 'res' && !palette(from)) SLOTFX.goBack(id, [g.x, g.y - 30], from); back(from, left); } if (stayed) sel = { k: from, how: 'half' }; sfx('click'); renderInventory();
}
function spread() {
  SLOTFX.preview(null);
  const keys = g.keys, how = sel ? sel.how || amt : 'all'; if (!sel || !keys.length) return; if (keys.length === 1) { const k = keys[0]; glow([]); tap(k); return; }
  const s = peek(sel.k); if (!s) return; const each = how === 'one' ? 1 : Math.max(1, Math.floor(share(s.n, how) / keys.length)), stay = how === 'one'; for (const k of keys) { const t = peek(sel.k); if (!t) break; const m = Math.min(each, t.n), left = give(k, take(sel.k, m)); if (left) back(sel.k, left); }
  if (!stay || !peek(sel.k)) sel = null; sfx('click'); renderInventory();
}
function paint() { const k = slotAt(g.x, g.y), s = peek(sel.k); if (k && !g.keys.includes(k) && k !== sel.k && fits(k, s) && g.keys.length < s.n) { g.keys.push(k); glow(g.keys); buzz(4); const how = sel.how || amt, total = share(s.n, how === 'one' ? 'all' : how); if (g.keys.length > 1) SLOTFX.preview(SLOTFX.shares(g.keys, total, how === 'one' ? 1 : Math.max(1, Math.floor(total / g.keys.length))).plan, s.id); } }
function held() {
  if (!g || g.mode !== 'wait') return; if (g.rc) { g.mode = 'peek'; GUI3.peek(g.rc, g.x, g.y); return; } if (g.k === 'res') { g.mode = 'none'; buzz(12); GUI3.takeResult(true); return; }
  const s = peek(g.k); if (!s) { if (!sel) g.mode = 'none'; return; } buzz(12);   // resting on an empty slot may still become a swipe
  g.half = !palette(g.k); lift(g.k, g.half ? share(s.n, 'half') : share(s.n, amt));
}
function down(e) {
  if (!invOpen || !G || !G.player) return; const root = e.currentTarget, el = e.target; if (g) { e.preventDefault(); return; } if (el.closest('button,input,a')) return; if (!in3() && el.closest('.recipe')) return;
  const t = e.changedTouches[0], x = t.clientX, y = t.clientY, rc = el.closest('.rc'), k = rc ? '' : slotAt(x, y);
  if (!k && !rc) { if (sel) { sel = null; e.preventDefault(); renderInventory(); } return; }
  const wrap = in3() ? null : root.querySelector('.invWrap'), rolls = (k && palette(k)) || !!(wrap && wrap.scrollHeight > wrap.clientHeight + 6 && !sel && !cursorSlot && !peek(k));   // empty slots still scroll a tall page if (!rolls) e.preventDefault();
  if (k && !palette(k) && k !== 'res') { const s = peek(k); if (s && s.n > 1) setTimeout(() => { if (g && g.mode === 'wait' && g.k === k) SLOTFX.charge(k, HOLD - 90); }, 90); }
  g = { id: t.identifier, k, rc, x, y, sx: x, sy: y, mode: 'wait', rolls, keys: [], timer: setTimeout(() => requestAnimationFrame(held), HOLD) };   // moves that are still waiting to be handled come first
  // listen on the touched element itself: it keeps getting this finger's events even after the screen is redrawn
  const mv = q => moved(q), up = q => { if (!g || ![...q.changedTouches].some(a => a.identifier === g.id)) return; for (const [n, f] of [['touchmove', mv], ['touchend', up], ['touchcancel', up]]) el.removeEventListener(n, f); lifted(q); };
  el.addEventListener('touchmove', mv, { passive: false }); el.addEventListener('touchend', up, { passive: false }); el.addEventListener('touchcancel', up);
}
function moved(e) {
  if (!g) return; const t = [...e.changedTouches].find(a => a.identifier === g.id); if (!t) return; g.x = t.clientX; g.y = t.clientY; const dx = g.x - g.sx, dy = g.y - g.sy;
  if (g.mode === 'wait') {
    if (Math.hypot(dx, dy) < SLOP) return; clearTimeout(g.timer); SLOTFX.uncharge(); if (g.rc) { g.mode = 'flick'; return; } if (g.rolls && Math.abs(dy) > Math.abs(dx)) { g.mode = 'scroll'; return; }
    const s = peek(g.k); if (sel && sel.k !== g.k && !s && g.k !== 'res') { g.mode = 'spread'; const [x, y] = [g.x, g.y]; g.x = g.sx; g.y = g.sy; paint(); g.x = x; g.y = y; } else if (s || g.k === 'res') lift(g.k, s ? share(s.n, amt) : 1); else g.mode = 'none';
  }
  if (g.mode === 'drag') { e.preventDefault(); carry(); } else if (g.mode === 'spread') { e.preventDefault(); if (sel) paint(); }
}
function lifted(e) {
  clearTimeout(g.timer); SLOTFX.uncharge(); g.at = e.timeStamp; const m = g.mode, dx = g.x - g.sx, gone = e.type === 'touchcancel'; if (m !== 'scroll' && e.cancelable) e.preventDefault();   // no pretend mouse click afterwards
  if (m === 'drag') { if (gone) { const s = cursorSlot; cursorSlot = null; if (s) back(g.k, s); renderInventory(); } else putDown(); } else if (m === 'peek') GUI3.peek(null);
  else if (!gone) { if (m === 'wait') { if (g.rc) GUI3.pick(+g.rc.dataset.r); else tap(g.k); } else if (m === 'spread') spread(); else if (m === 'flick' && Math.abs(dx) > 36) GUI3.page(dx < 0 ? 1 : -1); }
  g = null; glow([]); SLOTFX.preview(null); mark();
}

// ---------------------------------------------------------------------
//  The amount buttons, and the chosen slot
// ---------------------------------------------------------------------
function mark() {
  const root = rootNow(); if (sel && !peek(sel.k)) sel = null; for (const q of root.querySelectorAll('.pick')) q.classList.remove('pick'); if (sel) { const q = elOf(sel.k); if (q) q.classList.add('pick'); }
  const s = sel && peek(sel.k), how = sel && sel.how || amt; for (const b of bars) { for (const q of b.querySelectorAll('button')) q.setAttribute('aria-pressed', q.dataset.amt === how); b.querySelector('span').textContent = s ? (how === 'one' ? 'Tap slots to add 1' : `${ITEM[s.id].n}: tap a slot`) : 'Drag, or tap an item'; } SLOTFX.sync();
}
function bar(parent) {
  const b = document.createElement('div'); b.className = 'tbar'; b.innerHTML = Object.entries(NAMES).map(([k, n]) => `<button type="button" data-amt="${k}" aria-label="Move ${n.toLowerCase()}">${n}</button>`).join('') + '<span></span>';
  b.addEventListener('click', e => { e.stopPropagation(); const q = e.target.closest('button'); if (!q) return; amt = q.dataset.amt; if (sel) sel.how = null; sfx('press'); mark(); }); parent.append(b); bars.push(b);
}
function reset() { SLOTFX.uncharge(); if (g) { clearTimeout(g.timer); if (g.mode === 'peek' && GAME3D) GUI3.peek(null); } g = null; sel = null; last = { k: '', t: 0 }; }
if (GAME3D) bar($('inv3')); bar($('tbar2'));
for (const r of [$('inv3'), elInv]) { r.addEventListener('touchstart', down, { passive: false }); r.addEventListener('touchmove', e => { if (g && (g.mode === 'drag' || g.mode === 'spread')) e.preventDefault(); }, { passive: false }); }
return { reset, mark, buzz, get chosen() { return sel && sel.k; }, get amount() { return amt; } };
})();
