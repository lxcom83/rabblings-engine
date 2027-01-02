# Rabblings Engine

A first-person 3D engine for the browser, built on Three.js. It is planned to run three things. Only the first exists so far:

1. **Doom maps (working, in the Map Lab).** Load your own Doom, Heretic or Hexen maps (`.wad` or `.pk3`) and walk them with Rabblings materials, or with the file's own art.
2. **World of Xeen (planned).** Play Might and Magic: World of Xeen from your own game files, with its own rules, art and story. You walk freely like the later Might and Magic games instead of stepping square by square, and a Classic mode keeps the original one-square steps.
3. **Our own games (planned)**, starting with a Rabblings Ascension demo.

We ship no maps, art, music or text from any other game. Players load files they own, and those files stay on their device.

## Rules for working on the engine

Anyone adding a game to the engine or changing it, people and AI helpers alike, follows the **Master Rules** in `docs/MASTER-RULES.md` (version 1.12). They are also on the web as `docs/rules.html`. Where any other document here disagrees with them, the Master Rules win. `CONTRIBUTING.md` says how to submit work.

## Making games

- `docs/MODDING.md`: the game format (YAML files in a zip) that the map builder saves and loads, with examples from the sample game.
- `docs/AI-GUIDE.md`: rules, a template that loads cleanly, and a checklist for AI helpers writing games.
- `docs/index.html`: both guides as one web page, with the example games as zips. Made by `node tools/build_docs_site.js`: run it after changing the guides or the sample game.

## Controllers and controls
Every game in the engine works with Bluetooth or USB game controllers (Xbox, PlayStation, Switch Pro and others the browser knows): pair it with the phone, tablet or computer, open a game and press any button. The **View / Share** button, or the Controls button in each game, opens the setup panel, where players can:
- change any controller button or stick, and any keyboard key, for any action (each controller keeps its own layout, per game);
- choose how they play: on-screen touch buttons on Auto (hidden while a controller is connected), always shown, or off, for every game or just one;
- set the look stick, look speed, up/down direction and stick dead zone.

In menus and messages the d-pad or left stick moves between buttons, A (Cross) picks and B (Circle) goes back. Settings stay in the player's browser. The shared code is `input/pad.js`; a game lists its actions in one `RabPad.setup` call (see the notes at the top of that file).

## Folders

| Folder | What it holds |
| --- | --- |
| `import/doom/` | Doom-engine map reader (`wad.js`), level builder (`wadmesh.js`) and the Map Lab test page (`wadlab.html`) |
| `xeen/` | World of Xeen player (being built; see its README) |
| `underworld/` | Ultima Underworld I and II player (early test; see its README) |
| `doom/` | Doom II, TNT and Plutonia as the originals played (early test; see its README and ORIGINAL-VS-OURS) |
| `import/iso.js` | Reads files from CD images, for any game that comes on one |
| `input/` | Game controllers and control mapping shared by every game (`pad.js`) |
| `fx/` | Fight effects shared by every game: projectiles, hit bursts, damage numbers, the target ring and health bar, the crosshair (`fx.js`) |
| `ui/` | Shared interface art (bronze and pixel skins) and `skin.js`, which puts it on buttons |
| `lib/` | Small helpers shared by every game. `gamefolders.js` remembers where a player keeps a game's folder (the location only, never the files) so they can reopen it in one click |
| `tests/` | Node and browser tests. They use hand-made test files, never game files |

## Map kinds

The engine builds every world from three kinds of map, joined by doorways:

| Kind | Used for |
| --- | --- |
| Rooms (floor and ceiling heights per room, Doom style) | Doom maps, Ascension dungeons |
| Tile grid with smoothed terrain | Xeen outdoors |
| Tile grid rooms | Xeen towns, castles and dungeons |

## Tests

