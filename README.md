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

| Key | Action |
|---|---|
| W A S D, mouse | Move, look |
| Space | Jump, swim up (twice in Creative: fly) |
| Shift / C | Sprint / sneak |
| Left click / right click | Mine, attack / place, use, eat |
| E | Inventory and crafting (your character watches the mouse) |
| V | See your character from behind or in front |
| T or / | Chat and commands |
| Esc | Pause |

Phones and tablets get on-screen controls.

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
| `/locate` | `/locate tower` |
| `/summon` | `/summon boomcap 2` |
| `/setblock` | `/setblock ~ ~3 ~ glow_lamp` |
| `/kill` | `/kill creatures` |
| `/heal` | `/heal` |
| `/seed` | `/seed` |

## Files

| File | What it holds |
|---|---|
| `index.html`, `css/style.css` | Page, menus and styling |
| `js/core.js` | Blocks, items, recipes, sound and shared drawing |
| `js/world2d.js`, `js/entities2d.js`, `js/render2d.js` | The 2D game |
| `js/engine3d.js` | The 3D game: terrain, lighting, textures, creatures |
| `js/game.js` | Player state, inventory and crafting |
| `js/worlds.js` | World list, saving, pause and settings |
| `js/commands.js` | Chat commands |
| `js/audio-title.js`, `js/main.js`, `js/boot.js` | Title screen, main loop, start-up |

All textures are painted by code when the game starts, so there are no image files.
