# Rabblings Engine: what works today

The source of truth for the engine and its modding. The website's technical page (`engine-technical.html`) and its plain-text twin (`engine.md`) should match this file. It covers the engine and modding only: no story and no lore.

Status words:
- **Working**: in the live engine and tested.
- **Partly working**: in the live engine, with the gaps listed.
- **Read, not yet run**: the engine reads the data but does not act on it yet.
- **Built, not live**: made and tested, waiting for release.
- **Planned**: not built yet.

Last checked: December 2026.

## The engine

| Feature | Status | Notes |
|---|---|---|
| First-person 3D view (Three.js, in the browser) | Working | Desktop and phone; mouse, keyboard, touch and game controllers |
| Square-by-square or free movement | Working | A Settings choice |
| Map editor (rooms, walls, things, lights, heights, slopes, storeys, 3D view, test play with plain or real light, undo, live checks) | Working | `editor/`; the map builder and the level editor made into one. Exports and imports YAML; `builder/` now only sends people here and keeps the sample game |
| Map editor: drawn rooms (rooms of any shape, made corner by corner; ready shapes; change, split; walls, doors and railings between them; shown in 3D and walked in test play) | Working, new | `editor/drawn.js` and `editor/drawtool.js`. Built in the plan only: the 3D view shows them and cannot change them yet. No slopes, and things stand on squares. A drawn room joins the square grid through a side set to Open or Door, at the same height |
| Map editor: Doom-engine maps (Doom, Doom II, Heretic, Hexen, and maps made for them) | Opens, shows, walks and saves | From the player's own `.wad`, as drawn rooms. Doors are opened; lifts and moving floors stay at rest; exits, teleports and switches are not carried over yet. Shown with Rabblings art. Saved in our format, never written back into a WAD. Tried on all 68 Freedoom maps |
| Real light and shadow for any game ("modern looks") | Built, not live | `render/looks.js`; off unless chosen, and Classic is untouched. Try it with `?looks=1`. See `docs/PARTS.md` |
| Skies, weather and particles, rolling land and water, 3D models with bones, directional sound, solid worlds, path-finding | Built, not live | Shared parts for newer games, seen together in `showcase/`. No classic game uses them yet |
| One way to ask any level about its ground (`lib/ground.js`) | Built. Used by Doom maps and Ascension | Floor, ceiling and light under a point, and whether a body fits, for levels of squares, rooms or heights. See `docs/ENGINE-AUDIT.md` |
| Own games from YAML (`game.yaml`, maps, events) | Working | See `docs/MODDING.md` |
| Asset Viewer (look at, play and export pictures and sounds from your own game files) | Working | A separate app in the Rabblings Tools repo, live at rabblings.com/tools/ |
| Ruleset checker (finds mistakes in hand-edited YAML) | Planned | See "Modding" below |

## Classic games it can play from the player's own files

The engine ships no game data. Players open their own copies, and the files stay on their device.

| Game | Status | Notes |
|---|---|---|
| Doom, Heretic, Hexen maps (Ascension style) | Working | Maps played as Rabblings Ascension levels. Hexen scripts: read, not yet run |
| Ascension: pace and feel | Working, new | Runs by default at the classic shooters' speed with glide (Shift walks); a free first spell, an instant close-range spray, a burst; monsters hear spells, hunt round corners, open doors, lie in wait and turn on each other; knock-back; sounds made in the page (stand-ins); kills, secrets and time at the end. The rules and numbers are in `ascension/feel.js`, the sounds in `ascension/sfx.js`; the page itself still holds the drawing and is due to be split into modules |
| Ascension: maps from the map editor | Working, new | Drawn rooms play in Ascension: doors, lifts, crushers, railings, thin walls, triggers (walk in, use, take, beat a group), monsters brought in or woken by group, room light and effects, a storm, a bursting monster. "Play this map in Ascension" in the editor. Show map: Cinderfall. Not yet played through by a person. See docs/ASCENSION-MAPS.md |
| Doom II, TNT and Plutonia, as the originals | Early test, not yet Stage 2 | Lighting, moving rooms, combat, music, menus, map screen and saves; monsters, demos and help screens still to do. See `doom/ORIGINAL-VS-OURS.md` |
| World of Xeen (Clouds, Darkside, both joined) | Partly working | Stage 2, being tested. Its three endings reached from New Game, by a program. New players start with free movement, by the owner's decision (24 Dec 2026); step-by-step movement is a choice in its options. Details below |
| Swords of Xeen | Partly working | Stage 2, being tested. Ending reached the same way. On World of Xeen's rules with its own monsters (read from its program), weapons, quest items and guilds (`rulesets/xeen-swords`). Its own title, endings and four special shops are in |
| Realms of Arkania II: Star Trail | Built, not live: early test | Make a party (and keep its heroes in a file), the opening, towns, 22 levels, every battle, saves, and fights on the original's own battle screen or on ours, an Instant Battle screen with a point score for every hero and creature, travelling on the original's own map screen: known roads, compass, route planning, the march with weather and hunger, camps, crossroads and villages (`roa2/FORMATS.md`, "The travel screen"). Still missing: reading documents and recipes, how illnesses run their course, wall notices, people in the streets, events along the roads between points, parts of the hero sheet and the original's own options screen. Not yet played through |
| Thunderscape | Stage 2: playable as the original | Start-up to the ending, on the program's own rules; what was and was not compared is in `thunder/ORIGINAL-VS-OURS.md` |
| Ultima Underworld I and II | Stage 2: playable as the original | Both games; see `underworld/ORIGINAL-VS-OURS.md` for what was compared and what is missing |
| Quarantine | Stage 2: playable as the original | All six districts to the ending; see `quarantine/ORIGINAL-VS-OURS.md` |

