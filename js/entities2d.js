"use strict";
// =====================================================================
//  Entities: physics, mobs, drops, projectiles, particles, crystals, dragon
// =====================================================================
const GRAV = 30;
let G = null;            // current game state
let HURT = false;        // tint flag while drawing an entity
const tc = h => HURT ? mixHex(h, '#ff3030', .55) : h;

function moveX(e, w, dx) {
  if (!dx) return false; e.x += dx;
  const y0 = Math.floor(e.y + 1e-4), y1 = Math.floor(e.y + e.h - 1e-4);
  if (dx > 0) { const tx = Math.floor(e.x + e.w - 1e-4); for (let ty = y0; ty <= y1; ty++) if (w.solid(tx, ty)) { e.x = tx - e.w; return true; } }
  else { const tx = Math.floor(e.x + 1e-4); for (let ty = y0; ty <= y1; ty++) if (w.solid(tx, ty)) { e.x = tx + 1; return true; } }
  return false;
}
function moveY(e, w, dy) {
  if (!dy) return 0; e.y += dy;
  const x0 = Math.floor(e.x + 1e-4), x1 = Math.floor(e.x + e.w - 1e-4);
  if (dy > 0) { const ty = Math.floor(e.y + e.h - 1e-4); for (let tx = x0; tx <= x1; tx++) if (w.solid(tx, ty)) { e.y = ty - e.h; return 1; } }
  else { const ty = Math.floor(e.y + 1e-4); for (let tx = x0; tx <= x1; tx++) if (w.solid(tx, ty)) { e.y = ty + 1; return -1; } }
  return 0;
}
function overlapsSolid(w, x, y, ww, hh) {
  const x0 = Math.floor(x + 1e-4), x1 = Math.floor(x + ww - 1e-4), y0 = Math.floor(y + 1e-4), y1 = Math.floor(y + hh - 1e-4);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (w.solid(tx, ty)) return true;
  return false;
}
function touching(e, w, pred) {
  const x0 = Math.floor(e.x + .05), x1 = Math.floor(e.x + e.w - .05), y0 = Math.floor(e.y + .05), y1 = Math.floor(e.y + e.h - .05);
  for (let ty = y0; ty <= y1; ty++) for (let tx = x0; tx <= x1; tx++) if (pred(w.get(tx, ty))) return true;
  return false;
}
function physics(e, w, dt) {
  e.hitWall = false; const wasGround = e.onGround; e.onGround = false;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(e.vx), Math.abs(e.vy)) * dt / .4));
  for (let s = 0; s < steps; s++) {
    if (moveX(e, w, e.vx * dt / steps)) { e.hitWall = true; e.wallDir = Math.sign(e.vx); e.vx = 0; }
    const r = moveY(e, w, e.vy * dt / steps);
    if (r === 1) { e.onGround = true; e.vy = 0; } else if (r === -1) e.vy = 0;
  }
  if (!e.onGround && wasGround && e.vy >= 0) {
    // check standing on something (no motion case)
    if (overlapsSolid(w, e.x, e.y + .02, e.w, e.h)) e.onGround = true;
  }
}

class Ent {
  constructor(x, y, w, h) { this.x = x; this.y = y; this.w = w; this.h = h; this.vx = 0; this.vy = 0; this.onGround = false; this.dead = false; this.hurtT = 0; this.face = 1; this.anim = 0; this.inWater = false; }
  get cx() { return this.x + this.w / 2; }
  get cy() { return this.y + this.h / 2; }
}

// ---------------------------------------------------------------------
//  Particles
// ---------------------------------------------------------------------
function particle(x, y, vx, vy, life, size, color, opt = {}) {
  if (G.parts.length > 900) return;
  G.parts.push({ x, y, vx, vy, life, max: life, size, color, grav: opt.grav === undefined ? 22 : opt.grav, glow: !!opt.glow, round: !!opt.round, drag: opt.drag || 0, shrink: opt.shrink !== false });
}
function burst(x, y, n, color, spd = 4, life = .6, size = .12, opt = {}) {
  if (G.is3D) return;
  for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = spd * (.3 + Math.random() * .7); particle(x, y, Math.cos(a) * s, Math.sin(a) * s - (opt.up || 0), life * (.6 + Math.random() * .6), size * (.6 + Math.random() * .8), Array.isArray(color) ? color[i % color.length] : color, opt); }
}
function blockColor(id) { const b = BLOCK[id]; if (id === T.GRASS) return '#67bf45'; if (id === T.LEAVES) return '#4c9c39'; if (id === T.SLEAVES) return '#2f6b4c'; if (b.ore && Math.random() < .4) return b.ore; if (id === T.TORCH) return '#ffb040'; if (id === T.WHEAT) return '#e3c04f'; if (id === T.TALLGRASS) return '#5aa83f'; if (id === T.FLOWER_R) return '#e5383b'; if (id === T.FLOWER_Y) return '#ffd43b'; return b.c && b.c[0] === '#' ? b.c : '#999999'; }
function breakParticles(x, y, id, n = 10) { const c = blockColor(id); for (let i = 0; i < n; i++) particle(x + .2 + Math.random() * .6, y + .2 + Math.random() * .6, (Math.random() - .5) * 6, -Math.random() * 6, .5 + Math.random() * .4, .09 + Math.random() * .08, i % 3 ? c : shade(c, -.25)); }
function updateParticles(dt) {
  const ps = G.parts;
  for (let i = ps.length - 1; i >= 0; i--) {
    const p = ps[i]; p.life -= dt; if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
    p.vy += p.grav * dt; if (p.drag) { p.vx *= 1 - p.drag * dt; p.vy *= 1 - p.drag * dt; }
    p.x += p.vx * dt; p.y += p.vy * dt;
    if (p.grav > 0 && G.world.solid(Math.floor(p.x), Math.floor(p.y))) { p.y -= p.vy * dt; p.vy *= -.3; p.vx *= .6; }
  }
}
function drawParticles(c, glow) {
  for (const p of G.parts) {
    if (p.glow !== glow) continue;
    const t = p.life / p.max, s = p.shrink ? p.size * (.4 + .6 * t) : p.size;
    c.globalAlpha = glow ? Math.min(1, t * 1.5) : Math.min(1, t * 3);
    c.fillStyle = p.color;
    if (p.round || glow) { c.beginPath(); c.arc(p.x, p.y, s, 0, TAU); c.fill(); }
    else c.fillRect(p.x - s / 2, p.y - s / 2, s, s);
  }
  c.globalAlpha = 1;
}

