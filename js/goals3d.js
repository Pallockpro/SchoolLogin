"use strict";
// =====================================================================
//  Goals for 3D survival worlds: one clear thing to do at a time,
//  in three chapters, plus extras you can do whenever you like.
// =====================================================================
const GOALS3 = (() => {
const has = (...ids) => G.player.inv.some(s => s && ids.includes(s.id)) || G.player.arm.some(a => a && ids.includes(a.id));
const cnt = k => (G.goals.c && G.goals.c[k]) || 0, eyes = () => Math.min(3, countItem(G.player.inv, I.EYE) + G.eyes), K = (d, t) => () => TOUCH ? t : d;
const CHAPTERS = ['Getting Started', 'Getting Stronger', 'The End'];
// t title, h how to do it, ic picture, n how many, p progress so far
const MAIN = [
  { id: 'wood', ch: 0, t: 'Chop down a tree', h: K('Hold left click on a tree trunk.', 'Aim at a tree trunk and hold your finger down.'), ic: T.LOG, n: 4, p: () => cnt('log') },
  { id: 'planks', ch: 0, t: 'Make planks', h: K('Press E, click the planks in the recipe book, then take them from the square on the right.', 'Open the backpack, tap the planks in the recipe book, then take them from the square on the right.'), ic: T.PLANKS, n: 1, p: () => has(...BLOCKS3.PLANKS) ? 1 : cnt('planks') },
  { id: 'table', ch: 0, t: 'Build a crafting table', h: K('Fill the four squares with planks. Then hold the table and right click the ground.', 'Fill the four squares with planks. Then hold the table and tap the ground.'), ic: T.TABLE, n: 1, p: () => cnt('p' + T.TABLE) },
  { id: 'wpick', ch: 0, t: 'Craft a wooden pickaxe', h: K('Right click the table. Three planks on top, two sticks in a line below.', 'Tap the table. Three planks on top, two sticks in a line below.'), ic: I.WPICK, n: 1, p: () => has(I.WPICK, I.SPICK, I.IPICK, I.DPICK) ? 1 : cnt('c' + I.WPICK) },
  { id: 'stone', ch: 0, t: 'Mine cobblestone', h: () => 'Hold the pickaxe and dig into grey stone.', ic: T.COBBLE, n: 11, p: () => Math.max(cnt('cobble'), countItem(G.player.inv, T.COBBLE)) },
  { id: 'spick', ch: 0, t: 'Craft a stone pickaxe', h: () => 'Better picks dig faster, and only stone or better can mine iron.', ic: I.SPICK, n: 1, p: () => has(I.SPICK, I.IPICK, I.DPICK) ? 1 : cnt('c' + I.SPICK) },
  { id: 'torch', ch: 1, t: 'Craft torches', h: () => 'Dig up coal, the stone with black spots, and add a stick.', ic: T.TORCH, n: 1, p: () => has(T.TORCH) ? 1 : cnt('c' + T.TORCH) },
  { id: 'furnace', ch: 1, t: 'Craft a furnace', h: () => 'Put 8 cobblestone in a ring on the crafting table, then place it.', ic: T.FURNACE, n: 1, p: () => cnt('p' + T.FURNACE) },
  { id: 'iron', ch: 1, t: 'Smelt iron', h: K('Dig up orange-spotted ore. Right click the furnace, ore on top, coal below.', 'Dig up orange-spotted ore. Tap the furnace, ore on top, coal below.'), ic: I.IRON, n: 3, p: () => Math.max(cnt('c' + I.IRON), countItem(G.player.inv, I.IRON)) },
  { id: 'ipick', ch: 1, t: 'Craft an iron pickaxe', h: () => 'Now you can mine gold and diamonds.', ic: I.IPICK, n: 1, p: () => has(I.IPICK, I.DPICK) ? 1 : cnt('c' + I.IPICK) },
  { id: 'night', ch: 1, t: 'Make it through a night', h: () => 'Stay near torches, or craft a bedroll from wool and planks and sleep.', ic: T.BEDROLL, n: 1, p: () => G.dayCount > 1 ? 1 : 0 },
  { id: 'eye1', ch: 2, t: 'Find the first Ender Eye', h: () => 'Follow the golden light to a ruin tower. Climb the ladder inside and open the chest.', ic: I.EYE, n: 1, p: eyes, go: 'tower' },
  { id: 'eye2', ch: 2, t: 'Find the second Ender Eye', h: () => 'Another tower is glowing. Bring food and torches.', ic: I.EYE, n: 2, p: eyes, go: 'tower' },
  { id: 'eye3', ch: 2, t: 'Find the last Ender Eye', h: () => 'One more tower to go.', ic: I.EYE, n: 3, p: eyes, go: 'tower' },
  { id: 'portal', ch: 2, t: 'Find the End portal', h: () => 'Follow the violet light to a ruin and climb down. The portal is in the deepest room.', ic: T.FRAME, n: 1, p: () => { const P = G.world.portal, p = G.player; return G.eyes > 0 || (Math.hypot(P.cx - p.x, P.cz - p.z) < 9 && Math.abs(p.y - P.cy) < 8) ? 1 : 0; }, go: 'portal' },
  { id: 'open', ch: 2, t: 'Open the End portal', h: K('Hold your Ender Eyes and right click the empty frames.', 'Hold your Ender Eyes and tap the empty frames.'), ic: T.FRAME_EYE, n: 3, p: () => G.eyes, go: 'portal' },
  { id: 'enter', ch: 2, t: 'Step into the End', h: () => 'Bring a bow, many arrows, food and armor. Then jump into the portal.', ic: T.PORTAL, n: 1, p: () => cnt('end'), go: 'portal' },
  { id: 'dragon', ch: 2, t: 'Beat the Ender Dragon', h: () => 'Shoot the crystals on the towers first, they heal it. Hit it with a sword when it sits in the middle.', ic: T.EGG, n: 1, p: () => G.end.dead ? 1 : 0, go: 'dragon' },
  { id: 'win', ch: 2, t: 'Jump into the lit portal', h: () => 'The dragon is gone. The portal in the middle of the island takes you home.', ic: T.PORTAL, n: 1, p: () => cnt('win'), go: 'exit' },
];
const EXTRA = [
  { id: 'x_sleep', t: 'Sweet dreams', h: () => 'Sleep in a bedroll.', ic: T.BEDROLL, n: 1, p: () => cnt('sleep') },
  { id: 'x_farm', t: 'Green thumb', h: () => 'Turn grass over with a hoe and grow wheat from seeds.', ic: I.HOE + 1, n: 1, p: () => cnt('till') },
  { id: 'x_cook', t: 'Hot dinner', h: () => 'Cook raw meat in a furnace.', ic: I.COOKED, n: 1, p: () => has(I.COOKED) ? 1 : cnt('c' + I.COOKED) },
  { id: 'x_boat', t: 'Set sail', h: () => 'Craft a boat and row it.', ic: I.BOAT, n: 1, p: () => G.player.boat ? 1 : 0 },
  { id: 'x_hunt', t: 'Monster hunter', h: () => 'Beat 15 monsters.', ic: I.ISWORD, n: 15, p: () => cnt('kill') },
  { id: 'x_trade', t: 'Good neighbour', h: () => 'Find a village and swap something with a settler.', ic: T.ODOOR, n: 1, p: () => cnt('trade') },
  { id: 'x_build', t: 'Master builder', h: () => 'Place 200 blocks.', ic: T.BRICK, n: 200, p: () => G.stats.placed },
  { id: 'x_dia', t: 'Shiny!', h: () => 'Find a diamond. They hide near the bottom of the world.', ic: I.DIAMOND, n: 1, p: () => has(I.DIAMOND, I.DPICK, I.DSWORD, I.DAXE, I.DARMOR, I.NPICK, I.NSWORD) ? 1 : 0 },
  { id: 'x_armor', t: 'Suit up', h: () => 'Put on armor.', ic: I.IRONSET + 1, n: 1, p: () => G.player.arm.some(a => a) ? 1 : 0 },
  { id: 'x_high', t: 'Top of the world', h: () => 'Stand on a mountain above height 70.', ic: T.SNOW, n: 1, p: () => G.player.onGround && G.player.y > 70 ? 1 : 0 },
  { id: 'x_gold', t: 'Golden snack', h: () => 'Eat a golden apple.', ic: I.GAPPLE, n: 1, p: () => cnt('e' + I.GAPPLE) },
  { id: 'x_city', t: 'Far beyond', h: () => 'Beat the dragon, take the small portal at the edge of its island and find an End city.', ic: T.VIOLET, n: 1, p: () => cnt('city') },
  { id: 'x_wings', t: 'Take wing', h: K('Find elytra in an End ship. Wear them, jump off something high and press jump again.', 'Find elytra in an End ship. Wear them, jump off something high and tap jump again.'), ic: I.ELYTRA, n: 1, p: () => cnt('glide') },
  { id: 'x_nether', t: 'Into the fire', h: K('Build a frame of obsidian, 4 wide and 5 high, and right click it with a fire striker (iron and flint).', 'Build a frame of obsidian, 4 wide and 5 high, and tap it with a fire striker (iron and flint).'), ic: T.NRACK, n: 1, p: () => cnt('nether') },
  { id: 'x_fort', t: 'Halls of fire', h: () => 'Find a fortress in the Nether. Its chests are worth it.', ic: T.NBRICK, n: 1, p: () => cnt('fort') },
  { id: 'x_blaze', t: 'Playing with fire', h: () => 'Beat a Blaze and take its rod. They live in Nether fortresses.', ic: I.BLAZEROD, n: 1, p: () => has(I.BLAZEROD) ? 1 : cnt('blaze') },
  { id: 'x_ghast', t: 'Return to sender', h: () => 'Hit the fireball of a Ghast, so that it flies back.', ic: I.TEAR, n: 1, p: () => cnt('ghast') },
  { id: 'x_debris', t: 'Hidden in the depths', h: () => 'Dig deep in the Nether and mine ancient debris with a diamond pickaxe.', ic: T.DEBRIS, n: 1, p: () => has(T.DEBRIS, I.SCRAP, I.NINGOT) ? 1 : 0 },
  { id: 'x_neth', t: 'Better than diamond', h: () => 'Melt debris into scrap, make an ingot from four scrap and four gold, and put it together with diamond gear.', ic: I.NINGOT, n: 1, p: () => has(I.NPICK, I.NAXE, I.NSWORD, I.NSHOVEL, I.NHOE, I.NETHERSET, I.NETHERSET + 1, I.NETHERSET + 2, I.NETHERSET + 3) ? 1 : 0 },
  { id: 'x_bow', t: 'Sharp shooter', h: () => 'Craft a bow.', ic: I.BOW, n: 1, p: () => has(I.BOW) ? 1 : cnt('c' + I.BOW) },
];
const st = () => { if (!G.goals.done) G.goals.done = {}; if (!G.goals.c) G.goals.c = {}; return G.goals; };
const done = id => !!(G.goals.done && G.goals.done[id]), on3 = () => G && G.is3D && !G.isTitle && !G.creative;
const current = () => on3() ? MAIN.find(g => !done(g.id)) || null : null;
// something happened in the world
function on(what, arg) {
  if (!on3()) return; const c = st().c, add = (k, n = 1) => { c[k] = (c[k] || 0) + n; };
  if (what === 'pickup') { if (BLOCKS3.LOGS.includes(arg.id)) add('log', arg.n); if (arg.id === T.COBBLE) add('cobble', arg.n); } else if (what === 'craft') { add('c' + arg.id, arg.n); if (BLOCKS3.PLANKS.includes(arg.id)) add('planks', arg.n); } else if (what === 'place') { if (arg === T.TABLE || arg === T.FURNACE) add('p' + arg); } else if (what === 'kill') { add('kill'); if (arg === 'blaze') add('blaze'); } else if (what === 'eat') add('e' + arg); else if (['sleep', 'till', 'trade', 'glide', 'city', 'nether', 'fort', 'ghast'].includes(what)) add(what);
}
let wait = 0, bump = 0, last = null;
function tick(dt) {
  if (!on3()) return; bump = Math.max(0, bump - dt); wait -= dt; if (wait > 0) return; wait = .3; const s = st(); let any = null;
  for (const g of [...MAIN, ...EXTRA]) if (!s.done[g.id] && g.p() >= g.n) { s.done[g.id] = G.dayCount; any = g; pop(g); }
  if (any) { sfx('goal'); const cur = current(); if (MAIN.includes(any)) { bump = 1.2; const chEnd = cur && cur.ch > any.ch; if (chEnd) setTimeout(() => toastBox(cur.ic, 'Chapter complete!', `Next: ${CHAPTERS[cur.ch]}`), 900); if (any.id !== 'win') VOICE3.say('g_' + any.id); } saveNow(); }
}
// sliding card in the corner
function toastBox(ic, head, text, kind = '') {
  const box = $('pops'), el = document.createElement('div'); el.className = 'pop ' + kind; el.innerHTML = '<img alt=""><div><b></b><span></span></div>'; el.querySelector('img').src = iconURL(ic); el.querySelector('b').textContent = head; el.querySelector('span').textContent = text; box.append(el); while (box.children.length > 4) box.firstChild.remove();
  setTimeout(() => el.classList.add('out'), 5200); setTimeout(() => el.remove(), 5700);
}
const pop = g => toastBox(g.ic, MAIN.includes(g) ? 'Goal complete!' : 'Extra complete!', g.t, MAIN.includes(g) ? '' : 'extra');
// the place to go for the current goal
let tw = 0, tCache = null, tGoal = null;
function target() {
  if (!on3()) { return null; } const g = current(), n = performance.now(); if (n > tw || g !== tGoal) { tw = n + 700; tGoal = g; tCache = null; const P = G.world.portal, p = G.player, go = g && g.go, away = END3.inside(p);
    if (away) { if (go === 'exit') tCache = { x: END3.CX + .5, y: END3.TOP + 6, z: END3.CZ + .5, beam: true, n: 'Way home', c: '#c98bff' }; }
    else if (NETHER3.inside(p)) { const q = NETHER3.home(p); if (q) tCache = { x: q.x, y: q.y, z: q.z, n: 'Portal home', c: '#c98bff' }; }
    else if (go === 'tower') { const t = GAME3D.nextTower(); if (t) tCache = { x: t.x + .5, y: t.y + 15, z: t.z + .5, beam: true, n: 'Ruin tower', c: '#ffc94a' }; } else if (go) { const low = p.y < P.y - 6 && Math.hypot(P.x - p.x, P.z - p.z) < 40; tCache = low ? { x: P.cx + .5, y: P.cy + 1.5, z: P.cz + .5, n: 'End portal', c: '#c98bff' } : { x: P.x + .5, y: P.y + 4, z: P.z + .5, beam: true, n: 'End portal', c: '#c98bff' }; } } return tCache;
}

// ---------------------------------------------------------------------
//  Goals screen
// ---------------------------------------------------------------------
let shown = null;
function draw() {
  const cur = current(), rows = [0, 1, 2].map(c => [CHAPTERS[c], MAIN.filter(g => g.ch === c)]).concat([['Extras', EXTRA]]), box = $('goalRows'); box.textContent = '';
  for (const [name, list] of rows) {
    const row = document.createElement('div'); row.className = 'grow'; const lab = document.createElement('div'); lab.className = 'gname'; lab.textContent = `${name}  ${list.filter(g => done(g.id)).length}/${list.length}`; const line = document.createElement('div'); line.className = 'gline' + (list === EXTRA ? ' loose' : '');
    for (const g of list) { const b = document.createElement('button'); b.type = 'button'; b.className = 'gnode' + (done(g.id) ? ' done' : g === cur ? ' now' : ''); b.setAttribute('aria-label', g.t); b.innerHTML = `<img src="${iconURL(g.ic)}" alt="">`; const f = () => info(g); b.onmouseenter = f; b.onfocus = f; b.onclick = f; line.append(b); }
    row.append(lab, line); box.append(row);
  }
  info(shown && !done(shown.id) ? shown : cur || MAIN[MAIN.length - 1]);
}
function info(g) { shown = g; const d = done(g.id), p = Math.min(g.n, g.p()); $('goalT').textContent = g.t; $('goalD').textContent = g.h(); const s = $('goalS'); s.textContent = d ? '✓ Done' : g.n > 1 ? `${p} / ${g.n}` : 'Not done yet'; s.className = d ? 'ok' : ''; $('goalInfo').classList.toggle('done', d); }
const api = {
  MAIN, EXTRA, CHAPTERS, on, tick, current, target, toastBox, done, get bump() { return bump; }, get open() { return $('goals3').classList.contains('show'); },
  show() { if (!G || !G.is3D || STATE !== 'playing' && STATE !== 'paused') return; const from = STATE; if (from === 'playing') { closeInventory(true); STATE = 'paused'; GAME3D.unlock(); for (const k in keys) keys[k] = false; mouse.l = mouse.r = false; } hideAll(); $('goals3').dataset.from = from; $('goals3').classList.toggle('creative', !!G.creative); $('goals3').classList.add('show'); if (!G.creative) draw(); $('goalsSkip').hidden = !api.tutorial; sfx('click'); },
  hide() { const e = $('goals3'); if (!e.classList.contains('show')) return; e.classList.remove('show'); if (e.dataset.from === 'playing') resumeGame(); else $('pause').classList.add('show'); sfx('click'); },
  // the tutorial is the first two chapters: how to get tools, food and light. After that the quest itself goes on.
  skipWanted: () => !!(GAME3D && GAME3D.OPT.tut === 0),
  skip(quiet) { if (!on3()) return; const s = st(); for (const g of MAIN) if (g.ch < 2) s.done[g.id] = s.done[g.id] || G.dayCount; for (const k of ['wood', 'planks', 'table', 'pick', 'stone', 'tablePlaced']) if (G.tut) G.tut[k] = 1; if (!quiet) toastBox(I.EYE, 'Tutorial skipped', 'Now find the Ender Eyes'); saveNow(); },
  get tutorial() { const c = current(); return !!c && c.ch < 2; },
  // a world from before goals existed: quietly tick off what you must have done already
  adopt() { const s = st(), t = G.tut || {}, far = has(I.IPICK, I.DPICK, I.EYE); for (const g of MAIN) if (far ? g.ch < 2 : g.p() >= g.n || (t.wood && g.id === 'wood') || (t.tablePlaced && ['wood', 'planks', 'table'].includes(g.id)) || (t.stone && g.ch === 0)) s.done[g.id] = 1; },
};
return api;
})();
