"use strict";
// =====================================================================
//  Key binds for 3D worlds. The game listens for the standard keys; this
//  turns the key you pressed into the standard one for that action.
// =====================================================================
const KEYS3 = (() => {
const ACTIONS = [['Movement', [['Walk forward', 'KeyW'], ['Walk back', 'KeyS'], ['Walk left', 'KeyA'], ['Walk right', 'KeyD'], ['Jump, swim, fly up', 'Space'], ['Sprint', 'ShiftLeft'], ['Sneak, fly down, leave boat', 'KeyC'], ['Fly (creative)', 'KeyF']]], ['Playing', [['Inventory', 'KeyE'], ['Drop item', 'KeyQ'], ['Goals', 'KeyG'], ['Change camera', 'KeyV'], ['Chat', 'KeyT'], ['Mute', 'KeyM'], ['Player list (hold)', 'Tab']]], ['Hotbar', [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => ['Slot ' + n, 'Digit' + n])]];
const STD = ACTIONS.flatMap(g => g[1].map(a => a[1])); let own = {}; try { own = JSON.parse(localStorage.getItem('chasesCrafting.keys') || '{}'); } catch (e) { }
for (const k in own) if (!STD.includes(k) || typeof own[k] !== 'string') delete own[k];
let map = {}; const build = () => { map = {}; for (const s of STD) if (own[s]) map[s] = ''; for (const s of STD) map[own[s] || s] = s; }; build();
// standard key for the one that was pressed; '' when that key no longer does anything
const canon = code => code in map ? map[code] : code, keyOf = s => own[s] || s;
const NAMES = { Space: 'Space', ShiftLeft: 'Left Shift', ShiftRight: 'Right Shift', ControlLeft: 'Left Ctrl', ControlRight: 'Right Ctrl', AltLeft: 'Left Alt', AltRight: 'Right Alt', ArrowUp: 'Up', ArrowDown: 'Down', ArrowLeft: 'Left', ArrowRight: 'Right', Enter: 'Enter', Tab: 'Tab', Backquote: '`', Minus: '-', Equal: '=', BracketLeft: '[', BracketRight: ']', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Backslash: '\\', CapsLock: 'Caps Lock', Backspace: 'Backspace' };
const label = c => NAMES[c] || c.replace(/^Key|^Digit/, '').replace(/^Numpad/, 'Pad ');
let wait = null;
function draw() {
  const box = $('keyRows'); box.textContent = ''; const used = {}; for (const s of STD) used[keyOf(s)] = (used[keyOf(s)] || 0) + 1;
  for (const [name, list] of ACTIONS) { const h = document.createElement('h3'); h.textContent = name; box.append(h); for (const [n, s] of list) { const row = document.createElement('div'); row.className = 'krow'; const t = document.createElement('span'); t.textContent = n; const b = document.createElement('button'); b.type = 'button'; b.className = 'bt' + (used[keyOf(s)] > 1 ? ' clash' : ''); b.dataset.s = s; b.textContent = wait === s ? '> press a key <' : label(keyOf(s)); b.onclick = () => { wait = wait === s ? null : s; draw(); }; const r = document.createElement('button'); r.type = 'button'; r.className = 'bt rs'; r.textContent = 'Reset'; r.disabled = !own[s]; r.onclick = () => { delete own[s]; save(); }; row.append(t, b, r); box.append(row); } }
}
function save() { build(); try { localStorage.setItem('chasesCrafting.keys', JSON.stringify(own)); } catch (e) { } wait = null; draw(); }
addEventListener('keydown', e => { if (!wait) return; e.preventDefault(); e.stopImmediatePropagation(); if (e.code === 'Escape') { wait = null; draw(); return; } if (/^F\d+$|^Meta|^$/.test(e.code)) return; if (e.code === wait) delete own[wait]; else own[wait] = e.code; save(); }, true);
return { canon, keyOf, label, draw, STD, resetAll() { own = {}; save(); }, stop() { wait = null; } };
})();