// ---------------------------------------------------------------------
//  Item drops
// ---------------------------------------------------------------------
class Drop extends Ent {
  constructor(x, y, slot, vx = 0, vy = -3) { super(x - .22, y - .22, .44, .44); this.slot = slot; this.vx = vx; this.vy = vy; this.age = 0; this.delay = .45; this.bob = Math.random() * TAU; }
  update(dt) {
    this.age += dt; this.delay -= dt; this.bob += dt * 3;
    const p = G.player, dx = p.cx - this.cx, dy = (p.y + p.h * .6) - this.cy, d = Math.hypot(dx, dy);
    if (this.delay <= 0 && p.alive && d < 2.6) {
      if (d < 1.0) { if (pickupDrop(this)) return; }
      else if (canFit(p, this.slot.id)) { this.vx += dx / d * 40 * dt; this.vy += dy / d * 40 * dt - GRAV * dt; }
    }
    if (touching(this, G.world, id => id === T.WATER)) { this.vy -= 34 * dt; this.vy *= .9; }
    this.vy += GRAV * dt; this.vy = Math.min(this.vy, 20);
    physics(this, G.world, dt);
    if (this.onGround) this.vx *= Math.pow(.02, dt);
    if (this.age > 300 || this.y > G.world.h + 20) this.dead = true;
  }
  draw(c) {
    const s = .5, yy = this.y + Math.sin(this.bob) * .06 - .06;
    c.fillStyle = 'rgba(0,0,0,.18)'; c.beginPath(); c.ellipse(this.cx, this.y + this.h, .2, .06, 0, 0, TAU); c.fill();
    c.drawImage(getIcon(this.slot.id), this.cx - s / 2, yy - .03, s, s);
    if (this.slot.n > 1) c.drawImage(getIcon(this.slot.id), this.cx - s / 2 + .08, yy - .1, s, s);
  }
}
function canFit(p, id) { const ms = maxStack(id); for (const s of p.inv) if (!s || (s.id === id && s.n < ms && !ITEM[id].dur)) return true; return false; }
function spawnDrop(x, y, id, n, vx, vy) {
  if (n <= 0 || !ITEM[id]) return;
  if (G.is3D) { GAME3D.throwItem(newSlot(id, n)); return; }
  for (const d of G.drops) { if (!d.dead && d.slot.id === id && !ITEM[id].dur && Math.abs(d.cx - x) < .8 && Math.abs(d.cy - y) < .8 && d.slot.n + n <= maxStack(id)) { d.slot.n += n; return; } }
  G.drops.push(new Drop(x, y, newSlot(id, n), vx === undefined ? (Math.random() - .5) * 3 : vx, vy === undefined ? -3 - Math.random() * 2 : vy));
}

