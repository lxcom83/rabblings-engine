# Rabblings Engine: what works today

The source of truth for the engine and its modding. The website's technical page (`engine-technical.html`) and its plain-text twin (`engine.md`) should match this file. It covers the engine and modding only: no story and no lore.

Status words:
- **Working**: in the live engine and tested.
- **Partly working**: in the live engine, with the gaps listed.
- **Read, not yet run**: the engine reads the data but does not act on it yet.
- **Planned**: not built yet.

Last checked: December 2026.

## The engine

| Feature | Status | Notes |
|---|---|---|
| First-person 3D view (Three.js, in the browser) | Working | Desktop and phone; mouse, keyboard, touch and game controllers |
| Square-by-square or free movement | Working | A Settings choice |
| Map builder (draw maps, place things, export a game zip) | Working | `builder/`; it exports and imports YAML |
| Own games from YAML (`game.yaml`, maps, events) | Working | See `docs/MODDING.md` |
| Asset Viewer (look at, play and export pictures and sounds from your own game files) | Working | A separate app in the Rabblings Tools repo, live at rabblings.com/tools/ |
| Ruleset checker (finds mistakes in hand-edited YAML) | Planned | See "Modding" below |

## Classic games it can play from the player's own files

The engine ships no game data. Players open their own copies, and the files stay on their device.

| Game | Status | Notes |
|---|---|---|
| Doom, Heretic, Hexen maps | Working | Hexen scripts, moving floors and stairs: read, not yet run |
| World of Xeen (Clouds, Darkside, both joined) | Working | Details below |
| Swords of Xeen | Working | On World of Xeen's rules with its own weapons, quest items and guilds (`rulesets/xeen-swords`). Its own shops (weapon smith, shield smith, exotica, magic shop) still have our own stock |
| Thunderscape | Partly working | Paused until World of Xeen is finished |
| Ultima Underworld I and II | Partly working | Early test. Both games playable from a new character; see `underworld/README.md` for what is missing |

### World of Xeen in detail

| Part | Status | Notes |
|---|---|---|
| Outdoor world, towns, dungeons, towers | Working | Built from the game's own maps; terrain, walls, doors and objects |
| Ways into towns, towers, mines, tombs and pyramids | Working | Kept in the game program, not the maps; collected from the original (`xeen/places.js`). The Warzone is not in yet |
| Doors, locks, bashing, secret ways | Working | The odds of a bash or a pick are fitted to tries in the original, not read from its program |
| Water, mountains and thick forest | Working | Need Swimmers (all), Mountaineers (two), Pathfinders (two) or Walk on Water. Each tried in the original |
| Time | Partly working | Clock, days and years run; night does not look different yet |
| Monsters, objects and wall pictures | Partly working | Wall pictures can be moved by scripts, but are not drawn yet |
| Map scripts (signs, people, doors, levers, teleports, quests, passwords, mirrors, endings) | Working | Nearly all of the game's script instructions run |
| Combat | Working | The game's own hit and damage rules, saving throws, resistances, extra blows by level. Two styles: the game's turn menus, or Day of the Destroyer style (real time, with a turn-based switch) |
| Spells | Working | All 76 of the game's spells, with the game's costs, schools and guild lists |
| Items | Working | Weapons, armour, accessories and magic items with charges; materials, slayers and the game's prices |
| Shops and town services | Working | Temple, tavern, training and guild prices and limits as each World of Xeen town's own screens show them. The blacksmith's goods are our own roll; no identifying or repairing |
| Conditions (poison, disease, curses, paralysis, stone) | Working | Temple cures |
| Ground effects (lava, falling from the sky and clouds, deep water) | Working | Levitate and Walk on Water work |
| Sound effects and voices | Working | From the player's own files |
| Music | Working | The game's own AdLib songs, chosen as the game chooses them, on an FM synth of our own made to sound like the AdLib card |
| Intro, ending and other films, and the CD's speech | Planned | The endings are reached and saved. World of Xeen's CD version has a long spoken opening, films at towers and mines, and spoken lines from people; the player has none of these yet |
| Saving | Working | In the browser, one save per set of game files |

## Modding

| Part | Status | Notes |
|---|---|---|
| Vanilla ruleset for World of Xeen (`rulesets/xeen/*.yaml`) | Working | Items, spells, monsters and characters, read from the player's own game by `tools/xeen_ruleset.py`. Mods override entries by id, in the same way as OpenXcom rulesets |
| Vanilla rulesets for Ultima Underworld I and II (`rulesets/underworld/*/*.yaml`) | Working | The player reads them each time it starts; mods are `.yaml` files added beside the game files |
| Mods replace graphics, sounds and maps | Planned | The ruleset side works first |
| Own Rabblings games in YAML | Working | `docs/MODDING.md` and `docs/AI-GUIDE.md` |
| Sprite sets for re-drawing art | Working | In the Asset Viewer: one picture per set, with a 1-pixel grid and a rules file for cutting it back up |
| Ruleset checker | Planned | One checker shared by the engine (errors shown when a mod loads), a "Check my mod" page in Rabblings Tools, and JSON Schemas so VS Code (with the YAML extension) underlines mistakes as you type |

## Not supported

- Any game data inside the engine or the website. Players bring their own files.
- Network play.
- Saving to the cloud: saves stay in the player's browser.
