"use strict";
// =====================================================================
//  Looking around with the mouse in 3D worlds, without false jumps.
//
//  While the mouse is captured, browsers keep putting the hidden cursor
//  back into the middle of the window. Now and then, mostly with fast
//  gaming mice on Windows, that correction leaks out as if the mouse had
//  moved: one big step, often against the way you are turning, and the
//  view snaps away. Raw input (see lock() in js/engine3d.js) avoids it at
//  the root. This is the second line: every report of the mouse is
//  compared with the ones around it, and a step that no hand could have
//  made between them is left out.
// =====================================================================
const MOUSE3 = (() => {
// steps up to LOOSE (plus EACH for every ms since the last report) always count, longer ones may be TIMES as fast as their neighbours
const LOOSE = 26, EACH = 6, TIMES = 3, WAIT = 60;
class Steady {
  constructor() { this.ignored = 0; this.worst = 0; this.reset(); }
  reset() { this.x = this.y = this.rate = 0; this.t = -1e9; this.held = null; }
  // could a step (x, y) taking dt belong to a hand that moves along (u, v) with this speed?
  fits(x, y, dt, u, v, rate) { const l = Math.hypot(x, y); const free = LOOSE + EACH * dt; return l <= free || (x * u + y * v > .5 * l * Math.hypot(u, v) && l <= TIMES * rate * dt + free); }
  keep(x, y, dt) { const r = Math.hypot(x, y) / dt; this.rate = r > this.rate ? r : this.rate + (r - this.rate) * .5; this.x = this.x * .5 + x; this.y = this.y * .5 + y; }
  // takes one report, gives back how far to turn. A step that does not fit what came before waits for the next report:
  // a real quick turn goes on in the same direction, a false step stands alone.
  push(x, y, t) {
    let ox = 0, oy = 0; const l = Math.hypot(x, y); if (!l) return [0, 0]; if (t - this.t > 250) this.x = this.y = this.rate = 0; const dt = Math.min(12, Math.max(1, t - this.t)), h = this.held; this.t = t; this.held = null;
    if (h) { if (t - h.t <= WAIT && this.fits(h.x, h.y, h.dt, x, y, l / dt)) { ox = h.x; oy = h.y; this.keep(h.x, h.y, h.dt); } else { this.ignored++; this.worst = Math.max(this.worst, Math.round(Math.hypot(h.x, h.y))); } }
    if (this.fits(x, y, dt, this.x, this.y, this.rate)) { this.keep(x, y, dt); ox += x; oy += y; } else this.held = { x, y, dt, t }; return [ox, oy];
  }
}
// Between two pictures a fast mouse reports many times. Chromium hands all of these reports over, which shows a false step
// much better than their sum does.
const CHROMIUM = /Chrom(e|ium)\//.test(navigator.userAgent), EVENT = CHROMIUM && 'onpointermove' in window ? 'pointermove' : 'mousemove';
const steady = new Steady();
function read(e) {
  const l = CHROMIUM && e.getCoalescedEvents ? e.getCoalescedEvents() : []; let x = 0, y = 0, some = false; for (const q of l) { if (q.movementX || q.movementY) some = true; const [u, v] = steady.push(q.movementX || 0, q.movementY || 0, q.timeStamp); x += u; y += v; }
  return some ? [x, y] : [e.movementX || 0, e.movementY || 0];   // Only a sum? Then a quick turn cannot be told from a false step, and guessing does more harm than good.
}
return { Steady, EVENT, read, reset: () => steady.reset(), raw: false, get ignored() { return steady.ignored; }, get worst() { return steady.worst; } };
})();