// ---------------------------------------------------------------------
//  Mobs
// ---------------------------------------------------------------------
const MOB = {
  zombie: { w: .7, h: 1.8, hp: 20, speed: 2.5, dmg: 3, hostile: true, name: 'a Zombie', drops: [[I.FLESH, 0, 2]] },
  skeleton: { w: .62, h: 1.8, hp: 20, speed: 2.4, dmg: 2, hostile: true, name: 'a Skeleton', drops: [[I.ARROW, 1, 4], [I.FLINT, 0, 1]] },
  spider: { w: 1.3, h: .8, hp: 16, speed: 4.1, dmg: 2, hostile: true, name: 'a Spider', drops: [[I.STRING, 1, 2]] },
  creeper: { w: .7, h: 1.6, hp: 20, speed: 2.4, dmg: 0, hostile: true, name: 'a Creeper', drops: [[I.COAL, 0, 2]] },
  pig: { w: .9, h: .85, hp: 10, speed: 1.6, drops: [[I.RAW, 1, 2]] },
  cow: { w: 1.1, h: 1.25, hp: 10, speed: 1.5, drops: [[I.RAW, 1, 3]] },
  sheep: { w: 1, h: 1.05, hp: 8, speed: 1.5, drops: [[I.RAW, 1, 2], [T.WOOL, 1, 1]] },
  villager: { w: .7, h: 1.85, hp: 20, speed: 1.2, drops: [], name: 'a Villager' },
};
const TALK = [
  v => `Welcome to ${v.name}, traveler!`,
  () => 'The village elders keep Ender Eyes in their chests.',
  () => 'Three Ender Eyes will wake the Ancient Portal.',
  v => { const p = G.world.portal; if (!p) return 'Our elders speak of a portal far away...'; const pv = G.world.villages[p.vi]; if (pv === v) return 'The Ancient Portal stands right here in our village!'; return `The Ancient Portal stands in ${pv.name}, ${Math.round(Math.abs(p.cx - v.cx))}m to the ${p.cx < v.cx ? 'west' : 'east'}.`; },
  () => 'Zombies and creepers roam when the sun goes down.',
  () => 'A diamond and two gold ingots can be forged into an Ender Eye.',
  () => 'Beyond the portal waits the Void Dragon. Break its crystals first!',
  () => 'A bow is your best friend against things that fly.',
  () => 'Torches keep the monsters away. Well, mostly.',
];
class Mob extends Ent {
  constructor(type, x, y) {
    const d = MOB[type]; super(x - d.w / 2, y, d.w, d.h);
    this.type = type; this.d = d; this.hp = this.maxHp = d.hp; this.aiT = Math.random() * 2; this.dir = 0; this.atkCD = 0;
    this.fuse = 0; this.showHp = 0; this.talk = null; this.talkT = 0; this.flee = 0; this.shootT = 1 + Math.random(); this.home = null; this.burnT = 0; this.stuckT = 0;
    this.face = Math.random() < .5 ? -1 : 1;
  }
  hurt(dmg, srcX, kb = 6) {
    if (this.dead) return;
    this.hp -= dmg; this.hurtT = .28; this.showHp = 3;
    const dir = Math.sign(this.cx - srcX) || 1;
    this.vx = dir * kb; this.vy = -5;
    burst(this.cx, this.cy, 5, '#ff4d4d', 3, .35, .08);
    if (!this.d.hostile) this.flee = 4;
    if (this.type === 'creeper') this.fuse = Math.max(0, this.fuse - .3);
    sfx(this.d.hostile ? 'hit' : 'hitSoft');
    if (this.hp <= 0) this.die();
  }
  die() {
    this.dead = true; G.stats.kills++;
    for (const [id, a, b] of this.d.drops) { const n = a + (Math.random() * (b - a + 1) | 0); if (n > 0) spawnDrop(this.cx, this.cy, id, n); }
    burst(this.cx, this.cy, 16, ['#ffffff', '#d6d6d6', '#b0b0b0'], 3, .8, .16, { grav: -2, round: true, drag: 2 });
    sfx('pop');
  }
  update(dt) {
    const w = G.world, p = G.player;
    this.hurtT -= dt; this.atkCD -= dt; this.showHp -= dt; this.talkT -= dt; this.flee -= dt; this.aiT -= dt;
    const dx = p.cx - this.cx, dy = (p.y + p.h / 2) - (this.y + this.h / 2), dist = Math.hypot(dx, dy);
    this.inWater = touching(this, w, id => id === T.WATER);
    let want = 0, sp = this.d.speed, jump = false;
    if (this.d.hostile && p.alive && dist < 20) {
      const t = this.type;
      if (t === 'skeleton') {
        const los = dist < 16 && lineOfSight(w, this.cx, this.y + .4, p.cx, p.y + .6);
        if (los) {
          want = dist < 5.5 ? -Math.sign(dx) : dist > 10 ? Math.sign(dx) : 0;
          this.face = Math.sign(dx) || 1;
          this.shootT -= dt;
          if (this.shootT <= 0) { this.shootT = 1.9 + Math.random() * .8; shootArrow(this.cx, this.y + .55, p.cx, p.y + .7, 13, 'mob', 3, .1); sfx('bow'); }
        } else want = Math.sign(dx);
      } else if (t === 'creeper') {
        want = dist > 1.6 ? Math.sign(dx) : 0;
        const seen = dist < 4 && lineOfSight(w, this.cx, this.y + .4, p.cx, p.y + .5);   // no exploding through walls
        if (dist < 2.6 && seen) { if (this.fuse === 0) sfx('fuse'); this.fuse += dt; want = 0; }
        else if (this.fuse > 0) { this.fuse = Math.max(0, this.fuse - dt * 1.5); }
        if (this.fuse >= 1.5) { this.dead = true; explode(this.cx, this.cy, 3.2, 15, 'a Creeper'); return; }
      } else {
        want = Math.abs(dx) > .3 ? Math.sign(dx) : 0;
        if (t === 'spider' && dist < 3.5 && this.onGround && Math.random() < dt * 1.2) { this.vy = -7.5; this.vx = Math.sign(dx) * 6.5; }
      }
      if (dy < -1.2 && Math.abs(dx) < 3 && this.onGround) jump = true;
      // melee
      if (t !== 'skeleton' && t !== 'creeper' && this.atkCD <= 0) {
        const ox = Math.max(0, Math.abs(dx) - (this.w + p.w) / 2), oy = Math.max(0, Math.abs(dy) - (this.h + p.h) / 2);
        if (ox < .18 && oy < .1) { this.atkCD = 1; damagePlayer(this.d.dmg, this.d.name, this.cx); }
      }
    } else if (this.flee > 0) { want = -Math.sign(dx) || 1; sp *= 2.1; }
    else {
      if (this.aiT <= 0) { this.aiT = 2 + Math.random() * 4; this.dir = Math.random() < .4 ? 0 : (Math.random() < .5 ? -1 : 1); if (this.type === 'villager' && Math.random() < .3 && G.isNight) this.dir = 0; }
      want = this.dir;
      if (this.type === 'villager' && this.home) { if (this.x < this.home.x0 + 2) this.dir = want = 1; if (this.x > this.home.x1 - 3) this.dir = want = -1; }
    }
    if (want) this.face = want;
    const target = want * sp * (this.inWater ? .6 : 1);
    const acc = this.onGround ? 24 : 9;
    if (this.hurtT <= 0) this.vx += clamp(target - this.vx, -acc * dt, acc * dt);
    if (this.hitWall && want) {
      if (this.type === 'spider') this.vy = -4.6;
      else if (this.onGround) jump = true;
      this.stuckT += dt; if (this.stuckT > 2 && !this.d.hostile) { this.dir = -this.dir; this.stuckT = 0; }
    } else this.stuckT = 0;
    if (jump && this.onGround) this.vy = -9.4;
    if (this.inWater) { this.vy -= 42 * dt; this.vy = Math.max(this.vy, -3.5); this.vy *= .92; }
    this.vy += GRAV * dt; this.vy = Math.min(this.vy, 24);
    physics(this, w, dt);
    if (this.onGround && !want) this.vx *= Math.pow(.001, dt);
    this.anim += Math.abs(this.vx) * dt * 2.6;
    // sunlight burns zombies & skeletons
    if ((this.type === 'zombie' || this.type === 'skeleton') && w.kind === 'over' && G.daylight > .7 && this.y < w.skyH[clamp(Math.floor(this.cx), 0, w.w - 1)]) {
      this.burnT += dt; if (Math.random() < dt * 14) particle(this.x + Math.random() * this.w, this.y + Math.random() * this.h, 0, -2, .5, .14, Math.random() < .5 ? '#ff9d2e' : '#ffd04a', { grav: -4, glow: true });
      if (this.burnT > .5) { this.burnT = 0; this.hp -= 2; this.hurtT = .15; if (this.hp <= 0) { this.dead = true; burst(this.cx, this.cy, 12, ['#555', '#777', '#999'], 2, 1, .2, { grav: -3, round: true, drag: 1 }); } }
    }
    if (this.y > w.h + 10) this.dead = true;
    if (this.d.hostile && Math.abs(dx) > 70) this.dead = true;
  }
  say() { if (this.type !== 'villager') return; const v = this.home || G.world.villages[0]; this.talk = TALK[(Math.random() * TALK.length) | 0](v); this.talkT = 4.5; sfx('villager'); }
  draw(c) {
    HURT = this.hurtT > 0;
    c.save(); c.translate(this.cx, this.y + this.h); c.scale(this.face, 1);
    const sw = Math.sin(this.anim) * .5 * clamp(Math.abs(this.vx) / 2, 0, 1);
    DRAWMOB[this.type](c, this, sw);
    c.restore(); HURT = false;
    if (this.showHp > 0 && this.hp > 0) {
      const bw = .9, f = this.hp / this.maxHp, yy = this.y - .35;
      c.fillStyle = 'rgba(0,0,0,.55)'; rra(c, this.cx - bw / 2 - .04, yy - .04, bw + .08, .16, .07); c.fill();
      c.fillStyle = f > .5 ? '#4ade80' : f > .25 ? '#fbbf24' : '#ef4444'; rra(c, this.cx - bw / 2, yy, bw * f, .08, .04); c.fill();
    }
  }
  drawGlow(c) {
    if (this.type === 'spider') { c.fillStyle = '#ff3b3b'; const ex = this.cx + this.face * .5; c.beginPath(); c.arc(ex, this.y + .38, .06, 0, TAU); c.arc(ex - this.face * .14, this.y + .36, .05, 0, TAU); c.fill(); }
    if (this.type === 'creeper' && this.fuse > 0 && Math.sin(this.fuse * 18) > 0) { c.fillStyle = 'rgba(255,255,255,.55)'; rra(c, this.x - .05, this.y - .05, this.w + .1, this.h + .1, .15); c.fill(); }
    if (this.talkT > 0 && this.talk) drawBubble(c, this.cx, this.y - .3, this.talk, Math.min(1, this.talkT * 2));
  }
}
function drawBubble(c, x, y, text, a) {
  c.save(); c.globalAlpha = a;
  c.font = '600 0.42px Fredoka, system-ui, sans-serif';
  const words = text.split(' '), lines = []; let ln = '';
  for (const wd of words) { const t = ln ? ln + ' ' + wd : wd; if (c.measureText(t).width > 6.2 && ln) { lines.push(ln); ln = wd; } else ln = t; }
  lines.push(ln);
  const tw = Math.max(...lines.map(l => c.measureText(l).width)), lh = .52, bw = tw + .6, bh = lines.length * lh + .36;
  const bx = x - bw / 2, by = y - bh - .35;
  c.fillStyle = 'rgba(255,255,255,.96)'; rra(c, bx, by, bw, bh, .25); c.fill();
  c.beginPath(); c.moveTo(x - .2, by + bh); c.lineTo(x + .2, by + bh); c.lineTo(x, by + bh + .3); c.fill();
  c.fillStyle = '#1f2433'; c.textAlign = 'center'; c.textBaseline = 'top';
  lines.forEach((l, i) => c.fillText(l, x, by + .2 + i * lh));
  c.restore();
}
function lineOfSight(w, x0, y0, x1, y1) {
  const d = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(d * 2);
  for (let i = 1; i < n; i++) { const t = i / n; if (OPAQUE[w.get(Math.floor(lerp(x0, x1, t)), Math.floor(lerp(y0, y1, t)))]) return false; }
  return true;
}

