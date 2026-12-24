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
| The Rabblings badge and menu (`ui/menu.js`) | Working | In Thunderscape, Quarantine, Ultima Underworld, Doom and World of Xeen: the badge top right, the ` key or a controller's Menu button; the game paused while it is open; slider, controls (keys and controller buttons), sound and screen, saves to and from a file, mods. Touch layout settings are in the Controls tab |

## Classic games it can play from the player's own files

The engine ships no game data. Players open their own copies, and the files stay on their device.

| Game | Status | Notes |
|---|---|---|
| Doom, Heretic, Hexen maps (Ascension style) | Working | Maps played as Rabblings Ascension levels. Hexen scripts: read, not yet run |
| Doom II, TNT and Plutonia, as the originals | Early test, not yet Stage 2 | Lighting, moving rooms, combat, music, menus, map screen and saves; monsters, demos and help screens still to do. See `doom/ORIGINAL-VS-OURS.md` |
| World of Xeen (Clouds, Darkside, both joined) | Working | Details below |
| Swords of Xeen | Partly working | Plays on stand-in rules, because it has no ruleset of its own yet |
| Thunderscape | Stage 2: playable as the original | Start-up to the ending, on the program's own rules; what was and was not compared is in `thunder/ORIGINAL-VS-OURS.md` |
| Ultima Underworld I and II | Stage 2: playable as the original | Both games; see `underworld/ORIGINAL-VS-OURS.md` for what was compared and what is missing |
| Quarantine | Stage 2: playable as the original | All six districts to the ending; see `quarantine/ORIGINAL-VS-OURS.md` |

### World of Xeen in detail

| Part | Status | Notes |
|---|---|---|
| Outdoor world, towns, dungeons, towers | Working | Built from the game's own maps; terrain, walls, doors and objects |
| Monsters, objects and wall pictures | Partly working | Wall pictures can be moved by scripts, but are not drawn yet |
| Map scripts (signs, people, doors, levers, teleports, quests, passwords, mirrors, endings) | Working | Nearly all of the game's script instructions run |
| Combat | Working | The game's own hit and damage rules, saving throws, resistances, extra blows by level. Two styles: the game's turn menus, or Day of the Destroyer style (real time, with a turn-based switch) |
| Spells | Working | All 76 of the game's spells, with the game's costs, schools and guild lists |
| Items | Working | Weapons, armour, accessories and magic items with charges; materials, slayers and the game's prices |
| Shops and town services | Working | Bank, tavern (hiring and making characters), temple, training, guilds, and each town's blacksmith with the game's four kinds of goods |
| Conditions (poison, disease, curses, paralysis, stone) | Working | Temple cures |
| Ground effects (lava, falling from the sky and clouds, deep water) | Working | Levitate and Walk on Water work |
| Sound effects and voices | Working | From the player's own files |
| Music | Working | The game's own AdLib songs, chosen as the game chooses them, on an FM synth of our own made to sound like the AdLib card |
| Intro and ending films | Planned | The endings are reached and saved; the films are not shown yet |
| Saving | Working | In the browser, one save per set of game files |

## Modding

| Part | Status | Notes |
|---|---|---|
| Vanilla ruleset for World of Xeen (`rulesets/xeen/*.yaml`) | Working | Items, spells, monsters and characters, read from the player's own game by `tools/xeen_ruleset.py`. Mods override entries by id, in the same way as OpenXcom rulesets |
| Vanilla rulesets for Ultima Underworld I and II (`rulesets/underworld/*/*.yaml`) | Working | The player reads them each time it starts; mods go in a `MODS` folder, one folder per mod, loaded in Step 2 of the loading screen |
| Mods replace graphics, sounds and maps | Planned | The ruleset side works first |
| Own Rabblings games in YAML | Working | `docs/MODDING.md` and `docs/AI-GUIDE.md` |
| Sprite sets for re-drawing art | Working | In the Asset Viewer: one picture per set, with a 1-pixel grid and a rules file for cutting it back up |
| Ruleset checker | Planned | One checker shared by the engine (errors shown when a mod loads), a "Check my mod" page in Rabblings Tools, and JSON Schemas so VS Code (with the YAML extension) underlines mistakes as you type |

## Not supported

- Any game data inside the engine or the website. Players bring their own files.
- Network play.
- Saving to the cloud: saves stay in the player's browser.
