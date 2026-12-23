# Chase's Crafting

A mining, crafting and building game that runs in the browser. Nothing to install and nothing to build.

**To play:** open **https://pallockpro.github.io/SchoolLogin/**. You can also download the repository and open `index.html`.

## Worlds

Press **Play** to name a new world or go back to one of your others. Worlds save by themselves in your browser, and in your account while the [server](#multiplayer) is on.

| | 3D world | 2D world |
|---|---|---|
| View | First person, or see your character | Side-on |
| Goal | Find 3 Ender Eyes, open the End portal and beat the Ender Dragon | Collect Ender Eyes, open the portal and beat the Void Dragon |
| Modes | Survival or Creative | Survival |
| Commands | Yes | A few: `/tp`, `/village`, `/portal`, `/spawn`, `/kill dragon` |

## 3D controls

Every key can be changed under **Options → Key Binds**. Field of view, camera sensitivity, graphics, view distance and volumes are in Options too. **Auto-Jump** makes you jump by itself at a step one block high; it is off on computers and on for phones until you change it. **Mouse Input: Raw** reads the mouse directly, which stops the view from jumping; switch it to System if turning feels too fast or slow for you and the sensitivity slider is not enough.

| Key | Action |
|---|---|
| W A S D, mouse | Move, look |
| Space | Jump, swim up (twice in Creative: fly) |
| Shift / C | Sprint / sneak, or leave a boat |
| Left click / right click | Mine, attack / place, use, open doors, eat |
| E | Inventory, crafting and recipe book |
| G | Goals |
| Q | Drop an item |
| V | See your character, and again to go back to first person. Shift+V shows it from the front |
| Tab (hold) | Who is here, in multiplayer |
| W twice | Sprint |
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

- **Goals:** the next step is always in the top left corner. If you know how to play, skip the tutorial: on the first card, in the Goals screen, or for good in Options. Three chapters lead to the Ender Dragon, and there are extras to find.
- **Crafting:** lay out shapes in the 2×2 grid of your inventory or on a crafting table (3×3), or pick from the recipe book. There are 117 recipes, with stairs, slabs, doors, fences, boats, armor and tools.
- **Furnaces:** put raw food, ore, sand, clay or logs on top and fuel below.
- **Farming:** till grass with a hoe near water, plant seeds and wait.
- **The End:** three ruin towers each hide an Ender Eye. The End portal lies under an old ruin, at a different place in every world. Put the eyes into its three empty frames and jump in. Crystals on the towers heal the Ender Dragon, so shoot them first. When it is beaten, the portal in the middle lights up: jump in for the end credits, a short film with Claude, and the way home. `/credits` plays them again, `/credits film` only the film.
- **Beyond the dragon:** a small portal at the edge of its island then leads to floating islands without end, with starvines and rare End cities. Some cities have a ship with **elytra** in the cabin. Wear them, jump off something high and press jump again to glide; rockets push you forward. `/tp city` and `/tp ship` take you there.
- **The Nether:** build a frame of obsidian, 4 wide and 5 high, and right click it with a **fire striker** (iron and flint). Or look for a broken portal in the normal world (`/tp ruinedportal`): the missing pieces and a striker are in its chest. One block in the Nether is eight at home. There are five lands (wastes, crimson forest, warped forest, soul sand valley, basalt deltas) over a sea of lava, and five kinds of buildings: fortresses, bastions, ash towers, piglin camps and broken portals.
- **Who lives there:** Zombie Piglins leave you alone until you hit one, then all of them come. Blazes guard the fortresses and shoot fire, together with Ashen Guards. Ghasts spit fireballs: hit one and it flies back. Magma Cubes split into small ones.
- **Netherite:** mine ancient debris deep down with a diamond pickaxe and melt it into scrap. Four scrap and four gold make an ingot, and an ingot together with diamond gear makes the best tools and armor. Netherite does not burn in lava.
- **Places:** villages, ruin towers, desert temples, igloos, cabins, stone circles, camps, old mines and dungeons. They are rare and depend on the biome. `/locate` finds the nearest one.
- **Fighting:** hit somebody while you are falling for a critical hit, half as strong again. That works on animals, monsters, villagers and other players. A fully drawn bow does it too.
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
| `/village`, `/portal`, `/nether` | Teleport to the nearest village, to the End portal, or to the Nether (with a portal back) |
| `/tp fortress` | Also `bastion`, `ashtower`, `piglincamp`, `ruinedgate`, `city`, `ship` and all other places |
| `/kill dragon` | Beat the dragon at once |
| `/credits` | Watch the end credits again. `/credits film` starts with the film |
| `/summon` | `/summon boomcap 2` |
| `/setblock` | `/setblock ~ ~3 ~ glow_lamp` |
| `/kill` | `/kill creatures` |
| `/heal` | `/heal` |
| `/seed` | `/seed` |

## Multiplayer

Up to 12 players in one 3D world. Everybody plays on the [GitHub page](https://pallockpro.github.io/SchoolLogin/). One person runs the server, which needs [Python](https://www.python.org/downloads/) 3.8 or newer and [Git](https://git-scm.com/downloads).

1. Get the game once, then start the server and leave its window open:

```bash
git clone https://github.com/Pallockpro/SchoolLogin.git
```

```bash
cd SchoolLogin
```

```bash
python server.py
```

2. The first time it asks to download [cloudflared](https://developers.cloudflare.com/tunnel/downloads/), a free program from Cloudflare that gives your server an https address. GitHub may ask you to log in as well.
3. When it says **READY**, open the GitHub page. **Multiplayer** is now under Singleplayer, for you and for everybody else. It can take a minute to show up.
4. The first time, everybody creates an account and picks a skin.
5. Start one of your 3D worlds and choose **Open to Friends** in the pause menu, or use **Multiplayer → Host**.
6. Friends press **Multiplayer** and pick your world from the list, or type your username.

**Names:** friends see your world's name in the list. Change it any time with **Rename**: under Singleplayer, under Multiplayer, or in the pause menu while they are playing.

**How the page finds the server.** Every start gives a new address. `server.py` saves it in this repository, in a branch of its own called `server-address`, and the page reads it there. Your files and the main branch are not touched. Anybody who opens the page while the server is on can create an account, so remove strangers with `/kick name`.

**Without Cloudflare:** `python server.py --local` is for your own Wi-Fi only. `python server.py --address name:port` is for a tunnel of your own that lets web pages through; the server then hands out the game at that address. An https page cannot reach a plain http address, so the GitHub page does not work with such a tunnel.

**Good to know**

- The world runs in the game of whoever opened it, and is saved with it, together with what every guest owns. When the host leaves, the world closes. If a connection drops, the game gets back in by itself.
- Everything is shared: blocks, creatures, items, arrows, boats, time, chests and furnaces with everything in them. A menu does not stop a shared world.
- To skip the night, everybody has to sleep at the same time.
- Hold **Tab** to see who is here and how good their connection is.
- Only the host can use commands. `/kick name` removes somebody.
- Chat with **T**, or with the chat button on phones.

**Your worlds are saved to your account** on the server, single player and hosted ones, once a minute and when you leave. Log in on another device and they are there. This browser keeps a copy, so you can go on when the server is off; what you did goes to your account when it is back. If a world was played in two places separately, the version on the server counts and yours is kept as a copy next to it. The server keeps them in `server-data/worlds`, one folder per account, and the version before the newest one as a safety net. One account has room for 200 MB; `--world-limit` changes that. To back everything up, copy the folder `server-data`.

**Skins.** Any Minecraft skin works: a PNG with 64x64 pixels, or an old one with 64x32. Slim arms are recognised. Click your character on the title screen to change it, or drop the picture there. Your skin is saved to your account, and everybody in a world sees it.

**Accounts** are in the folder `server-data` next to `server.py`. The server never sees passwords, only a proof that the player knows them. Still, use a password that you use nowhere else. Somebody forgot theirs? `python server.py --forget NAME` lets them choose a new one.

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
| `js/players3d.js` | How players move, and the other people in the world |
| `js/nether3d.js` | The Nether: caverns, portals, buildings, Blazes, Ghasts and Magma Cubes |
| `js/film3d.js` | The film after the credits: real scenes of the game, cut to its own music |
| `js/end3d.js`, `js/credits3d.js` | The End: island, dragon, portals; the end credits |
| `js/cloud.js` | Worlds saved to your account |
| `js/share3d.js` | Keeps a shared world the same for everybody |
| `js/net3d.js` | Connection, accounts, skins, multiplayer screens |
| `js/slotfx.js` | Movement in the inventory |
| `server.py` | The multiplayer server |
| `js/game.js` | Player state and inventory |
| `js/worlds.js`, `js/commands.js` | World list, saving, options, chat commands |
| `js/audio-title.js`, `js/main.js`, `js/boot.js` | Sound, title screen, main loop, start-up |
| `audio/` | Voice lines and recorded sounds; `audio/CREDITS.md` says where they come from |
| `fonts/` | Chase Pixel, drawn for this game by `tools/make_font.py`, and Fredoka and Source Serif (SIL Open Font License) |

All textures are painted by code when the game starts, so there are no image files. The layout of the 3D menus follows the classic block game; the art, creatures, story and font are this game's own.

## Credits

Not everything in here was made by us. Some recordings, the voices, two fonts and the Claude name and logo belong to others; [`audio/CREDITS.md`](audio/CREDITS.md) lists all of them, with who made them. This is a fan-made game, not an official product of Anthropic, Mojang or Microsoft, and it contains no textures, sounds or music from Minecraft.