// ---------- humanoid & mob drawing (local coords: origin at feet center, facing +x) ----------
function limb(c, x, y, w, h, ang, col) { c.save(); c.translate(x, y); c.rotate(ang); c.fillStyle = col; rra(c, -w / 2, 0, w, h, Math.min(w, h) * .35); c.fill(); c.restore(); }
function humanoid(c, o) {
  // o: skin, hair, shirt, pants, shoes, sw, armL (front arm angle), armB (back), lean, head extras
  const H = o.h || 1.8, legH = H * .34, bodyH = H * .34, headS = H * .3;
  const hipY = -legH, shY = hipY - bodyH;
  limb(c, -.02, hipY, .2, legH, -o.sw, tc(shade(o.pants, -.18)));
  limb(c, -.02, shY + .06, .16, bodyH * .95, o.armB, tc(shade(o.shirt, -.2)));
  c.fillStyle = tc(o.shirt); rra(c, -.2, shY, .4, bodyH + .04, .08); c.fill();
  if (o.armor) { c.fillStyle = tc(o.armor); rra(c, -.22, shY - .01, .44, bodyH * .85, .08); c.fill(); c.fillStyle = 'rgba(255,255,255,.35)'; c.fillRect(-.12, shY + .06, .05, bodyH * .6); }
  limb(c, .02, hipY, .2, legH, o.sw, tc(o.pants));
  if (o.shoes) { c.save(); c.translate(.02, hipY); c.rotate(o.sw); c.fillStyle = tc(o.shoes); rra(c, -.1, legH - .1, .24, .1, .04); c.fill(); c.restore(); }
  // head
  c.fillStyle = tc(o.skin); rra(c, -headS / 2, shY - headS - .02, headS, headS, .1); c.fill();
  if (o.face) o.face(c, -headS / 2, shY - headS - .02, headS);
  // front arm (with item)
  c.save(); c.translate(.02, shY + .06); c.rotate(o.armL);
  c.fillStyle = tc(o.sleeve || o.shirt); rra(c, -.08, 0, .16, bodyH * .55, .06); c.fill();
  c.fillStyle = tc(o.skin); rra(c, -.08, bodyH * .5, .16, bodyH * .45, .06); c.fill();
  if (o.hold) o.hold(c, bodyH);
  c.restore();
}
const DRAWMOB = {
  zombie(c, m, sw) {
    humanoid(c, { skin: '#6db35f', shirt: '#3a9e9a', pants: '#4b3f8f', shoes: '#3a3a44', sw, armL: -1.45 + sw * .15, armB: -1.35 - sw * .15,
      face: (c, x, y, s) => { c.fillStyle = '#1d2a1a'; c.fillRect(x + s * .62, y + s * .35, s * .16, s * .14); c.fillRect(x + s * .3, y + s * .35, s * .14, s * .14); c.fillStyle = 'rgba(0,0,0,.25)'; c.fillRect(x + s * .45, y + s * .7, s * .4, s * .08); } });
  },
  skeleton(c, m, sw) {
    const bone = tc('#e2e2e2'), dark = tc('#9c9c9c');
    limb(c, -.03, -.62, .11, .62, -sw, dark); limb(c, .03, -.62, .11, .62, sw, bone);
    c.fillStyle = bone; c.fillRect(-.05, -1.24, .1, .62);
    for (let i = 0; i < 3; i++) { c.fillStyle = i % 2 ? dark : bone; rra(c, -.17, -1.2 + i * .14, .34, .08, .04); c.fill(); }
    c.fillStyle = bone; rra(c, -.25, -1.78, .5, .5, .12); c.fill();
    c.fillStyle = '#2a2a2a'; c.fillRect(.06, -1.6, .11, .1); c.fillRect(-.14, -1.6, .11, .1); c.fillRect(-.06, -1.42, .2, .05);
    c.save(); c.translate(.02, -1.18); c.rotate(-1.4); c.fillStyle = bone; rra(c, -.05, 0, .1, .5, .05); c.fill();
    c.translate(0, .5); c.rotate(1.4); c.drawImage(getIcon(I.BOW), -.32, -.32, .64, .64); c.restore();
  },
  spider(c, m, sw) {
    const body = tc('#2e2626'), leg = tc('#1e1818');
    c.strokeStyle = leg; c.lineWidth = .07; c.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const bx = -.2 + i * .14, ph = Math.sin(m.anim * 1.6 + i * 1.3) * .14;
      for (const side of [-1, 1]) { c.beginPath(); c.moveTo(bx, -.48); c.lineTo(bx + side * (.35 + i * .02) + ph, -.68); c.lineTo(bx + side * (.55 + i * .06) + ph * 1.4, 0); c.stroke(); }
    }
    c.lineCap = 'butt';
    c.fillStyle = body; c.beginPath(); c.ellipse(-.25, -.48, .42, .3, 0, 0, TAU); c.fill();
    c.fillStyle = tc('#3d3232'); c.beginPath(); c.ellipse(.3, -.44, .25, .22, 0, 0, TAU); c.fill();
    c.fillStyle = 'rgba(255,255,255,.08)'; c.beginPath(); c.ellipse(-.3, -.6, .25, .08, 0, 0, TAU); c.fill();
  },
  creeper(c, m, sw) {
    const s = 1 + m.fuse * .12 + (m.fuse > 0 ? Math.sin(m.fuse * 30) * .02 : 0);
    c.scale(s, s);
    const g = tc('#55b04f'), gd = tc('#3f8c3a');
    for (const [x, ph] of [[-.2, 0], [.08, Math.PI]]) { c.fillStyle = gd; rra(c, x, -.28 + Math.abs(Math.sin(m.anim + ph)) * -.05, .16, .28, .04); c.fill(); }
    c.fillStyle = g; rra(c, -.22, -1.12, .44, .9, .08); c.fill();
    c.fillStyle = gd; for (let i = 0; i < 5; i++) c.fillRect(-.18 + hash2(i, 1, 3) * .3, -1.05 + hash2(i, 2, 3) * .75, .08, .08);
    c.fillStyle = g; rra(c, -.29, -1.62, .58, .54, .1); c.fill();
    c.fillStyle = '#1a2a17';
    c.fillRect(.02, -1.5, .14, .13); c.fillRect(-.2, -1.5, .14, .13); c.fillRect(-.06, -1.37, .14, .1); c.fillRect(-.12, -1.3, .26, .08); c.fillRect(-.12, -1.24, .07, .07); c.fillRect(.07, -1.24, .07, .07);
  },
  pig(c, m, sw) {
    const pk = tc('#f2a5b0'), pd = tc('#d98493');
    for (const [x, ph] of [[-.38, 0], [-.18, 1], [.12, 2], [.28, 3]]) { c.fillStyle = pd; rra(c, x, -.3, .12, .3 + Math.sin(m.anim + ph) * .02, .04); c.fill(); }
    c.fillStyle = pk; rra(c, -.45, -.78, .82, .52, .16); c.fill();
    c.fillStyle = pk; rra(c, .2, -.92, .38, .42, .12); c.fill();
    c.fillStyle = tc('#ffc3cc'); rra(c, .5, -.74, .14, .18, .05); c.fill();
    c.fillStyle = '#7a3d48'; c.fillRect(.58, -.7, .03, .04); c.fillRect(.58, -.63, .03, .04);
    c.fillStyle = '#222'; c.fillRect(.4, -.84, .06, .07);
  },
  cow(c, m, sw) {
    const wh = tc('#f1ede6'), br = tc('#6b4a33');
    for (const [x, ph] of [[-.48, 0], [-.3, 1], [.18, 2], [.34, 3]]) { c.fillStyle = br; rra(c, x, -.45, .13, .45, .04); c.fill(); }
    c.fillStyle = wh; rra(c, -.56, -1.05, 1.02, .66, .16); c.fill();
    c.fillStyle = br; rra(c, -.4, -1.05, .32, .28, .1); c.fill(); rra(c, .0, -.72, .26, .25, .08); c.fill();
    c.fillStyle = br; rra(c, .3, -1.22, .42, .46, .12); c.fill();
    c.fillStyle = tc('#e8dcc8'); c.fillRect(.32, -1.3, .07, .1); c.fillRect(.62, -1.3, .07, .1);
    c.fillStyle = tc('#e7b9a8'); rra(c, .56, -.98, .2, .2, .06); c.fill();
    c.fillStyle = '#111'; c.fillRect(.52, -1.1, .06, .07);
  },
  sheep(c, m, sw) {
    for (const [x, ph] of [[-.36, 0], [-.18, 1], [.12, 2], [.26, 3]]) { c.fillStyle = tc('#5e5e5e'); rra(c, x, -.36, .11, .36, .04); c.fill(); }
    c.fillStyle = tc('#f4f4f4'); for (const [x, y, r] of [[-.3, -.66, .28], [0, -.74, .32], [.22, -.64, .26], [-.1, -.55, .28]]) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }
    c.fillStyle = tc('#6d6d6d'); rra(c, .3, -.96, .3, .36, .1); c.fill();
    c.fillStyle = tc('#f4f4f4'); c.beginPath(); c.arc(.42, -.96, .14, 0, TAU); c.fill();
    c.fillStyle = '#111'; c.fillRect(.48, -.84, .05, .06);
  },
  villager(c, m, sw) {
    const robe = tc('#7a5230'), robeD = tc('#5c3c22'), skin = tc('#e2a877');
    limb(c, -.02, -.5, .18, .5, -sw * .6, tc('#3e2a18')); limb(c, .02, -.5, .18, .5, sw * .6, tc('#4a3220'));
    c.fillStyle = robe; rra(c, -.24, -1.28, .48, 1.06, .1); c.fill();
    c.fillStyle = robeD; rra(c, -.26, -1.1, .52, .2, .08); c.fill();
    c.fillStyle = skin; rra(c, -.24, -1.8, .48, .54, .12); c.fill();
    c.fillStyle = tc('#c98a5a'); rra(c, .16, -1.55, .14, .22, .06); c.fill();
    c.fillStyle = '#3a2a1a'; c.fillRect(-.06, -1.68, .26, .05);
    c.fillStyle = '#2b6b3a'; c.fillRect(.06, -1.62, .07, .07);
  },
};

