"use strict";
// =====================================================================
//  Zenith, a know-it-all with a good heart, talks you through 3D worlds.
//  Clips live in audio/voice/<key>.mp3; the same words show as subtitles.
// =====================================================================
const VOICE3 = (() => {
const LINES = {
  intro: "Hey, you're awake! I'm Zenith. I know everything about this place. Well... almost. Somewhere out there is a portal to the End, and a dragon lives on the other side. You're going to beat it. No pressure.",
  start: "First things first. Go punch that tree. Trust me, it works.",
  g_wood: "See? Told you. Now open your bag and turn those logs into planks.",
  g_planks: "Planks! Fancy. Put one in each of the four squares, and you've got a crafting table.",
  g_table: "Now we're building. Use the table and make yourself a pickaxe.",
  g_wpick: "Oh, that suits you. Go find some grey stone and give it a whack.",
  g_stone: "Good haul! Back to the table. Stone pickaxe, let's go.",
  g_spick: "Look at you, getting serious. Next, find some coal and make torches. It gets really dark out here.",
  g_torch: "Not as bright as me, but they'll do. Now build a furnace.",
  g_furnace: "Perfect. Look for stone with orange spots, down below. That's iron. Smelt it.",
  g_iron: "Shiny! Make an iron pickaxe before you do anything silly.",
  g_ipick: "Now you're almost as cool as me. Almost.",
  g_night: "You made it to morning! I never doubted you. Okay, maybe once. See that golden light? There's an Ender Eye up there. We need three.",
  g_eye1: "That's one! And yes, it's looking at you. Two more to go.",
  g_eye2: "Two down! You're good at this. I'm better, but you're good.",
  g_eye3: "That's all three! Now follow the purple light. The End portal is right under it.",
  g_portal: "There it is. Creepy, right? Put the eyes into the empty frames.",
  g_open: "It's open! Before you jump, get a bow, lots of arrows, and some food. I'll wait.",
  g_enter: "Okay, that is one big dragon. See the crystals on the towers? They heal it. Shoot those first!",
  g_dragon: "You did it! You actually did it! Look, the portal is glowing. Jump in. You've earned this.",
  finale: "And we're back home! Told you it was easy. Go on, build something amazing.",
  night: "Sun's going down. The locals get grumpy at night, so stay near the light.",
  night2: "Dark again. Relax. You've got torches, and you've got me.",
  low: "Hey, you're looking a little low on hearts. Maybe eat something?",
  hungry: "Is that your stomach? Wow. Go find some food.",
  death: "Well, that was embarrassing. Don't worry, I won't tell anyone.",
  death2: "Ouch. Walk it off. Your things are right where you dropped them.",
  diamond: "Diamonds! Okay, now I'm a little jealous.",
  boom: "Careful! Boomcaps hug first and explode later.",
  tower: "A ruin tower! The good stuff's at the top. It always is.",
  creative: "No rules today? Nice. Build me something amazing.",
};
const said = {}; let cur = null, until = 0;
function say(key, now) {
  if (!LINES[key] || !G || !G.is3D || G.isTitle) return; if (key === 'night' && said.night) key = 'night2'; if (key === 'death' && said.death) key = Math.random() < .5 ? 'death' : 'death2'; const t = performance.now();
  if (!now && t < until + 400 && key[1] !== '_') return; said[key] = (said[key] || 0) + 1; if (cur) { cur.onended = cur.onerror = null; cur.pause(); cur = null; }
  const words = LINES[key], len = 900 + words.length * 62; until = t + len; caption(words, len); if (muted || VOL.voice <= 0) return;
  try { const a = new Audio(`audio/voice/${key}.mp3`); cur = a; a.volume = clamp(VOL.voice, 0, 1); a.onloadedmetadata = () => { if (cur === a && a.duration && isFinite(a.duration)) { until = performance.now() + a.duration * 1000; caption(words, a.duration * 1000 + 700); } }; a.onended = () => { if (cur === a) cur = null; }; const p = a.play(); if (p) p.catch(() => { }); duck(true); setTimeout(() => duck(false), len); } catch (e) { }
}
let capT = 0;
// subtitles: a sentence or two at a time, each shown for its share of the clip
function caption(words, ms) {
  const el = $('subs'); clearTimeout(capT); if (!VOL.subs) { el.classList.remove('show'); return; } const parts = []; for (const s of words.match(/[^.!?]+[.!?]+/g) || [words]) { const t = s.trim(), l = parts.length - 1; if (l >= 0 && (parts[l] + ' ' + t).length < 58) parts[l] += ' ' + t; else parts.push(t); }
  const all = parts.join('').length; let i = 0; const next = () => { if (i >= parts.length) { el.classList.remove('show'); return; } el.innerHTML = '<b>Zenith</b><span></span>'; el.querySelector('span').textContent = parts[i]; el.classList.add('show'); capT = setTimeout(next, ms * parts[i].length / all); i++; }; next();
}
// say this once whatever is playing now has finished
function after(key) { const g = G, go = () => { if (G !== g || !G || G.isTitle) return; if (performance.now() < until + 500) setTimeout(go, 300); else say(key, true); }; go(); }
function hush() { if (cur) { cur.pause(); cur = null; } until = 0; clearTimeout(capT); $('subs').classList.remove('show'); }
// lines that depend on how you are doing
let chk = 0;
function tick(dt) { if ((chk -= dt) > 0 || !G || G.creative || STATE !== 'playing') return; chk = .5; const p = G.player, f = G.voice || (G.voice = {}); if (p.hp <= 6 && p.alive && !f.low) { f.low = 1; say('low'); } if (p.hp > 14) f.low = 0; if (p.food <= 6 && !f.hungry) { f.hungry = 1; say('hungry'); } if (p.food > 12) f.hungry = 0; if (!f.dia && countItem(p.inv, I.DIAMOND)) { f.dia = 1; say('diamond'); } if (!f.tower && GOALS3.current() && GOALS3.current().go === 'tower') { const t = GAME3D.nextTower(); if (t && Math.hypot(t.x - p.x, t.z - p.z) < 14) { f.tower = 1; say('tower'); } } if (!f.boom && G.mobs.some(m => m.type === 'boomcap' && m.fuse > .1)) { f.boom = 1; say('boom'); } }
return { LINES, say, after, hush, tick, forget() { for (const k in said) delete said[k]; } };
})();
