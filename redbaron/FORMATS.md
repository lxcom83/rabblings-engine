# Red Baron 3D: the game's files, as read here

Read from the files of the GOG release (2.1.0.24) and our own tests; no code from elsewhere. Nothing of the game is kept in the
repository: every byte comes from the player's own install, in the page.

## VOL archives (`rb.vol`, `3dpatch/3dpatch.vol`, the seasons' `3dfall.vol` and `3dwinter.vol`, the multiplayer ones)
`VOL ` u32, then blocks of tag, u32 (size | 0x80000000): `volh` (empty), `vols` (u32 length used, then the names, each ending
in 0), `voli` (14-byte entries: u32 name offset, u32 file offset, u32 unpacked size, u8 packing, u8 1). Each file is a `VBLK`
block whose size is the packed size. Packing 0 is none, 3 is LZHUF (Okumura and Yoshizaki's adaptive Huffman with a 4096-byte
window filled with spaces, matches of 3 to 60, no size at the front). `3dpatch.vol` is read over `rb.vol`.

## Pictures and palettes
PBMP: `head` (version 2, width, height, 8 bits, attributes), `data` (rows kept to 4-byte widths), `DETL`. Also plain 8-bit BMP.
PPAL: `head`, `data` (256 RGBx), `pspl` and `ptpl` (shade and see-through tables, not used yet). `summer.pal` colours planes
and summer ground.

## Material lists (`.dml`)
[u16 30, u16 20, u32 size, u32 count, u32 1], then records [u16 31, u16 20, u32 size] of that many bytes, kept to 2-byte
alignment: u32 kind (2 a colour, 3 a picture), u32, u32 flags (1: palette colour 0 is see-through), three u32, u32 index,
u32 name length, the name. A shape `03 PP 8 D 00.dts` (plane PP, detail D) takes list `03 PP 9 D 00.dml`; `8f00`/`9f00` is
the cockpit. A plane's paint parts (fus, uwt, uwb, mwt, mwb, lwt, lwb, rud, wel, elt, elb: the game's own table, in
Baron.exe at 0x188268) are its pictures `03 PP NN SS.bmp`: NN the part, SS the paint scheme.

## Shapes (`.dts`, 3Space 2.5)
Objects of [u16 type, u16 version 20, u32 size, body]. 101 shape and 71 group: 1, -1, 0, sphere (radius, x, y, z), count,
objects, draw order. 81 part: -1, 0, sphere, count, objects, draw order. 43 mesh: 1, -1, 0, sphere, vertex count, texture
point count, face count; vertices of position and normal (6 floats); texture points (2 floats); faces of 12 u32: four
vertices (a triangle repeats one), four texture points, the vertex whose normal is the face's, material, plane distance
(float), flags. 120 point: -1, 0, 0, x, y, z. 110 flat picture (smoke, fire). A part whose meshes all have the same shape
holds animation frames (the propeller). x across, y forward, z up; about 26.2 units to the metre (measured from wingspans).
The 17 shapes of type 100 (with 70 and 40 inside) are an older form, not read yet.

## Maps (`BARON0.TED` to `BARON4.TED`)
A VOL archive with numbered entries. 100 the header (u32 at 28 and 32: the map's size, 2^18 units a block), 200 the material
lists it was made with (`sbaron.dml` and so on: s, f, w for the seasons), 300 the heights, 262444 the table of blocks,
500+i block i's header, 262644+i block i's data.

The whole map is one tree of seven levels (0 coarsest, 6 finest) under the table of blocks. Everything in it is a 32-byte
entry: a 2x2 of 8-byte cells (top left, top right, bottom left, bottom right). A cell: u16, four corner heights (top left,
bottom left, bottom right, top right), material, 0. If the u16 has 0x4000 the cell is cut in four at the next level, and
its other 14 bits are the number of the entry there that holds the four quarters; the quarters' outer corners repeat the
cell's own (checked on every cut cell of all five maps).

- **The table of blocks** (262444): u32 100, six u32 (a pointer, count, 3, 3, 1, 32), then count entries row by row (64
  for a map of 16 by 16 blocks, 4 for the island's 4 by 4). A cell's 14 bits are the number of its block's header (500+i).
  The blocks are not always in the order of their numbers: Flanders keeps rows 2 to 7 in blocks 256 to 351, added after
  the first 256 and stored last row first (blocks 32 to 127 are an older, different piece of ground that nothing points
  to), and the island's rows run the other way. Alsace has two spare blocks nothing points to.
- **A block's header** (44 bytes): 100, its own number, a state (0 to 2), 3, 0, 6 or 4, two unused, 1, 1, and how many
  levels its data holds: 7, or 5 for Flanders' added blocks (levels 6 down to 2).
- **A block's data**: u32 100, a group of six u32 for each level it holds, from 6 downward (a pointer, count, level, level,
  1 if the level is full, a size), then each level's entries in that order. Levels 0 to 4 are full grids, row by row
  (4 is 32 by 32 cells of 8192 units, 313 m). Levels 5 and 6 (156 m and 78 m) hold only the cells the ground needs: on the
  Marne 143,301 of the 262,144 level 4 cells are cut, and 182,207 of their quarters are cut again.
- **Corners that are not there**: of the nine heights of an entry, the four at the middles of its edges may be 255. The
  cell across that edge is not cut, so there is no corner: the edge runs straight between its ends. That keeps the ground
  closed where fine cells meet coarse ones. Measured over every shared edge of cut cells, 28 of 285,578 are open on the
  Marne, 17 in Flanders, 34 at Verdun, 36 in Alsace and none on the island, all on block edges where the file's two
  blocks disagree by a step.
- **Materials**: the index into the season's list, whose pictures come four times over (picture x 4 + quarter turns); 255
  is none, and the coarser cell's picture carries on. Level 3 cells always have one (626 m: fields, forest, rivers, the
  devastated ground). Level 4 has its own for roads, rails, trenches and aerodromes (about 4 in 100 cells). Level 5 has
  its own for villages and towns (5,647 cells on the Marne, each 156 m): a town on the ground is a patch of these. Level 6
  never has one. A picture covers the whole cell of the level that names it, and finer cells show their part of it: the
  rivers then run on unbroken from one 626 m picture to the next, and neighbouring village pictures meet at their edges
  with a colour step (31) no bigger than between neighbouring dots inside one picture (37).