// ---------------------------------------------------------------------
//  Projectiles & explosions
// ---------------------------------------------------------------------
function shootArrow(x, y, tx, ty, speed, owner, dmg, spread = 0) {
  const dx = tx - x, dy = ty - y, d = Math.abs(dx) || .01, t = d / speed, g = 16;
  let vx = Math.sign(dx) * speed, vy = (dy - .5 * g * t * t) / t;
  vy += (Math.random() - .5) * spread * speed; vy = clamp(vy, -speed * 1.3, speed * 1.3);
  G.proj.push({ k: 'arrow', x, y, vx, vy, owner, dmg, life: 8, stuck: false, g });
}
function fireArrow(x, y, ang, speed, dmg) { G.proj.push({ k: 'arrow', x, y, vx: Math.cos(ang) * speed, vy: Math.sin(ang) * speed, owner: 'player', dmg, life: 8, stuck: false, g: 16 }); }
function updateProjectiles(dt) {
  const w = G.world, p = G.player;
  for (const a of G.proj) {
    a.life -= dt; if (a.life <= 0) { a.dead = true; continue; }
    if (a.k === 'arrow') {
      if (a.stuck) continue;
      a.vy += a.g * dt;
      const steps = 3;
      for (let s = 0; s < steps && !a.stuck && !a.dead; s++) {
        a.x += a.vx * dt / steps; a.y += a.vy * dt / steps;
        const tipx = a.x + Math.sign(a.vx) * .1;
        if (w.solid(Math.floor(tipx), Math.floor(a.y))) { a.stuck = true; a.life = 4; sfx('thunk'); break; }
        if (a.owner === 'mob') {
          if (p.alive && a.x > p.x && a.x < p.x + p.w && a.y > p.y && a.y < p.y + p.h) { damagePlayer(a.dmg, 'a Skeleton', a.x - a.vx); a.dead = true; }
        } else {
          for (const m of G.mobs) if (!m.dead && m.type !== 'villager' && a.x > m.x && a.x < m.x + m.w && a.y > m.y && a.y < m.y + m.h) { m.hurt(a.dmg, a.x - a.vx, 4); a.dead = true; break; }
          if (!a.dead && G.crystals) for (const cr of G.crystals) if (cr.alive && Math.hypot(cr.x - a.x, cr.y - a.y) < .8) { breakCrystal(cr); a.dead = true; break; }
          if (!a.dead && G.dragon && !G.dragon.dead && G.dragon.hitTest(a.x, a.y, .2)) { G.dragon.hurt(a.dmg, 'arrow'); a.dead = true; }
        }
      }
      if (a.y > w.h + 20) a.dead = true;
    } else if (a.k === 'fireball') {
      a.x += a.vx * dt; a.y += a.vy * dt; a.t = (a.t || 0) + dt;
      if (Math.random() < .7) particle(a.x, a.y, (Math.random() - .5), (Math.random() - .5), .5, .22, Math.random() < .5 ? '#c026d3' : '#7c3aed', { grav: 0, glow: true });
      const hitP = p.alive && Math.hypot(p.cx - a.x, p.cy - a.y) < .9;
      if (hitP || (a.t > .3 && w.solid(Math.floor(a.x), Math.floor(a.y))) || a.y > w.h) {
        a.dead = true;
        burst(a.x, a.y, 26, ['#e879f9', '#a855f7', '#7c3aed'], 6, .7, .25, { grav: 0, glow: true, drag: 3 });
        const d = Math.hypot(p.cx - a.x, p.cy - a.y); if (d < 2.6) damagePlayer(Math.round(6 * (1 - d / 3.4)) + 1, 'the Void Dragon', a.x);
        G.clouds.push({ x: a.x, y: a.y, r: 1.6, life: 3, max: 3, tick: 0 });
        sfx('boom');
      }
    }
  }
  G.proj = G.proj.filter(a => !a.dead);
  // breath clouds
  for (const cl of G.clouds) {
    cl.life -= dt; cl.tick -= dt; if (cl.vx) { cl.x += cl.vx * dt; cl.r = Math.min(cl.r + dt * .8, 2.4); }
    if (Math.random() < .5) particle(cl.x + (Math.random() - .5) * cl.r * 2, cl.y + (Math.random() - .5) * cl.r, 0, -.6, .7, .3, Math.random() < .5 ? 'rgba(217,70,239,.8)' : 'rgba(139,92,246,.8)', { grav: 0, glow: true });
    if (cl.tick <= 0 && p.alive && Math.hypot(p.cx - cl.x, p.cy - cl.y) < cl.r + .4) { cl.tick = .5; damagePlayer(1, 'Dragon breath', cl.x); }
  }
  G.clouds = G.clouds.filter(c => c.life > 0);
}
function drawProjectiles(c) {
  for (const a of G.proj) {
    if (a.k !== 'arrow') continue;
    c.save(); c.translate(a.x, a.y); c.rotate(Math.atan2(a.vy, a.vx)); if (a.stuck) c.globalAlpha = Math.min(1, a.life);
    c.strokeStyle = '#7a4f2a'; c.lineWidth = .06; c.beginPath(); c.moveTo(-.5, 0); c.lineTo(.3, 0); c.stroke();
    c.fillStyle = '#b4bac2'; c.beginPath(); c.moveTo(.42, 0); c.lineTo(.26, -.08); c.lineTo(.26, .08); c.fill();
    c.fillStyle = a.owner === 'mob' ? '#d8d8d8' : '#f1f1f1'; c.beginPath(); c.moveTo(-.5, 0); c.lineTo(-.6, -.09); c.lineTo(-.38, 0); c.lineTo(-.6, .09); c.fill();
    c.restore();
  }
}
function drawProjGlow(c) {
  for (const a of G.proj) if (a.k === 'fireball') {
    const g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, .9); g.addColorStop(0, 'rgba(255,220,255,1)'); g.addColorStop(.35, 'rgba(217,70,239,.9)'); g.addColorStop(1, 'rgba(124,58,237,0)');
    c.fillStyle = g; c.beginPath(); c.arc(a.x, a.y, .9, 0, TAU); c.fill();
  }
}
function explode(x, y, r, power, cause) {
  const w = G.world, open = lineOfSight(w, x, y, G.player.cx, G.player.y + .5) || lineOfSight(w, x, y, G.player.cx, G.player.cy);   // a wall takes the blast for you
  sfx('explode'); G.shake = Math.max(G.shake, .5);
  for (let ty = Math.floor(y - r); ty <= Math.ceil(y + r); ty++) for (let tx = Math.floor(x - r); tx <= Math.ceil(x + r); tx++) {
    const d = Math.hypot(tx + .5 - x, ty + .5 - y); if (d > r - Math.random() * .8) continue;
    const id = w.get(tx, ty); const b = BLOCK[id];
    if (!id || b.unb || id === T.OBSIDIAN || id === T.CHEST || id === T.WATER) continue;
    w.set(tx, ty, 0);
    if (Math.random() < .25) { const dr = blockDrop(id); if (dr) spawnDrop(tx + .5, ty + .5, dr[0], dr[1]); }
  }
  burst(x, y, 40, ['#ffffff', '#e5e5e5', '#a3a3a3', '#ffb347'], 9, .9, .3, { grav: -2, round: true, drag: 3 });
  burst(x, y, 20, ['#ff9d2e', '#ffd04a'], 7, .5, .2, { grav: 0, glow: true, drag: 4 });
  const p = G.player, d = Math.hypot(p.cx - x, p.cy - y);
  if (d < r + 2 && open) { damagePlayer(Math.round(power * (1 - d / (r + 2.5))), cause, x); p.vx += Math.sign(p.cx - x) * 10; p.vy -= 6; }
  for (const m of G.mobs) if (!m.dead) { const dm = Math.hypot(m.cx - x, m.cy - y); if (dm < r + 1.5) m.hurt(Math.round(power * (1 - dm / (r + 2))), x, 10); }
}
function blockDrop(id) {
  const b = BLOCK[id]; let d = b.drop;
  if (d === null) return null;
  if (d === 'leaves') { const r = Math.random(); return r < .06 && id === T.LEAVES ? [I.APPLE, 1] : r < .16 ? [I.STICK, 1] : null; }
  if (d === 'gravel') return Math.random() < .3 ? [I.FLINT, 1] : [T.GRAVEL, 1];
  if (d === 'wheat') return [I.WHEATI, 1 + (Math.random() < .4 ? 1 : 0)];
  if (d === 'deadbush') return Math.random() < .5 ? [I.STICK, 1] : null;
  if (!ITEM[d]) return null;
  return [d, 1];
}

