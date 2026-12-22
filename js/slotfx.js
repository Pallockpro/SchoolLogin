"use strict";
// =====================================================================
//  Movement in the inventory, for 3D and 2D worlds, mouse and touch:
//  items land in slots, fly between them, show where they will go while
//  you spread them, and swing a little while you carry them.
//  It only watches the slots, so it cannot change what is in them.
// =====================================================================
const SLOTFX = (() => {
const calm = window.matchMedia && matchMedia('(prefers-reduced-motion:reduce)'), LAND = 300, FLY = 190, GAP = 34;
const rootNow = () => G && G.is3D ? $('inv3') : elInv, slotEl = k => rootNow().querySelector(k === 'res' ? '[data-res]' : `[data-k="${k}"]`), middle = el => { const b = el.getBoundingClientRect(); return [b.left + b.width / 2, b.top + b.height / 2, b.width]; };
let was = null, view = '', from = null; const act = new Map();   // slot → { t: when it lands, late: hide it until then }

// Compare the slots with the last time. Whatever got more is new there and lands, one after the other.
function sync() {
  if (!invOpen) return; const root = rootNow(), now = performance.now(), seen = new Map(), els = new Map(); for (const el of root.querySelectorAll('[data-k]')) { const k = el.dataset.k; if (k[0] === 'g' || k === 'bin') continue; let s = null; try { s = slotRef(k).get(); } catch (e) { continue; } els.set(k, el); seen.set(k, s ? [s.id, s.n] : null); }
  const v = [...seen.keys()].join(); if (was && v === view && !calm.matches) { const got = []; for (const [k, s] of seen) { const o = was.get(k); if (s && (!o || o[0] !== s[0] || o[1] < s[1])) got.push(k); } const src = from; from = null; got.forEach((k, i) => { const s = seen.get(k), o = was.get(k), start = src && src.keys !== k ? src : null; act.set(k, { t: now + i * GAP + (start ? FLY : 0), late: !!start && (!o || o[0] !== s[0]) }); if (start && els.get(k)) fly(s[0], start.at || (slotEl(start.keys) ? middle(slotEl(start.keys)) : null), k, i * GAP); }); }
  was = seen; view = v; for (const [k, a] of act) { if (now > a.t + LAND) { act.delete(k); continue; } const el = els.get(k), img = el && el.querySelector('img:not(.gh):not(.ph)'); if (!img) continue; const d = `${Math.round(a.t - now)}ms`; img.style.animation = `slotLand ${LAND}ms cubic-bezier(.3,.7,.3,1) ${d} ${a.late ? 'both' : 'forwards'}`; const n = el.querySelector('b,.n'); if (n) n.style.animation = `slotCount ${LAND}ms ease-out ${d} ${a.late ? 'both' : 'forwards'}`; }
}
// a picture of the item travels to a slot
function fly(id, at, k, wait = 0) {
  const el = slotEl(k); if (!at || !el || calm.matches) return; const [x, y, w] = middle(el), i = document.createElement('img'), size = Math.round(w * .86); i.src = iconURL(id); i.alt = ''; i.className = 'flying'; i.style.width = i.style.height = size + 'px'; document.body.append(i);
  const dx = x - at[0], dy = y - at[1], far = Math.hypot(dx, dy), up = Math.min(26, far * .16), p = (t, s) => `translate(${at[0] + dx * t - size / 2}px,${at[1] + dy * t - up * 4 * t * (1 - t) - size / 2}px) scale(${s})`;
  i.animate([{ transform: p(0, 1.12) }, { transform: p(.3, 1.2) }, { transform: p(.65, 1.12) }, { transform: p(1, 1) }], { duration: FLY, delay: wait, easing: 'cubic-bezier(.45,.05,.4,1)', fill: 'both' }).onfinish = () => i.remove(); setTimeout(() => i.remove(), FLY + wait + 200);
}
// the next change comes from this slot (or this place on the screen), so let it fly from there
const source = (k, at) => { from = { keys: k || '', at }; setTimeout(() => { from = null; }, 60); };
// something could not be put down: it goes back to where it was
function goBack(id, at, k) { if (calm.matches) return; const el = slotEl(k); if (!el) return; fly(id, at, k); act.set(k, { t: performance.now() + FLY, late: true }); }

// ---- spreading: every slot under the finger shows what it will get
let ghosts = new Map();
function preview(plan, id) { // plan: Map of slot → how many would arrive
  for (const [k, g] of ghosts) if (!plan || !plan.has(k) || !g.isConnected) { g.remove(); ghosts.delete(k); } if (!plan) return;
  for (const [k, n] of plan) { const el = slotEl(k); if (!el) continue; const s = slotRef(k).get(); let g = ghosts.get(k); if (!g) { g = document.createElement('div'); g.className = 'pre'; g.innerHTML = '<img alt=""><b></b>'; g.firstChild.src = iconURL(id); el.append(g); ghosts.set(k, g); } const b = g.lastChild, t = String((s ? s.n : 0) + n); if (b.textContent !== t) { b.textContent = t; b.classList.remove('tick'); void b.offsetWidth; b.classList.add('tick'); } }
}
// how a stack is shared out over some slots; the same rule as when you let go
function shares(keys, total, each) { const m = new Map(); let left = total; for (const k of keys) { const s = slotRef(k).get(), n = Math.min(each, left, s ? maxStack(s.id) - s.n : 99); if (n <= 0) continue; m.set(k, n); left -= n; } return { plan: m, left }; }

// ---- holding: a ring fills around the slot, then half of the stack comes along
let ringEl = null;
function charge(k, ms) { uncharge(); const el = k && slotEl(k); if (!el) return; const [x, y, w] = middle(el), r = ringEl = document.createElement('div'); r.className = 'charge'; r.style.cssText = `left:${x}px;top:${y}px;width:${w * 1.5}px;height:${w * 1.5}px;animation-duration:${ms}ms`; r.innerHTML = '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="17"/></svg>'; document.body.append(r); const i = el.querySelector('img'); if (i) i.style.animation = `slotSwell ${ms}ms ease-in forwards`; }
function uncharge(done) { if (!ringEl) return; const r = ringEl; ringEl = null; if (done) { r.classList.add('done'); setTimeout(() => r.remove(), 260); } else r.remove(); }

// ---- carrying: the stack trails the pointer and tilts with the speed
const c = { x: 0, y: 0, vx: 0, tilt: 0, pop: 1, id: 0, n: 0, on: false }; let last = 0;
function carry(now) {
  const dt = Math.min(.04, (now - last) / 1000 || .016); last = now; if (!cursorSlot || !invOpen) { c.on = false; elHeld.style.transform = ''; return; } const mx = parseFloat(elHeld.style.left) || mouse.x, my = parseFloat(elHeld.style.top) || mouse.y;
  if (c.id !== cursorSlot.id || c.n !== cursorSlot.n) { c.pop = c.id === cursorSlot.id ? Math.min(c.pop, .55) : 0; c.id = cursorSlot.id; c.n = cursorSlot.n; } const k = 1 - Math.exp(-dt * 26), x = c.x; c.x += (mx - c.x) * k; c.y += (my - c.y) * k; c.vx += ((c.x - x) / dt - c.vx) * Math.min(1, dt * 14); c.tilt += (clamp(c.vx * .022, -24, 24) - c.tilt) * Math.min(1, dt * 13); c.pop = Math.min(1, c.pop + dt * 4.6);
  const p = c.pop, s = 1 + Math.sin(p * Math.PI) * .32 * (1 - p * .4) + (TOUCH ? .22 : .06) + Math.sin(now * .0042) * .018; elHeld.style.transform = calm.matches ? '' : `translate(-50%,-50%) translate(${(c.x - mx).toFixed(1)}px,${(c.y - my).toFixed(1)}px) rotate(${c.tilt.toFixed(1)}deg) scale(${s.toFixed(3)})`; requestAnimationFrame(carry);
}
function hold() { if (!cursorSlot || c.on) return; c.on = true; c.x = parseFloat(elHeld.style.left) || mouse.x; c.y = parseFloat(elHeld.style.top) || mouse.y; c.vx = c.tilt = 0; c.pop = 0; c.id = cursorSlot.id; c.n = cursorSlot.n; last = performance.now(); requestAnimationFrame(carry); }
function reset() { was = null; from = null; act.clear(); preview(null); uncharge(); }
return { sync() { sync(); hold(); }, source, goBack, preview, shares, charge, uncharge, reset };
})();
