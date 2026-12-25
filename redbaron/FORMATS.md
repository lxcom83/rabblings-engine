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
lists it was made with (`sbaron.dml` and so on: s, f, w for the seasons), 500+i block headers, 262644+i block data, row by
row from the north-west; some maps keep extra five-level blocks after the map's own. A block: u32 100, seven groups of six
u32 (a pointer, count, level, level, full, size) for levels 6 down to 0, then each level's entries. An entry is 32 bytes, a
2x2 of 8-byte cells (top left, top right, bottom left, bottom right). A cell: u16 (0x4000 and its place, or 0), four corner
heights (top left, bottom left, bottom right, top right), material, 0. Levels 0 to 4 are full grids; 5 and 6 are sparse.
Level 3 cells always have a material; levels 4 and 5 may override with their own (255 is none). Material = picture x 4 +
quarter turns. Height step: 32 units (our reading; may be wrong).

## Heights
A map cell's corner height h is not an even step: the ground stands at h*h/13.96 feet. Each landmark carries its own ground
height in feet (the float at 16 of its record); under the fitted map h*h divided by it is 13.96 for half the landmarks on
the Marne, Verdun and Alsace maps and 13 to 17 for most. The highest ground then comes to about 500 m on the Marne, 550 m
at Verdun and 1,310 m in the Vosges (the real Grand Ballon is 1,424 m). The landmarks' heights also fine-tune where each
map sits on the globe, by a quarter cell at a time.

## Landmarks and layouts
`lndmrks0.dat` to `lndmrks4.dat` (one a map; dated tables: u16 count and u16 record size at 20, records from 99): u32 id,
u8, kind (0 town, 1 city, 2 aerodrome, 3 rail yard, 4 bridge, 5 factory, 7 and 8 villages), layout, side (0 German,
1 Allied), float latitude, float longitude, two floats, the name. The towns name the maps: 0 the Marne (Chalons, Epernay,
Chateau Thierry), 1 Flanders, 2 Verdun (Toul, Bar le Duc), 3 Alsace, 4 the island.
A map's rows run south to north. Its scale is the globe's (a cell is 313 m), and its corner is found by putting the most
aerodromes on the map's own aerodrome ground: 13 of 14, 9 of 14, 8 of 8, 12 of 14 and 12 of 21 for the five maps.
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

## Cockpit instruments (`PANEL??.DAT` in Data, `cockpit.dat` and the dial pictures in `rb.vol`)
The game draws its instruments in 2D: a dashboard picture with each dial's picture set on it and the needles drawn over.
The 3D cockpit shapes (`03 PP 8f00.dts`) have no dials of their own; their dashboard pictures (`g-cpitc` and so on) are
the same wood with the dials left out. Here the 2D panel is set in the 3D cockpit where the game puts it on its 640 by 480
screen, scaled 1.05 about the screen's top so its rim lies on the 3D rim; looking down shows all of it.

`cockpit.dat`: dated header (u16 22 records, u16 204 bytes at 20), records from 100: u32 plane (shape 03 PP), 12-byte panel
name (`PanelG` German, `Panela` Allied, `PanelF` French), then pictures as [12-byte name, i32 x, i32 y] on the 640 by 480
screen, `0` for none: top wing (`wing0400`), windscreen (`Ad2-wnd`), dashboard (`Gdd`, `Gdd2`, `Add`, `Fdd`, at y 272 to
284), gun (`G2gun`), a second gun (`Lgun-se5`); then two points (x, y; the muzzles on the gun picture, our reading), the
left and right sides (`gddol` at 0, `gddor` at 427), two i32 (the second perhaps how far the top wing reaches), a lower
wing (`winm0a00`), an i32. 22 planes have one; the rest take their side's.
The 3D cockpits: every `03 PP 8f00.dts` is the newer form except the Roland C.II's (type 100, no `9f00.dml`, no
cockpit.dat record, nothing new in the 3D patch); it and the planes with no cockpit are flown from their side's first
cockpit.dat plane that has one (German: the Albatros D.II, 03 04).

`PANEL` + side (G, A, F) + set (A 6 to 11 instruments, B 10 to 18, E 12 to 19: few, some, all) + `.DAT`: dated header
(u16 count, u16 20 at 20), records from 100 of five i32: the instrument, its picture's top left on the full 640-wide panel,
and on the small panel (-1 where it has none). Instruments: French 2k, German 2k+1, Allied 34+k, for k = 0 clock,
1 altimeter, 2 sensitive altimeter, 3 airspeed, 4 tachometer, 5 small tachometer, 6 climb, 7 temperature, 8 fuel, 9 slip,
10 bank, 11 compass, 12 real compass, 13 vertical compass, 14 artificial horizon, 15 oil, 16 g meter (the order of the
game's own instrument classes in Baron.exe; checked by each picture's size against its place and by the words on the
dials); Allied fittings 100 blip switch, 101 magneto, 102 bubble, 103 plaque, 104 second plaque; German 105 clamp (the
brackets under the dials), 106 blip switch, 107 switch.

Dial pictures, PBMP (a few replaced by 8-bit BMPs with their own palette in `3dpatch.vol`): side letter (g, a, f), `l`
large or `s` small, then `f` feet or `m` metric where it matters, then the kind: `clck`, `altm`, `salt`, `arsp`, `rpm`
and `rpm2` (German `rpm2` is the big tachometer, the others' `rpm`), `vrsp`, `temp`, `fuel`, `oil`, `gmtr`, `slip` with
`ball`, `slp2` with `ball2`, `cmpfc` (window open at the top) over `compas2` (a strip read from behind: 175 columns a turn,
N at 0, the numbers falling to the right), `gyro` over the card at the left of `gyfac`, `hztrm` over the ring at the left
of `hzinr`; the fittings `blip`, `magn`, `bubl`, `plaq`, `plaq2`, `clmp`, `swtc`. Palette colour 0 is see-through. The
French have no sensitive altimeter or horizon pictures: their altimeter and the Allied horizon stand in.
There are no needle pictures: the game draws the needles. Their sweeps here are our reading of the dials' numbers:
height a twelfth of a turn a thousand feet; sensitive altimeter a turn a thousand (short hand ten thousand); airspeed 50
mph at one o'clock and 10 mph a twelfth, 160 at twelve; German tachometers 400 to 1600 rpm (400 at about one o'clock,
25 degrees a hundred), the others 600 to 2600 with 1600 at twelve (15 degrees a hundred); climb level at nine, 500 feet a
minute a twelfth; oil 40 at nine, 100 at twelve, 160 at three; fuel empty at eleven, full at half past one; g 0 at nine.

## Not read yet
The older shapes, levels 5 and 6 of the maps,  missions (`.mis`), the campaign, pilots and
squadrons, the small (320-wide) panel and the 2D cockpit's other pictures (wings, guns, sides), the films (`.flc`), the sounds (numbered `.wav`, named by the game as four hex bytes, `%02x%02x%02x%02x.wav`; no table
was found saying which plane or engine takes which: `FMPARAMS.DAT`, `OBJDAT.DAT` and `Acspecs.dat` hold no sound numbers and
no rotary-or-inline flag), `FMPARAMS.DAT`.