// ---------------------------------------------------------------------
//  End crystals
// ---------------------------------------------------------------------
function breakCrystal(cr) {
  if (!cr.alive) return;
  cr.alive = false; sfx('explode'); G.shake = Math.max(G.shake, .6);
  burst(cr.x, cr.y, 40, ['#f0abfc', '#e879f9', '#ffffff', '#a78bfa'], 9, 1, .26, { grav: 0, glow: true, drag: 2.5 });
  burst(cr.x, cr.y, 18, ['#ffffff', '#d4d4d8'], 6, .8, .3, { grav: -1, round: true, drag: 3 });
  const p = G.player, d = Math.hypot(p.cx - cr.x, p.cy - cr.y);
  if (d < 3.2) damagePlayer(Math.round(7 * (1 - d / 3.6)) + 1, 'an exploding crystal', cr.x);
  const dr = G.dragon; if (dr && !dr.dead && dr.beamFrom === cr) dr.hurt(10, 'crystal');
  const left = G.crystals.filter(c => c.alive).length;
  toast(left ? `Crystal destroyed! ${left} left` : 'All crystals destroyed! The dragon can no longer heal.', left ? '#e879f9' : '#4ade80');
}
function drawCrystals(c, t) {
  for (const cr of G.crystals) {
    if (!cr.alive) continue;
    const bob = Math.sin(t * 2 + cr.x) * .18, y = cr.y + bob;
    c.save(); c.translate(cr.x, y);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1.6); g.addColorStop(0, 'rgba(240,171,252,.55)'); g.addColorStop(1, 'rgba(168,85,247,0)');
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, 1.6, 0, TAU); c.fill();
    c.rotate(t * 1.4);
    c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = .06; c.strokeRect(-.42, -.42, .84, .84);
    c.rotate(-t * 2.6);
    c.strokeStyle = 'rgba(240,171,252,.85)'; c.strokeRect(-.32, -.32, .64, .64);
    c.rotate(t * 2);
    c.fillStyle = '#f5d0fe'; c.beginPath(); c.moveTo(0, -.28); c.lineTo(.24, 0); c.lineTo(0, .28); c.lineTo(-.24, 0); c.closePath(); c.fill();
    c.fillStyle = '#c026d3'; c.beginPath(); c.moveTo(0, -.14); c.lineTo(.12, 0); c.lineTo(0, .14); c.lineTo(-.12, 0); c.closePath(); c.fill();
    c.restore();
    // fire base
    c.fillStyle = 'rgba(255,170,90,.8)'; c.beginPath(); c.ellipse(cr.x, cr.y + 1.05, .3 + Math.sin(t * 9 + cr.x) * .05, .12, 0, 0, TAU); c.fill();
  }
}

