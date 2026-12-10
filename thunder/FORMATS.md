# Thunderscape file formats (our own notes)

Worked out by us from the game's files and from reading how its program loads them. No code was copied from anyone. Nothing from the game is in this repository: players load their own copy, and it never leaves their device.

## The CD image (GOG `game.gog`)
A raw CD image: 2352-byte sectors, MODE2, data at +24, ISO 9660. The game is under `THUNDER/`: `THUNDER.DAT`, `THUNDER.GLB` and 22 `*.MAP` files. `thunder.js` (`openImage`) reads only the parts it needs, straight from the file.

## THUNDER.DAT
`u16 count, u32 directory`. Each entry: `u32 offset, u32 size, u32 name offset` (from the directory start). Marker entries group the pictures: palettes, flats, walls, monsters, objects, sprites, text, slugs.
- Palette: 768 bytes, 6-bit colour. `genpal` is the main one.
- Flat (floor/ceiling): 64x64 raw bytes.
- Wall: `u16 height/4`, 64 `u16` column offsets, columns of `4*h` bytes from byte 130.
- Sprite: `u16 centre, u16 width`, column offsets; each column is runs of `(top, length, pixels)` counted from the bottom. Colour 0 is see-through.
- `slugN`: lines spoken by characters (script event 78).

## Sound (installed game folder) and voices (CD)
- `SOUND/<n>.MEL`: a 24-byte header of six numbers, then 8-bit unsigned sound. The numbers: 0; the rate, or -1 for a random rate between the third (high) and fourth (low) numbers so a repeated sound varies; the two rates; 1 to play once or -1 to loop until stopped; a volume change. Numbers: 1-4, 1001-1135 (effects the maps use), 2000-2032, 10001-30040 (creatures). `.BNK` and `.RPT` are the game's bank lists.
- `VOICE/<n>.RAW` on the CD: 8-bit unsigned spoken lines, 22050 a second, numbered like the `slugN` lines they go with.
- Doors play 1000 + their sound number, 1117 when they have none.

