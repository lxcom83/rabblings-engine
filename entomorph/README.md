# Entomorph: Plague of the Darkfall

SSI and Cyberlore, 1995, the Windows version 1.0. Open `index.html` through the engine's server and give it your own copy on the
loading screen: the image of its CD (`.bin` **and** `.cue`, which also gives the music), an `.iso`, a zip of the CD, or the CD's folder.
A `.rar` has to be unpacked first. Nothing leaves your device.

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

## Code

| File | What it does |
|---|---|
| `formats.js` | The game's files. `disc.js` finds them on the disc image, in a zip or in a folder |
| `things.js` | Records of all things in the world, their boxes, pictures, order, and moving and bumping |
| `acts.js` | What each thing is doing from one step of the clock to the next: walking, routes, fighting, carrying, dying |
| `script.js` | Runs the game's own scripts, all 166 instructions |
| `spells.js`, `hero.js`, `sim.js` | Spells; the hero's controls; the clock, worlds, camera, fades and saving |
| `draw.js`, `scene.js`, `panels.js`, `front.js` | Painting: the world, the frame, windows and lists, the title and endings |
| `sound.js`, `pointers.js`, `rules.js` | Sound through the shared mixer; the game's mouse pointers; the ruleset |
| `main.js` | The page: loading, showing, hearing, pressing, saving |

All but the last three run without a browser, so the whole game can be played in step with the original by a script.

Shared pieces used: `ui/loadscreen.js`, `ui/menu.js`, `ui/options.js`, `lib/saves.js`, `lib/gamefolders.js`, `import/iso.js`, `import/zip.js`,
`import/cue.js` (new), `mod/yaml.js`, `mod/mods.js`, `audio/mixer.js`, `input/pad.js`, `render/view3d.js`, `render/field2d.js` (new) and
Thunderscape's `smk.js` for the films.