## Heights
Entry 300 is the map's own table: from byte 36, 255 u32, the height in world units (26.2 to the metre) of each stored
height 0 to 254; the place of 255 holds the largest number there is, since 255 is no height. The Marne's table rises ever
faster (0, 0, 0, 8, 8, 8, 16, 24 ... 37048, about 0.57 h*h, which is the h*h/13.96 feet found earlier from the landmarks);
the island's is even, 60 units a step. Byte 36 and not 32: the landmarks' own heights then fall within 10 feet of the
ground twice as often (114 of 211 at Verdun against 67). The highest ground comes to about 500 m on the Marne, 550 m at
Verdun and 1,310 m in the Vosges (the real Grand Ballon is 1,424 m). Each landmark carries its own ground height in feet
(the float at 16 of its record); these also fine-tune where each map sits on the globe, by a quarter cell at a time.

## Landmarks and layouts
`lndmrks0.dat` to `lndmrks4.dat` (one a map; dated tables: u16 count and u16 record size at 20, records from 99): u32 id,
u8, kind (0 town, 1 city, 2 aerodrome, 3 rail yard, 4 bridge, 5 factory, 7 and 8 villages), layout, side (0 German,
1 Allied), float latitude, float longitude, two floats, the name. The towns name the maps: 0 the Marne (Chalons, Epernay,
Chateau Thierry), 1 Flanders, 2 Verdun (Toul, Bar le Duc), 3 Alsace, 4 the island.
A map's rows run south to north. Its scale is the globe's (a cell is 313 m), and its corner is found by putting the most
aerodromes on the map's own aerodrome ground: 14 of 14, 11 of 14, 8 of 8, 12 of 14 and 21 of 21 for the five maps.
Layouts: a landmark of kind KK with layout NN is set out by `lo02KKNN.dat` (towns lo0200, cities lo0201, aerodromes
lo0202, rail yards lo0203, bridges lo0204, factories lo0205, villages lo0207 and lo0208; the numbers in use match the files
exactly). Records: u32 shape (class in the second byte, number in the third: shape cc nn 8000.dts), x, y, z (feet), heading
(degrees). Classes 13 and 14 are groups, themselves layouts (`lo13nn00.dat`, `lo14nn00.dat`), set out about their own place
and turned with it; with them every map's objects resolve (10,016 shapes on the Marne, 15,644 in Flanders). `lo01nn00.dat`
(170 of them, groups of class 13 only) are not used by any landmark: still to place.

## Aircraft data

`FMPARAMS.DAT`: 48 records of 244 bytes from byte 100, one a plane. Our reading of some floats: 36 roll rate and 40 pitch
rate (about 10 for an ordinary scout: Fokker D.VII 13, Camel 11, Spad VII 6), 116 rudder (Camel 28, most 15 to 17),
168 engine horsepower, 208 loaded weight in pounds. Planes the game does not fly (balloons, the Zeppelin) are 0. These three
rates set how quickly each plane answers the stick and rudder; the rest of the record is still to be read.
`Acspecs.dat`: a dated header of 100 bytes (u16 48 records, u16 156 bytes each at offset 20), then a record a plane: floats
at 20 top speed (mph), 24 cruise (mph), 28 climb (feet a minute). `FMPARAMS.DAT`: 48 records of 244 bytes, the flight
model's numbers, not read yet.

## Not read yet
The older shapes, missions (`.mis`), the campaign, pilots and
squadrons, cockpit panels, the films (`.flc`), the sounds (numbered `.wav`), `FMPARAMS.DAT`.