```
node tests/wad_fixture.js <dir>
NODE_PATH=<folder with three> node tests/wad.js
python3 tests/wad_lab.py <dir> <three r128 three.min.js>
node tests/menu.js
node tests/underworld.js
node tests/doom.js
node tests/shared.js
node tests/xeen.js
node tests/xeen_saves.js                                # World of Xeen: the original's own saved games read and written on hand-made files, whole and damaged; what a mod's settings ask for
node tests/xeen_saves_page.js                           # the same in the page (needs Playwright)
node tests/roa2.js
node tests/flight.js
node tests/realism.js                                    # the flight games' shared realism: each setting flown or fought for and measured, the slider's places, the score factor
node tests/redbaron.js
AOTD_DIR=<game folder> node tests/aotd.js               # Aces of the Deep: the readers (without AOTD_DIR, only what needs no game files)
node tests/rbcareer.js [Data folder]                    # Red Baron 3D: the pilot's career, its rules, and a career flown and saved
RB3D_DATA=<Data folder> node tests/rbdamage.js          # Red Baron 3D: the planes' damage tables and their turning into rabblings-damage/1 (skips the game's own without RB3D_DATA)
node tests/rbsound.js [Data folder]                     # Red Baron 3D: its sounds' rules and ruleset on made-up sounds; the Data folder checks every file it names
python3 tests/rbsound_page.py <game folder>             # Red Baron 3D's sounds in a real browser, on a desktop and a phone (the folder holding Data)
python3 tests/rbrooms_page.py <game folder> [--shots DIR]   # Red Baron 3D's menu rooms in a real browser: every room used, a single mission flown, desktop and phone
node tests/rbsingle.js [game folder]                     # Red Baron 3D's own single missions: every one decoded, checked against the game's tables and maps, written back, started
python3 tests/rbsingle_page.py <game folder> [--shots DIR]  # three of the game's single missions flown in a real browser: the flights in the air are the file's
python3 tests/realism_page.py [--shots DIR] [--aces <folder>] [--rb <folder>]   # the Realism panel and a flight by it in Skies, Earth Defence, and with the player's folders Aces Over Europe and Red Baron 3D; desktop and phone
node tests/xint.js                                      # X-COM Interceptor's readers on made-up files; XINT_DIR=<game folder> adds the player's own copy
node tests/thunder.js
node tests/entomorph.js
node tests/parts90.js                                  # the readers of 1990s discs, archives, pictures, letters and pointers, the painter, a finger as a mouse, Entomorph's own saves: made-up data
node tests/quarantine.js
node tests/films.js
node tests/ascension.js                                 # Ascension's pace and rules (ascension/feel.js)
python3 tests/ascension_page.py [screenshots folder]    # Ascension's demo in a real browser
python3 tests/ascension_kilnworks_win.py                # the first demo can still be won
node tests/ascension_map.js                             # a map from the map editor turned into what Ascension plays, and the show map
python3 tests/ascension_cinderfall.py [screenshots folder] # Cinderfall walked from its start to its rift in a real browser
python3 tests/editor_ascension_page.py [screenshots folder] # the map editor's game settings and triggers, and playing a map from it
node tests/editor.js
node tests/editor_drawn.js                             # the map editor's drawn rooms: making, joining, splitting, walking, saving
node tests/editor_doom.js                              # Doom-engine maps opened in the map editor (a hand-made WAD, no game files)
python3 tests/editor_page.py [screenshots folder]      # the map editor in a real browser
python3 tests/editor_drawn_page.py [screenshots folder] # its Draw tool in a real browser
node tests/skies.js                                    # Theatres of War, Air: our own level and missions flown without a page; what a flight gives back when it ends
node tests/planes.js [-v]                              # our planes, each flown against its published figures; gunners and turrets; the heavy bomber's start in the air
node tests/damage.js [-q]                              # damage by part (flight/damage.js): a round finds its part, a lost panel, the engine, a leak, fire, wounds, overload, a table from outside, the old rule
node tests/missiongen.js [-v]                          # the Great War by the month: the roster, the moving front, and every mission the generator can make
node tests/scatter.js                                  # the scenery: woods, hedges and buildings placed, drawn, knocked down and given back
node tests/foo.js [-v]                                 # foo fighters
node tests/markings.js [-v]                            # the markings code (kept in the repository, loaded by no page)
node tests/deep.js [-v]                                # Theatres of War, Sea: the boat, torpedoes, ships, escorts and a patrol, without a page
node tests/ocean.js [-v]                               # the shared sea
node tests/edefence.js                                 # Theatres of War, Earth: the ruleset, mods laid over it and what a mod may not do, the globe, an interception
python3 tests/skies_page.py [screenshots folder]       # Air in a real browser: the menu, free flight, the intercept, every plane, a phone
python3 tests/skies_campaign_page.py [screenshots folder] # Air's Great War menu in a real browser: Date, Side, Task, Generate, balloons, two-seaters
python3 tests/deep_page.py [screenshots folder]        # Sea in a real browser: the menu, a free sail, a patrol, a phone upright and on its side
python3 tests/edefence_page.py [screenshots folder]    # Earth in a real browser: the globe, an interception flown, mods, a kept game carried on, a phone
python3 tests/pad.py <three r128 three.min.js>        # game controllers, with a pretend controller
python3 tests/view3d.py                               # the shared 3D view: full view, field of view, upscaling (needs a local server on port 8123)
```

## Credits

Music, code and pictures from other people are listed in `CREDITS.md`, and on the website at https://rabblings.com/credits.html.

## Licence

PolyForm Noncommercial 1.0.0, the same as Rabblings. See `LICENSE.md`. All code is our own, apart from three.js in `lib/three` (MIT licence). The Xeen player does not copy code from ScummVM or other projects.
