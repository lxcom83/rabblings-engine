# World of Xeen file notes

Our own notes, worked out by reading the player's files and checking the results by eye. Used to write `xeen.js`.

## Archives (.CC and .CUR)
- 2 bytes: number of entries. Then 8 bytes per entry: name number (2), position (3), size (2), unused (1).
- The entry list is scrambled: for each byte, rotate left by 2, then add a key that starts at 0xAC and goes up by 0x67 each byte.
- Names are not stored. The name number is made from the upper-case name: start with the first letter, then for each next letter rotate the 16-bit total left by 9 and add the letter.
- File contents in `.CC` are XORed with 0x35. `.CUR` (the starting state of the maps) is not scrambled.
- Maps live in `XEEN.CUR` / `DARK.CUR`; art and the monster list live in `XEEN.CC` / `DARK.CC`.

## Maps (`maze0NNN.dat`, `mazexNNN.dat` for 100+), 892 bytes
- 256 x 2 bytes: one per square, row by row, y going north. Four 4-bit wall numbers: west (low), south, east, north (high).
  Outdoors the same bits mean: ground type (low), scenery such as mountains and trees (next), a feature (next).
- 256 bytes: square flags; the low 3 bits pick the floor from the floor-number-to-surface list (0 = the style's usual ground).
- Map number, then the maps to the north, east, south and west (2 bytes each), two flag words (0x8000 in the second = outdoors).
- 16 bytes wall-number-to-type, 16 bytes floor-number-to-surface, then more settings. Byte 826 is the indoor style: town, cave, tower, castle, dungeon, sci-fi.

Checked against the real game: the squares you can see are drawn with the wall style and floor table of the map you are standing in, even where they belong to a neighbouring map (Vertigo's east half is a separate map whose own table says dirt, but the game shows cobbles).

## Map contents (`.mob`)
- 16 object picture numbers, 16 monster types, 16 wall-picture numbers (255 = unused).
- Then objects, monsters and wall items: 4 bytes each (x, y, which, direction), each list ending with four 255s. Positions can run past 0-15 into neighbouring maps.

## Monster list (`xeen.mon`, `dark.mon` in DARK.CC)
- 60 bytes per monster: name (16 bytes) first; byte 47 is the picture number (`NNN.mon`).

## Pictures (sprites)
- 2 bytes frame count, then 4 bytes per frame: two piece offsets (the second may repeat the first).
- A piece: x, width, y, height (2 bytes each), then lines. Each line starts with its length; length 0 means "skip the next N+1 lines".
- After the length: the start x, then commands. Top 3 bits of the command byte:
  0-1 plain pixels (count = byte + 1); 2 one colour repeated (low 5 bits + 3); 3 copy earlier bytes (2-byte distance back, counted from just after those 2 bytes; low 5 bits + 4);
  4 two colours alternating (low 5 bits + 2 pairs); 5 transparent gap (low 5 bits + 1); 6-7 a colour ramp.
- Palettes (`mm4.pal`): 256 x 3 bytes, 0-63.

## Art names found so far
- Indoor walls: `f<style>1.fwl` (plain, torch, alcove), `f<style>2.fwl` (doors, grates, stairs, crest, gates), `s<style>.swl` side views.
- Floors `<style>.gnd`, ceilings or sky `<style>.sky`, ground `<surface>.srf`, outdoor scenery `<name>.wal`, sky `sky.sky`.
- Monsters `NNN.mon` (attacks `NNN.att`), objects `NNN.obj`. `<style>.til` are automap tiles.
- Object pictures 100 and up (outdoor landmarks: towns, towers, caves, pyramids, statues) are not found under `NNN.obj`. The game's file-name pattern has a letter slot; the archive number for these matches `NNN.0bj` (with a zero), so we look them up that way. Checked against the real game: 106 is a town, 107 a stone block with a door.
- Objects can have several frames for different sides. Frame = (direction you are facing − the object's direction) & 3. With 3 frames the last side reuses frame 1 mirrored; with 2 frames, frame 1 is every side but the front. Checked: the block at map 12 (6,6) shows its plain back from the south, as in the real game.
- Which wall number shows which picture is still a guess (see `WALL_LOOK` in `xeen/index.html`).
