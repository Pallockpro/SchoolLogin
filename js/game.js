"use strict";
// =====================================================================
//  Game state, player, input, interaction, inventory & crafting
// =====================================================================
const DAYLEN = 240;           // seconds per full day/night cycle
const REACH = 5.2, ATK_REACH = 3.9;
const EYES_NEEDED = 3;
const keys = {};
const JOY = { x: 0, y: 0, active: false, id: null };
const mouse = { x: 0, y: 0, wx: 0, wy: 0, l: false, r: false, lP: false, rP: false, rR: false };
let invOpen = false, cursorSlot = null, chestKey = null;
let STATE = 'title';           // title | playing | paused | dead | victory | transition
const chunks = new ChunkCache(), lighting = new Lighting();

const RECIPES = [
  { out: [T.PLANKS, 4], in: [[T.LOG, 1]] },
  { out: [I.STICK, 4], in: [[T.PLANKS, 2]] },
  { out: [T.TABLE, 1], in: [[T.PLANKS, 4]] },
  { out: [T.TORCH, 4], in: [[I.STICK, 1], [I.COAL, 1]] },
  { out: [I.BREAD, 1], in: [[I.WHEATI, 3]] },
  { out: [I.WPICK, 1], in: [[T.PLANKS, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.WSWORD, 1], in: [[T.PLANKS, 2], [I.STICK, 1]], st: 'table' },
  { out: [I.WAXE, 1], in: [[T.PLANKS, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.SPICK, 1], in: [[T.COBBLE, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.SSWORD, 1], in: [[T.COBBLE, 2], [I.STICK, 1]], st: 'table' },
  { out: [I.SAXE, 1], in: [[T.COBBLE, 3], [I.STICK, 2]], st: 'table' },
  { out: [T.FURNACE, 1], in: [[T.COBBLE, 8]], st: 'table' },
  { out: [T.CHEST, 1], in: [[T.PLANKS, 8]], st: 'table' },
  { out: [T.LADDER, 4], in: [[I.STICK, 5]], st: 'table' },
  { out: [I.IPICK, 1], in: [[I.IRON, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.ISWORD, 1], in: [[I.IRON, 2], [I.STICK, 1]], st: 'table' },
  { out: [I.IAXE, 1], in: [[I.IRON, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.IARMOR, 1], in: [[I.IRON, 6]], st: 'table' },
  { out: [I.BOW, 1], in: [[I.STICK, 3], [I.STRING, 3]], st: 'table' },
  { out: [I.ARROW, 8], in: [[I.STICK, 1], [I.FLINT, 1]], st: 'table' },
  { out: [I.DPICK, 1], in: [[I.DIAMOND, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.DSWORD, 1], in: [[I.DIAMOND, 2], [I.STICK, 1]], st: 'table' },
  { out: [I.DAXE, 1], in: [[I.DIAMOND, 3], [I.STICK, 2]], st: 'table' },
  { out: [I.DARMOR, 1], in: [[I.DIAMOND, 6]], st: 'table' },
  { out: [I.EYE, 1], in: [[I.DIAMOND, 1], [I.GOLD, 2]], st: 'table' },
  { out: [I.GAPPLE, 1], in: [[I.APPLE, 1], [I.GOLD, 4]], st: 'table' },
  { out: [T.BRICK, 4], in: [[T.COBBLE, 4]], st: 'table' },
  { out: [T.SANDSTONE, 1], in: [[T.SAND, 4]] },
  { out: [T.LAMP, 1], in: [[T.GLASS, 1], [T.TORCH, 2]], st: 'table' },
  { out: [T.BOOKSHELF, 1], in: [[T.PLANKS, 6]], st: 'table' },
  { out: [I.IRON, 1], in: [[T.IRON_ORE, 1], [I.COAL, 1]], st: 'furnace' },
  { out: [I.GOLD, 1], in: [[T.GOLD_ORE, 1], [I.COAL, 1]], st: 'furnace' },
  { out: [I.COOKED, 1], in: [[I.RAW, 1], [T.PLANKS, 1]], st: 'furnace' },
  { out: [I.COAL, 1], in: [[T.LOG, 2]], st: 'furnace', name: 'Charcoal' },
  { out: [T.GLASS, 2], in: [[T.SAND, 2], [T.PLANKS, 1]], st: 'furnace' },
];

// ---------------------------------------------------------------------
//  New game
// ---------------------------------------------------------------------
class Player extends Ent {
  constructor(x, y) {
    super(x - .35, y, .7, 1.75);
    this.hp = 20; this.maxHp = 20; this.food = 20; this.alive = true;
    this.inv = new Array(36).fill(null); this.armor = null; this.sel = 0;
    this.invul = 0; this.atkCD = 0; this.swing = 0; this.mine = { x: -1, y: -1, p: 0, snd: 0 };
    this.fallStart = this.y; this.bow = 0; this.eatCD = 0; this.regenT = 0; this.starveT = 0; this.cactusT = 0; this.placeCD = 0; this.jumpCD = 0; this.deathT = 0;
  }
  get held() { return this.inv[this.sel]; }
}
function newGame(seed, data) {
  seed = seed || ((Math.random() * 2 ** 31) | 0);
  const world = data ? Object.assign(new World(data.world.w, data.world.h, 'over'), data.world) : genOverworld(seed);
  G = {
    seed, world, dim: 'over', mobs: [], drops: [], proj: [], parts: [], clouds: [], toasts: [], crystals: null, dragon: null,
    time: .06, dayCount: 1, daylight: 1, isNight: false, run: 0, toEnd: null, bossRun: 0, bossDone: null, shake: 0, spawnT: 2,
    stats: { kills: 0, mined: 0, crafted: 0, placed: 0 }, tut: {}, eyesPlaced: 0, villageIn: -1, lastNightToast: -1, cam: null, flashT: 0, hurtFlash: 0,
  };
  G.player = new Player(world.spawnX, world.spawnY);
  G.player.inv[0] = null;
  if (data) load2D(data);
  else for (const s of world.spawns) {
    const m = new Mob(s.t, s.x, s.y - (MOB[s.t].h - 1));
    if (s.t === 'villager') m.home = world.villages[s.v];
    G.mobs.push(m);
  }
  world.onSet = (x, y) => chunks.markTile(x, y);
  G.onBossDown = onBossDown; G.onBossDead = onBossDead;
  setupView(true);
  chunks.reset(world, VIEW.P);
  G.cam = { x: G.player.cx - VIEW.tw / 2, y: G.player.cy - VIEW.th / 2 };
  STATE = 'playing';
  if (!data) setTimeout(() => { if (G && !G.isTitle && !G.is3D && !G.tut.wood) toast(TOUCH ? 'Touch and hold a tree trunk to collect wood' : 'Hold Left Click on a tree to collect wood', '#9df07a', 6); }, 900);
}

// ---------------------------------------------------------------------
//  Toasts
// ---------------------------------------------------------------------
function toast(text, color = '#ffffff', dur = 3.8) {
  if (!G) return;
  if (G.toasts.length && G.toasts[G.toasts.length - 1].text === text) { G.toasts[G.toasts.length - 1].t = dur; return; }
  G.toasts.push({ text, color, t: dur, max: dur }); if (G.toasts.length > 4) G.toasts.shift();
}

// ---------------------------------------------------------------------
//  Player damage / death
// ---------------------------------------------------------------------
function damagePlayer(amount, cause, srcX) {
  const p = G.player; if (!p.alive || p.invul > 0 || amount <= 0 || STATE !== 'playing') return;
  const arm = p.armor ? ITEM[p.armor.id].def : 0;
  const dmg = Math.max(1, Math.round(amount * (1 - arm)));
  p.hp -= dmg; p.invul = .55; p.hurtT = .3; G.hurtFlash = .5; G.shake = Math.max(G.shake, .18);
  if (srcX !== undefined) { const d = Math.sign(p.cx - srcX) || 1; p.vx = d * 7; p.vy = Math.min(p.vy, -4.5); }
  sfx('hurt');
  if (p.hp <= 0) killPlayer(cause);
}
function killPlayer(cause) {
  const p = G.player; if (!p.alive) return;
  p.hp = 0; p.alive = false; p.deathT = 0; G.deathCause = cause || 'unknown';
  burst(p.cx, p.cy, 30, ['#ffffff', '#ff6b6b', '#d4d4d4'], 5, 1.2, .2, { grav: -1, round: true, drag: 2 });
  for (const s of p.inv) if (s) spawnDrop(p.cx, p.cy, s.id, s.n);
  sfx('death');
  setTimeout(showGameOver, 1500);
  STATE = 'dead';
  closeInventory(true);
}

// ---------------------------------------------------------------------
//  Update
// ---------------------------------------------------------------------
function dayCurve(t) {
  const K = [[0, .38], [.07, 1], [.52, 1], [.6, .2], [.93, .2], [1, .38]];
  for (let i = 0; i < K.length - 1; i++) if (t >= K[i][0] && t <= K[i + 1][0]) return lerp(K[i][1], K[i + 1][1], smooth((t - K[i][0]) / (K[i + 1][0] - K[i][0])));
  return 1;
}
function update(dt) {
  if (STATE === 'title') { updateTitle(dt); return; }
  if (!G) return;
  if (G.is3D) { GAME3D.update(dt); return; }
  const playing = STATE === 'playing';
  if (playing) {
    G.run += G.toEnd === null ? dt : 0;
    if (G.dim === 'end' && !G.bossDone) G.bossRun += dt;
  }
  if (STATE === 'paused' || STATE === 'transition') return;
  // time of day
  if (G.dim === 'over') {
    G.time += dt / DAYLEN; if (G.time >= 1) { G.time -= 1; G.dayCount++; toast(`Day ${G.dayCount}`, '#ffe9a8'); }
    G.daylight = dayCurve(G.time);
    const night = G.daylight < .45;
    if (night && !G.isNight && G.lastNightToast !== G.dayCount) { G.lastNightToast = G.dayCount; toast('Night is falling... monsters are coming!', '#a5b4fc', 4.5); sfx('night'); }
    G.isNight = night;
  } else { G.daylight = .8; G.isNight = false; }
  for (const t of G.toasts) t.t -= dt; G.toasts = G.toasts.filter(t => t.t > 0);
  G.shake = Math.max(0, G.shake - dt); G.hurtFlash = Math.max(0, G.hurtFlash - dt);
  updatePlayer(dt);
  const p = G.player;
  for (const m of G.mobs) { if (m.dead) continue; if (Math.abs(m.cx - p.cx) < 72) m.update(dt); else if (m.d.hostile) m.dead = true; }
  G.mobs = G.mobs.filter(m => !m.dead);
  for (const d of G.drops) d.update(dt); G.drops = G.drops.filter(d => !d.dead);
  updateProjectiles(dt);
  updateParticles(dt);
  if (G.dragon) G.dragon.update(dt);
  if (G.dim === 'over') spawnTick(dt);
  // villages
  if (G.dim === 'over') {
    let vin = -1; G.world.villages.forEach((v, i) => { if (p.cx > v.x0 && p.cx < v.x1) vin = i; });
    if (vin !== G.villageIn) { G.villageIn = vin; if (vin >= 0) { const v = G.world.villages[vin]; if (!v.visited) { v.visited = true; toast(`Welcome to ${v.name}${v.portal ? ' — home of the Ancient Portal!' : ''}`, v.portal ? '#e9d5ff' : '#ffe9a8', 4.5); sfx('village'); } } }
  }
  mouse.lP = false; mouse.rP = false; mouse.rR = false;
}

function updatePlayer(dt) {
  const p = G.player, w = G.world;
  p.hurtT -= dt;
  if (!p.alive) { p.deathT += dt; p.vy += GRAV * dt; physics(p, w, dt); p.vx *= .9; return; }
  p.invul -= dt; p.atkCD -= dt; p.swing = Math.max(0, p.swing - dt * 3.2); p.eatCD -= dt; p.placeCD -= dt; p.jumpCD -= dt;
  const ctl = STATE === 'playing' && !invOpen;
  const left = ctl && (keys.KeyA || keys.ArrowLeft), right = ctl && (keys.KeyD || keys.ArrowRight);
  const joy = ctl && JOY.active;
  const up = ctl && (keys.KeyW || keys.Space || keys.ArrowUp || (joy && JOY.y < -.6)), down = ctl && (keys.KeyS || keys.ArrowDown || (joy && JOY.y > .6));
  let dir = (right ? 1 : 0) - (left ? 1 : 0), joySprint = false;
  if (joy && Math.abs(JOY.x) > .2) { dir = Math.sign(JOY.x) * clamp((Math.abs(JOY.x) - .2) / .6, .4, 1); joySprint = Math.abs(JOY.x) > .93; }
  const sprint = ctl && (keys.ShiftLeft || keys.ShiftRight || joySprint) && p.food > 6;
  p.inWater = touching(p, w, id => id === T.WATER);
  p.onLadder = touching(p, w, id => BLOCK[id].climb);
  let target = dir * (sprint ? 6.3 : 4.5); if (p.inWater) target *= .6; if (p.bow > 0) target *= .45;
  const acc = p.onGround ? 40 : 22;
  p.vx += clamp(target - p.vx, -acc * dt, acc * dt);
  if (dir) p.face = Math.sign(dir);
  if (p.onLadder && !p.onGround || (p.onLadder && up)) { p.vy = up ? -4.4 : down ? 4.4 : 0; }
  else if (p.inWater) { p.vy += GRAV * .32 * dt; if (up) p.vy -= 30 * dt; p.vy = clamp(p.vy, -4.2, 3.2); if (up && p.hitWall) p.vy = -5.5; }
  else { if (up && p.onGround && p.jumpCD <= 0) { p.vy = -9.6; p.jumpCD = .12; } p.vy += GRAV * dt; p.vy = Math.min(p.vy, 26); }
  const wasGround = p.onGround;
  physics(p, w, dt);
  if (p.onGround && !dir) p.vx *= Math.pow(.0004, dt);
  p.anim += Math.abs(p.vx) * dt * 2.6;
  // fall damage
  if (p.onGround || p.inWater || p.onLadder) {
    if (p.onGround && !wasGround) { const fd = p.y - p.fallStart; if (fd > 3.6) { damagePlayer(Math.floor(fd - 3), 'a long fall'); } if (fd > 1.2) burst(p.cx, p.y + p.h, 5, '#cfcfcf', 2, .4, .08, { grav: 4 }); }
    p.fallStart = p.y;
  } else p.fallStart = Math.min(p.fallStart, p.y);
  // hazards
  if (touching(p, w, id => id === T.CACTUS)) { p.cactusT -= dt; if (p.cactusT <= 0) { p.cactusT = .6; damagePlayer(1, 'a Cactus'); } }
  if (p.y > w.h + 6) { p.invul = 0; damagePlayer(999, w.kind === 'end' ? 'the Void' : 'the Void'); return; }
  // hunger & regen
  const moving = Math.abs(p.vx) > .5;
  p.food = Math.max(0, p.food - dt * (.022 + (sprint && moving ? .05 : 0)));
  if (p.food >= 14 && p.hp < p.maxHp) { p.regenT += dt; if (p.regenT >= 2.2) { p.regenT = 0; p.hp++; p.food = Math.max(0, p.food - .4); } } else p.regenT = 0;
  if (p.food <= 0) { p.starveT += dt; if (p.starveT > 4) { p.starveT = 0; if (p.hp > 2) { p.invul = 0; damagePlayer(1, 'starvation'); } } }
  // portal
  if (G.dim === 'over' && w.portal && w.portal.active && touching(p, w, id => id === T.PORTAL)) { enterEnd(); return; }
  if (ctl) interact(dt);
  else { p.mine.p = 0; p.bow = 0; }
  if (p.mine.p > 0 && !mouse.l) p.mine.p = Math.max(0, p.mine.p - dt * 2);
}

function hoverMob() {
  for (const m of G.mobs) { if (m.dead) continue; if (mouse.wx > m.x - .25 && mouse.wx < m.x + m.w + .25 && mouse.wy > m.y - .25 && mouse.wy < m.y + m.h + .2) return m; }
  return null;
}
function weaponDamage(held) { if (!held) return 1; const it = ITEM[held.id]; return it.kind === 'tool' ? it.dmg : 1; }
function useDurability(slotIdx, amt = 1) {
  const p = G.player, s = p.inv[slotIdx]; if (!s || s.d === undefined) return;
  s.d -= amt; if (s.d <= 0) { p.inv[slotIdx] = null; sfx('break'); toast(`Your ${ITEM[s.id].n} broke!`, '#fca5a5'); burst(p.cx + p.face * .5, p.y + .8, 10, '#bbbbbb', 3, .5, .1); }
}
function interact(dt) {
  const p = G.player, w = G.world, held = p.held;
  const tx = Math.floor(mouse.wx), ty = Math.floor(mouse.wy);
  const ex = p.cx, ey = p.y + .45;
  const inReach = Math.hypot(tx + .5 - ex, ty + .5 - ey) <= REACH;
  if (Math.abs(mouse.wx - p.cx) > .2) { if (p.bow > 0 || mouse.l || mouse.r) p.face = Math.sign(mouse.wx - p.cx); }
  // ---------------- left: attack / mine
  if (mouse.l) {
    let acted = false;
    const m = hoverMob();
    if (m && Math.hypot(m.cx - ex, m.cy - ey) < ATK_REACH + m.w / 2) {
      acted = true; p.mine.p = 0;
      if (p.atkCD <= 0) {
        if (m.type === 'villager') { if (mouse.lP) { m.say(); p.atkCD = .4; } }
        else {
          let dmg = weaponDamage(held); const crit = !p.onGround && p.vy > 0;
          if (crit) { dmg = Math.round(dmg * 1.5); burst(m.cx, m.y + .3, 8, '#fff6a8', 4, .45, .1, { grav: 0, glow: true }); }
          m.hurt(dmg, p.cx, (keys.ShiftLeft || keys.ShiftRight) ? 9 : 6);
          p.atkCD = .38; p.swing = 1;
          if (held && ITEM[held.id].kind === 'tool') useDurability(p.sel, ITEM[held.id].tool === 'sword' ? 1 : 2);
        }
      }
    }
    if (!acted && G.crystals) {
      for (const cr of G.crystals) if (cr.alive && Math.hypot(mouse.wx - cr.x, mouse.wy - cr.y) < 1 && Math.hypot(cr.x - ex, cr.y - ey) < REACH) { breakCrystal(cr); acted = true; p.swing = 1; break; }
    }
    if (!acted && G.dragon && !G.dragon.dead) {
      const s = G.dragon.hitTest(mouse.wx, mouse.wy, .3);
      if (s && Math.hypot(s.x - ex, s.y - ey) < ATK_REACH + 1.4) {
        acted = true;
        if (p.atkCD <= 0) { let dmg = weaponDamage(held); if (!p.onGround && p.vy > 0) dmg = Math.round(dmg * 1.5); G.dragon.hurt(dmg, 'melee'); p.atkCD = .38; p.swing = 1; if (held && ITEM[held.id].kind === 'tool') useDurability(p.sel, 1); }
      }
    }
    if (!acted) {
      const id = w.get(tx, ty), b = BLOCK[id];
      if (inReach && id && !b.unb && !b.liquid) {
        if (p.mine.x !== tx || p.mine.y !== ty) { p.mine.x = tx; p.mine.y = ty; p.mine.p = 0; }
        const mt = mineTime(id, held);
        p.mine.p += dt / mt; p.swing = Math.max(p.swing, .6 + Math.sin(performance.now() / 60) * .4);
        p.mine.snd -= dt; if (p.mine.snd <= 0) { p.mine.snd = .22; sfx('dig'); if (Math.random() < .7) breakParticles(tx, ty, id, 2); }
        if (p.mine.p >= 1) { breakBlock(tx, ty); p.mine.p = 0; if (held && ITEM[held.id].kind === 'tool') useDurability(p.sel, 1); }
      } else { p.mine.p = 0; if (mouse.lP) p.swing = 1; }
    }
  }
  // ---------------- right: use / place / interact
  const it = held ? ITEM[held.id] : null;
  if (it && it.kind === 'bow') {
    if (mouse.r && countItem(p.inv, I.ARROW) > 0) { if (p.bow === 0) sfx('draw'); p.bow = Math.min(1.2, p.bow + dt); }
    if (!mouse.r && p.bow > 0) {
      const ch = Math.min(1, p.bow / 1);
      if (ch > .15) {
        const ang = Math.atan2(mouse.wy - (p.y + .6), mouse.wx - p.cx);
        fireArrow(p.cx + Math.cos(ang) * .5, p.y + .6 + Math.sin(ang) * .5, ang, 10 + ch * 18, Math.round(2 + ch * 7));
        removeItem(p.inv, I.ARROW, 1); useDurability(p.sel, 1); sfx('bow');
      }
      p.bow = 0;
    }
  } else p.bow = 0;
  if (mouse.rP) {
    let done = false;
    const id = w.get(tx, ty);
    if (inReach) {
      if (id === T.CHEST) { openInventory(tx + ',' + ty); done = true; }
      else if (id === T.TABLE || id === T.FURNACE) { openInventory(null); done = true; }
      else if (id === T.FRAME) {
        if (held && held.id === I.EYE) { placeEye(tx, ty); done = true; }
        else { toast('This frame needs an Ender Eye', '#99f6e4'); done = true; }
      } else if (id === T.FRAME_EYE) { toast('An Ender Eye glows in this frame', '#99f6e4'); done = true; }
    }
    if (!done) { const m = hoverMob(); if (m && m.type === 'villager' && Math.hypot(m.cx - ex, m.cy - ey) < REACH) { m.say(); done = true; } }
    if (!done && it && it.kind === 'food' && p.eatCD <= 0) {
      if (p.food < 20 || it.heal || p.hp < p.maxHp && it.heal) {
        p.food = Math.min(20, p.food + it.food); if (it.heal) p.hp = Math.min(p.maxHp, p.hp + it.heal);
        held.n--; if (held.n <= 0) p.inv[p.sel] = null; p.eatCD = .5; sfx('eat');
        burst(p.cx + p.face * .3, p.y + .5, 8, it.id === I.APPLE ? '#e03131' : '#d9a35b', 2.5, .5, .08);
        done = true;
      } else { toast("You're not hungry", '#fde68a', 1.5); done = true; }
    }
    if (!done && it && it.kind === 'eye') { toast(G.dim === 'over' ? 'Use Ender Eyes on the Portal Frames in the Ancient Portal (purple marker on the map)' : 'The eye stares into the void...', '#99f6e4'); done = true; }
    if (!done && it && it.kind === 'armor') { const old = p.armor; p.armor = held; p.inv[p.sel] = old; sfx('equip'); toast(`Equipped ${it.n}`, '#e5e7eb'); done = true; }
    if (done) p.placeCD = .25;
  }
  if (mouse.r && it && it.kind === 'block' && p.placeCD <= 0 && inReach) tryPlace(tx, ty);
}

function tryPlace(tx, ty) {
  const p = G.player, w = G.world, held = p.held, bid = ITEM[held.id].place, b = BLOCK[bid];
  const cur = w.get(tx, ty);
  if (cur && !BLOCK[cur].rep) return;
  if (tx < 0 || ty < 0 || tx >= w.w || ty >= w.h) return;
  const below = w.get(tx, ty + 1);
  if (b.base && !SOLID[below]) return;
  if (bid === T.TORCH && !(SOLID[below] || SOLID[w.get(tx - 1, ty)] || SOLID[w.get(tx + 1, ty)] || w.getBg(tx, ty))) return;
  const anyNb = [[0, 1], [0, -1], [1, 0], [-1, 0]].some(([dx, dy]) => { const n = w.get(tx + dx, ty + dy); return n && n !== T.WATER; }) || w.getBg(tx, ty);
  if (!anyNb) return;
  if (b.s) {
    const ents = [p, ...G.mobs];
    for (const e of ents) if (e.x < tx + 1 && e.x + e.w > tx && e.y < ty + 1 && e.y + e.h > ty) return;
  }
  w.set(tx, ty, bid);
  if (bid === T.CHEST) w.chests.set(tx + ',' + ty, new Array(27).fill(null));
  held.n--; if (held.n <= 0) p.inv[p.sel] = null;
  p.placeCD = .17; p.swing = 1; G.stats.placed++;
  sfx('place');
  if (bid === T.TABLE && !G.tut.tablePlaced) { G.tut.tablePlaced = 1; toast(TOUCH ? 'Stand near the table and open the backpack to craft tools' : 'Stand near the table and press E to craft tools', '#9df07a', 5); }
}
function breakBlock(tx, ty) {
  const w = G.world, id = w.get(tx, ty), p = G.player;
  breakParticles(tx, ty, id, 12); sfx('break');
  w.set(tx, ty, 0); G.stats.mined++;
  if (canHarvest(id, p.held)) { const d = blockDrop(id); if (d) spawnDrop(tx + .5, ty + .5, d[0], d[1], 0, -2); }
  if (id === T.CHEST) { const k = tx + ',' + ty, ch = w.chests.get(k); if (ch) for (const s of ch) if (s) spawnDrop(tx + .5, ty + .5, s.id, s.n); w.chests.delete(k); }
  // things resting on top fall off
  let yy = ty - 1;
  while (BLOCK[w.get(tx, yy)].attach || (BLOCK[w.get(tx, yy)].base && !SOLID[w.get(tx, yy + 1)])) {
    const aid = w.get(tx, yy); const d = blockDrop(aid); if (d) spawnDrop(tx + .5, yy + .5, d[0], d[1]);
    if (aid === T.CHEST) { const k = tx + ',' + yy, ch = w.chests.get(k); if (ch) for (const s of ch) if (s) spawnDrop(tx + .5, yy + .5, s.id, s.n); w.chests.delete(k); }
    breakParticles(tx, yy, aid, 6); w.set(tx, yy, 0); yy--;
  }
  if (w.get(tx, ty + 1) === T.FARMLAND && false) w.set(tx, ty + 1, T.DIRT);
}
function placeEye(tx, ty) {
  const p = G.player, w = G.world;
  w.set(tx, ty, T.FRAME_EYE); removeItem(p.inv, I.EYE, 1); G.eyesPlaced++;
  burst(tx + .5, ty + .5, 22, ['#5eead4', '#2dd4bf', '#ffffff'], 4, .9, .14, { grav: 0, glow: true, drag: 2 });
  sfx('eye');
  const port = w.portal, filled = port.frames.filter(([x, y]) => w.get(x, y) === T.FRAME_EYE).length;
  if (filled >= EYES_NEEDED) {
    port.active = true;
    for (let y = port.oy; y < port.oy + port.oh; y++) for (let x = port.ox; x < port.ox + port.ow; x++) w.set(x, y, T.PORTAL);
    sfx('portal'); G.shake = .6;
    burst(port.cx, port.cy, 60, ['#a855f7', '#c084fc', '#22d3ee', '#ffffff'], 8, 1.4, .2, { grav: 0, glow: true, drag: 1.5 });
    toast('The Ancient Portal is open! Step inside to enter the End.', '#e9d5ff', 6);
  } else toast(`Ender Eye placed (${filled}/${EYES_NEEDED})`, '#99f6e4');
}
function onPickup(id) {
  const p = G.player;
  if (id === I.SHARD) { toast(`You found a Star Shard! (${Math.min(3, countItem(p.inv, I.SHARD) + (G.shards || 0))}/3)`, '#a5f3fc', 5); sfx('eye'); }
  if (id === T.LOG && !G.tut.wood) { G.tut.wood = 1; toast(TOUCH ? 'Nice! Tap the backpack button and craft Planks' : 'Nice! Press E to open your inventory and craft Planks', '#9df07a', 6); }
  if (id === I.EYE) { const have = countItem(p.inv, I.EYE) + G.eyesPlaced; toast(`You found an Ender Eye! (${Math.min(have, 3)}/${EYES_NEEDED})`, '#5eead4', 5); sfx('eye'); }
  if ((id === T.COBBLE) && !G.tut.stone) { G.tut.stone = 1; toast('Cobblestone! Craft stone tools at a Crafting Table', '#9df07a', 5); }
  if (id === T.IRON_ORE && !G.tut.iron) { G.tut.iron = 1; toast('Iron ore! Smelt it with coal at a Furnace', '#e2b493', 5); }
  if (id === I.DIAMOND && !G.tut.dia) { G.tut.dia = 1; toast('Diamonds!', '#5ef0e8'); }
}
function pickupDrop(d) {
  const p = G.player, s = d.slot;
  const left = addToSlots(p.inv, s.id, s.n, INV_ORDER);
  if (left === s.n) return false;
  if (s.d !== undefined && left === 0) { // keep durability on tools picked back up
    for (const q of p.inv) if (q && q.id === s.id && q.d === ITEM[s.id].dur) { q.d = s.d; break; }
  }
  onPickup(s.id);
  sfx('pickup');
  if (left > 0) { s.n = left; return false; }
  d.dead = true; if (invOpen) renderInventory(); return true;
}

// ---------------------------------------------------------------------
//  Spawning
// ---------------------------------------------------------------------
function spawnTick(dt) {
  G.spawnT -= dt; if (G.spawnT > 0) return; G.spawnT = .7;
  const p = G.player, w = G.world;
  let hostile = 0, passive = 0;
  for (const m of G.mobs) { if (m.d.hostile) hostile++; else if (m.type !== 'villager' && Math.abs(m.cx - p.cx) < 80) passive++; }
  const night = G.daylight < .45, cap = night ? 9 : 4;
  if (hostile < cap) {
    for (let k = 0; k < 5; k++) {
      const side = Math.random() < .5 ? -1 : 1;
      const x = Math.floor(p.cx + side * (17 + Math.random() * 16)); if (x < 3 || x >= w.w - 3) continue;
      let y; const surface = night && Math.random() < .7;
      if (surface) { y = w.topSolid(x) - 1; const g = w.get(x, y + 1); if (g === T.WATER || g === T.LEAVES || g === T.SLEAVES || g === T.ICE) continue; }
      else { y = Math.floor(p.cy + (Math.random() - .5) * 26); if (y <= w.skyH[x] + 1) continue; }
      if (y < 2 || y >= w.h - 2) continue;
      if (SOLID[w.get(x, y)] || SOLID[w.get(x, y - 1)] || !SOLID[w.get(x, y + 1)] || w.get(x, y) === T.WATER) continue;
      if (Math.abs(y - p.cy) > 28) continue;
      const L = lighting.at(x + .5, y + .5); if (L > 6) continue;
      if (L === -1 && !surface) continue;
      if (G.world.villages.some(v => x > v.x0 && x < v.x1) && !night) continue;
      const r = Math.random(), t = r < .34 ? 'zombie' : r < .58 ? 'skeleton' : r < .79 ? 'spider' : 'creeper';
      const d = MOB[t];
      if (t === 'spider' && SOLID[w.get(x + 1, y)]) continue;
      G.mobs.push(new Mob(t, x + .5, y + 1 - d.h - .01));
      break;
    }
  }
  if (!night && passive < 6 && Math.random() < .15) {
    const x = Math.floor(p.cx + (Math.random() < .5 ? -1 : 1) * (22 + Math.random() * 20));
    if (x > 3 && x < w.w - 3) {
      const y = w.topSolid(x) - 1, g = w.get(x, y + 1);
      if ((g === T.GRASS || g === T.SNOWGRASS) && !SOLID[w.get(x, y)]) { const t = w.biome[x] === B_SNOW ? 'sheep' : ['pig', 'cow', 'sheep'][Math.random() * 3 | 0]; G.mobs.push(new Mob(t, x + .5, y + 1 - MOB[t].h - .01)); }
    }
  }
  // daytime: surface hostiles far away fade out
  if (!night) for (const m of G.mobs) if (m.d.hostile && Math.abs(m.cx - p.cx) > 30 && m.y < w.skyH[clamp(Math.floor(m.cx), 0, w.w - 1)]) m.dead = true;
}

// ---------------------------------------------------------------------
//  Dimension travel & boss
// ---------------------------------------------------------------------
function enterEnd() {
  if (STATE !== 'playing') return;
  G.overWorld = G.world; G.overMobs = G.mobs.filter(m => !m.d.hostile);
  STATE = 'transition'; G.toEnd = G.run; closeInventory(true);
  sfx('portal'); const fade = document.getElementById('fade');
  fade.textContent = 'Entering the End...'; fade.style.opacity = 1;
  setTimeout(() => {
    if (!G || G.isTitle || G.is3D) return;
    const w = genEnd(G.seed);
    G.world = w; G.dim = 'end'; G.mobs = []; G.drops = []; G.proj = []; G.parts = []; G.clouds = [];
    w.onSet = (x, y) => chunks.markTile(x, y);
    chunks.reset(w, VIEW.P);
    const p = G.player; p.x = w.spawnX - p.w / 2; p.y = w.spawnY; p.vx = p.vy = 0; p.fallStart = p.y; p.invul = 2;
    G.crystals = w.end.crystals; G.dragon = new Dragon(w.end.cx + 70, w.end.topY[w.end.cx] - 30);
    G.cam = { x: p.cx - VIEW.tw / 2, y: p.cy - VIEW.th / 2 };
    G.bossRun = 0;
    setTimeout(() => { fade.style.opacity = 0; STATE = 'playing'; toast('Welcome to the End. Destroy the crystals, then slay the Void Dragon!', '#e9d5ff', 6); setTimeout(() => sfx('roar'), 1200); }, 500);
  }, 1000);
}
// where you come out when you return from the End: beside the Ancient Portal
function portalSide(w) { const x = clamp(w.portal.ox - 5, 2, w.w - 3); return { x: x + .15, y: w.topSolid(x) - 2 }; }
function leaveEnd() {
  const w = G.overWorld, p = G.player, s = portalSide(w);
  Object.assign(G, { world: w, dim: 'over', mobs: G.overMobs || [], drops: [], proj: [], parts: [], clouds: [], crystals: null, dragon: null, toEnd: null, bossDone: null, bossRun: 0, overWorld: null });
  chunks.reset(w, VIEW.P); Object.assign(p, { x: s.x, y: s.y, vx: 0, vy: 0, fallStart: s.y, invul: 2 });
  G.cam = { x: p.cx - VIEW.tw / 2, y: p.cy - VIEW.th / 2 }; STATE = 'playing';
}
function save2D() {
  const inEnd = !!G.overWorld, w = G.overWorld || G.world, p = G.player, pos = inEnd ? portalSide(w) : p.alive ? p : { x: w.spawnX - p.w / 2, y: w.spawnY }, wd = {};
  for (const k of ['w', 'h', 'kind', 'fg', 'bg', 'skyH', 'biome', 'surf', 'chests', 'villages', 'portal', 'spawns', 'seed', 'sea', 'spawnX', 'spawnY']) if (w[k] !== undefined) wd[k] = w[k];
  const mobs = (inEnd ? G.overMobs || [] : G.mobs).filter(m => !m.dead && !m.d.hostile).map(m => [m.type, m.x, m.y, m.hp, m.home ? w.villages.indexOf(m.home) : -1]);
  return { world: wd, time: G.time, dayCount: G.dayCount, run: G.run, stats: G.stats, tut: G.tut, eyesPlaced: G.eyesPlaced, mobs, drops: inEnd ? [] : G.drops.filter(d => !d.dead).map(d => [d.x, d.y, d.slot]),
    player: { x: pos.x, y: pos.y, hp: p.alive ? p.hp : 20, food: p.alive ? p.food : 20, inv: p.alive ? p.inv : new Array(36).fill(null), armor: p.armor, sel: p.sel } };
}
function load2D(d) {
  for (const k of ['time', 'dayCount', 'run', 'stats', 'tut', 'eyesPlaced']) G[k] = d[k];
  Object.assign(G.player, d.player); G.player.fallStart = G.player.y; G.player.invul = 1.5;
  for (const [t, x, y, hp, v] of d.mobs) { const m = new Mob(t, x, y); m.x = x; m.hp = hp; if (v >= 0) m.home = G.world.villages[v]; G.mobs.push(m); }
  for (const [x, y, s] of d.drops || []) { const q = new Drop(x, y, s, 0, 0); q.x = x; q.y = y; G.drops.push(q); }
}
function respawn2D() {
  const p = G.player, w = G.world;
  Object.assign(p, { x: w.spawnX - p.w / 2, y: w.spawnY, vx: 0, vy: 0, hp: p.maxHp, food: 20, alive: true, inv: new Array(36).fill(null), invul: 3, fallStart: w.spawnY, bow: 0, deathT: 0, hurtT: 0 });
  G.mobs = G.mobs.filter(m => !m.d.hostile); G.proj = []; G.hurtFlash = 0; G.cam = { x: p.cx - VIEW.tw / 2, y: p.cy - VIEW.th / 2 };
}
function onBossDown() { G.bossDone = G.bossRun; toast('The Void Dragon is falling!', '#fde68a', 4); }
function onBossDead() {
  STATE = 'victory';
  const fl = document.getElementById('flash'); fl.style.transition = 'opacity .25s'; fl.style.opacity = 1;
  sfx('victory');
  setTimeout(() => { showVictory(); fl.style.transition = 'opacity 1.6s'; fl.style.opacity = 0; }, 700);
}

// ---------------------------------------------------------------------
//  Inventory UI
// ---------------------------------------------------------------------
const $ = id => document.getElementById(id);
const elInv = $('inv'), elHeld = $('held'), elTip = $('tip');
function nearStations() {
  if (G.is3D) return GAME3D.near();
  const p = G.player, w = G.world, r = 4, st = { table: false, furnace: false };
  for (let y = Math.floor(p.cy) - r; y <= Math.floor(p.cy) + r; y++) for (let x = Math.floor(p.cx) - r; x <= Math.floor(p.cx) + r; x++) { const id = w.get(x, y); if (id === T.TABLE) st.table = true; if (id === T.FURNACE) st.furnace = true; }
  return st;
}
function openInventory(ck) {
  if (STATE !== 'playing' || !G.player.alive) return;
  invOpen = true; chestKey = ck || null; $('craftCol').parentElement.classList.toggle('chestOpen', !!ck); releaseTouch(); mouse.l = mouse.r = false; G.player.mine.p = 0;
  if (G.is3D) GAME3D.unlock();
  elInv.classList.add('show'); renderInventory(); sfx(ck ? 'chest' : 'click');
  if (ck && G.dim === 'over') {
    const v = G.world.villages.find(v => v.elderChest && v.elderChest[0] + ',' + v.elderChest[1] === ck);
    if (v && !v.looted) { v.looted = true; }
  }
}
function closeInventory(silent) {
  if (!invOpen) return;
  invOpen = false; elInv.classList.remove('show'); elTip.style.display = 'none';
  if (cursorSlot && G) { const left = addToSlots(G.player.inv, cursorSlot.id, cursorSlot.n, INV_ORDER); if (left > 0) spawnDrop(G.player.cx, G.player.y + .5, cursorSlot.id, left, G.player.face * 3, -3); cursorSlot = null; }
  elHeld.style.display = 'none'; chestKey = null;
  if (!silent) { sfx('click'); if (G && G.is3D && STATE === 'playing') GAME3D.lock(); }
}
function slotHTML(s, key, extra = '') {
  let h = `<div class="slot ${extra}" data-k="${key}">`;
  if (s) {
    h += `<img src="${iconURL(s.id)}" alt="">`;
    if (s.n > 1) h += `<span class="n">${s.n}</span>`;
    if (s.d !== undefined && ITEM[s.id].dur && s.d < ITEM[s.id].dur) { const f = s.d / ITEM[s.id].dur; h += `<div class="dur"><i style="width:${f * 100}%;background:${f > .5 ? '#4ade80' : f > .2 ? '#fbbf24' : '#ef4444'}"></i></div>`; }
  }
  return h + '</div>';
}
function renderInventory() {
  if (!invOpen) return;
  const p = G.player;
  let h = ''; for (let i = 9; i < 36; i++) h += slotHTML(p.inv[i], 'i' + i); $('gridMain').innerHTML = h;
  h = ''; for (let i = 0; i < 9; i++) h += slotHTML(p.inv[i], 'i' + i, i === p.sel ? 'sel' : ''); $('gridHot').innerHTML = h;
  $('armorSlot').outerHTML = slotHTML(p.armor, 'armor', 'armor').replace('<div class="slot', '<div id="armorSlot" class="slot');
  if (!p.armor) $('armorSlot').innerHTML = `<img class="ph" src="${iconURL(I.IARMOR)}" alt="">`;
  const ch = chestKey && G.world.chests.get(chestKey);
  if (ch) { $('chestCol').style.display = ''; h = ''; for (let i = 0; i < 27; i++) h += slotHTML(ch[i], 'c' + i); $('gridChest').innerHTML = h; $('chestTitle').textContent = isElderChest(chestKey) ? "Elder's Chest" : 'Chest'; }
  else $('chestCol').style.display = 'none';
  const eyes = countItem(p.inv, I.EYE);
  $('invStats').innerHTML = `Health <b>${Math.ceil(p.hp / 2)}/10</b><br>Hunger <b>${Math.ceil(p.food / 2)}/10</b><br>Armor <b>${p.armor ? Math.round(ITEM[p.armor.id].def * 100) + '%' : 'none'}</b><br>` + (G.is3D ? `Star Shards <b>${G.shards + countItem(p.inv, I.SHARD)}/3</b>` : `Ender Eyes <b>${G.eyesPlaced + eyes}/${EYES_NEEDED}</b>`);
  drawCharPreview();
  renderCrafting();
  updateHeldEl();
}
function isElderChest(k) { return G.dim === 'over' && G.world.villages.some(v => v.elderChest && v.elderChest[0] + ',' + v.elderChest[1] === k); }
function renderCrafting() {
  $('craftTitle').textContent = G.creative ? 'All blocks & items' : 'Crafting'; $('stationTag').style.display = G.creative ? 'none' : '';
  $('craftList').classList.toggle('all', !!G.creative);
  if (G.creative) {
    if (!renderCrafting.done) { const hide = [I.EYE, I.SHARD, T.FRAME]; $('craftList').innerHTML = ITEM.filter(i => i && !hide.includes(i.id)).map(i => slotHTML({ id: i.id, n: 1 }, 'g' + i.id)).join(''); renderCrafting.done = true; }
    return;
  }
  renderCrafting.done = false;
  const st = nearStations(), p = G.player;
  $('stationTag').textContent = st.table && st.furnace ? 'Table + Furnace' : st.table ? 'Crafting Table' : st.furnace ? 'Furnace' : 'Hand';
  const can = [], cant = [];
  RECIPES.forEach((r, i) => {
    const okSt = !r.st || st[r.st];
    const okMat = r.in.every(([id, n]) => countItem(p.inv, id) >= n);
    (okSt && okMat ? can : cant).push([r, i, okSt]);
  });
  cant.sort((a, b) => (b[2] - a[2]));
  const row = ([r, i, okSt], ok) => {
    const [oid, on] = r.out, name = r.name || ITEM[oid].n;
    let ing = r.in.map(([id, n]) => `<span class="${countItem(p.inv, id) >= n ? '' : 'miss'}"><img src="${iconURL(id)}" alt="">${n}</span>`).join('');
    const stl = r.st && !okSt ? `<div class="st">Needs ${r.st === 'table' ? 'a Crafting Table' : 'a Furnace'} nearby</div>` : '';
    return `<div class="recipe ${ok ? '' : 'no'}" data-r="${i}" data-tip="${oid}"><div class="out"><img src="${iconURL(oid)}" alt="">${on > 1 ? `<span class="n">${on}</span>` : ''}</div><div class="info"><div class="name">${name}</div><div class="ing">${ing}</div>${stl}</div></div>`;
  };
  let h = '';
  if (can.length) h += `<div class="craftSec">Ready to craft</div>` + can.map(x => row(x, true)).join('');
  h += `<div class="craftSec">Recipes</div>` + cant.map(x => row(x, false)).join('');
  $('craftList').innerHTML = h;
}
function craft(ri, many) {
  const r = RECIPES[ri], p = G.player, st = nearStations();
  if (r.st && !st[r.st]) return;
  let times = 0; const max = many ? 16 : 1;
  while (times < max && r.in.every(([id, n]) => countItem(p.inv, id) >= n)) {
    if (!canFit(p, r.out[0]) && !r.in.some(([id, n]) => countItem(p.inv, id) === n)) break;
    for (const [id, n] of r.in) removeItem(p.inv, id, n);
    const left = addToSlots(p.inv, r.out[0], r.out[1], INV_ORDER);
    if (left > 0) spawnDrop(p.cx, p.y + .5, r.out[0], left, 0, -2);
    times++; G.stats.crafted++;
    onCraft(r.out[0]);
  }
  if (times) { sfx('craft'); renderInventory(); }
}
function onCraft(id) {
  if (id === T.PLANKS && !G.tut.planks) { G.tut.planks = 1; toast('Now craft a Crafting Table (4 planks)', '#9df07a', 5); }
  if (id === T.TABLE && !G.tut.table) { G.tut.table = 1; toast(TOUCH ? 'Close the inventory, pick the table in your hotbar and tap the ground to place it' : 'Close the inventory and Right Click to place the table', '#9df07a', 5); }
  if (id === I.WPICK && !G.tut.pick) { G.tut.pick = 1; toast('Pickaxe ready! Mine stone and look for coal & iron', '#9df07a', 5); }
}
function slotRef(k) {
  const p = G.player;
  if (k[0] === 'g') return { get: () => newSlot(+k.slice(1), 1), set() { }, accept: () => false };
  if (k === 'armor') return { get: () => p.armor, set: v => { p.armor = v; }, accept: s => ITEM[s.id].kind === 'armor' };
  const arr = k[0] === 'c' ? G.world.chests.get(chestKey) : p.inv, idx = +k.slice(1);
  return { get: () => arr[idx], set: v => { arr[idx] = v; }, accept: () => true, arr, idx, chest: k[0] === 'c' };
}
function clickSlot(k, btn, shift) {
  if (k[0] === 'g') {   // creative palette: grab a full stack, or put the held one back
    const id = +k.slice(1);
    if (shift) addToSlots(G.player.inv, id, maxStack(id), INV_ORDER); else if (cursorSlot) cursorSlot = null; else cursorSlot = newSlot(id, btn === 2 ? 1 : maxStack(id));
    renderInventory(); sfx('click'); return;
  }
  const ref = slotRef(k); const s = ref.get(), cur = cursorSlot;
  if (shift && s && !cur) { quickMove(k, ref, s); renderInventory(); sfx('click'); return; }
  if (btn === 0) {
    if (!cur) { if (s) { cursorSlot = s; ref.set(null); } }
    else if (!s) { if (ref.accept(cur)) { ref.set(cur); cursorSlot = null; } }
    else if (s.id === cur.id && !ITEM[s.id].dur && s.n < maxStack(s.id)) { const n = Math.min(maxStack(s.id) - s.n, cur.n); s.n += n; cur.n -= n; if (cur.n <= 0) cursorSlot = null; }
    else if (ref.accept(cur)) { ref.set(cur); cursorSlot = s; }
  } else if (btn === 2) {
    if (!cur) { if (s) { const half = Math.ceil(s.n / 2); cursorSlot = Object.assign({}, s, { n: half }); s.n -= half; if (s.n <= 0) ref.set(null); } }
    else if (!s) { if (ref.accept(cur)) { ref.set(Object.assign({}, cur, { n: 1 })); cur.n--; if (cur.n <= 0) cursorSlot = null; } }
    else if (s.id === cur.id && !ITEM[s.id].dur && s.n < maxStack(s.id)) { s.n++; cur.n--; if (cur.n <= 0) cursorSlot = null; }
  }
  renderInventory(); sfx('click');
}
function quickMove(k, ref, s) {
  const p = G.player;
  if (k === 'armor') { const left = addToSlots(p.inv, s.id, s.n, INV_ORDER); if (!left) p.armor = null; return; }
  if (ref.chest) { const left = addToSlots(p.inv, s.id, s.n, INV_ORDER); if (left) s.n = left; else ref.set(null); if ((s.id === I.EYE || s.id === I.SHARD) && !left) onPickup(s.id); return; }
  if (ITEM[s.id].kind === 'armor' && !p.armor) { p.armor = s; ref.set(null); sfx('equip'); return; }
  const ch = chestKey && G.world.chests.get(chestKey);
  let order;
  if (ch) { const left = addToSlots(ch, s.id, s.n); if (left) s.n = left; else ref.set(null); return; }
  order = ref.idx < 9 ? INV_ORDER.slice(9) : INV_ORDER.slice(0, 9);
  ref.set(null); const left = addToSlots(p.inv, s.id, s.n, order); if (left) { s.n = left; ref.set(s); }
}
function updateHeldEl() {
  if (cursorSlot) { elHeld.style.display = 'block'; elHeld.querySelector('img').src = iconURL(cursorSlot.id); elHeld.querySelector('.n').textContent = cursorSlot.n > 1 ? cursorSlot.n : ''; elHeld.style.left = mouse.x + 'px'; elHeld.style.top = mouse.y + 'px'; }
  else elHeld.style.display = 'none';
}
elInv.addEventListener('mousedown', e => {
  const sl = e.target.closest('.slot');
  if (sl && sl.dataset.k) { e.preventDefault(); clickSlot(sl.dataset.k, e.button, e.shiftKey); return; }
  const rc = e.target.closest('.recipe');
  if (rc && !rc.classList.contains('no')) { e.preventDefault(); craft(+rc.dataset.r, e.shiftKey); return; }
  if (e.target === elInv) closeInventory();
});
elInv.addEventListener('contextmenu', e => e.preventDefault());
elInv.addEventListener('mousemove', e => {
  const sl = e.target.closest('.slot'), rc = e.target.closest('.recipe');
  let id = null;
  if (sl && sl.dataset.k && !cursorSlot) { const s = slotRef(sl.dataset.k).get(); if (s) id = s.id; }
  else if (rc) id = +rc.dataset.tip;
  if (id !== null && ITEM[id]) {
    elTip.style.display = 'block'; elTip.querySelector('.t').textContent = ITEM[id].n; elTip.querySelector('.d').textContent = itemDesc(id);
    elTip.style.left = Math.min(e.clientX + 16, innerWidth - 270) + 'px'; elTip.style.top = (e.clientY + 18) + 'px';
  } else elTip.style.display = 'none';
});
function drawCharPreview() {
  if (G.is3D) return;   // 3D worlds draw a live character instead
  const cv = $('charCv'), c = cv.getContext('2d'); cv.width = 120; cv.height = 132; c.clearRect(0, 0, cv.width, cv.height);
  c.save(); c.translate(60, 122); c.scale(60, 60);
  drawPlayerBody(c, G.player, 0, true);
  c.restore();
}
