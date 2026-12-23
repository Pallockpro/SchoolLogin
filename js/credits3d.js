"use strict";
// =====================================================================
//  The end credits: you beat the Ender Dragon and jumped into the portal.
//  Zenith reads them (audio/voice/credits.mp3) while they roll by, and at
//  the very end there is one more message (audio/voice/credits_end.mp3).
//  Then comes the film (js/film3d.js), and after it the thank-you card.
// =====================================================================
const CREDITS = (() => {
// h: big title, k: small line above a name, n: a name, p: something Zenith says
const ROLL = [
  ['h', "Chase's Crafting"], ['p', 'You did it. The Ender Dragon is gone, and the whole sky feels a little brighter.'],
  ['k', 'Made by'], ['n', 'Pallockpro'], ['k', 'Built block by block, and bug by bug, with help from'], ['n', 'Claude'],
  ['k', 'Crunchy bites'], ['n', 'StarNinjas'], ['k', 'Punches'], ['n', 'Independent.nu'], ['k', 'Voices'], ['n', 'Fish Audio'],
  ['k', 'Film music'], ['n', 'Block by Block, written for this game'], ['k', 'The Claude logo belongs to'], ['n', 'Anthropic'], ['k', 'The pig'], ['n', 'Played by a pig'], ['k', 'Stunts'], ['n', 'The Boomcaps, all by themselves'], ['k', 'Zenith'], ['n', 'Played by me'],
  ['p', 'Thank you for playing. Really.'], ['p', 'Now go home, get some sleep, and build something amazing.'],
];
const LAST = "Brandon I love you, Chase Borseth I love you and Malahkai your mommy's good boy.";
const LONG = { credits: 36, credits_end: 7.4 };   // seconds, for when the sound cannot play
let run = 0, clip = null, on = false, game = null, again = false;
// plays a clip and says how long it takes
function play(key, go) {
  let told = false; const tell = s => { if (!told) { told = true; go(s); } }; if (muted || VOL.voice <= 0) { tell(LONG[key]); return; }
  const a = clip = new Audio(`audio/voice/${key}.mp3`); a.volume = clamp(VOL.voice, 0, 1); a.onloadedmetadata = () => tell(isFinite(a.duration) && a.duration > 1 ? a.duration : LONG[key]); a.onerror = () => tell(LONG[key]); setTimeout(() => tell(LONG[key]), 4000); const p = a.play(); if (p) p.catch(() => tell(LONG[key]));
}
// what: 'film' starts with the film, for the command. replay: go back to the game afterwards, without the card.
function start(what, replay) {
  if (on) return; on = true; game = G; again = !!replay; const me = ++run, box = $('crRoll'), last = $('crLast'); VOICE3.hush(); closeInventory(true); closeChat(false); STATE = 'paused'; GAME3D.unlock(); G.player.invul = 1e9;
  box.textContent = ''; for (const [k, t] of ROLL) { const e = document.createElement(k === 'h' ? 'h2' : 'p'); e.className = 'cr-' + k; e.textContent = t; box.append(e); } last.textContent = ''; last.classList.remove('show'); hideAll(); $('credits').classList.add('show'); if (what === 'film') { film(me); return; }
  play('credits', secs => {
    const t0 = performance.now(), step = () => { if (me !== run) return; FILM.prepare(5); const k = (performance.now() - t0) / (secs * 1000), H = $('credits').clientHeight; box.style.transform = `translateY(${H - (H + box.offsetHeight) * Math.min(1, k)}px)`; if (k < 1) requestAnimationFrame(step); else setTimeout(() => { if (me === run) message(me); }, 900); }; step();
  });
}
function message(me) { const last = $('crLast'); last.textContent = LAST; last.classList.add('show'); play('credits_end', secs => setTimeout(() => { if (me === run) film(me); }, (secs + 2.2) * 1000)); }
function film(me) { $('crLast').classList.remove('show'); setTimeout(() => { if (me === run) FILM.start(() => { if (me === run) finish(); }); }, 700); }
// afterwards: the thank-you card, at home
function finish() {
  if (!on) return; on = false; run++; if (clip) { clip.pause(); clip = null; } FILM.stop(); $('credits').classList.remove('show'); if (G !== game || !G || !G.is3D) return; G.player.invul = 3; if (again) { STATE = 'paused'; resumeGame(); return; }
  $('finStats').textContent = `Day ${G.dayCount}  ·  ${G.stats.mined} blocks mined  ·  ${G.stats.placed} placed  ·  ${G.stats.kills} monsters beaten`; $('finale').classList.add('show'); VOICE3.say('finale', true);
}
$('crSkip').onclick = () => finish();
return { start, finish, get on() { return on; }, get film() { return FILM.on; } };
})();
