# The engine's parts for newer games

Every part below is shared: it knows no game by name, needs nothing outside this folder, and can be used by itself. Each file starts with a short list of what it can be asked to do. They were made for games newer than the ones the engine plays today, and for our own games; the older games use only the looks, and only when the player chooses them.

See them all at work in `showcase/index.html` (the Old Keep). Its art, sounds and creatures are made by the engine itself.

| Part | File | What it gives |
|---|---|---|
| Modern looks | `render/looks.js` | Lamps and sunlight with shadows, surface depth, soft corners, glow, haze, mist, colour. It works on the finished picture, so any game can have it with one line. Off means exactly the old picture |
| A game's looks | `render/gamelooks.js`, `rulesets/<game>/looks.yaml` | Which places have which mood, and which things give light. Plain YAML |
| Sky | `render/sky.js` | Sun, moon, stars and clouds by the hour, and the light they give |
| Particles | `render/particles.js` | Rain, snow, dust, leaves, fireflies, fire, smoke, sparks, splashes, magic |
| Land | `render/terrain.js` | Hills from heights, ground pictures blended by height and steepness, water, trees and grass, shaping by brush |
| A flat field for 2D games | `render/field2d.js` ([FIELD2D.md](FIELD2D.md)) | A 2D game's 256-colour pictures as sheets in the ordinary 3D scene: dot for dot seen straight on, and the camera may lean over them. Made for Entomorph, used by BattleTech too |
| Models | `render/models.js` | `.glb` models with bones. One "actor" is a model or flat pictures; the game asks for "walk" or "attack" either way |
| Solid worlds | `world/solid.js` | Rays, line of sight, and bodies that walk, step up, jump, swim, climb and slide through any shape; things that fall, bounce and roll |
| Path-finding | `world/nav.js` | The way round walls, up stairs and over bridges, in maps of squares or in any solid world |
| Sound that comes from somewhere | `audio/space.js` | Direction, distance, muffling behind walls, echo by the size of the room |
| Made-up sounds | `audio/foley.js` | Fire, wind, water, steps, doors, creatures, spells: 21 sounds made from sums |
| Amiga disks | `import/adf.js` | Lists and reads the files on an `.adf` disk. `ui/loadscreen.js` opens them for any game that asks with `amiga: true`, also inside zips |
| Amiga and Atari ST pictures | `import/amiga.js` | Bitplanes in the four usual layouts, and palettes |
| A game's disc | `import/gamedisc.js` | One way to a game's files, by folder and name, whether the player gave a CD image with its track list, a folder or a zip; and its music tracks, from the track list or from song files beside the game (`Track02.ogg` and on) |
| `.rar` archives | `import/rar.js` | Our own reader for RAR 5. `ui/loadscreen.js` opens them for every game and fetches this file only then. Passwords, older kinds and split archives are refused in words |
| Smacker films | `import/smk.js` | `.smk`, as many 1990s CD games have them |
| IFF pictures | `import/iff.js` | Deluxe Paint pictures with their turning colours, the parts of any IFF file, and packed runs both ways |
| Macintosh letters | `import/macfont.js` | Bitmap fonts of old Macintosh tools, in either byte order |
| Pictures in Windows programs | `import/winres.js` | Mouse pointers, bitmaps and words out of a 32-bit `.exe` or `.dll`, and a pointer as the page's own cursor |
| A 256-colour painter | `render/paint8.js` | Clipped, see-through, mirrored, shaded and recoloured pictures on a picture of colour numbers, with no browser needed. Shown by the flat field |
| A finger for a two-button mouse | `input/finger.js` | Hold is one button, a tap the other, a second finger taps while the first holds; in menus a click |
| Long text made small | `lib/pack.js` | At once, for the browser's small store. `RabSaves.open({pack: true})` keeps a game's saves with it: Entomorph's longest became eight times smaller. Files a player exports stay plain. With `parts` too, what has not changed since the last save is not packed again: Entomorph's longest save went from over a second to a few thousandths |
| Testing tools | `ui/testing.js` | Debug, God mode and Go to for the menu's Testing tab, as the Master Rules ask of every game. The game says where the player is, what God mode does and how to get to a level; off at every start; what was used marks the saves "(tested)". First user: Entomorph |
| The game's manual | `ui/manual.js` | A Manual tab in the shared menu: the player's own PDF, found among their game files or chosen by hand, with pages, zoom and a search. For scans, a game may bring its own list of subjects by page (`entomorph/manual.yaml`), never the manual's words. Uses PDF.js (`lib/pdf`), fetched only when a manual is opened |
| A small round map | `ui/minimap.js` | A round map for the corner of any game's screen: the game hands over its land as one picture and says what has been seen; three sizes by a click, others as dots. `ui/automap.js` keeps the memory, `entomorph/mapview.js` is an example of the game's side |
| CD track lists | `import/cue.js` | Where each track of a raw CD image begins (`.cue`), and cutting out the music |

## Giving a game the modern looks

1. Load `render/looks.js` and `render/gamelooks.js` after `render/view3d.js`.
2. Write `rulesets/<game>/looks.yaml` (copy a neighbour's).
3. Call `RabGameLooks.start({...})` with where the lamps are, what sort of place this is, and a function that stops the game darkening its own picture. That last one matters: a game that already fades into the dark comes out far too dark otherwise.

It starts on Classic. To try it in any game now, add `?looks=1` to the address; `?looks=0` turns it off again.

## Things to know

- **Models:** save one `.glb` with everything inside it. A model that points at other files is refused, in words, because the engine never fetches anything by itself. Clips are found by name ("Walk_Cycle", "Bite01"), and a model with no clips still bobs, lunges and falls. `showcase/scamp.glb` is a sample to open in Blender.
- **Speed:** the looks step down by themselves on a slow machine (high, medium, low). `L.stats` says where they are.
- **Units:** pass `unit`, the number of world units in a metre, or lamps will be too strong or too weak.
- **Tests:** `node tests/world.js`, `python3 tests/modules.py`, `python3 tests/showcase.py`.

## Migration notes

- `thunder/smk.js` is now `import/smk.js` (the same reader, for any game). `mw2/mwdisc.js` still works as before, over `import/gamedisc.js`.
- `ui/loadscreen.js` opens `.rar` archives for every game, and mods packed as `.rar`, with the same limits as zips; a page has nothing to add.
- `ui/menu.js`: a game with more than twelve save places shows the used ones and the next free one.
- `ui.sound` in `underworld/game.js` now also says where a sound happened (x, y, z). A page that ignores the extra words works as before.
- `audio/mixer.js` gained `buffer(name)`, `setMusicVolume(0..1)`, a third state for `music` (a song played once), and takes songs already read as well as XMI bytes. Older calls work as before.
- `lib/three.min.js` is gone; use `lib/three/three.min.js` (the same file).
- The map editor gained a kind of thing called `lamp` (names: torch, fire, lantern, crystal, glow). Older maps are not affected; a game that does not know lamps can leave them out.

## Not done yet

- The modern looks are an option in Xeen's own panel. Underworld, Thunderscape and Quarantine declare it (and, for the first two, "Where sounds come from") with their other options, but the panel that shows those is still to be agreed. Doom and Star Trail take only `?looks=1`.
- Quarantine, Doom, Xeen and Star Trail do not use the directional sound yet.
- Trees and other flat things cast no shadow of their own shape.
- Rooms beyond closed walls are still drawn. Today's maps are small enough for that; very large ones will need it.
- Playing together, headsets, and saves that follow you between devices.
