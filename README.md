# Chase's Crafting

A mining, crafting and building game that runs in the browser. Nothing to install and nothing to build.

**To play:** download the repository and open `index.html`, or host the folder anywhere (GitHub Pages works).

## Worlds

Press **Play** to name a new world or go back to one of your others. Worlds save by themselves in your browser.

| | 3D world | 2D world |
|---|---|---|
| View | First person, or see your character | Side-on |
| Goal | Find 3 Star Shards in ruin towers and light the Sky Beacon | Collect Ender Eyes, open the portal and beat the Void Dragon |
| Modes | Survival or Creative | Survival |
| Commands | Yes | No |

## 3D controls

Every key can be changed under **Options → Key Binds**. Field of view, camera sensitivity, graphics, view distance and volumes are in Options too.

| Key | Action |
|---|---|
| W A S D, mouse | Move, look |
| Space | Jump, swim up (twice in Creative: fly) |
| Shift / C | Sprint / sneak, or leave a boat |
| Left click / right click | Mine, attack / place, use, open doors, eat |
| E | Inventory, crafting and recipe book |
| G | Goals |
| Q | Drop an item |
| V | See your character from behind or in front |
| T or / | Chat and commands |
| F1 / F3 | Hide the screen info / show details such as frames per second |
| Esc | Pause |

### On a phone or tablet

| Touch | What it does |
|---|---|
| Joystick | Walk. Push it all the way forward to sprint |
| Drag | Look around |
| Tap | Place, use, eat or hit, right where you tap |
| Hold | Break the block under your finger. A ring fills up as it breaks |
| ▲ / ▼ | Jump / sneak. Tap ▼ twice to stay crouched, ▲ twice to fly in Creative |
| Hotbar | Tap to choose, hold to drop |

In the inventory you can drag items, or tap one and then a slot. Hold a stack to take half, swipe over empty slots to spread it, and use **All / Half / One** to choose how much each move takes. Options has the button size, full screen, and a crosshair mode for people who prefer aiming with the middle of the screen.

## What is in a 3D world

- **Goals:** the next step is always in the top left corner. Three chapters lead to lighting the Sky Beacon, and there are extras to find.
- **Crafting:** lay out shapes in the 2×2 grid of your inventory or on a crafting table (3×3), or pick from the recipe book. There are 87 recipes, with stairs, slabs, doors, fences, boats, armor and tools.
- **Furnaces:** put raw food, ore, sand, clay or logs on top and fuel below.
- **Farming:** till grass with a hoe near water, plant seeds and wait.
- **Places:** villages, ruin towers, desert temples, igloos, cabins, stone circles, camps, old mines and dungeons. They are rare and depend on the biome. `/locate` finds the nearest one.
- **Creatures:** monsters come out in the dark, at least 24 blocks away and never where you are looking. Walls stop their attacks and explosions.
- **Graphics:** Fast, Fancy (shadows, glow, see-through water) and Shaders (light beams and reflections too). Auto steps down when the game runs slowly.

## Commands (3D worlds)

Tab completes names, and the up arrow brings back earlier commands.

| Command | Example |
|---|---|
| `/help` | `/help give` |
| `/gamemode` | `/gamemode creative` |
| `/give` | `/give diamond 5` |
| `/clear` | `/clear diamond` |
| `/time set` | `/time set night` |
| `/tp` | `/tp ~ ~10 ~` |
| `/spawn` | `/spawn` |
| `/locate` | `/locate village` |
| `/summon` | `/summon boomcap 2` |
| `/setblock` | `/setblock ~ ~3 ~ glow_lamp` |
| `/kill` | `/kill creatures` |
| `/heal` | `/heal` |
| `/seed` | `/seed` |

## Ready for multiplayer

There is no online play yet, but the game can already show other players: smooth movement, animations, what they hold and wear, name tags, blocks they place or break, and hits. `js/players3d.js` explains the messages. Whatever carries them only needs three calls:

```js
PLAYERS3.listen(msg => socket.send(JSON.stringify(msg)));   // what this player does
socket.onmessage = e => { const { from, msg } = JSON.parse(e.data); PLAYERS3.take(from, msg); };
PLAYERS3.leave();                                           // when this player goes
```

Still to build: the server, joining a world that someone else started (`PLAYERS3.hello()` has what a newcomer needs), and sharing creatures, chests, furnaces and dropped items.

## Files

| File | What it holds |
|---|---|
| `index.html`, `css/` | Page, menus and styling |
| `js/core.js` | Blocks, items and shared drawing |
| `js/world2d.js`, `js/entities2d.js`, `js/render2d.js` | The 2D game |
| `js/engine3d.js` | The 3D game: terrain, light, movement, drawing |
| `js/shaders3d.js` | Shaders for the three graphics levels |
| `js/blocks3d.js` | 3D blocks, items, recipes and smelting |
| `js/textures3d.js`, `js/mobs3d.js` | 3D textures and creature models |
| `js/structures3d.js` | Where structures go, how they are built and what is in their chests |
| `js/goals3d.js`, `js/voice3d.js` | Goals and the voice of Zenith |
| `js/gui3d.js`, `js/keys3d.js` | 3D screens and key binds |
| `js/touch.js`, `js/touchinv.js` | Touch controls, and fingers in the inventory |
| `js/players3d.js` | How players move, and everything needed to show other players |
| `js/game.js` | Player state and inventory |
| `js/worlds.js`, `js/commands.js` | World list, saving, options, chat commands |
| `js/audio-title.js`, `js/main.js`, `js/boot.js` | Sound, title screen, main loop, start-up |
| `audio/voice/` | Voice lines (made with Fish Audio, an original voice) |
| `fonts/` | Chase Pixel, drawn for this game by `tools/make_font.py`, and Fredoka (SIL Open Font License) |

All textures are painted by code when the game starts, so there are no image files. The layout of the 3D menus follows the classic block game; the art, creatures, story and font are this game's own.