## MAP files
Tagged chunks: 4-byte name, `u16 version`, `u32 size`. In order: MAP, MAPC, MAPF, MAPN, MAPW, MAP1, MAP2, CUBE, OBJ, OTXT, DOOR, DTXT, ITEM, ITXT, MON, TTXT, TRIG.
- Maps are 64x64 squares. Heights are in wall pixels; a square is 64.
- MAPF/MAPC/MAP1/MAP2: floor, ceiling, slab underside, slab top. Picture and height per square; a square's height is its north-west corner, so floors slope. Ceiling 4000 is open sky.
- MAPN/MAPW: walls on each square's north and west edge: front and back picture, bottom, height, picture offset.
- CUBE: 56-byte blocks (lifts, steps, levers, plaques). `u16 id` (pieces that move together share it), `u16 x, y` (64 per square), `i16 z` (bottom), `u8 width` at 8, `u8 depth` at 10, `u16 bottom flat, top flat` at 12, four side walls (north, east, south, west) at 16, height = `u16 at 26 - u16 at 24` (0 = the side picture's height), `u8 flags` at 28.
- OBJ, DOOR, ITEM, MON: things with x, y, z (64 per square) and a picture.
- DOOR records: x, y is the corner of the door's square; the front picture by name (`wallN`) at +0x1b, front and back as picture numbers at +0x25 and +0x27 (lump numbers; the walls start at 207), a flags byte at +0x29.
- Doors in the game (from its door loop): state shut 0, open 1, closing 2, opening 3; an open amount from 0 to 63 (or the door's height) that grows by its speed each tick; flags say which edge (north or west), whether it slides up, down or sideways, whether it is locked (8) and whether it stays open (32). An open door shuts itself after 200 ticks unless it stays open, and waits if someone is in the way. Where these flags sit in the file record is not pinned down yet, so the player works out the edge from the map and slides every door up.
- MAP: `u16 width, u16 height`, then five 64x64 byte layers. Layer 1 is each square's light (signed: higher is darker; the map editors' filler value is often 100). Layer 3 is its light group (0-15); the game keeps it in a per-square word whose high byte is layer 4. Layers 0, 2 and 4 are not yet known.

## Light
Read from how the game's renderer works:
- `THUNDER.DAT` `fadetob0`-`fadetob5`: 127 rows of 256 colours, one table per palette (`genpal`, `pal1`-`pal5`). Row 63 is the picture as drawn, row 0 is white, row 126 is black.
- Darkness of a pixel = `5 + 4 x (square light + group level) + distance` (distance in wall pixels, 64 a square), kept between -640 and 639. Row = `63 + darkness x 63 / 640`. So an unlit square fades to black 10 squares away, and negative light brightens toward white.
- Walls, floors and ceilings take the light of the square being drawn. Objects and doors carry a light of their own in their records (not yet read).
- A per-square "passing light" from spells and missiles is added each frame (not done yet).
- Light groups: 16 levels that start at 0 on each map and that script event 28 sets. Each group runs on its own clock of game ticks.

| Event 28 bytes | Meaning |
|---|---|
| 0 | group (0-15) |
| 1 | type: 0 steady (low), 1 blink (low for time A, high for time B), 2 pulse (hold low for A, ramp to high, hold for B, ramp back), 3 random blink (random times up to A and B), 4 flicker (a random level between low and high, at random times up to B), 5 steady (low) and clears passing light |
| 2, 3 | time A, time B (game ticks) |
| 4, 5 | low and high level (signed) |
| 6 | starting phase |
| 7 | ramp speed for type 2: the level moves by ticks x 2^n (n negative halves instead) |

Ticks are counted once per pass of the game's main loop, so their speed followed the computer it ran on; the player runs 18 a second, about what a fast 486 gave.

## Creatures
- MON records: u16 type, x, y, z (64 a square), the name at +0x19, at +0x2f the creature's entry number in THUNDER.GLB, at +0x48 the experience for beating it, at +0x4a / +0x4c its health now and at most (Giant Bee 20, Shadow Cat 35, Troll 125). Type numbers mean the same creature on every map (15 Mountain Cat, 16 Giant Bee, 9 Troll...).
- THUNDER.GLB: each creature entry has its number (u16) just before its first frame's name, e.g. `sctwlk00` (the Mountain Cat). 35 picture sets. Walking frames `xxxwlkNN`: 5 views (front, front-quarter, side, back-quarter, back), N/5 steps each, view by view; the other three views are mirrored. `xxxatkNN` (attack) and `xxxdthNN` (death) are seen from the front.
- Fights (rule book pages 7-10) are turn based: when creatures reach the party the Combat Menu opens and each character picks an action. The default party is Gonchar (fighter), Delias (healer), Fylo (wizard) and Turoc Luckrider (thief), set up in MAIN.EXE:
  - statistics (Strength, Dexterity, Intelligence, Willpower, Health): Gonchar 21 15 11 10 17, Delias 15 14 15 17 13, Fylo 10 19 20 13 12, Turoc 10 19 13 15 17 (the rule book confirms Gonchar's 15 Dexterity and Fylo's 20 Intelligence);
  - health points start at the Health score and mana at Intelligence;
  - character record: name at +0, statistics at +0x14 and +0x1e, health at +0x28/+0x2c/+0x78, mana at +0x154/+0x158/+0x80, 18 skills as words at +0xc0..+0xe2 (the rule book's 12 combat and 6 non-combat skills; the order is being matched), race at +0xee, gender at +0xef (1 male, 2 female), and starting items from a table of item numbers.
  - Skill rules from the rule book: a combat skill works at its points or at Dexterity if that is higher (Intelligence for non-combat skills); another attack per 150 points (100 for martial arts).

## Scripts (TRIG and TTXT)
TRIG starts with a 64x64 grid of `u32` (non-zero = scripts here), then the scripts in square order (x outer, y inner). Square 63,63 holds shared scripts. Each script: id, name, conditions (`u16 type` + 20 bytes) and events (`u16 type` + 20 bytes plus a link).
TTXT holds the map's texts: `u16 id, u16 length, text`. `~(1*word)` marks an answer button.

What we know so far:

| Event | Meaning |
|---|---|
| 33 n | show map text n (a question if it has answer marks) |
| 78 n | a character says line n (`slugN`) and speaks it (`VOICE/n.RAW`); lines queue up |
| 29 n / 86 n | play `SOUND/n.MEL` / stop it (for looping sounds) |
| 15 type square height a b | make one creature of that type on the square (the game allows 50 at once); a and b are not known yet |
| 94 | ask the waiting question now |
| 13 n | the events for answer n start here |
| 14 n | jump to mark 13 n |
| 14 -v | jump to the mark numbered by flag v; carry on if there is none |
| 19 / 20 sq | open / shut the door on square sq (y*256+x) |
| 21 / 22 sq | lock / unlock it |
| 10 x y h | set the floor height of square x,y |
| 80 n / 81 n | names a shared script / runs it |
| 50 v x [1] | set flag v to x; with 1 after it, to the value of flag x |
| 25 x y z map facing | move the party (map 0 = this map; facing 65535 = keep) |
| 34 n v s axis | move block n: axis 0 slides along x to v, 1 along y, 2 up or down to height v; s is the speed |
| 1 n | wait a moment |
| 28 ... | set a light group (see Light) |
| 72 dir repeat strength x y | push the party: dir 0 north, 1 north-east, round to 7 north-west; strength in height units (64 a square). With repeat, a current that pushes every tick while the party stays on square x,y (rivers, slides); without, one shove. x or y can be a flag (negative) |
| 67 ? eye | in water: the party's eyes stay this high above the surface (50 is normal, smaller is deeper). The first number is not known yet |
| 66 | out of the water: eyes back to normal |
| 70 square layer | remove a slab face on that square (1 underside, 2 top): weak floors and pit traps give way |
| 11 x y edge front back bottom | put a wall on that edge (1 north, 0 west) with these pictures and bottom height; its height is the picture's |
| 2 sq / 3 sq | work the door on square sq (open or shut) / lock or unlock it |
| 73 v / 74 v | add 1 to flag v / take 1 from it |
| 9 x y distance edge speed | slide the wall on square x,y (edge 0 west, 1 north) up or down by distance; speed 0 at once, otherwise 4 units a step, a step every speed-1 ticks |
| 12 square edge | remove that wall (edge 1 north, 0 west): it can be walked through |
| 82 block picture | the block's sides showing this picture switch to the next one, and back (levers, buttons) |
| 52, 53, 62, 83, 84 | item, gold, experience, joins, leaves (guesses) |

| Condition | Meaning |
|---|---|
| 1 | standing on square (y*256+x) |
| 4 | the player uses the square |
| 5, 6 | the player steps on / stands on it |
| 28 v x | flag v equals x |
| 29 v x | flag v is below x |
| 37 n | the player uses block n (a lever, drawer or plaque); 0 = uses anything on this square |
| 38 sq s | the door on square sq is shut (0), locked (1) or open (3) |
| 36 lo hi | the party's height is between lo and hi |

A script with no conditions runs when the party steps onto its square (and when they use it). Most are currents, wading, pits and teleports.

Anything else is shown in the player's Trigger log as "not done yet".
