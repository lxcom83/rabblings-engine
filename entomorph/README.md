# Entomorph: Plague of the Darkfall

SSI and Cyberlore, 1995, the Windows version 1.0. Open `index.html` through the engine's server and give it your own copy on the
loading screen: the image of its CD (`.bin` **and** `.cue`, which also gives the music), an `.iso`, a zip or a `.rar` of either, or the CD's folder.
Nothing leaves your device.

The original's 640 x 480 picture is painted dot for dot, then shown as flat sheets in the engine's 3D scene (`docs/FIELD2D.md`).

| | |
|---|---|
| What was compared with the original, and what was not | `entomorph-original-vs-ours.md` |
| Every file format and how it was worked out | `FORMATS.md` |
| What was read, used and written | `LICENCE-STATEMENT.md` |
| The numbers it plays by, for mods | `rulesets/entomorph/` |
| The places to compare | `compare.yaml` |
| Tests | `node tests/entomorph.js` (made-up data only) |

## Playing

The original's own controls. Mouse: hold the button to walk toward the pointer, click a thing to use it, talk to it or strike it.
Keyboard control is switched on under Controls. Space strikes or uses. Escape opens the menu. The **Rabblings** button is on that menu, under
the original's own five.

- **A finger:** hold to walk toward it, tap to use or strike; in lists and talks a tap is a click. Buttons for what the keys do lie at the edge.
- **A controller:** the stick walks; in lists and panels it moves a pointer. Names are written in a box with the device's own keyboard.
- **Saves:** the Saves tab keeps thirty (packed small: about 140,000 characters for one that has been everywhere, where a browser gives a site about five million), and also reads and writes the original's own `SAVEn.DAT`.
- **Testing (ours, off at every start):** a Debug box, God mode (no harm, health and mana stay full) and Go to map. A save made with them is marked "(tested)".
- **Full screen (ours, off in Classic):** the world fills a wide screen, with the game's own tubes at the sides and its buttons below; talk, lists and the game's menu lie over it.
- **Painted frame, small map, easier levers (ours, off in Classic):** a frame of our own pictures round the full screen; a round map of what has been on the screen, kept in the saves; and levers and doors that answer from a little further up or down.
  The game still plays by its own window, so nothing gets harder or easier, except that things asleep while out of sight wake at the wider edge.
- **Manual:** the Manual tab opens the player's own copy (a PDF), with a search.
- **How it plays (ours, off in Classic):** sharper pictures (crisp 2x, crisp 4x or smooth), and keys in lists.

## Code

| File | What it does |
|---|---|
| `formats.js` | The game's files. `import/gamedisc.js` finds them on the disc image, in a zip or in a folder |
| `origsave.js` | The original's own saved games, read and written |
| `things.js` | Records of all things in the world, their boxes, pictures, order, and moving and bumping |
| `acts.js` | What each thing is doing from one step of the clock to the next: walking, routes, fighting, carrying, dying |
| `script.js` | Runs the game's own scripts, all 166 instructions |
| `spells.js`, `hero.js`, `sim.js` | Spells; the hero's controls; the clock, worlds, camera, fades and saving |
| `wide.js` | Full screen: what is shown round the game's own window, and where a press lands |
| `painted.js` | The painted frame: where its pieces lie, and which of the game's own buttons is under each |
| `mapview.js` | What the small map needs to know of a world |
| `manual.yaml` | Our own list of subjects for the manual's search, by page |
| `scene.js`, `panels.js`, `front.js` | Painting, with `render/paint8.js`: the world, the frame, windows and lists, the title and endings |
| `sound.js`, `pointers.js`, `rules.js` | Sound through the shared mixer; the game's mouse pointers; the ruleset |
| `main.js` | The page: loading, showing, hearing, pressing, saving |

All but the last three run without a browser, so the whole game can be played in step with the original by a script.

Shared pieces used: `ui/loadscreen.js`, `ui/menu.js`, `ui/options.js`, `lib/saves.js`, `lib/gamefolders.js`, `import/iso.js`, `import/zip.js`,
`import/cue.js`, `import/rar.js`, `import/gamedisc.js`, `import/iff.js`, `import/macfont.js`, `import/winres.js`, `import/smk.js`, `mod/yaml.js`, `mod/mods.js`, `audio/mixer.js`, `input/pad.js`, `input/finger.js`, `render/view3d.js`,
`render/field2d.js` and `render/paint8.js`. What each gives: `docs/PARTS.md`.