### World of Xeen in detail

| Part | Status | Notes |
|---|---|---|
| Outdoor world, towns, dungeons, towers | Working | Built from the game's own maps; terrain, walls, doors and objects |
| Ways into towns, towers, mines, tombs and pyramids | Working | Kept in the game program, not the maps; collected from the original (`xeen/places.js`) |
| Doors, locks, chests, bashing, secret ways | Working | Locks, traps and odds as the game's program has them |
| Water, mountains and thick forest | Working | Need Swimmers (all), Mountaineers (two), Pathfinders (two) or Walk on Water. Each tried in the original |
| Time | Working | Clock, days and years; a starry sky from nine in the evening to five in the morning |
| Monsters, objects and wall pictures | Working | All painted in Classic, special monsters in their own colours. The 3D views show the pictures on the walls and tint those monsters |
| Map scripts (signs, people, doors, levers, teleports, quests, passwords, mirrors, endings) | Working | Nearly all of the game's script instructions run |
| Combat | Working | The game's own rules, read from its program: who acts when, whom monsters go for, blows, armour, saves, what a wound brings, running, bows. Two styles: the original's own fight screen in Classic, or the Alt-combat system (real time, with a turn-based switch) |
| The Warzone | Working | `xeen/warzone.js` |
| Classic's screens | Working | In Xeen's own frame every screen is the original's, drawn from the player's files: town rooms, hero sheet, belongings, spells, quests, map, control panel, fights, signs, people and messages. Compared dot by dot with DOSBox where noted in our comparison. The window on the world is painted from the game's flat pictures as the original paints it |
| Spells | Working | All 76 of the game's spells, with the game's costs, schools and guild lists |
| Items | Working | Weapons, armour, accessories and magic items with charges; materials, slayers and the game's prices; which class may use what; curses and breakage; made for shops and treasure the way the game makes them |
| Shops and town services | Working | Prices and limits as each World of Xeen town's own screens show them. Smiths buy, sell, mend and identify; taverns have tips and rumours |
| Conditions | Working | All sixteen of the game's, death and eradication included; what the hours do to them, and what a temple asks |
| Ground effects (lava, falling from the sky and clouds, deep water) | Working | Levitate and Walk on Water work |
| Sound effects and voices | Working | From the player's own files, the AdLib effects (steps, doors, blows, spells) included |
| Music | Working | The game's own songs, chosen as the game chooses them and played as its Sound Blaster Pro driver plays them, on the shared AdLib chip (`audio/adlib.js`): close to recordings of the original, not exact |
| The CD's spoken lines | Working | People speak from the player's own CD tracks: GOG's `MUSIC` folder, or a disc image with its sound in it (`.bin` with `.cue`, `.nrg`) |
| Intro, ending and other films | Working | The company signs, opening, title menus, the films at towers, mines, dungeons, the sphinx and town gates, and the endings with their score, each compared with the original beside it |
| Saving | Working | In the browser: an automatic save for each set of game files, and ten named ones. Any of them can be put in a file and brought back |
| Mods | Working | Loaded on Xeen's own loading screen: rules by entry, and pictures, sounds and music in place of the game's |

## Modding

| Part | Status | Notes |
|---|---|---|
| Vanilla rulesets for World of Xeen and Swords of Xeen (`rulesets/xeen`, `rulesets/xeen-swords`) | Working | Items, spells, monsters and characters, read from the player's own game by `tools/xeen_ruleset.py`; `OPTIONS.md` lists the options. Mods override entries by id, in the same way as OpenXcom rulesets |
| Vanilla rulesets for Ultima Underworld I and II (`rulesets/underworld/*/*.yaml`) | Working | The player reads them each time it starts; mods go in a `MODS` folder, one folder per mod, loaded in Step 2 of the loading screen |
| Mods replace graphics, sounds and maps | Planned | The ruleset side works first |
| Own Rabblings games in YAML | Working | `docs/MODDING.md` and `docs/AI-GUIDE.md` |
| Sprite sets for re-drawing art | Working | In the Asset Viewer: one picture per set, with a 1-pixel grid and a rules file for cutting it back up |
| Ruleset checker | Planned | One checker shared by the engine (errors shown when a mod loads), a "Check my mod" page in Rabblings Tools, and JSON Schemas so VS Code (with the YAML extension) underlines mistakes as you type |

## Not supported

- Any game data inside the engine or the website. Players bring their own files.
- Network play.
- Saving to the cloud: saves stay in the player's browser.