// ---------------------------------------------------------------------
//  The Void Dragon (boss)
// ---------------------------------------------------------------------
const DR_SP = [0, .8, .7, .7, .95, 1.1, .9, .8, .75, .7, .65, .6, .55, .5];
const DR_R = [.75, .5, .5, .55, 1.15, 1.05, .85, .72, .62, .52, .44, .36, .28, .2];
class Dragon {
  constructor(x, y) {
    this.x = x; this.y = y; this.vx = -8; this.vy = 0;
    this.maxHp = 240; this.hp = this.maxHp; this.state = 'intro'; this.t = 0; this.fireT = 3; this.stateT = 0;
    this.segs = DR_SP.map((s, i) => ({ x: x + i * .8, y })); this.hurtT = 0; this.inv = 0; this.flap = 0; this.dead = false; this.dying = 0;
    this.face = -1; this.circA = 0; this.contactCD = 0; this.beamFrom = null; this.roarT = 6; this.breathT = 1.5; this.swoopLock = null;
  }
  get body() { return this.segs[4]; }
  hitTest(x, y, r) { for (let i = 0; i < 9; i++) { const s = this.segs[i]; if (Math.hypot(s.x - x, s.y - y) < DR_R[i] + r) return s; } return null; }
  hurt(dmg, src) {
    if (this.dead || this.state === 'dying' || this.inv > 0) return;
    if (this.state === 'perched') dmg *= 1.5;
    this.hp -= dmg; this.hurtT = .25; this.inv = src === 'melee' ? .3 : .05;
    burst(this.segs[0].x, this.segs[0].y, 8, ['#e879f9', '#ffffff'], 4, .4, .12, { grav: 0, glow: true });
    sfx('dragonHurt');
    if (this.hp <= 0) { this.hp = 0; this.state = 'dying'; this.t = 0; this.vx = 0; this.vy = 0; sfx('roar'); G.onBossDown(); }
    else if (this.hp < this.maxHp * .5 && !this.enraged) { this.enraged = true; sfx('roar'); toast('The Void Dragon is enraged!', '#f472b6'); }
  }
  steer(tx, ty, speed, dt, turn = 2.2) {
    const dx = tx - this.x, dy = ty - this.y, d = Math.hypot(dx, dy) || 1;
    const sp = Math.min(speed, d * 2.5);
    this.vx = lerp(this.vx, dx / d * sp, Math.min(1, dt * turn)); this.vy = lerp(this.vy, dy / d * sp, Math.min(1, dt * turn));
    return d;
  }
  update(dt) {
    const p = G.player, e = G.world.end;
    this.t += dt; this.stateT += dt; this.hurtT -= dt; this.inv -= dt; this.contactCD -= dt; this.flap += dt * (this.state === 'perched' ? 3 : 7);
    const top = e.topY[e.cx] - 1;
    if (this.state === 'dying') {
      this.beamFrom = null; this.vx *= .95; this.vy = -1.2; this.x += this.vx * dt; this.y += this.vy * dt; this.dying += dt;
      if (Math.random() < .9) burst(this.x + (Math.random() - .5) * 4, this.y + (Math.random() - .5) * 3, 2, ['#ffffff', '#f0abfc', '#fde68a'], 8, .9, .2, { grav: 0, glow: true });
      G.shake = Math.max(G.shake, .25);
      if (this.dying > 4.6 && !this.dead) { this.dead = true; G.onBossDead(); }
      this.followSegs(dt); return;
    }
    const enr = this.enraged ? 1.3 : 1;
    switch (this.state) {
      case 'intro':
        this.steer(e.cx + 20, top - 22, 11, dt);
        if (this.stateT > 3) this.setState('circle');
        break;
      case 'circle': {
        this.circA += dt * .32 * enr;
        const tx = e.cx + Math.cos(this.circA) * 46, ty = top - 17 + Math.sin(this.circA * 2) * 5;
        this.steer(tx, ty, 11 * enr, dt);
        this.fireT -= dt;
        if (this.fireT <= 0 && p.alive) {
          this.fireT = (this.enraged ? 2.1 : 3.2) + Math.random();
          const h = this.segs[0], dx = p.cx - h.x, dy = p.cy - h.y, d = Math.hypot(dx, dy);
          if (d < 50) { G.proj.push({ k: 'fireball', x: h.x, y: h.y, vx: dx / d * 12, vy: dy / d * 12, life: 6 }); sfx('fireball'); }
        }
        if (this.stateT > (this.circDur || 10)) this.setState(Math.random() < .55 ? 'swoop' : 'perchFly');
        break;
      }
      case 'swoop': {
        if (this.stateT < 1.1 || !this.swoopLock) this.swoopLock = { x: p.cx, y: p.cy - .3 };
        const d = this.steer(this.swoopLock.x, this.swoopLock.y, 16 * enr, dt, 3);
        if (d < 1.3 || this.stateT > 3) this.setState('climb');
        break;
      }
      case 'climb':
        this.steer(this.x + Math.sign(this.vx || 1) * 14, top - 20, 12, dt, 2);
        if (this.stateT > 1.7) this.setState('circle');
        break;
      case 'perchFly': {
        const d = this.steer(e.perchX, e.perchY, 10, dt, 2.5);
        if (d < .7) { this.setState('perched'); this.vx = 0; this.vy = 0; this.x = e.perchX; this.y = e.perchY; toast('The dragon has landed — strike now!', '#fbbf24'); }
        break;
      }
      case 'perched': {
        this.vx = 0; this.vy = 0;
        const dir = Math.sign(p.cx - this.x) || 1; this.face = dir;
        const hx = e.perchX + dir * 1.6, hy = e.perchY + .5 + Math.sin(this.t * 2) * .15;
        this.x = lerp(this.x, hx, dt * 3); this.y = lerp(this.y, hy, dt * 3);
        this.breathT -= dt;
        if (this.breathT <= 0) {
          this.breathT = 2.6;
          const gy = (e.topY[clamp(Math.floor(this.x + dir * 3), 0, G.world.w - 1)] || top) - .8;
          G.clouds.push({ x: this.x + dir * 2.5, y: gy, r: 1.2, life: 3.2, max: 3.2, tick: 0, vx: dir * 4.5 });
          sfx('breath');
        }
        if (this.stateT > 7.5) { this.setState('climb'); this.vy = -6; }
        break;
      }
    }
    if (this.state !== 'perched') { this.x += this.vx * dt; this.y += this.vy * dt; if (Math.abs(this.vx) > .5) this.face = Math.sign(this.vx); }
    this.followSegs(dt);
    // crystals heal
    this.beamFrom = null; let best = 1e9;
    for (const cr of G.crystals) if (cr.alive) { const d = Math.hypot(cr.x - this.body.x, cr.y - this.body.y); if (d < 70 && d < best) { best = d; this.beamFrom = cr; } }
    if (this.beamFrom && this.hp < this.maxHp) this.hp = Math.min(this.maxHp, this.hp + dt * 2.2);
    // contact damage
    if (p.alive && this.contactCD <= 0 && this.state !== 'intro') {
      for (let i = 0; i < 7; i++) { const s = this.segs[i]; const nx = clamp(s.x, p.x, p.x + p.w), ny = clamp(s.y, p.y, p.y + p.h); if (Math.hypot(s.x - nx, s.y - ny) < DR_R[i] * .9) { this.contactCD = 1.1; damagePlayer(this.state === 'swoop' ? 8 : 5, 'the Void Dragon', s.x); p.vx += Math.sign(p.cx - s.x) * 12; p.vy -= 7; break; } }
    }
    this.roarT -= dt; if (this.roarT <= 0) { this.roarT = 9 + Math.random() * 8; sfx('roar'); }
  }
  setState(s) { this.state = s; this.stateT = 0; if (s === 'swoop') this.swoopLock = null; if (s === 'circle') this.circDur = 8 + Math.random() * 5; }
  followSegs(dt) {
    const sg = this.segs; sg[0].x = this.x; sg[0].y = this.y;
    for (let i = 1; i < sg.length; i++) {
      const a = sg[i - 1], b = sg[i]; let dx = b.x - a.x, dy = b.y - a.y; const d = Math.hypot(dx, dy) || 1;
      if (this.state === 'perched') b.y += dt * 2;
      if (d > DR_SP[i]) { b.x = a.x + dx / d * DR_SP[i]; b.y = a.y + dy / d * DR_SP[i]; }
    }
  }
  draw(c, t) {
    HURT = this.hurtT > 0;
    const sg = this.segs, body = '#211d2b', plate = '#2f2a3d', belly = '#3b3450', mem = 'rgba(60,40,90,.92)';
    const b = sg[4], fl = Math.sin(this.flap), fd = this.face;
    const wing = (near) => {
      const lift = fl * (near ? 2.0 : 1.6) + (near ? 0 : .3);
      const sx = b.x + fd * (near ? .25 : .5), sy = b.y - (near ? .45 : .7);
      const ex = sx - fd * 1.3, ey = sy - 2.3 - lift * .8;
      const tx = sx - fd * 4.6, ty = sy - 1.0 - lift * 1.7;
      const p1x = sx - fd * 3.3, p1y = sy + .5 - lift * .7, p2x = sx - fd * 1.9, p2y = sy + .7 - lift * .3;
      c.fillStyle = tc(near ? '#3d2f5c' : '#2a2140');
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(tx, ty);
      c.quadraticCurveTo(lerp(tx, p1x, .5) + fd * .1, lerp(ty, p1y, .5) - .5, p1x, p1y);
      c.quadraticCurveTo(lerp(p1x, p2x, .5), lerp(p1y, p2y, .5) - .45, p2x, p2y);
      c.quadraticCurveTo(lerp(p2x, sx, .5), lerp(p2y, sy, .5) - .3, sx - fd * .5, sy + .5);
      c.closePath(); c.fill();
      c.strokeStyle = tc(near ? '#57467d' : '#3a2f55'); c.lineWidth = .13; c.lineCap = 'round'; c.lineJoin = 'round';
      c.beginPath(); c.moveTo(sx, sy); c.lineTo(ex, ey); c.lineTo(tx, ty); c.moveTo(ex, ey); c.lineTo(p1x, p1y); c.moveTo(ex, ey); c.lineTo(p2x, p2y); c.stroke();
      c.fillStyle = tc('#8b7bb0'); c.beginPath(); c.moveTo(ex, ey); c.lineTo(ex - fd * .15, ey - .45); c.lineTo(ex + fd * .2, ey - .05); c.fill();
      c.lineCap = 'butt';
    };
    wing(false);
    // tail & body back-to-front
    for (let i = sg.length - 1; i >= 1; i--) {
      const s = sg[i], r = DR_R[i];
      c.fillStyle = tc(i % 2 ? body : plate); c.beginPath(); c.arc(s.x, s.y, r, 0, TAU); c.fill();
      c.fillStyle = tc(belly); c.beginPath(); c.arc(s.x, s.y + r * .35, r * .6, 0, Math.PI); c.fill();
      if (i >= 4) { c.fillStyle = tc('#4b4062'); c.beginPath(); c.moveTo(s.x - r * .3, s.y - r * .85); c.lineTo(s.x, s.y - r * 1.4); c.lineTo(s.x + r * .3, s.y - r * .85); c.fill(); }
    }
    { const t1 = sg[sg.length - 1], t0 = sg[sg.length - 2], a = Math.atan2(t1.y - t0.y, t1.x - t0.x);
      c.fillStyle = tc('#4b4062'); c.beginPath(); c.moveTo(t1.x + Math.cos(a) * .7, t1.y + Math.sin(a) * .7); c.lineTo(t1.x + Math.cos(a + 1.6) * .3, t1.y + Math.sin(a + 1.6) * .3); c.lineTo(t1.x + Math.cos(a - 1.6) * .3, t1.y + Math.sin(a - 1.6) * .3); c.fill(); }
    // legs
    for (const [i, off] of [[4, .3], [5, -.2]]) { const s = sg[i]; c.fillStyle = tc(plate); rra(c, s.x + off - .15, s.y + .5, .3, this.state === 'perched' ? 1.1 : .7, .12); c.fill(); }
    wing(true);
    // head
    const h = sg[0], n1 = sg[1], ang = Math.atan2(h.y - n1.y, h.x - n1.x);
    c.save(); c.translate(h.x, h.y); c.rotate(ang);
    if (Math.abs(ang) > Math.PI / 2) c.scale(1, -1);
    c.fillStyle = tc(body); rra(c, -.7, -.55, 1.6, 1.0, .35); c.fill();
    c.fillStyle = tc(plate); rra(c, .4, -.35, 1.0, .55, .2); c.fill();
    c.fillStyle = tc(belly); rra(c, .45, .1, .95, .28, .12); c.fill();
    c.fillStyle = tc('#4a4260'); c.beginPath(); c.moveTo(-.5, -.5); c.lineTo(-1.2, -1.0); c.lineTo(-.2, -.55); c.fill(); c.beginPath(); c.moveTo(-.1, -.55); c.lineTo(-.6, -1.15); c.lineTo(.15, -.55); c.fill();
    c.restore();
    HURT = false;
  }
  drawGlow(c, t) {
    const h = this.segs[0], n1 = this.segs[1], ang = Math.atan2(h.y - n1.y, h.x - n1.x);
    c.save(); c.translate(h.x, h.y); c.rotate(ang); if (Math.abs(ang) > Math.PI / 2) c.scale(1, -1);
    c.fillStyle = '#f0abfc'; c.beginPath(); c.ellipse(.35, -.2, .16, .08, 0, 0, TAU); c.fill();
    const g = c.createRadialGradient(.35, -.2, 0, .35, -.2, .6); g.addColorStop(0, 'rgba(232,121,249,.8)'); g.addColorStop(1, 'rgba(232,121,249,0)'); c.fillStyle = g; c.beginPath(); c.arc(.35, -.2, .6, 0, TAU); c.fill();
    c.restore();
    if (this.beamFrom && this.state !== 'dying') {
      const cr = this.beamFrom, b = this.body;
      c.strokeStyle = `rgba(240,171,252,${.45 + Math.sin(t * 20) * .2})`; c.lineWidth = .18; c.beginPath(); c.moveTo(cr.x, cr.y); c.lineTo(b.x, b.y); c.stroke();
      c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = .05; c.stroke();
    }
    if (this.state === 'dying') {
      const b = this.body, k = Math.min(1, this.dying / 4);
      c.save(); c.translate(b.x, b.y); c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 10; i++) {
        const a = i / 10 * TAU + t * .6 + Math.sin(i * 7) * .4, len = (6 + Math.sin(t * 3 + i) * 3) * (.3 + k * 1.2);
        c.fillStyle = `rgba(255,${200 + i * 5},${230},${.12 + k * .2})`;
        c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - .07) * len, Math.sin(a - .07) * len); c.lineTo(Math.cos(a + .07) * len, Math.sin(a + .07) * len); c.closePath(); c.fill();
      }
      c.restore();
    }
  }
}
