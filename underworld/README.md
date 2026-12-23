# Ultima Underworld I and II

Open `index.html` through a web server and give it your own copy: the GOG folder's `game.gog` holds both games, or choose a folder that has `DATA`, `CRIT` and `SOUND`. Nothing is uploaded. Saves stay in the browser.

## What works

| Part | Notes |
|---|---|
| Start-up | The publisher screens, the title film, the main menu (Introduction, Create Character, Acknowledgements, Journey Onward) and the intro films with their voices, drawn from the games' own pictures, fonts and films |
| Both games' levels in 3D | Slopes, diagonal walls, bridges, doors, portcullises, secret doors, pillars, furniture and wall pictures, moving water and lava. 9 levels in the first game, all worlds in the second |
| Moving | Free movement: walk, run, jump, fall, swim, drown, levitate and fly. You run by default; hold Shift to walk carefully and stop at ledges. Speeds, the start, carrying limits and light were checked against the original running in DOSBox |
| Making a character | The games' own character screens, laid out as in the original: classes, skill choices, dice, faces, handedness, Standard or Easy |
| Sound | The games' own AdLib music and sound effects, played by our own sound-chip code and checked against DOSBox recordings; music follows the mood (exploring, fighting, danger) |
| Light | Darkness falls off as the games' own light tables say (measured against DOSBox); torches and lanterns only shine from your hands or shoulders and burn down; the second game lights the view by the square you stand on |
| Things | Pick up, wear (armour is drawn on the body picture), stack, bags within bags, weight, quality, keys, lockpicks, food, potions, wands, scrolls, torches that burn down, repairs, joining things together |
| Talking | Every conversation script in both games runs, with answers, typed words, quests, gifts, bartering and demands |
| Fighting | Hold to draw back, let go to strike: bash, slash or stab. Bows and slings. Creatures wander, notice you, call their kin, cast, flee and leave what they carried |
| Magic | Rune bag, rune shelf, the manuals' spells and the hidden ones, enchanted things, three lasting spells at once |
| Traps and triggers | Every trap type, timers, enter/exit and pressure triggers, and the games' one-off puzzle scripts (`special.js`): vending machines, the Void's colour pyramid, the terraforming test, the bullfrog and emerald puzzles, crystal-ball visions and the rest |
| The story | Tyball's and Arial's films, Garamon's dreams while you sleep, the silver tree that brings you back, the first game's ending and credits; in the second game the blackrock gem (key gems, its turning faces, the stepping stones), and waking by the gem when you die away from Britannia |
| Map | Draws itself as you explore; tap it to write notes |
| Saving | Four slots and an autosave |
| Playing on a phone or with a controller | The engine's shared touch buttons and controller setup |

What was compared with the originals, what was not, and every stand-in of ours: `ORIGINAL-VS-OURS.md`. Mods load in Step 2 of the loading screen (see `rulesets/underworld/README.md`).

## Not yet, or not exact

- The second game's scheduled events (SCD.ARK) are read and run by `scd.js`: at the end of a conversation, after moving to another level, and after sleeping, as the original does. `scd.js` follows and is ported from UnderworldGodot's handling (MIT licence, copyright (c) 2023 Hank Morgan; its licence notice is in the file). Its licence was checked: MIT allows this as long as the notice is kept with the code, as it is for `special.js` (Underworld Exporter, same author, same licence). Like that project, ours is partial in the same places: "change a quest" rows do nothing, events are not run while Killorn Keep crashes, and an event that cannot move someone does not try again later. A few special traps whose purpose is unknown (second game 2, 11, 31, 34, 62) still do nothing. `?lab=1` names the unknown traps as they are met.
- The second game's ending film is in the rules but nothing in play calls it yet.
- Film timing is close but not exact: the first game's intro runs about 15% quicker than in DOSBox, and the second game's night-falling and fireworks palette effect is missing.
- Rules marked "(ours)" in `rules.yaml` (when Garamon's dreams come, how often timers tick, the silver tree) are our best reading until checked further.

`?lab=1` adds a level list, a Fly switch and a log of what the scripts do.

## Files

| File | What it does |
|---|---|
| `uw.js` | Reads the games' files. No graphics |
| `rules.js` | Reads the YAML rulesets and lays mods over them |
| `world.js` | Floors, walls and what stops you. No graphics |
| `conv.js` | Runs the conversation scripts |
| `game.js` | The game itself: player, things, creatures, magic, traps, saves, story events. No graphics, so tests can play it |
| `special.js` | The one-off puzzle scripts behind the multi-purpose trap |
| `cuts.js`, `front.js` | Films, fonts, the start-up screens and character making |
| `view.js` | Builds the world for the engine's shared 3D view (`render/view3d.js`) |
| `page.js`, `index.html` | The page: menus, panels, keys, touch and sound |

It runs on the engine's shared pieces: `ui/loadscreen.js`, `render/view3d.js`, `audio/adlib.js` (the AdLib music and effects, which started here), `audio/mixer.js`, `audio/voc.js`, `import/iso.js`, `lib/saves.js`, `mod/mods.js`, `ui/options.js` and `input/pad.js`.

Rules and numbers: `rulesets/underworld/`. Tests: `node tests/underworld.js`. File formats: `FORMATS.md`.
