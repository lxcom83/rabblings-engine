# Red Baron 3D: the game's files, as read here

Read from the files of the GOG release (2.1.0.24) and our own tests; no code from elsewhere. Nothing of the game is kept in the
repository: every byte comes from the player's own install, in the page.

**No figures of the game's are written here.** These notes say where things are in the files (offsets, sizes, what each
field is and which way it runs) and tell the program's rules in words. What the tables hold (a plane's speed, a
building's strength, a rank's points) is the player's own files' to say: it is read there each time and not copied
here. Numbers that stay are the files' layout (sizes, counts, offsets, the numbers that name things), the real war's
dates and the real aeroplanes' published figures, plain physics, and our own figures, which are marked as ours.

## VOL archives (`rb.vol`, `3dpatch/3dpatch.vol`, the seasons' `3dfall.vol` and `3dwinter.vol`, the multiplayer ones)
`VOL ` u32, then blocks of tag, u32 (size | 0x80000000): `volh` (empty), `vols` (u32 length used, then the names, each ending
in 0), `voli` (14-byte entries: u32 name offset, u32 file offset, u32 unpacked size, u8 packing, u8 1). Each file is a `VBLK`
block whose size is the packed size. Packing 0 is none, 3 is LZHUF (Okumura and Yoshizaki's adaptive Huffman with a 4096-byte
window filled with spaces, matches of 3 to 60, no size at the front). `3dpatch.vol` is read over `rb.vol`.

**Loose files over the archives.** Before it opens an archive the program looks for a file of the same name loose on its
search path (`Data`, `Data\Simpatch`, `Data\Shellpat`, `Data\3dpatch`; the seasons' own folders under `3dpatch` for their
season), so a patch or mod is mostly files dropped there. Here every file chosen in Step 1 or Step 2 whose name is one of
an archive's (`rb.vol`, `lowres.vol`, `3dpatch.vol`, `rbshell.vol`, the last known from its index alone: the first
(u32 at 4, less the high bit) + 8 bytes) is read in that file's place, from every archive (`RabRB.loose`). The copies the
multiplayer server keeps (`Server`, `Multi`) are not on the game's search path and are left out. A mod's loose files
picked or dropped on their own in Step 2 are put in a folder of their own (`MODS/loose files/`) and read like any mod
(`mod/mods.js`); a mod's sizes are goals, not limits, so a large archive in a mod still loads, with a note. The
seasons' own folders are not separated yet: a file in one counts for every season. Tested by `tests/redbaron.js` and
`tests/rbloose_page.py`.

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
**The older form** (type 100, 17 shapes: 16 in `rb.vol`, one in `3dpatch.vol`), read by `RabRB.shape` into the same meshes
as the newer. Whole numbers where the newer has floats. 100 shape and 70 group: -1, 0, sphere (four i32: radius, x, y, z),
count, that many objects (after them more words, not read: the newer form's draw order is in the same place). 81 part and
110 flat picture as in the newer form, the part's sphere in whole numbers. 40 mesh: -1, 0, sphere, vertex count, texture
point count, face count (i32 each); vertices of six i32, position in units and normal with 1 as 65536; texture points of two
i32, 1 as 65536; faces of seven words: four u16 vertices, four u16 texture points, u16 the vertex carrying the face's normal,
u16 material, i32 plane distance, i32 flags. Which they are: the Roland C.II's cockpit (`03038f00`, with no material list
and no `cockpit.dat` record, so the Roland is still flown from its side's cockpit), a flat cloud of six pictures in
`3dpatch.vol` (`15008000`), and **fifteen pieces of wreckage** (`0b0b8001` to `0b0b800f`: a wheel, pieces of the lower and
upper wings, the elevator and the rudder; their material lists name the plane's part pictures, so each is painted as the
plane it came from). On the page a plane shot down throws a few of these and they tumble to the ground (`rbwreck.js`;
which pieces the program throws, and how, were not followed: ours).

**A part's states** (certain: every shape of `rb.vol` read, 2 January 2027). A part (81) with more than one mesh holds its states,
one drawn at a time. Two: whole, broken. Eight: a control surface centred, broken, then three steps with its trailing edge up
(a rudder's to the right) and three the other way; the struts out by the ailerons have eight too, as they move with them.
Three: a strut whole, broken and one more not read; a ground object's whole, wrecked and one more. Twenty-six: the propeller.
Eight pictures of `fire2.pab` to `fire9.pab`: a fire. Which state a plane's part is in is its damage's and its stick's.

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
- **Which list a block uses** (certain): entry 200 is u32 100, u32 one more than the number of blocks, a record of 48
  bytes a block from byte 56 (its block number + 500 at byte 4; not 0 at byte 36 where the block names a list of its own),
  then names ending in 0: the map's own list, then in the records' order each block's name (`\l12`; none on the island)
  and, where it has one, its list. The Marne, Verdun and Alsace name `sbaron` and give their railway blocks `srails`
  (numbers 184 on are tracks and curves there, trenches in `sbaron`); Flanders names `scoast` for the rest. The season's
  list is the same name with `f` or `w` for `s`.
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
faster, close to the square of the stored height (the h*h/13.96 feet found earlier from the landmarks, our own fit,
kept for a map with no table); the island's rises evenly. Byte 36 and not 32: the landmarks' own heights then fall within 10 feet of the
ground twice as often (114 of 211 at Verdun against 67). The highest ground comes to about 500 m on the Marne, 550 m at
Verdun and 1,310 m in the Vosges (the real Grand Ballon is 1,424 m). Each landmark carries its own ground height in feet
(the float at 16 of its record); these also fine-tune where each map sits on the globe, by a quarter cell at a time.

## Landmarks and layouts
`lndmrks0.dat` to `lndmrks4.dat` (one a map; dated tables: u16 count and u16 record size at 20, records of 63 bytes from
byte 100): u32 id, u8, kind, layout, side (0 German, 1 Allied), float latitude, float longitude, float ground height
(feet), float heading (degrees clockwise: 0, 90, 180 or 270; the program turns the whole layout with it, 0x4c8ebf and
0x4c2801), the name. Kinds, by the game's own words for them (`mission.dat` 200 to 208): 0 aerodrome, 1 city, 2 supply
dump, 3 rail yard, 4 bridge, 5 factory, 6 regiment, 7 town, 8 village (the evidence is under "The dated tables, read
again" below). The cities name the maps: 0 the Marne (Chalons, Epernay, Chateau Thierry), 1 Flanders, 2 Verdun (Toul,
Bar le Duc), 3 Alsace, 4 the island.
A map's rows run south to north. Its scale is the globe's (a cell is 313 m), and its corner is found by putting the most
aerodromes and supply dumps (both stand on the game's aerodrome pictures) on the map's own aerodrome ground: 100 of 100,
162 of 177, 75 of 76, 52 of 55 and 27 of 27 for the five maps (the aerodromes alone 86 of 86, 151 of 163, 67 of 68, 40 of 41,
6 of 6). With the supply dumps alone, as first read, it was 14 of 14, 11 of 14, 8 of 8, 12 of 14 and 21 of 21; the corner
found is the same to within a cell. Each aerodrome and supply dump is then set on the middle of its own field (no two share one).
`aerolane.dat` (rb.vol; a dated table, 14 records of 200 bytes, one for each aerodrome layout number): **where planes land and
park**. Float heading (degrees) and twelve (x, y) float pairs in feet for landing, then the same for taking off (from byte 100).
A plane has the pair of its seat in its flight (0x4190f0 and 0x4191a0 landing, 0x4191e0 and 0x419290 taking off). All are about
the field's own place and turned with its heading: x' = x cos h + y sin h, y' = y cos h - x sin h, and the heading is the
record's plus h. Layouts 2 and 9 are all zeros, and no aerodrome has them.
Who goes when (0x4ac4f0): looked at every `takeoffIntervalSecs` (the program's own setting, 2 if it is not set): the leader
first, then the next plane once the one ahead is gone or faster than 5 miles an hour (0x405050 gives miles an hour). A plane is
away when it is ten feet up. His own turn shows "You can take off now" (0x52fd41); until then a computer pilot sits at no
throttle (0x408cd0). One flight has a field at a time (0x418c00), until it is all away (0x4ac6c3).
Landing (0x4ac340, 0x4ac380, 0x408270): it begins within four miles of the field when the flight's waypoint is its landing. The
planes are sent down one at a time, ten seconds apart, from the last seat to the first (the scan runs down the seats); the
player's own turn shows message 13. Until his turn the leader circles his place at 1300 feet (radius 8870 feet, 90 miles an
hour: 0x409340) and the others keep formation on him. Sent down, a plane above 900 feet circles at 600; below that it
steers for a point on the line in, 0.6 of the distance left up it and up to 0.4 more the worse it is lined up (7392 feet at
most), at 0.0541 of that in height (500 feet at most), its speed 23.25 x the fourth root of its height in feet, in miles an
hour; below 50 feet it holds the field's heading. Out of line by more than 60 degrees to the place or 100 in heading it goes
round at 275 feet (judged again every 20 seconds), and within 100 feet of the place but over 40 up it goes round at 300.
Near the ground the program sets the plane's height directly.
Layouts: a landmark of kind KK with layout NN is set out by `lo02KKNN.dat` (aerodromes lo0200, cities lo0201, supply dumps
lo0202, rail yards lo0203, bridges lo0204, factories lo0205, towns lo0207, villages lo0208; the numbers in use match the
files exactly). Records of 20 bytes: u8 class, u8 number (shape cc nn 8000.dts, object cc x 100 + nn in `entystrs.dat`),
u8, floats x, y, z (feet) and heading (degrees). Classes 13 and 14 are groups, themselves layouts (`lo13nn00.dat`, `lo14nn00.dat`), set out about their own place
and turned with it; with them every map's objects resolve (10,016 shapes on the Marne, 15,644 in Flanders). `lo01nn00.dat`
(170 of them, groups of class 13 only) are **the front line**: each division of `brigadeN.dat` names its own by its
number (the byte after its id), and all 131 divisions on the four maps find theirs. Each holds two groups of its own
side, nearly always: one behind the line (`lo130000` Allied, `lo130200` German: a balloon, AA and artillery guns, tents,
a truck, machine guns) and one in it (`lo130100`, `lo130300`: trenches, bunkers, machine guns, tanks, an observation
post), a few kilometres apart. The trenches (class 8, number 10) have no shape: the trenches are the ground's own
pictures (`trench*.bmp`); the object marks the place. On the page every division's layout is set out with the
landmarks' (ours: which way the program turns it was not followed; the group in the line is turned to face the nearest
division of the other side), and on the Marne the guns and posts stand on the shell-torn ground of the front.

## Aircraft data

Three things mark each finding below: **certain** (the program's own code uses the field this way, or the numbers can
only be this), **reading** (it fits every plane we checked and the code around it, but the code was not followed to the
end), **unknown**. Found from the files, from `Baron.exe` (2.1.0.24: the field offsets are the program's own, its
flight model keeps the record at its own offset + 4), and from the real aircraft's published figures. No code from
elsewhere, and none of the game's bytes are kept here.

### `Acspecs.dat`, `Acspecs2.dat`, `ACSPECS3.DAT`
A dated header of 100 bytes (u16 48 records and u16 156 bytes each at offset 20), then a record a plane, all floats or
i32. The three files have the same layout. `Baron.exe` names `ACSpecs.dat` and `ACSpecs3.dat`; the multiplayer program
names all three. ACSPECS3 goes with FMPARAM3 (the Authentic flight model), Acspecs with FMPARAMS.

| Offset | What | How sure |
|---|---|---|
| 8 | i32 side: 0 German, 1 French, 2 British | certain |
| 12 | i32 kind: 0 bomber, 1 two-seater, 2 scout, 3 two-seat fighter, 4 the Caudron, 5 balloon | reading |
| 16 | float: endurance in minutes (shortest for the scouts, longest for the big bombers) | reading |
| 20, 24, 28 | top speed and cruise in mph, climb in feet a minute | certain (the real planes' figures) |
| 32, 36 | i32 ratings 0 to 3 | unknown |
| 64 | i32 4: the gun places that follow | reading |
| 68 + 20n | four gun places of i32 kind (0 Spandau, 1 the German observer's gun, 2 Vickers, 3 Lewis, 4 none), float rounds, x, y, z in feet | reading |
| 148, 152 | i32: the rockets, on the planes that carried them, and the bomb load, on the bombers | reading |
| 0, 4 | floats: the most g the airframe is built for, upward and downward (a few planes carry a figure so large that they never fail). Read each frame by the overload rule under "The planes' damage tables" | certain (`Baron.exe` 0x49af2c) |
| 40 to 60 | | unknown |

Between the files: ACSPECS3 and Acspecs2 agree on speeds and climbs, and differ from Acspecs for a few planes (the
Dr.I is slower and climbs faster, the Albatros scouts climb faster, the D.VII is a little slower), in the g limits at
0 and 4, and in the unknown fields at 32 and 40 to 64.

### `FMPARAMS.DAT`, `FMPARAM2.DAT`, `FMPARAM3.DAT`: the flight model
A dated 100-byte header, then 48 records of 244 bytes, one a plane in Acspecs' order; all zero for the Zeppelin, the
balloons, the L.V.G. and the Caudron. Feet, pounds, degrees.

**Which file is which (certain).** `Baron.exe` loads `FMParam3.dat` when the flight model setting is 0 and
`FMParams.dat` for settings 1 and 2 (the code at 0x40405b), and runs two different models on them: the game's read-me
calls the new one Authentic and the old one Easy and Intermediate. The record layout is one, but some fields mean
different things to the two models, marked old and new below. `FMPARAM2.DAT` is in the new form with other numbers
(dated 1 September 1998, before FMPARAMS of 27 September and FMPARAM3 of 11 October: an earlier tuning); only the
multiplayer program names it. Against FMPARAM3 it has much heavier gyroscopes, about twice the drag areas, other
weights and lift factors, and the field at 60 that FMPARAM3 leaves at 0.

**How the game flies a plane (certain in outline).** A build-up of surfaces: four wing panels (outer and inner, left
and right), two tailplane halves, the fin, and two body surfaces. For each it works out the air's angle on that
surface from the plane's speed, its rate of turning times the surface's arm, the control's deflection (as a change of
that angle) and the surface's setting; looks up lift and moment in the surface's wing section table; adds drag as
`CL^2 x area / (pi x span^2)` + the section's own drag; and sums forces and moments. Angular accelerations are the
moments over (the three inertia figures x the mass). Air density falls with height by the standard atmosphere's rule,
and the mass is the weight over gravity. In the new model lift seems to be raised very near the ground (a reading).
The new model drives
an engine object (class `FMEngine`) and a blade-element propeller (`FMPropeller`); the old model takes thrust from a
simple rule.

| Offset | What | How sure |
|---|---|---|
| 0 | i32: the wing's section, a number into the list of 20 section files below (all 0 in the old file) | certain |
| 4 | the span that counts for the lift's drag, feet (a little under the real span for monoplanes, over it for biplanes) | reading: it is the span in the drag formula |
| 8 | the wing's setting on the body, degrees | reading |
| 12 | dihedral, degrees (none on some planes, a few degrees on others): it turns sideslip into roll | reading |
| 16, 20 | the areas of the outer and inner wing panels, square feet, each halved left and right. Their sum is the real aeroplane's published wing area | certain for the sum |
| 24, 28 | how far out the outer and inner panels' lift acts, feet (used with the rate of roll and yaw, and for the rolling moment) | certain |
| 32 | where the wing sits along the body from the centre of gravity, feet | reading |
| 36, 40 | the ailerons: the change of the panel's angle at full stick, one way and the other, degrees. The wing-warping Eindecker and Morane have 0 one way | reading |
| 44 | new: the engine's gyroscope. Not 0 only for the rotary-engined planes (the Camel's the largest) and negative for the D.H.2 pusher. The game adds (propeller speed / top engine speed) x the rate of pitch x this to the yaw, and likewise the other way | certain |
| 48 | new: a factor on each wing panel's lift, under 1 and its own for each plane (highest for the Eindecker and the rotary scouts, lowest for the Spad and Albatros) | reading |
| 52 | new: the engine's top speed, turns a minute: one figure for the rotaries, a higher one for the rest | certain |
| 56 | new: propeller torque into yaw (negative, largest for rotaries; positive for the D.H.2 pusher). Its sign and size match the roll the original shows hands off at full power, about 8.7 degrees a second a unit (ORIGINAL-VS-OURS.md, "Torque"); ours flies its twist by it | reading, measured |
| 60 | not 0 only in FMPARAM2 | unknown |
| 64 to 92 | the tailplane: i32 section, setting (degrees), span, area, arm behind the centre of gravity, the arm of each half sideways (always span / 4), and the elevator up and down as a change of angle (degrees) | certain for area, arm and span / 4; reading for the rest |
| 96 to 120 | the fin: i32 section, height, area, arm above, arm behind, rudder left and right (the Dr.I's nearly twice the rest's) | the same |
| 124 to 136, 140 to 152 | two body surfaces (side and plan): i32 section, span, area, arm | reading |
| 156 | new: propeller blades (two, or four on a few planes) | certain |
| 160 | new: the blade's width against its radius | reading |
| 164 | the plane's own drag area, square feet: the drag is this x the air's pressure of motion (rising with sideslip in the new model) | certain in use |
| 168 | old: the propeller's pull for each foot a second its pitch speed is ahead of the plane's speed | reading |
| 172 | new: horsepower, the real engines' published figures. In the old file something else | certain (new) |
| 176 | new: the engine's inertia (its speed changes by (power made - power taken by the propeller) / this each second) | certain |
| 180 | the engine's power in foot-pounds a second: the real horsepower x 550, in all three files | certain |
| 184 | old: the propeller's pitch speed, feet a second: one figure for every plane | reading |
| 188 | the engine's twist on the plane: x engine output gives a rolling moment (different scales old and new). Ours no longer flies by it: the original's roll hands off does not follow it (ORIGINAL-VS-OURS.md, "Torque") | certain in use |
| 192, 196 | where the thrust acts off the centre line (196 turns thrust less drag into pitch) | reading |
| 200, 204 | 0 and -1 | unknown |
| 208 | weight in pounds (the new file's are close to the real loaded weights; the old file's are lighter) | certain |
| 212, 216, 220 | inertia in pitch, roll and yaw for each unit of mass, square feet | certain in use |
| 224 | the propeller disc's area, square feet: the program takes the diameter as 2 x sqrt(area / pi) | certain |
| 228, 232, 236 | three floats: the propeller's wash over the tail (two shares) and the sideslip beyond which it fades | reading |
| 240 | new: the propeller blades' pitch angle, degrees. Old: a thrust factor | certain (new) |

**The engine (certain: `FMEngine`'s one method at 0x410840).** Output, foot-pounds a second = throttle x an altitude
factor x horsepower x 550 x a share that rises in a straight line with the engine's speed, from a small part at rest
to the whole at top speed. The altitude factor is the square of a figure that falls evenly with height, to nothing far
above where any of these planes flew. Engine off and turning, it brakes in proportion to its horsepower. Speed changes
by (output - the propeller's load) / inertia each second, kept between a low floor and a set share over the top speed.
Damage costs no power up to a threshold, then rather more than a point of output for each further point (the rule
`engineLoss` under "The planes' damage tables").

**The propeller (reading: `FMPropeller` at 0x466750).** A blade element at three-quarters radius: the blade's angle
of attack is its pitch angle less the angle of the plane's advance (speed against the tip's speed); lift and drag from
sine and cosine curves; thrust and the torque it asks of the engine from those, the blade count, chord and diameter.

**The wing sections (certain).** Twenty files in `rb.vol`, numbered by the list in `Baron.exe` (0x5845b0): 0 wingj001,
1 ctrlj001, 2 foilj001, 3 to 11 wingj002 to wingj010, 12 to 15 ctrlj002 to ctrlj005, 16 to 19 foilj002 to foilj005.
Each: a 100-byte dated header; seven floats (the stalling angle, the stalling angle the other way, the angle of no
lift, three figures for the curves beyond the tables: lift, drag and moment at large angles, and the section's own
drag); an i32 count and that many (angle in degrees, lift, slope to this point); and the same
again for the turning moment. The old file uses section 0 for every wing, 1 for tails and 2 for bodies; the new gives
each plane its own (the Camel's, wingj006, reaches its most lift early and then falls sharply; the Albatros's,
wingj003, goes on lifting to a far steeper angle). Beyond a table's ends the program uses sine curves, and it corrects lift and drag for the speed of
sound, which no plane here comes near.

**A check on the readings.** Fitting our own flight model to each plane's top speed and climb (Acspecs) with FMPARAM3's
weight, span and wing area gives the thrust power it needs; against the engine power at 180 that is a believable
propeller efficiency for all the planes but one, and a lower, less likely one with FMPARAMS' lighter weights. And the
ceilings that fall out, which the files do not hold, are near the real aeroplanes' published ones.

**What we do with it.** Our flight is our own model (`flight/plane.js`), not the game's surface-by-surface one. From
FMPARAM3 (or FMPARAMS when the copy has no FMPARAM3) it takes the weight, wing area, span, power, the stall (the
section's most lift x the factor at 48, so the light rotaries stall slowly and the Spads fast), the stalling angle,
dihedral, the gyroscope (x 0.3) and the engine's twist; the rate of roll from the ailerons' angle, the outer panels'
area and arm against the whole wing's resistance to rolling; pitch and yaw from the elevator and rudder figures
against the middle plane's. Top speed, cruise and climb are Acspecs'.
The hangar's Easy and Real follow the game's own pairing: Easy flies FMPARAMS with Acspecs and keeps the pilot from
pulling the wing past its stall; Real flies FMPARAM3 with ACSPECS3 (gyroscope, twist, the higher stalls) and lets him.
The enemy's pilots are made by the game's own skill rules: see "Pilot skill" below.

**Not read:** the unknown fields above, and the old model's thrust rule in full. The per-plane damage tables are read
(`rbdamage.js`): see "The planes' damage tables" below.

## Cockpit instruments (`PANEL??.DAT` in Data, `cockpit.dat` and the dial pictures in `rb.vol`)
The game draws its instruments in 2D: a dashboard picture with each dial's picture set on it and the needles drawn over.
The 3D cockpit shapes (`03 PP 8f00.dts`) have no dials of their own; their dashboard pictures (`g-cpitc` and so on) are
the same wood with the dials left out. Here the 2D panel is set in the 3D cockpit where the game puts it on its 640 by 480
screen, scaled 1.05 about the screen's top so its rim lies on the 3D rim; looking down shows all of it.

`cockpit.dat`: dated header (u16 22 records, u16 204 bytes at 20), records from 100: u32 plane (shape 03 PP), 12-byte panel
name (`PanelG` German, `Panela` Allied, `PanelF` French), then pictures as [12-byte name, i32 x, i32 y] on the 640 by 480
screen, `0` for none: top wing (`wing0400`), windscreen (`Ad2-wnd`), dashboard (`Gdd`, `Gdd2`, `Add`, `Fdd`, low on the
screen), gun (`G2gun`), a second gun (`Lgun-se5`); then two points (x, y; the muzzles on the gun picture, our reading), the
left and right sides (`gddol`, `gddor`), two i32 (the second perhaps how far the top wing reaches), a lower
wing (`winm0a00`), an i32. 22 planes have one; the rest take their side's.
The 3D cockpits: every `03 PP 8f00.dts` is the newer form except the Roland C.II's (type 100, no `9f00.dml`, no
cockpit.dat record, nothing new in the 3D patch); it and the planes with no cockpit are flown from their side's first
cockpit.dat plane that has one (German: the Albatros D.II, 03 04).

`PANEL` + side (G, A, F) + set (A 6 to 11 instruments, B 10 to 18, E 12 to 19: few, some, all) + `.DAT`: dated header
(u16 count, u16 20 at 20), records from 100 of five i32: the instrument, its picture's top left on the full 640-wide panel,
and on the small panel (-1 where it has none). Instruments: French 2k, German 2k+1, Allied 34+k, for k = 0 clock,
1 altimeter, 2 sensitive altimeter, 3 airspeed, 4 tachometer, 5 climb, 6 temperature, 7 fuel, 8 oil, 9 slip,
10 bank, 11 compass, 12 real compass, 13 vertical compass, 14 artificial horizon, 15 g meter, 16 small tachometer (read
from the program's own table, 0x4d9465, whose 108 entries at 0x4db608 each name their pictures; until 2 January 2027 we
had the order of its classes in memory instead, which set six of the dials in each other's places); Allied fittings 100 blip switch, 101 magneto, 102 bubble, 103 plaque, 104 second plaque; German 105 clamp (the
brackets under the dials), 106 blip switch, 107 switch.

Dial pictures, PBMP (a few replaced by 8-bit BMPs with their own palette in `3dpatch.vol`): side letter (g, a, f), `l`
large or `s` small, then `f` feet or `m` metric where it matters, then the kind: `clck`, `altm`, `salt`, `arsp`, `rpm`
and `rpm2` (German `rpm2` is the big tachometer, the others' `rpm`), `vrsp`, `temp`, `fuel`, `oil`, `gmtr`, `slip` with
`ball`, `slp2` with `ball2`, `cmpfc` (window open at the top) over `compas2` (a strip read from behind: 175 columns a turn,
N at 0, the numbers falling to the right), `gyro` over the card at the left of `gyfac`, `hztrm` over the ring at the left
of `hzinr`; the fittings `blip`, `magn`, `bubl`, `plaq`, `plaq2`, `clmp`, `swtc`. Palette colour 0 is see-through. The
French have no sensitive altimeter or horizon pictures: the program gives them the Allied ones.
There are no needle pictures: the game draws the needles. Their sweeps here are our reading of the dials' numbers:
height a twelfth of a turn a thousand feet; sensitive altimeter a turn a thousand (short hand ten thousand); airspeed 50
mph at one o'clock and 10 mph a twelfth, 160 at twelve; German tachometers 400 to 1600 rpm (400 at about one o'clock,
25 degrees a hundred), the others 600 to 2600 with 1600 at twelve (15 degrees a hundred); climb level at nine, 500 feet a
minute a twelfth; oil 40 at nine, 100 at twelve, 160 at three; fuel empty at eleven, full at half past one; g 0 at nine.

**Our own dials (the look's Dials option, Rabblings side).** Where we have drawn a face for one of the game's instruments
(`redbaron/art/gauge-*.png`: clock, altimeter, airspeed, the tachometers, fuel, oil, the compasses, bank), it is drawn
in the game's dial's place and at its size, the card turned for a compass and our needles turned by `art/gauges.json`.
The game's own stays for the rest (the
sensitive altimeters, climb, heat, horizon, g, the fittings) and for any instrument that is not round in the game
(the slip's tube). Classic draws only the game's own.

## The dated tables, read again
Every dated table (`lndmrks*.dat`, `lo*.dat`, the string tables and the rest below) is 20 bytes of date and time, u16
count, u16 record size, more header, and its records from **byte 100**: in every one of them in both VOLs the file's length
is exactly 100 + count x size. `RabRB.table` once took them from byte 99, which put every field one byte off and
gave each landmark a wrong id; it now starts at 100.

**Landmark kinds**, from the game's own words for them (`mission.dat` 200 to 210: aerodrome, city, supply dump,
railyard, bridge, factory, regiment, town, village, ammo depot) and from what the files hold: kind **0 is the aerodrome**
(the 358 of them are exactly `aerostr.dat`'s 358 aerodrome names, by id: 240 is Bailleul; their layouts `lo0200NN` are
hangars, tents and barracks; 86 of 86 sit on aerodrome ground on the Marne), **2 the supply dump** (`G1`, `A1`...; layouts
of tents, warehouses, trucks and AA guns), 7 the town, 8 the village. `RabRB.landmarks` names them so.

## Pilot skill (the computer's pilots)
Read by `redbaron/rbskill.js` (`RabRBSkill`), the figures in `rulesets/redbaron/skill.yaml`, tested by `tests/rbskill.js`
(with the Data folder it compares the ruleset with the player's `Baron.exe`). Found by following `Baron.exe` (2.1.0.24):
the pilot record's constructor (0x4e4b80), the routine that gives a generic pilot his level (0x4e5940), the aces' reader
(0x4e6d70) and the one that raises a known pilot for a mission (0x4e5800), the mission's crewing (0x42b490, 0x42ba10), the
AI's preferences (0x4fb260, with their two sliding readings 0x4fb220 and 0x4fb240), and the AI pilot's own routines
(0x483e30 to 0x484190, 0x484e50, 0x4854e0, 0x4c5500 to 0x4c5d30), which reach their pilot through a pointer kept in the
aircraft's mind. How sure: **certain** where the code was followed, **reading** where what a field means is ours.

- **Six skills**, floats from nought to one at +0xbc to +0xd0 of the pilot record. The program names none of them; our names
  are from what it does with them (reading): sight, strength, handling, courage, tactics, and nerve, the last being his
  nerve now, which begins at his courage. An ace's record in `PILOTS.DAT` holds five whole numbers, in the order sight,
  strength, handling, tactics, courage (certain); each is scaled to the nought-to-one range.
- **Levels** (certain): a generic pilot is one of five, `briefstr.dat`'s Novice, Junior, Veteran, Ace and Elite. Each of his six
  skills is thrown evenly between a floor and a ceiling, both rising with the level, the floor held under a most and the
  ceiling under one. The mission builder's Random is one of the five at even odds. A squadron's generic pilots are of its
  own quality (`SQUADRON.DAT`'s quality, the same five), when it has no ace of its own to send.
- **The Enemy AI setting** (certain): the realism screen's slider is kept as a percentage among the preferences. Two pairs of
  figures, one for the slider at each end, are read from the AI's preferences with defaults in the program. The first pair
  gives a bonus, slid between them by the setting, that is added to every skill of every computer pilot (the generic
  ones' floor and ceiling, an ace's file figures, a known pilot sent on a mission), each held to one. So the setting makes
  every pilot better, an ace too, and leaves the levels in their order. What the second pair scales in the fight was not
  followed. The setting also weighs in the career's score modifier (`career.yaml`).
- **In the fight** (certain as sums, reading as to what they stand for):
  - how hard he pulls is in proportion to strength times handling times nerve, less for his wounds and fatigue, and less
    away from a best speed;
  - at each look about he may panic, with a chance of (one less his nerve) cubed times a set chance, several times greater
    when an enemy is on him; a panic lasts a short while that grows as the Enemy AI setting is eased and is longer when he is
    under fire;
  - after chasing one enemy a set time he gives him up if the enemy is still farther than a distance that grows with his
    tactics; tactics also sets where he places himself to attack, and his courage and nerve whether he presses an attack or
    turns away (followed in part, not used yet).
- **What ours does with them** (`redbaron/rbmission.js`, `flight/fight.js`): every computer pilot in our missions is made by
  these rules, a generic one at his squadron's quality and an ace from his own record, raised by the Enemy AI setting (the
  realism settings' enemy skill, set on the Realism Options page's slider or by the Low-to-High slider's places; the
  hangar's Enemy choice puts it at one of three places of ours). The shared fight takes the pull
  as the game's product, the panic and its length, and the giving-up, from the game's rules. The parts of our fight the
  game's skills were not followed into (how truly he leads, how soon he sees an enemy behind him, how near and straight he
  waits to fire, how his aim wanders) go by the mean of four of his skills (ours). A dogfight's enemy is a generic pilot of
  a Random level. Our wingmen are of our own squadron's quality (ours: the game crews them from the day's roster). Nerve
  does not change during a fight, in the program or in ours (certain: every write to it is where a pilot is made or read).

## Strings (`rbshell.vol`: `mission.dat`, `briefstr.dat`, `debrfstr.dat`, `entystrs.dat`, `aerostr.dat`, `snames.dat` ...)
Dated tables of 84-byte records: u32 id, then the text (80 bytes, ending in 0). `entystrs.dat` names every object class by
`class x 100 + number` (902 large hangars, 807 Allied balloons, 808 German balloons, 1108 bombs), the same numbers as the
layouts' shapes. `briefstr.dat` 300 to 313 are the game's mission types: bomb, reconnaissance, attack, artillery spotting,
combat air patrol, barrage patrol, balloon attack, escort, balloon defense, infantry defense, attack support, barrage support,
offensive patrol, lone wolf patrol; 500 to 516 formations; 600 to 614 waypoint actions. `mission.dat` is the debrief's
verdict, built from pieces: 1 the opening words + 2 to 7 (the result, from the worst to the best), 28 to 36 for the target, 16
and 19 to 25 for our losses, 18 and 27 for the escorted flight's, 38 to 42 for the enemy's.
`fnames0..3.txt` and `lnames0..3.txt`: first and last names for the game's own pilots, one a line, by nation.

## Squadrons (`SQUADRON.DAT`, in the Data folder)
No header; 189 records one after another (they end exactly at the file's end). A record: name (40 bytes, padded with `*`),
u32 id (its place in `snames.dat`), u32 role (0 bomber, 1 fighter, 2 reconnaissance, 3 bomber and reconnaissance:
`briefstr.dat` 200 to 203; the Jastas are 1, the Schlastas and Kagohl Staffeln 0, the FA units 3), u32 nation (0 German,
1 French, 2 British, 3 American: No. 1 is 2, the 103rd Aero 3, Esc Lafayette 1), u32 quality (0 to 4, novice to elite:
`briefstr.dat` 154 to 158; the famous squadrons have the highest), u32 count of moves and that many
(aerodrome id, month, day, year), u32 count of planes and that many (plane, month, day, year from, month, day, year to).
Evidence: No. 1 Squadron's planes run Morane, three marks of Nieuport, then the S.E.5a, and its aerodromes from Bailleul
(240) on through 1918, as the real squadron's did. Every
aerodrome id is a kind 0 landmark's id, so a squadron's map and place on a day are known. `planesq.dat` (591 records of
u32 plane, u32 squadron) is the same list the other way round.

## Aces (`PILOTS.DAT`, in the Data folder)
8 bytes of 0, then 60 records one after another: u32 nation, five u32 skills, surname (26 bytes) and
first names (21), padded with `*`, then four lists, each a u32 count and that many 4 x u32: postings (month, day, year,
squadron id, or 255 for leaving the front: killed or sent home), ranks (month, day, year, rank), victories (month, day,
year, the plane type shot down) and medals (month, day, year, medal); then u32 the ace's number and u32 0. Evidence:
Manfred von Richthofen has 80 victories, Fonck 75, Bishop 71; Rhys Davids' first is 23 May 1917 and on 23 September 1917
he downs a type 10 (the Fokker triplane: Werner Voss); Voss's postings run Jasta 2, 5, 29, 14, 10 and end 23 September 1917.

## The front and the war
`brigade0.dat` to `brigade3.dat` (maps 0 to 3): the divisions holding the front, records of 63 bytes in the landmarks' form:
u32 id, u8 number, u8 0, u8 nation (as above), float latitude, float longitude, float ground height (feet), float 0, the
name ('13th D' and so on for German divisions). Opposite divisions face each other a few km apart: the line between them
is the front. `offense.dat`: 41 records of 4 i32: the map, first and last Julian day, the attacking nation (Loos and
Champagne 1915, Verdun 1916 by the Germans, the Somme, Arras, Third Ypres and Cambrai by the British, Belleau Wood and the
Meuse-Argonne by the Americans). `alliedac.dat` and `germanac.dat` (rbshell.vol): (plane, first Julian day, last Julian
day) at the front, each type from about when the real one reached it.
`report.dat` (16 of month, day, year, number) and `camphist.dat` (281 of 16 bytes) belong to the campaign's news and history;
`mrattack.dat`, `mrdefens.dat`, `mrescort.dat`, `mrpatrol.dat`, `mrsuppor.dat` (12 x 12 floats: a row of fractions 0 to 1
and rows of -1, 0, 1, 2) look like the campaign's mission rating tables. Not read further.

## Object strengths and damage
`OBJDAT.DAT` (Data folder): 194 records of 100 bytes: u32 class, u32 number (the shape `cc nn`), i32 strength, i32,
six floats a box in feet (x, y, z least, x, y, z most: x across, y along, z up; a plane's spans its wings), then more
numbers not read. A shape in parts has a record a part. Strengths, in words: soldiers the least; trucks, tents, guns and
balloons far more; hangars, warehouses, churches and bridges more again; factories the most, part by part. Planes are 0
here: their damage is elsewhere.
The planes' own tables (`00damage.dat` to `2adamage.dat`) are read by `rbdamage.js`: see the next part. `vdamage.dat`: 7 rows of 4 floats
(a figure that falls row by row, and three shares), read by another part of the program (0x4abd75), not followed.
The missions use OBJDAT's strengths, read from the player's file: our round does 100 and our bomb up to 4,000 (our numbers, not the game's).

## The planes' damage tables (`00damage.dat` to `2adamage.dat`)
Read by `redbaron/rbdamage.js` (`RabRBDamage`), tested by `tests/rbdamage.js`. Found from the tables in `rb.vol`, and from
`Baron.exe` (2.1.0.24), whose class `DamageableAircraft` loads and uses them (the loader is at 0x40fd30; it asks for
`%02xDAMAGE.DAT`). How sure, as for the aircraft data: **certain**, **reading**, **unknown**. A patch's table loose in the
Data folder is read in place of `rb.vol`'s; a community patch's tables read with the same reader (they fill some of
the spare places, below). None of the game's or any patch's bytes are kept here.

**No figures of the game's are written here.** This part gives where things are in the file (offsets, sizes, what each
field is) and tells the program's rules in our own words. The numbers in the tables are the player's own files': read
them there (`node tests/rbdamage.js -v` with `RB3D_DATA` set sums them). The fixed numbers the program itself applies
to every table (a factor, a chance, a threshold) are in the program, not in any file, and are not kept in this
repository either: `RabRBDamage.RULES` names each such rule, and a game that plays by them is given the figures by
whoever calls it (`read`'s options `engineScale`, `crewHit` and `emptyStrength` for the three that change what a table
says).

**The file** (certain): one a plane, named by the plane's number in two hex digits (plane 15 is `0fdamage.dat`). A
dated 100-byte header (u16 30 records and u16 67 bytes at 20), then 30 records: 2,110 bytes. The 30 records are 30
fixed places, the same in every table; a plane fills the ones it has.

| Offset | What | How sure |
|---|---|---|
| 0 | u8: 1 if the plane has this part | certain |
| 1 | u8: the part of the plane's shape that shows the damage and breaks off (255: none). The numbers are each table's own, naming parts of that plane's shape | certain in use (the program hands it to the shape with the share of damage) |
| 2 | u8: the sides the part is open to, as bits: 1 front, 2 rear, 4 left, 8 right, 16 top, 32 bottom. A shell burst only hurts parts open to the side it is on. When a part is lost the program opens the top (16) of what was under it and the bottom (32) of what was over it | certain (0x40f960: the burst's side is chosen by its place against the plane, then `test` against this byte) |
| 3 to 26 | six floats: the part's box, least x, y, z then most x, y, z, in feet from the plane's middle: x across (left is negative), y forward, z up. A bullet hits the part whose box its path crosses | certain (0x40f240) |
| 27 to 38 | three floats: a point at the part's outer end (a wing panel's tip, the wheel's bottom, the nose). The program keeps the largest of them over the plane as its reach | reading: the point where the part meets the ground or another plane |
| 39 | float: the part's strength, in the program's words its failure point: damage reaching it destroys the part. A part that is there with no strength is given a small fixed one by the program (with a message saying so), and the engine's (place 22) is multiplied by a fixed factor on loading: the rules `emptyStrength` and `engineScale` | certain |
| 43 | float: what a hit does. Damage = this x the round's weight figure x its speed against the plane in feet a second. For the pilot and the observer (places 19 and 20) the file's figure is not used: the program has a small fixed one of its own (the rule `crewHit`) | certain |
| 47 + 5n | four links of u8 flight system (255: none) and float share: when the part's damage rises by a share of its strength, the flight model's system takes that rise times the link's share, and never more than the whole of it | certain (0x40e0e0, 0x404550) |

**The 30 places** (certain for which is which: the boxes, the links and which planes fill them all agree; the names are
ours): 0 to 3 the lower wing's left outer, left inner, right inner and right outer panels (a monoplane's only wing);
4 to 7 the middle wing's the same way (filled only by the triplanes); 8 to 11 the upper wing's (9 and 10 the halves of
the centre section); 12 and 13 the tailplane's left and right halves; 14 the fin and rudder; 15 the rear fuselage; 16
and 17 the left and right wheels; 18 the tail skid; 19 the pilot; 20 the observer; 21 a second gunner (the bombers); 22
the engine and nose; 23 the propeller; 24 and 25 a second engine and propeller (the twin-engined bombers); 26 to 29
never filled by the game.
In words, with no figures: a bomber's inner wing panels are by far the strongest wing parts; an engine is stronger than
a wing panel and far stronger than a propeller; wings and tail share one hit figure, engines have a larger one, wheels
a small one; the tail skid and the propeller have none, so bullets cannot hurt them.

**The flight systems** a link names (certain where the flight code was followed: it takes the system's share of damage
off that surface's area, or off that control's travel): 0 the right outer wing panel, 1 the left outer, 2 the right
inner, 3 the left inner, 4 the right aileron, 5 the left aileron, 10 the engine, 12 and 13 the right and left halves of
the tailplane, 14 and 15 the right and left elevators, 16 the fin, 18 the rudder. Readings: 9 the undercarriage (the
wheels link to it), 11 the second engine. 17 and 19 are not linked by any stock table. So a wing panel linked to a
wing's lift and to an aileron, shot part of the way to its strength, takes from each as much as that part times the
link's share. Engine damage costs no power up to a threshold, then rather more than a point of output for each further
point (the rule `engineLoss`).

**A bullet** (certain in outline, 0x40f240): the round's path through the last step is tested against the box of each
part that is there and not destroyed; each part it crosses takes the damage above, and the plane is pushed by the blow.
A share of the hits on the pilot pass him by, by a throw of the dice (`pilotSpared`), and (a reading) so do hits from
nearly dead ahead, which the engine covers. The crew (places 19 to 21) do not add damage up: each hit throws a die and
SETS the crewman's damage: a light wound most often, then a worse one, then a grave one, and death least often
(`crewWounds`). His strength in the file therefore changes nothing, and nor does his hit figure.
**Fire and fuel** (certain, the same routine): each hit on the engine (22) has a small chance of starting a fire, a
larger one if fuel is already leaking (`fire`); each hit on the rear fuselage (15) has a small chance of starting a fuel
leak (`fuelLeak`). These chances are in the program, not the tables. On fire, the engine's damage climbs by itself (and
is written back to place 22); a fire can go out when the fuel is gone or, by a throw, when the plane is slowed (a
reading, 0x49a5a8). An engine damaged past a threshold may start to fail by a throw each moment, likelier the worse it
is hurt, after which it loses more by itself.
**A shell burst** (reading, 0x40f960): the burst's side of the plane is found (above, below, left, right, ahead or
behind, by the largest part of its offset); each part open to that side takes damage falling with the square of its
distance, and only when that is more than a set share of what the part has left.
**Overload** (certain in outline, 0x49aee3): for the wings and tailplane (places 0 to 13), each moment, the part's limit
is the plane's g limit from Acspecs (offsets 0 and 4) lowered by the part's share of damage, and never below a floor.
Near the limit the airframe groans; past it the part may, by a throw that grows with the square of the excess, take
damage in proportion to the excess: a damaged wing pulled hard in a dive comes off (`overload`).

**A part's damage** (certain, 0x40ecd0 and 0x40e0e0): kept as a figure up to its strength. Passing a set share of the
strength plays a sound (wings, tail and wheels have their own): `noise`. At its strength the part is destroyed: its shape
part breaks off, and the parts that hung on it go too. The two halves of the upper centre section (9 and 10) always
take the same damage, and so do the two wheels (16 and 17). The plane's own figure of damage is the mean share over its
parts.
**What goes with what** is chosen in the program by the plane's NUMBER, from a short list of its own, not by its table:
its monoplanes, its triplanes and its twin-engined bombers each have their own way, and every other plane the
biplane's. That list is the program's and is not kept here; `RabRBDamage.layout` tells the same four kinds from the
table itself (a second engine, a middle wing, no upper wing), which agrees with the program for every stock plane. In
every kind an inner panel takes its outer panel, and half the upper centre section takes the whole upper wing. A
triplane's middle outer panel takes the upper outer one above it, and its middle inner panel takes both. A bomber's
lower inner panel takes that side's lower and upper outer panels, wheel, engine and propeller, and with both lower
inner panels gone the whole wing; an upper outer panel takes the centre section once the other is gone.
(`RabRBDamage.falls`.) A patch that swaps another aeroplane into a numbered slot gets, in the game, that slot's way of
falling apart.

**Not followed:** how the pilot's wound slows the player or the enemy's pilot, what losing the rear fuselage or a
wheel does beyond the flight systems, the systems 6 to 8, 17 and 19, and `vdamage.dat`.

**In the fight** (27 December 2026): the tables are played by the engine's standard of damage by part
(`docs/DAMAGE-FORMAT.md`). `redbaron/rbparts.js` turns each plane's table into a `rabblings-damage/1` one (feet to metres,
the game's axes to ours, each strength into rifle-calibre rounds by its hit figure) and `rbmain.js` gives it to the fight
for every plane it adds; the program's rules are laid over the standard's from `rulesets/redbaron/damage.yaml`, and the
airframe's g limit is Acspecs' (offsets 0 and 4). `hp` is kept as what is left of the plane, so the HUD's Damage reads as
before. What the standard does not do as the program does is listed at the end of that ruleset.

## The career
Read from `Baron.exe` (2.1.0.24), `rbshell.vol`'s tables, string tables and letters, `PILOTS.DAT`, `SQUADRON.DAT` and the help
file (`RB3D.HLP`, Tutorials 4 and 6). How sure, as above: **certain** (the program's code was followed), **reading** (the
code is certain, what a field or figure stands for is our reading), **ours** (our own rule where the game's was not found).
The figures themselves are not here: every one is in the game's ruleset, `rulesets/redbaron/career.yaml`, which the page
reads and `redbaron/rbcareer.js` plays by, and which `tests/rbcareer.js` compares with the player's own program and tables.
What is still ours is listed in `ORIGINAL-VS-OURS.md`.

**The pilot's file.** The game keeps each pilot in `campaign\campgnNN.dat` (NN the dossier page less one) with his next
mission in `campgnNN.mis`, and copies both to `backupNN.dat`/`.mis` before each flight (the help, Tutorial 6; the names are
in `Baron.exe` at 0x1811b8 and 0x183eec). The GOG install here has no pilot, so the file itself was not read; what a pilot's
record holds is found from the code that uses it (certain): the nation at +0x50 (0 German to 3 American; +0x4d is its low
byte again), the day he enlisted at +0x54, the rank as a byte at +0x58, his squadron at +0x88, hours flown at +0xb4,
victories at +0xb8, how badly he is hurt (nothing to one) at +0xd8, the kind of man at +0xe8 (the aces of PILOTS.DAT
are apart: the rules below pass them by), his status at +0xec, promotion points at +0x110, his victories when medals were
last looked at at +0x114, and conduct at +0x118. Status numbers end a career from a certain one up: killed, maimed,
prisoner of war, imprisoned, executed, in the order of `planrstr.dat` 800 to 804.
Our own pilot is plain data kept with RabSaves (`.rabsave`): name, nation, side, rank, squadron (its SQUADRON.DAT id),
enlistment date, today's date and hour, missions, hours, points, conduct, victories (date and plane type, as PILOTS.DAT
keeps an ace's) and how many there were when medals were last looked at, medals (date and number), status (active,
killed, maimed, pow, prison, executed, retired), wounds, the weather, a log, a transfer asked for, and the next mission.

**Ranks** (certain): `planrstr.dat` (records of 104 bytes) 400 + 100 x nation + rank: German Unteroffizier, Feldwebel,
Leutnant, Oberleutnant, Hauptmann; French Corporal, Sergeant, Sous Lieutenant, Lieutenant, Capitaine; British 2nd
Lieutenant, Lieutenant, Captain, Major, Lieutenant Colonel; American 2nd Lieutenant, 1st Lieutenant, Captain, Major,
Lieutenant Colonel. `abrevstr.dat` the same numbers, shortened. PILOTS.DAT's ranks are these numbers. A new pilot may
start at any rank of his service; at the highest he commands the squadron (help).

**After a mission**, the program's order (certain, 0x467bc0 then 0x50d2d0): where he came down; the mission's result; conduct;
victories; the score; then death, capture, wounds, a sentence; the date; a medal or else a promotion; the war's end; HQ's
orders; and a transfer he asked for. `rbcareer.js` keeps that order.

**The debrief's events** (reading, consistent through every routine that uses them). The debrief keeps the player's flight,
his place in it (the first is the leader) and the flight's number; a plane is named in an event by flight and place. An
event is 72 bytes: a time at +4, counts at +0xc and +0x10, its type at +0x18 (the number of its phrase in `debrfstr.dat`
less 300), a position at +0x1c, who did it at +0x28, the target's class at +0x2c (3 an aircraft; the ground classes are
OBJDAT.DAT's) and number at +0x30, the target's side at +0x31, the target at +0x34, how badly it was left at +0x38
(`debrfstr.dat` 600 to 603) and the share of its strength this event took at +0x3c. Type 0 is a point of his track; the
wound, landing and crash types, the stages of an escort and the four ways of striking a target (guns, rockets, fragments,
bombs) are the others the rules use. Positions are in the map's units, eight to the foot.

**A kill's points** (certain, 0x539450 loads the tables, 0x539df0 looks one up): `acpoints.dat` is a dated table of 11
records of 24 bytes: an i32 and five floats. The row is NOT a difference in skill, as these notes once said: it is the
victim's class less the class of the plane the player flew, classes from `accat.dat` (43 records of 81 bytes: a plane's
name, then one byte, its class; the planes in `pnames.dat`'s order, the two balloons among them). The column is the
victim pilot's standing, novice to elite, which the program works from his own skills and victories (0x539b40: a weighted
sum cut at four even steps; an ace starts some way up; a plane with no pilot's record takes its squadron's quality from
SQUADRON.DAT). An ace brought down adds a bonus (0x539ac0). Who gets a kill (reading, 0x46bc20): of those who damaged the
victim before it fell, the one whose hit was latest and largest together (time x share); a balloon goes to whoever did
the largest share (0x46bf30), and counts as a victory like a plane.

**Ground targets** (certain, 0x539850): `gspoints.dat`, 55 records of 92 bytes: a name, u32 class, u32 number, float points.
An event's points are the target's, times how many, times the share destroyed. Some targets have points below nothing
(the church, the town's buildings, the ambulance, the farmhouse): those always count against him.

**The mission's result** (certain, 0x46c280): failed, ineffective, successful or excellent (`debrfstr.dat` 400 to 403), read
from one of five tables in `rbshell.vol` by the flight's type (`briefstr.dat` 300 + type): `mrattack.dat` for attacks and
balloon attacks, `mrpatrol.dat` for barrage, offensive and lone patrols, `mrescort.dat`, `mrdefens.dat` (the air patrol
over a place, balloon and infantry defence), `mrsuppor.dat` (attack and barrage support). Bombing, reconnaissance and
artillery spotting are not rated. A table is 12 records of 48 bytes, 12 floats each: the first record is a marker and
then eleven figures for the losses of his own flight; each record after it is a figure for what was achieved and then
eleven results. The row is the first whose figure is at or over what was achieved, the column the first at or over the
losses (0x46d850; how the file is laid into memory, 0x46d6c0). Achieved: for an attack the share of the target destroyed
during the flight (0x46baa0; a balloon's own damage), for a patrol the planes the whole flight brought down (0x46d8d0),
for an escort the share of the escorted flight's strength lost (0x46d0f0). Losses (0x46d030): each plane of his flight
counts whole when destroyed, in part when badly hit, his own whole when he is taken prisoner; a small flight with little
lost is counted as a larger one. An attack whose flight never came within a set distance of its target has failed
whatever else (0x46c140, by the track's points), and so has an escort that missed its meeting or whose charges never
reached theirs (0x46ca40). What the defence and support tables count is under "Grading a single mission" below.

**The score** (certain, 0x46ab60, in a campaign only): the sum of three counts over the mission's events and the result.
(1) His guns', rockets' and fragments' events on aircraft (0x5396d0): the victim's kill points times the share of its
strength the event took; taken away when the target was a friend, and taken away too for the damage done to his own
plane, by his plane's own points. (2) Ground events (0x539850), as above. (3) Every kill credited to him (0x539d10):
its points again, with the ace's bonus; a friend's taken away. This third count is also added to his conduct (0x46afd0).
(4) The result times a fixed step, and that again times a factor when he led the flight. The whole is multiplied by the
**score modifier** and added to his points (0x4e6460). The same routine gives each of the squadron's other pilots points
of their own by other rules, which were not followed (they do not touch the player).
The score modifier (certain, 0x4b68b0) is the realism options page's own figure, worked out from the boxes ticked on it
and kept among the preferences: a product of one factor for each setting made easier. Vulnerability off (a plane that
cannot be hurt), ordnance unlimited, fuel unlimited (multiplied in twice, as the program has it), g-force effects off,
collisions off (not counted for a plane that cannot be hurt), sun glare off, gun jams off, torque effects off, and the
easiest of the three flight models (the other two count in full); Authentic instruments add a little and Balanced count
in full; and the enemy skill slider runs the last factor from under one to over it. (An earlier reading took the sun
glare's factor for a stall setting and left the instruments' unidentified: the page has no stall setting, and the
boxes' own order on the page settles both.) The program multiplies in one more figure that nothing sets (reading: we
take it as one). Our career takes the shared realism settings and the factors in `career.yaml` (`modifier`), so every
setting counts.

**Promotion** (certain, 0x4e6490): when his points reach his rank's figure he goes up one rank and the figure is taken off;
once a mission at most; four figures for the Germans and the French, three for the British and Americans (who therefore
stop at Major). The figures are in the program as the numbers its instructions compare his points with. It is looked at
only on a mission that brought no medal and no court martial, did not fail, did not end in a posting for poor conduct,
and is not within a day of the war's end. The same routine first gives the player a **warning** when his points have
fallen under a low figure: conduct down, some points back, and one of the two reprimand letters. The promotion letter is
one of `disprom1.txt` to `disprom3.txt`, by a throw in three even parts (0x4f4fe0).

**Medals** (certain, 0x4e63a0 and the four routines it calls, 0x4e5ca0, 0x4e5ef0, 0x4e60d0, 0x4e62e0). The names:
`planrstr.dat` 1100 + n, n as PILOTS.DAT numbers its aces' medals, and `medalNN.txt` each one's citation: 0 Victoria Cross,
1 D.S.O., 2 D.F.C., 3 Military Cross, 4 Medal of Honor, 5 D.S.C., 6 Legion d'Honneur, 7 Medaille Militaire, 8 Croix de
Guerre, 9 Pour le Merite mit Eichenlaub, 10 Roter Adler-Orden, 11 Pour le Merite, 12 Hohenzollern, 13 Iron Cross I, 14
Iron Cross II. After a mission the program gives at most one: a German is looked at for the German medals alone; a
Frenchman for the French and then the British; a Briton for the British and then the French; an American for his own,
then the British, then the French. Each medal has its own test, on his victories now and when medals were last looked
at (so a figure is "crossed" once, on the mission that passes it): crossing a figure; so many victories gained on one
mission; reaching the next whole multiple of a figure; a least number; for the lowest German cross, a first victory or
enough hours flown. Some hold only between dates (the two high German orders ask more from spring 1917 and cannot be
won before the winter of 1916; the D.F.C. only from June 1918, the Military Cross only before April 1918), some only up
to a rank, some need a throw, and the Allied ones can be won more than once, up to a count. A medal costs a day before
and a day after. A pilot killed on the mission can still be given the one that was due.

**Coming down** (certain, 0x46afd0; the places are a reading). His events give a wound, death, a landing or a crash, and
the last point of his track. He is home when that point is within a set distance of his aerodrome and he did not crash
(0x46b330). Otherwise the program measures to the nearest place of the mission held by each side (a table of the
mission's ground sites, 284 bytes each: an object at +8, its side at +0x13, its position at +0x1f; `debrfstr.dat` 48
calls them enemy positions). He is **captured** when the enemy is within a set distance and either no friends are
within another, or the enemy is the nearer and one of two throws goes against him: one that grows with how badly he is
hurt, one with how much nearer the enemy is. Not captured, he is counted away from home (the plane lost) when friends
are far or the enemy nearer.
**After it** (certain, 0x50d2d0): a prisoner is thrown for once: over a figure he stays a prisoner to the end of the war,
under it he escapes and is away that many months (`debrfstr.dat` 52, 58, 66, 59). A wounded pilot is disabled for good
and sent home on a throw that grows with the cube of his hurt; otherwise he is in hospital for days that grow with its
square. How badly he is hurt is decided in the flight itself (rounds that strike the pilot, how he comes down): that
routine was not followed.

**Conduct and courts martial** (certain, 0x46a380; our reading of what the events are). Conduct at +0x118 rises by the points
of every kill credited to him and falls with each finding. After a mission the program looks through his own events for
offences: guns turned on a friendly plane (more than a count of rounds landed, with damage done: looked into on a
throw), a friendly thing destroyed, and certain buildings bombed (looked into on a rarer throw; by the building, worse for
a friendly one, and one kind is an offence even on the enemy's side). The worst is taken. An offence is **cleared** when
he was attacking the enemy within a moment of it (0x46a980: a short window of the events' clock; how long in seconds is a reading, as the
clock's unit is not certain). Then the friendly aircraft and balloons whose destruction was credited
to him and not so excused are counted (0x46bc20, 0x46c070): from a first count, prison at the least; from a higher one,
death. The five findings, their letters and what they do: cleared (`disclear.txt`, conduct down a little), reprimand
(`disrpmd1/2`, more), demoted one rank with his points gone (`disdemot.txt`; the lowest rank goes to prison instead),
prison (`dispris1/2`, the career ends), death (`disexcs1/2` shot or `disexch1/2` hanged, by an even throw). A pair of
letters is chosen by a throw (0x4f4fe0). A court martial's mission brings no medal and no promotion.
With nothing found against him, conduct under a low figure brings, on a throw, a posting to a poorer squadron
(`distran1/2`, `sqdisp.dat` 60), and conduct over a high figure, on a throw, to a better one (`sqdisp.dat` 50).
The letters speak of breaking formation, running from the enemy and ignoring orders; no routine was found that judges
those: what lowers conduct in the program is what is told here.

**Transfers** (certain, 0x50c410 and 0x50cb50). Ordered by HQ: a squadron of his service, fighters, based on the same front,
the first the program's list holds of: for a good record the least better than his own; for a poor one the best poorer
one, never the lowest standing; and for the Lafayette's Americans, on the day their own service is at the front
(`planrstr.dat` 179), the best not better than the one they leave. Conduct starts again from nothing after the first
two. These are orders: he is not asked. A transfer he asks for (help, Tutorial 4; `sqdisp.dat` 30 and 40) is decided once,
after his next mission: never into a better squadron, never with no conduct to his name, and otherwise by a throw
against his conduct, likelier the further down he asks to go; approved, he goes at once and his conduct starts again.
(Reading: the figure compared for the squadron asked for is taken to be its quality.)

**Enlisting** (certain, the help): the first of any month between two dates; an American enlisting before his own service
is at the front flies with the Lafayette Escadrille (SQUADRON.DAT's `Esc Lafayette`, a French squadron) and stays an
American in rank and medals (his nation is not changed: 0x50c410 looks for a squadron of his own nation when the day
comes). Our dossier offers the fighter squadrons (role 1) of the service at the front (based on maps 0 to 3) that day.

**The days** (certain, 0x50d2d0). After a mission the date goes on by the time in hospital or away, then by the weather,
then by the war's pace: the days from his enlistment to the war's last day, divided by a number of missions
(`campaign.ini`, `[Campaign]` `Missions`, with a default in the program), in whole days and no more than a few. So a pilot
who enlists late may fly several times a day: each mission takes the clock on some hours, and past sunset the next is
at sunrise the day after, both by the season (0x50b8e0: three seasons turning on fixed days). The weather (0x4a6460) is
one of six states that moves a step after every mission by a throw and a row for the state it is in; the worst stops
flying for some days, more in winter, and clears by a row for the season.
**The next mission and the plane**: the mission itself as the program's generator makes it (below, "The career's missions"). Ours: one mission each time from the squadron's aerodrome that day (its last move in
SQUADRON.DAT), the kind by weights of our own, more ground attack and escort while one of our offensives (`offense.dat`)
is on that map, more intercepts during the enemy's; the lowest rank gets the squadron's oldest machine, the highest its
newest (the help says as much of the lowest ranks). The squadron's moves and new or retired machines are reported in
`sqdisp.dat`'s words (10 moved, 70 now being deployed, 80 retired); a squadron gone from the front (11, 20) has its
pilots sent on (21 to 23).

**The war's end** (certain, 0x4f20bc): past the last day (`debrfstr.dat` 55) he goes home an honored veteran, a celebrated
Ace or a national hero (67 to 69) by two figures of victories. The program as shipped fetches the first phrase and
then throws it away, so every pilot under the second figure is called an Ace: a slip, which ours does not copy.

**Not followed:** a second way through the routine after a mission in which his hurt is thrown rather than read
(a flag whose setting was not found), a delay before September 1918 tied to a date kept at 0x598cb4, which machine a rank is
given, the other squadrons' own missions, where in the flight a pilot's hurt is decided, and the duels and newspapers below.

**Duels** (read in the program; nothing in the released game opens the room, so ours has none). The room is `rmchalng.bmp/.pal/.pba` (film `RMCHALNG.FLC`):
View, View Flight Plan, Fly Challenge, Realism, Campaign, Main Menu, Quit; `challist.pba` is its Select Ace list,
`rmchview.pba` goes with the letter (`challeng.txt`, sent from 0x4c15e0). Its words are records of `planrstr.dat`: no ace
to challenge, none issued, no reply so far, the message is dropped by the next reconnaissance flight, a few days for a reply.
The button's check is 0x4ffb50 (none issued: 0x598bbc is -1; no reply: 0x598bd4 is 0). After a mission (0x50dce2):
- **His challenge answered** (0x50cc20), if one is out and unanswered: not before 4 days after it (day sent 0x598bc4), then
  only if a throw of 1 to 9 (8 r + 1) is no more than the days gone. With q = the other's kills x (fame + 1) over his own:
  under 5 kills of his own, or q over 4, answer 2. q over 1: throw 4 r + 5, answer -1 if it is no more than 2q, else 2.
  q under 0.2: answer 1. Else throw 4 r + 5, answer 1 if no more than 2/q, else -1. Answer 1 takes 0.3 from the other's
  fame (not below -1). 3: the man is gone. (Reading: -1 he accepts, 1 he declines and is shamed, 2 he does not reply.)
- **Being challenged** (0x50ce50), with fame over 0.5 and no challenge either way: among live aces of the other side based
  on the same map, with r = their kills x (fame + 1) over his: 1 < r < 2 is taken on a throw under 60 - 30 r out of
  100 r' + 1; 0.5 < r <= 1 under 60 - 30 / r. The challenger is kept at 0x598bc0.
**Left for a deeper pass:** what raises a pilot's fame (+0xdc; only the duel's loss was found, the rest is written
indirectly), which of an ace's figures 0x4e5aa0 and 0x4e5ab0 test (rank kind, status), how the reply and the challenger's
letter are shown (rmchview, 0x4c0470, 0x4c09b0), the duel's own mission (place, height, planes) and what follows it
(0x50d0b0 sorts the pilot's events after it).
**Newspapers and dispatches** (read in the files and the program; kind 2 and the aces' stories are played, `rbnews.js`).
`camphist.dat`: 16-byte records from byte 68: u32 number, u8 year less 1900, month, day, 0, u8 nations (1 German, 2 French,
4 British, 8 American), u8 1 shifted by the kind less one, u8 how many texts. The text is `ch%04d%d%d.txt` (number, kind,
one of its texts): kind 1 a page of the war's history, 2 a newspaper, 3 a typed report, 4 a message in capitals, 5 an
intelligence report on a new machine. A story: the headline, a second heading, then the column. An ace lost:
`acedt??.txt` (his side, then the reader's, `a` or `g`), its `%s` the first name, surname, squadron and date
(mm/dd/yyyy). The page: `newsback.flc` over the campaign room, `page{gm,fr,br,us}.bmp` at (0, 70) in the palette of
`paper{..}.flc`, the column on `paprclip.bmp` at (290, 80), Done (`book.pba` 6) at (260, 443). Seen under Wine: the ace's
story, on coming back to the room. (Reading: a dated page comes when its day has passed; a squadron's aces only.)
**Left:** the pages for kinds 1, 3, 4 and 5 (`TypeDisplay` 0x4f1080, `TickerDisplay`, `CardDisplay`, `OfficialDisplay`,
with `typepapr.bmp`, `ticktape.bmp`, `textcard.bmp`), when the program shows each (0x47b060, 0x47b2a0), and whether an
ace of another squadron gets a story.

## The career's missions (the program's mission generator)
Followed in `Baron.exe` (2.1.0.24) for the player's own mission; `redbaron/rbplan.js` plays by it, every figure in
`rulesets/redbaron/career.yaml` (`planner`), checked against the program by `tests/rbcareer.js`. How sure, as above.
The program writes the day's missions into `campaign\campgnNN.mis` in the single missions' `.MIS` layout (below): read
under Wine, a day holds about a hundred flights of both sides over the map, set out within an hour (certain).
- **The order** (certain, 0x4397d0, from the Next Mission room 0x47c803): the map's places (0x4398f0: every division
  as a place of kind 6, every landmark but the villages as its own kind; each with its side, its two sides' priorities
  and its guns' strength, reach and height), then in a campaign the player's squadron's mission first (0x439e20), then
  each side's missions over the places by priority (0x43abe0, 0x43ac60), the squadrons' own (0x43adb0), the flights
  sorted by the time they set out and numbered so (0x4395f0, 0x43e220). Some other fighter squadrons hold pilots back
  for the day (0x43e600). At most 200 flights.
- **The player's squadron's mission** (certain, 0x439e20): its type by a throw over fourteen weights (0x582a50), a column
  for each side (barrage patrol 40 for the Germans and 2 for the Allies, offensive patrol the other way round); then a
  place it can be flown to (0x43a4b0: a template of the type for the place's kind), chosen at random; a route to it within
  the role's reach; up to five types tried, then any not tried yet, twenty tries in all. An escort goes where his side's
  two-seaters are sent and makes their flight too (0x43af80, 0x43cac0).
- **The templates** (certain, 0x582648, records of 25 bytes): u8 the place's kind (10: the escorts' own), u32 a mode
  (1 defending a place of his own side, 2 at the front, 0 and 3 over the enemy's), u32 the type, u32 who can fly it
  (0x43c4e0: 0 bombers, 1 and 2 fighters, 3 reconnaissance), f32 a weight, u32 the fewest and the most planes. A flight
  has a number of planes thrown between the two (0x43b619; a German one never more than nine), as the squadron has them.
  Which side a place must be (0x43e5c0): his own for mode 1 and for infantry defence, attack and barrage support at
  the front (mode 2, types 9 to 11), the enemy's for all else.
- **The counterpart** (certain, 0x43a12e): after the player's flight, a flight of the other side to the same place: an
  attack is met by infantry defence; a patrol over a place by a bombing or reconnaissance of it; barrage patrol, infantry
  defence and both supports by a bombing, attack or artillery spotting (thrown); a balloon attack by its defence and the
  other way round; an offensive patrol by a combat air patrol, at a town or at a place of the patrol's. It is moved so it
  is at the place 3 to 8 minutes after the player's flight if it attacks, before it if it defends (0x43a3f3).
- **The route** (certain, 0x510c50, 0x50ea60, 0x50fd20): the places within ten miles of each other are joined; the
  cheapest way from the aerodrome to the target over them, each leg costing its length made dearer near the enemy's guns
  by their strength (0x50ef50; ours: the enemy's divisions and aerodromes, not their guns); a place on the way is kept
  as a waypoint unless the legs either side are under ten miles together, or under fifteen with either under five. The
  waypoints: the take-off at the aerodrome, a climb to 1,500 feet over it, the places on the way out, the target, the
  same places back, the landing (0x50f1f0). Heights (0x5105a0, 0x5104d0): at least 1,500 feet over the ground, over
  the guns' reach, at most 14,000 feet; from 2,500 feet over the ground a height is a round 500 feet shown as over the
  ground. Which height at the target and on the way: the guns' (not followed); ours climbs evenly to a height for the
  type read from the program's own missions (reading).
- **The times** (certain, 0x43d600, 0x50fc30, 0x50faf0, 0x43d740, 0x43e830): a flight sets out up to 30 minutes after
  the hour; three minutes for the take-off; a leg's seconds are its climb at 500 feet a minute (flown at 80 mph over the
  ground) or its descent at 1,000 feet a minute (100 mph), the rest at 90 mph; at the target a patrol, defence, support
  or loiter holds 10 to 30 minutes (types in 0x582598), no more than leaves the flight 2 1/2 hours in all; two flights
  from one aerodrome set out at least five minutes apart.
- **What is done at the target** (certain, 0x43b4fc): mode 1, balloon defence: defend balloons, else patrol; mode 2:
  infantry defence defend infantry, attack support support an attack, barrage support defend balloons (sic), reconnaissance
  and artillery spotting reconnaissance, else attack the target; otherwise reconnaissance for reconnaissance, loiter for
  combat air and offensive patrols, attack for the rest. An escort's is escort.
- **Who flies** (reading): his squadron's pilots (in his file, below), the highest rank leading, as in every flight the
  program made; his place in it is his rank's among theirs. The briefing's "Flight N" is his flight's place among his
  squadron's that day (reading).
- **Not followed**: the other squadrons' own missions (0x43abe0, 0x43adb0): ours makes the player's flight, its
  counterpart and an escort's charge only; the places' priorities and guns; the role's reach (set as the program runs).
- **The Mission Score** (certain, 0x467da8): the debrief's figure is the sum the career's points are made of (above),
  times the realism page's own figure as a whole percentage, not divided: a hundred times his points at full realism.
- **The End Flight boxes** (certain): the program's dialogs 148 (landed), 149 (killed) and 150 (too damaged to fly) say why;
  ours reads their words from the player's Baron.exe when the game's folder was chosen.
- **After the board** (certain, 0x4f5710, 0x4f5ab0): a picture over the whole screen with its film in the middle
  (`Data\Video`), by what became of him: crashed and captured (the enemy's crash picture, the jail or hospital film),
  crashed among friends (his side's, the crash or hospital film), landed away (the landing picture; evade, captured or
  hurt), in hospital; then the prison (for good or escaped), disabled, killed, court martial. The picture takes its
  film's colours. The words are `debrfstr.dat`'s (44 to 66).

## The original's pilot file (`campaign\campgnNN.dat`)
Read from files the original wrote under Wine (certain for what is listed; the rest is kept as it is). `redbaron/rbcampgn.js`.
The date the career is at is a u32 Julian day at 0xc80, the day the campaign began at 0x108. His own record starts at
0xc88, in the pilot record's layout of the single missions (below), with the hours flown, the promotion points and the
conduct as floats. After it come the other pilots (his squadron's own, with a photograph's name in the first of the three
13-byte strings, and the aces of PILOTS.DAT with theirs), each in the same layout, and the war's state, which is not read.
Ours brings in his name, service, squadron, rank, dates, hours, points, conduct, victories, medals and status, and his
squadron's pilots; it keeps the file, and writes it back with only those put back (a new victory or medal added to his
lists), byte for byte the same file when nothing changed. The original loads such a file (tried under Wine: rank, hours
and kills changed by ours show in its Pilot Log). A pilot begun in ours has no file of the original's to write into.

## Single missions (the `Single` folder, where the shell saves them)
Each mission is three files of one name: `.DSC`, `.MIS` and `.DAT`. Read and written by `redbaron/rbsingle.js`, flown by
`redbaron/rbmission.js`, tested by `tests/rbsingle.js` (every mission of the player's folder) and `tests/rbsingle_page.py`.
Found from `Baron.exe` (2.1.0.24): the program reads the three in 0x422ac0 (the `.DAT` by 0x4efaf0, the `.MIS` by
0x43db50, the `.DSC` by 0x422970) and writes them in 0x422c50 (0x4efa70, 0x43d890, then the description as it is in
memory), and the list of missions is 0x4aa450. How sure, as above: **certain** where the code was followed, **reading**
where the code is certain and what a field stands for is our reading, **unknown**. Every one of the 28 missions here
(27 of the game's and `Mission4`, which its pilot, "Player Default", and its lower-case names mark as made by a player)
decodes to its last byte, writes back byte for byte, and makes sense against the game's own tables and maps (below).

- **Units** (certain). Places are in the maps' own units (8 to the foot, 26.2 to the metre: the program shows a height
  as units x 0.125 feet, 0x452cc0), x east and y north from the map's south west corner. Heights are above the sea
  (the program shows the height above the ground beside it as the height less the ground's, 0x452d74). Times are
  milliseconds of the day. A day is a Julian day number.
- **`.DSC`** (certain, 152 bytes): the mission's words (128 bytes, ending at the first return or 0; the shell writes them
  into a buffer it has used before, so old words follow), u32 the mission type (`briefstr.dat` 300 + type), u32 the
  player's squadron (a `SQUADRON.DAT` id), the mission's own name (16 bytes, ending in 0). A description too short gets
  type and squadron -1 in the list (0x4aa673).
- **`.DAT`, the pilot file** (certain): u8 1, the day (u32 Julian day, u32 the time of day), the player's pilot record,
  u32 the map (0 the Marne to 3 Alsace: the program then reads `LNDMRKSn.DAT` and `BRIGADEn.DAT`, 0x4ef9a0, and the
  season from the day), u8 (passed to the squadrons' loader, 0x52a6d0: reading, whether squadrons based off this map
  are kept), the divisions that differ from `BRIGADEn.DAT` (u32 count; each u32 its number, three u8 and u32 a time of
  day; when the first u8 is set a u8 follows, and when that is set a record for each unit of the division, which hangs on
  the division's layout and was not followed: 0x4c2170, 0x4ef710), then u32 count and pilot records: the pilots the
  mission names who are not aces of `PILOTS.DAT`. The time of day here is the planner's own; the flights set out at
  their own times (below).
- **A pilot record** (certain for the order, 0x4e69b0 and 0x4e6d70): 79 bytes as `PILOTS.DAT` keeps an ace (u32 his
  number, u32, u32 nation, five u32 skills, surname 26 and first names 21 bytes padded with `*`), then u32 kind (+0xe8),
  u32 the day he enlisted, three strings of 13 bytes, u32 squadron, u8 rank, u32 hours, his victories and his medals
  (each a u32 count, then u32 month, day, year and the plane or medal), float, u32, float (fame), i32 points, u32 the
  victories when medals were last looked at, i32 conduct, u32, u8 status. The player is `Doe` `John` in most of the game's
  missions and an ace himself in some (Udet, Guynemer, Hawker, Immelmann, Richthofen). A **generic pilot** made in the
  mission planner (0x4537e0) has the level's word for a surname (`briefstr.dat` 154 to 158, Novice to Elite), `Generic`
  (151) for first names, rank 6, and skills drawn for his level, kept in the file.
- **`.MIS`, the flights** (certain for the layout): 8 bytes (a day and time: 0 in single missions), u32 the player's
  flight (its number), u8 his seat in it (0 the leader), u32 how many flights. Each flight: its 216 bytes as the
  program keeps it in memory (its own pointers left in them); u32 the escorted flight's number when the pointer at 0xcc
  is set; its waypoints (as many as the count at 0xc0, at most 30; 46 bytes each); i32 the target's place; twelve i32
  planes (a `pnames.dat` number, -1 none); twelve i32 pilots; twelve paint records (i32 -1, or i32 and three bytes:
  reading, the paint scheme, not used here). Two flights may share a number: the program keeps the last one whose number
  is the player's (0x43dee5), and so do we. The program opens the file to write without cutting it short, so an older,
  longer save can leave bytes after the end: they are not read (three of the game's missions have them).
- **A flight's bytes** (certain unless marked): 0 its number; 4 its squadron; 8 the squadron's role (0 bomber, 1 fighter,
  3 bomber and reconnaissance: the squadron's own in every mission); 0x14 the mission type; 0x18 the time it sets out
  (the first waypoint's time); 0x1c how many planes. 0xc, 0x10, 0xb0, 0xb4, 0xb8 and 0xbc the mission generator sets from
  its own templates (0x43b2ab: unknown what they are; nothing here reads them).
- **The planes and pilots** (certain): the program takes each plane from the squadron's own aircraft of that type
  (0x43df3d: a seat it cannot fill is dropped). A pilot is -1 for none, -2 for one of the squadron's own, else a pilot
  number: 191 is the `.DAT`'s own pilot (the player), and 191 + n the pilot whose number is n: an ace of `PILOTS.DAT` or a
  pilot of the `.DAT`'s list. A number nothing answers to leaves the seat to the squadron. The ace missions bear the
  numbering out: their words name Richthofen, Boelcke, Guynemer and Udet, and those are the aces in their files. (One
  mission's words name Proctor where its file has Leps: `PILOTS.DAT` has been renumbered since; we fly whom the file names,
  as the program does.)
- **A waypoint's bytes** (certain unless marked): 0 its place (a division of `BRIGADEn.DAT` below their count, else a
  landmark: that count plus its place in `LNDMRKSn.DAT`; checked on every take-off and landing, each at its squadron's
  own side's aerodrome); 0xc x and 0x10 y; 0x14 the ground's height at the place (the map's own, to the foot, wherever the
  place is the point itself); 0x18 the time it is reached; 0x1c the height to fly at; 0x20 'at' or 'to' that height
  (`briefstr.dat` 114 or 113); 0x21 whether the height above the ground is shown beside it; 0x22 the formation on the
  way and 0x28 the formation there (`briefstr.dat` 500 + formation, 0x452fc7); 0x23 the leg (`briefstr.dat` 600 + leg:
  0 out, 1 back; 0xe the start); 0x29 the action (`briefstr.dat` 600 + action: 2 escort, 3 attack the target, 4 patrol,
  5 defend balloons, 6 patrol the front, 7 defend infantry, 8 support an attack, 9 loiter, 10 rendezvous, 11 take off,
  12 land, 13 reconnaissance, 14 navigate); 0x2a how long the action lasts (patrols and loitering). The target waypoint
  is the first at the target's place (the last, for an escort: 0x43de97).
- **What a mission type asks** (reading, from the 27 missions): the target waypoint's action is the type's own (attack
  for bombing, attack and balloon attack; patrol for combat air patrol and lone wolf; patrol the front for barrage
  patrol; loiter for offensive patrol; escort; defend balloons; defend infantry; reconnaissance).
- **Not stored**: the weather (none of the three files has it: the program flies a single mission in the Fly Now weather,
  below, "Weather, season and the hour"), and any heading (each flight sets out towards its next waypoint).
- **Our own missions in this form** (`RabRBSingle.fromAir`, reading): the flights in the air when one of ours is flown,
  each leader and his followers a flight, his route its waypoints, each place named by the nearest landmark, a squadron
  of `SQUADRON.DAT` of the flight's side that flew the plane on the day (so the program can find the planes), the times
  from the distances at our own speed and ten in the morning (ours). The original was not run, so it is not known that
  it takes them; it reads them by the same layout as its own.

## Formations (`FORMATNS.DAT`, in the Data folder)
Read by `redbaron/rbsim.js` (`formations`), found from `Baron.exe` (0x4d1860 reads it, 0x4d17a0 and 0x4d17e0 place a plane,
0x523a00 turns the figures into a place). Certain unless marked. A dated table: u16 count at 20 (17), u16 record size at 22
(147), records from byte 100, in the order of `briefstr.dat` 500 + number (echelon right to vic stack up). A record: u8 the
fewest planes, u8 the most, u8 (read by 0x4d16e0: unknown), u8 1 when only an even step up from the fewest will do
(0x4d1690); then eleven entries of 13 bytes, for the second plane to the twelfth: u8 the plane it keeps station on (1 the
leader; kept less one), float bearing from that plane's nose (degrees, clockwise), float elevation (degrees), float
distance. A plane's place is its own figures added to its reference plane's, so a chain (echelon) runs down the line. The
distance is multiplied by one of five spacings (the program's table at 0x585cd0, `sky.yaml`), chosen by a figure of the
flight's own (reading; the missions keep none) and then by 8 to the map's units: the distances are feet. A waypoint's 0x22
is the formation on the way to it and 0x28 the one there (reading, confirmed by the missions: strafe at an attack's
target, escort at an escort's).

## Weather, season and the hour
Found from `Baron.exe`; the figures are in `rulesets/redbaron/sky.yaml`, used by `rbsim.js` and `flight/daylight.js`.
- **Where a flight's weather comes from** (certain, 0x4176a1): in a career, the career's weather (0x4a6460, `career.yaml`);
  otherwise the Fly Now setting's weather (preference 0x2d, set by the Fly Now screen, 0x489600: 0x2d weather, 0x2e season,
  0x2f the AI, 0x30 the minutes, 0x31 the hour), or a random one when the game was started with DEMO. The mission builder
  keeps a weather of its own while it is open (+0xa50c) but writes none to the files. The state is set by 0x4a66d0, which
  also sets the two winds (0x4a63a0, 0x4a6400).
- **Five states** (certain): `buildstr.dat` 500 to 504, Clear, High Clouds, Partly Cloudy, Cloudy, Storm Pending.
- **The cloud layers** (certain, 0x4bda40 and 0x4bd710): by the state, none, one, two or three layers at fixed heights. Each
  layer is a grid of 4 by 4 cells of 2^17 units (16,384 feet) round the plane; in each a throw decides none, one, two or
  three clouds (none only below the Cloudy state), each the picture `csheet<state>.bmp` with its alpha `csheet<state>.aph`
  (an 8-bit picture whose numbers are the alpha), set at random in the cell, turned at random and up or down from the layer.
  `hz-cld<state>` are bands of cloud for the horizon (reading; not drawn yet).
- **The haze** (certain, 0x43f18d): from Cloudy on, the haze's two distances are cut by a factor each (reading: its start
  and its end).
- **The season** (certain, 0x4efb60 for a single mission, 0x50b8e0 for a career): winter to 19 March and from 21
  December, summer from 20 March, autumn from 20 September. The maps name only their summer list (`sbaron.dml`); the
  season's is the same name with its letter (`fbaron.dml`, `wbaron.dml` in `rb.vol`, naming `autumn*.bmp`, `snow*.bmp`),
  whose pictures the 3D patch's season archives (`3dpatch/3dfall.vol`, `3dwinter.vol`) replace.
- **The hour**: the flight's own (a single mission's first waypoint's time). The program's light by the hour was not followed.

## Grading a single mission
The debrief's result (0x46c280, "The career" above) is worked for every mission, not only a career's. By type: attack
(2, 6) by `mrattack`, defence (4, 8, 9) by `mrdefens`, patrols (5, 12, 13) by `mrpatrol`, escort (7) by `mrescort`, support
(10, 11) by `mrsuppor`; 0, 1 and 3 not rated. Followed now (certain unless marked):
- **Defence** (0x46c5e0): failed unless the flight came within two miles of its target within ten minutes of the target
  waypoint's time (0x46c140 with 10: the track's times by 1/60,000, minutes). Then the row is a figure the debrief keeps
  (+0x98; reading: the share of the place defended that was lost, which the table's rows, none to all, bear out) and the
  column the flight's kills against its losses (0x46d8f0: a plane destroyed or wholly hit counts one lost, one half hit a
  half; with none lost twice the kills; with neither, one).
- **Support** (0x46c820): the same ten-minute test, then the row the kills of the whole flight (0x46d8d0) and the column
  its losses (0x46d030), as a patrol.

## Not read yet
The units of a division's record in a single mission's `.DAT` (above), the campaign's news and history (`report.dat`, `camphist.dat`, the
`ch*.txt` stories and `CHD`/`CHS` films), the campaign's pilot file itself (the shell keeps a pilot under `campaign\`; this copy has
none saved; its pilot record is the one a single mission's `.DAT` holds, above), the small panel and the 2D cockpit's other pictures (below).

**The small panel** (reading, not used yet): each `PANEL??.DAT` record's second pair of places is on a panel 256 wide, and
laying the small dial pictures (`gs-*`, `as-*`, `fs-*`) there over the side's `g-cpit.bmp` / `a-cpit.bmp` (256 by 127 and
141) fits them to its brackets: that is the small panel, for the game's Low Res screen. We have no low-resolution screen, so
it is not drawn. **The 2D cockpit's other pictures** (`cockpit.dat`'s top wing, `wind*` damaged wings, windscreen, guns,
sides, lower wing; all listed above) belong to the game's 2D cockpit, drawn as the game draws it since 30 December (`rbpit.js`).

## The shell: films, pictures and music
Read by `redbaron/rbshell.js`, `lib/fli.js` and `lib/avi.js`; the names are the game's own, as `Baron.exe` lists them.

- **`Data/Video`**: 173 FLC films and two AVIs. FLC (magic 0xAF12) as Autodesk made it: the first frame at the offset kept
  at 80, after a prefix chunk (0xF100); chunks 4 (colours), 15 (the first picture in byte runs), 7 (word runs), 16 (a whole
  picture), 18 (a small picture for lists, skipped). The 16s are all two bytes short of the picture (76,798 for 320 by 240):
  what is there is copied. 103 are 320 by 240, at 71 or 67 ms a frame (two at 128); the rest are medals, newspapers, books and pictures
  of other sizes. No sound is kept in them.
- **`SIERRA.AVI`**: 640 by 480 Cinepak at 15 a second, 76 pictures, with 5 s of Microsoft ADPCM (22,050 a second, mono).
  Played at the start. **`INTRO.AVI`**: the game's intro, 1,002 pictures of 320 by 240 in Indeo 4 (`IV41`) with 66.8 s of
  stereo ADPCM. The sound reads; **the pictures are not decoded, and decoding them is not practical here.** Indeo 4 is
  Intel's own coding: the pictures are split into bands and packed with code tables that live in Intel's codec, not in
  the file, so the film alone does not say how to unpack it, and learning it from someone else's decoder would break the
  rule that we learn only from the player's own copy. What we show instead: the start goes from the Sierra film straight
  to the game's title picture (`title.bmp`); on the Rabblings side our four paintings and our own painted title in its
  place (one side's title, never both); the intro is left out, its
  sound with it (a soundtrack over a still picture for a minute would be no intro). A player with a copy of the film in
  a coding we read (Cinepak, as `SIERRA.AVI` is) could add it as a mod's `INTRO.AVI` and it would be played; that is not
  wired yet.
- **Which film is which**, by the game's names and our look at them: `RMMAIN`, `RMSINGLE`, `RMCAMPGN`, `RMCHALNG`, `RMPREF`,
  `RMKILL` the rooms' own moving parts (RMMAIN, 320 by 222, a dogfight over the aerodrome, sits at 164, 48 of `rmmain.bmp`
  frame for frame on it, and loops); `GERDEATH`, `ALYDEATH`, `USDEATH` the pilot's funeral; `GERPROMO`, `ALYPROMO`
  promotion; `ACRSHA`/`ACRSHG`, `GCRSHA`/`GCRSHG` an Allied or German crash on the Allied or German side; `AHOSPA` and the
  like, `ALYHOSP`, `GERHOSP` hospital; `ALYJAIL`, `ALYPRISN`, `ALYLABOR`, `ALYHANG`, `ALYSHOT`, `FIRSQUAD`, `ESCAPE`,
  `ALYEVADE` capture and after; `ALYEND1/2`, `GEREND1/2` the war's end; `GERMED` and `BRMED1` to `USMEDUS` the medals and
  their ceremonies, `BIG*`, `MED*`, `SMAL*` the medal cases; `PAPER*`, `NEWSBACK`, `TICKER1`, `TYPE` the newspapers;
  `CHD001` to `CHD018` and `CHS151` to `CHS222` the campaign's history pictures; the sixteen intelligence films
  (`ALLYTANK` to `TANKBATL`) go with the spoken reports `A1` to `A16`, `B`, `F`, `G` (American, British, French and German
  voices) in `Shellsnd` and the texts `a_*.txt` in `rbshell.vol`.
- **`Shellsnd`**: plain WAVs, 11,025 a second, mono. `MENU1` to `MENU3` (about 110 s each, 16-bit) the menus' music,
  `BRIEF1`, `BRIEF2`, `DEBRIEF` the briefing's and debriefing's; the reports above are 8-bit.
- **`rbshell.vol`**: the rooms, 640 by 480 PBMP pictures each with a palette of its name (RIFF `PAL `): `title.bmp` with
  `title.pal` the title, `rmmain.bmp` the main menu's room, `rmsingle`, `rmcampgn`, `rmpref`, `rmsquad`, `rmperson`,
  `rmmedals` and others; the films' end pictures (`alydeath.bmp` ...); a picture for each plane (`camel.bmp`, `spad13.bmp`
  ...); the aces' portraits (`ace00.bmp`, 95 by 105). **PBMA** is a list of PBMPs: `PBMA` u32, `head` (u32 count twice),
  then the pictures one after another; a PBMP's own size leaves out its last 4 bytes, so each runs to the next `PBMP`
  followed by `head` (the PBMP's head is version 1 here, 2 in rb.vol, the same fields). `rmmain.pba`: the "Main Menu"
  heading (312 by 49), then Fly Now, Single Mission, Campaign, Object Preview, Ace Preview, Preferences and Quit Game,
  each 156 by 38, bright then dark, in `rmmain.pal` (not `title.pal`). Each plate carries a few columns and rows of
  shadow and a room behind it, not where it sits on `rmmain.bmp` or `title.bmp`. `rmmain.dat` holds the shell's words
  (Yes, No, OK, the months), `rmmain.pft` its font (not read).

On the page: black from the loading screen, SIERRA.AVI, then `title.bmp` (the Rabblings side: our paintings and title instead), then the main room with its film and music, all skippable (Skip, any key, a
click); our plates (the game's Fly Now plate with its word brushed out and ours set on it: Fly, Missions, Hangar, Options)
lead to the hangar. After a mission the funeral film when shot down, the promotion film on a success, with `DEBRIEF.WAV`.

## The shell's rooms (`rbshell.vol`, `Data/Video`, the `Single` folder)
Read by `redbaron/rbrooms.js`, from `Baron.exe` (2.1.0.24) and the pictures themselves. How sure, as above: **certain** (the
program's code was followed, or the pictures line up exactly), **reading**, **ours**. No figure of the game's tables is here;
the places on the screen are the program's layout, kept in `RabRBRooms.ROOMS`.

- **A room** (certain, 0x506870): the program loads each room from five names: its picture (640 by 480 PBMP), its plates
  (a PBMA), its palette, its font (`.pft`, not read) and its words (a string table). The rooms and their names: the main
  menu `rmMain`; single mission `rmSingle` (palette `rmmain.pal`); campaign `rmCampgn` (`rmmain.pal`, words `rmcampgn.dat`);
  preferences `rmPref` (`rmmain.pal`); the realism options `rmreal` and Fly Now's settings `rmflynow` (both `pref.pal`, words
  `rmpref.dat`, plates `rmreal.pba` and `prefflyn.pba`); squadron ops `rmsquad` (`rmSquad.pal`, `rmsquad.dat`); the top aces
  `RMtopace` (`RMTopAce.pal`); the object preview `rmPrev` (words `rmPrev.dat`, the list `previtem.dat`). The case for
  medals is one of `bigGerm`, `medGerm`, `smalGerm` and the Allied ones, chosen by how many medals there are, each with a
  film of the same name; `medally.bmp` and `medgerm.bmp` with `medally.pal` and `medalgrm.pal` are the open cases we use
  (reading). The personal record's room is `rmperson.bmp` with `rmperson.pal` and `rmperson.pba` (reading: their use was
  not followed in the program; the program names only the palette).
- **The heading and the plates** (certain): a room's PBMA holds its heading first, then each plate bright and dark. The
  program sets the heading at a place it picks by language (0x506e40; the English places: main menu 166, single mission
  155, campaign 155, preferences 155, squadron 160, top aces 166, all at the top), and each plate in a slot of one column:
  x 0, y 78 + 44 for each slot (0x506d90, which takes the plate's number and its slot). The campaign's picture with its
  plates drawn in (`rmcamp2.bmp`) has them exactly there. The main menu: Fly Now to Quit Game in slots 0 to 6. Single
  mission: Fly Mission, View Briefing, Select Mission, New Mission, Edit Mission, Main Menu. Campaign: Next Mission,
  Squadron Ops, Intelligence, Pilot Log, Personal Stats, Medals/Awards, New Pilot, Main Menu. Preferences: Realism,
  Graphic, Sound and Fly Now Setting, then in slot 4 Single Mission, Campaign or Main Menu, by the room it was opened
  from. Squadron ops: Kill Board, Pilot Dossiers, Squadron Info, Transfer, Paint Shop, Campaign in slots 0 to 5.
- **A room's film** (certain, 0x506a80): drawn at a place in the room: `rmMain.flc` 165, 49 (the frames sit one dot up
  and left of that on the picture, as we had them); `rmSingle.flc` 203, 116; `rmCampgn.flc` 169, 49; `rmpref.flc` 184, 49;
  `RMKill.flc` 410, 236 in the top aces' room.
- **The object preview** (certain, 0x48e780 and after): its plates are placed one by one, not in the column: the four
  arrows round the zoom plate under the frame, and List, Main Menu and Specifications along the bottom. The picture's
  frame is black inside (measured on `rmprev.bmp`); the program draws the shapes there in 3D. `previtem.dat` (a dated
  table, 8-byte records): u32 the page (0 German planes, 1 Allied planes, 2 ground forces, 3 structures: `rmPrev.dat` 0 to
  3), u8 a kind (1 a plane, 2 a ground thing, 4 a balloon), u8 the shape's class, u8 its number, u8 (planes only, not
  read). The words: `acdescNN.txt` for plane NN (in hex), `vpCCNN.txt` for class CC, number NN (in decimal); the
  figures' formats are `bookstr.dat` 3000 on (feet and pounds) and 3010 on (metric).
- **The realism settings** (certain, the program followed: the Realism Settings panel's set-up and the routine its OK
  and Realism Options plates call, the options page's set-up and its OK).
  - **The Realism Settings panel** is `prefreal.pba`: the panel itself (a heading, a slider from Low to High with five
    marks, and a lower box), the slider's knob, then OK, Cancel and Realism Options, each bright and dark. Choosing Realism
    Setting in the preferences lays it centred over the preferences room. The program gives the slider its own rectangle
    on the panel, with margins that put the knob's middle on the first mark at Low and the last at High; OK and Cancel
    side by side under the slider, Realism Options in the lower box.
  - **The slider** stands for a share of the way from Low to High, kept among the preferences. When it has been moved,
    OK or Realism Options turns it into one of five places (the share times five, rounded down, the top end counting as
    the last place) and ticks a whole set of options for that place; when it has not been moved, the options are left as
    they are. Cancel keeps nothing. When the options were last set by hand on the options page, the knob is put by the
    score modifier, at a share of it, rather than by the kept share.
  - **What each place ticks**, from Low: Low has unlimited ordnance and fuel, no g-force effects, collisions, sun glare or
    gun jams, the Intermediate flight model and Authentic instruments, and the enemy skill at its least; the second keeps
    unlimited ordnance, limits the fuel, turns collisions on and the flight model to Authentic; the third limits the
    ordnance and turns g-force effects, sun glare and gun jams on; the fourth and High have Balanced instruments, and
    differ only in the enemy's skill, which rises evenly over the five places to its most at High. No place makes the
    player's plane invulnerable. The places leave Torque as they find it: the routine sets another preference in its
    place, which nothing else in the program reads (reading). With nothing chosen the program starts at High, every
    option on, the Authentic flight model, Balanced instruments and the enemy at his best. `rulesets/redbaron/realism.yaml`
    holds the places; `tests/rbcareer.js` reads them from the player's own `Baron.exe` instruction by instruction.
  - **The Realism Options page** is `rmreal.bmp` (in `pref.pal`): 21 boxes in four columns (found by the empty box
    picture of `rmreal.pba`), for vulnerability, ordnance, fuel, g-force effects, collisions, sun glare, gun jams, the
    flight model (Authentic, Intermediate, Easy), torque effects and instruments (Balanced, Authentic); the enemy skill
    factor's slider from Min to Max, and the score modifier's box under them, written as a whole percentage. Each
    pair is one choice, and the flight model's three are one. Vulnerability off takes collisions off and greys their
    boxes; a flight model other than Authentic greys Torque. OK keeps every box and marks the options as set by hand;
    Cancel keeps nothing. `rmreal.pba`: the slider's knob, the box empty and crossed, Cancel and OK bright and dark. The
    words are `rmpref.dat` 300 to 309.
  - **In our flight** every box is a setting of the shared realism standard (`flight/realism.js`), so each one now
    works: Balanced instruments are shown as the plain readout beside the dials (reading: the program's Balanced
    instruments were not followed into the cockpit), Intermediate flies the Authentic figures with the stall softened,
    and torque is flown only with the Authentic flight model, as the page greys it otherwise.
- **Fly Now's settings** (certain for the places, found the same way on `rmflynow.bmp`): the player's and the enemy's
  plane, each a name over a list; five boxes for the weather and four for the season; the enemy's AI level, the
  minutes before a new enemy and the time of day, each a field with arrows. `prefflyn.pba`: small Cancel and Select
  plates, the box empty and crossed, the arrows down and up, a knob, then Cancel and OK.
- **Single missions** (`Single/NAME.DSC`, `.MIS`, `.DAT`; certain for the DSC): 128 bytes of description (ending in 0 or
  a return), u32 the mission's type (`briefstr.dat` 300 + type), u32 the player's squadron (SQUADRON.DAT's id), 16 bytes the
  mission's name (152 bytes). The `.MIS` holds the flights and their waypoints and the `.DAT` the pilot: both read, see
  "Single missions" above.
  `singlist.pba`: the list's panel (Mission Comments, Filename, Type, Squadron), its arrows, Select, Cancel, Delete, New.
- **Medals** (reading): `medalNN.pba`, one for each of the 16 medals (`planrstr.dat` 1100 + NN): the medal lying in its
  box, upright, smaller, and large; colour 0 shows through. Their palette is the case's. `medalNN.txt` is the citation,
  with three blanks (`%s`) that we fill with his rank, his name and the day (our reading of their order).
- **Aces** (certain): `aceNN.bmp` (95 by 105) is the portrait of the ace PILOTS.DAT numbers NN, `ace.bmp` the picture
  for none; drawn here in `rmperson.pal`. `bookstr.dat` 2000 to 2004 are a squadron's quality in words, 1001 to 1004 its
  dossier's lines.

## The books, boards and maps (`rbshell.vol`)
Read by `redbaron/rbpage.js`, `rbbooks.js` and `rbboard.js`; the places on the screen were found on the original's own
screens, the player's GOG copy run under Wine (28 December 2026), by matching each picture of the archive and each line of
words against the screenshots. How sure: **certain** (the file read and the picture or words line up to the dot on the
original's screen), **reading**, **ours**.

- **Fonts, PFNT** (certain): 'PFNT' u32, 'head' of 48 bytes (u32 version 1, u32, u32, u32 the count of glyphs, u32 the line's
  height, u32 the baseline, u32 255, u32, u32 the cell height when every glyph fills its cell, else 0, three more), then a
  PBMA: its 'head', a 'user' block of 12 bytes a glyph (i32 how far the glyph's foot lies below the baseline, two more) and a
  PBMP a glyph. The glyphs run from character 256 - count: 1 for the 255 glyphs of the plain fonts (`cour8.pft`,
  `planinfo.pft` ...), 32 for the 224 of `chalk10.pft` and `chalk14.pft`. A plain font's dots are 255 where there is ink (the
  program gives the colour); a chalk font's dots are colours of the board's own palette. Each glyph's width is its advance.
- **The books** (certain): every book lies on `blotter.bmp` in `blotter.pal` (the squadron's two over `rmsquad.bmp` in
  `rmsquad.pal`, its heading and plates); a book's back at 64, 34 (256 by 372), its pages at 70, 45 and 320, 45 (250 by 350);
  the tabs (20 by 22) at x 50 on the left and 570 on the right, y 55 (I), 145, 195, 245, 295 (G, F, B, A), their letter in
  `tab.pft` at the tab and 6, 4; the buttons of `book.pba` (Previous 0/1, Next Page 2/3, Cancel 4/5, Done 6/7, Replay 8/9,
  Delete 10/11, Select 12/13, Continue 14/15, Previous and Next Page greyed 16 and 17) at 81, 261 and 441, y 426; the
  dossiers' at 40, 185, 335 and 480, y 445. The words are `cour8.pft` in the books, `planinfo.pft` and `planinf1.pft` in
  the dossiers, 14 dots a line.
  - `dosace.pba` (the Historical Aces): 0 the cover, 1 the title page, 2 an ace's dossier, 3 and 7 victories, 4 the back,
    5 and 6 the tabs, 8 and 9 blank pages (his history), 10 the index, 11 a list page, 12 to 15 the nations' emblems. The
    aces are Pilots.dat's, by surname within their nation; an ace numbered n in Pilots.dat has his portrait, dossier and
    history in `ace`, `acedos` and `acehst` (n - 1, two figures) `.bmp` / `.txt` (certain: Almenroeder, 35, is `acehst34`).
    A victory's plane is Pilots.dat's number in the plane list (41 Allied Balloon, 43 Unconfirmed, 22 Enemy Bomber).
  - `pilotlog.pba` (the pilots' dossiers): 1 the pocket with its tabs (64, 60), 2 the dossier page (320, 60), 3 to 6 the
    services' wings pressed into the pocket (94, 268) once a pilot is kept, 7 to 10 the rank lists (95, 110), 11 the
    services (95, 110), 12 the squadrons and 14 the dates (85, 75); the dates are the first of each month from 1 March 1916.
  - `statbook.pba` (personal stats), `dossquad.pba` (the squadron's pilots), `sqinfo.pba` (the squadron's planes: 7 the
    specifications page, 14 the index of planes), `airbook.pba` and `dosintel.pba` (not used here).
  - `planespc.dat` (certain, a dated table of 84-byte records): i32 the plane, horsepower, top speed (mph), f32 hours, i32
    stall speed, weight (pounds), f32 span and length (feet), i32 guns fore and aft, 16 bytes the rounds in words, i32, the
    bomb load, the country (0 German, 1 French, 2 British, 3 American), the crew, the month, day and year it came to the
    front. A plane's three views are `pl PP SS.bmp` (plane, squadron, in hex) in the squadron's paint, else
    `pl CC PP.bmp` with CC ff, fe, fd or fc for its German, French, British or American paint.
  - `snames.dat`: the squadron's long name by its id (Naval 1 Squadron); `rmcampdate.bmp` the campaign's date box.
- **The boards** (certain): `planchlk.bmp` at -1, 1 with `planbrd.dib` (the region tabs) at 0, 0, in `planner.pal` for the
  builder and `rmbrief.pal` for the briefing; the words `chalk10.pft`, a line 17 dots; a chalk box drawn, 78 or 96 by 20, at
  27, 404 and 27, 427. The briefing: the squadron and MISSION BRIEFING centred at y 43 and 60, then from 57, 94 the
  mission and target (`briefstr.dat` 104, 109, 400 + kind), the flight and its take-off, its members; Continue turns the
  kneeboard's pages (`kneebrd.dib` at 330, 15): the navigation chart (`kneemap.dib`, the region's map twice over, a grid of
  five miles, the route), the en route and target formations (`formatn.bmp`, `formicon.pba`, `briefstr.dat` 500 +
  formation), the reconnaissance photograph (`recon.dib`); the last page's Continue is Replay. A waypoint's height is its
  number over 8 (feet); its place is a division of the map's brigade file when below their count, else a landmark.
- **The region maps** (reading, fitted on the original's screens): `planreg0.bmp` to `planreg4.bmp` (1220 by 900) are the
  tabs FRONT, FLANDERS, MARNE, VERDUN, ALSACE; a place at latitude and longitude falls at x = 372.37 lon + b, y = -573.46
  lat + d, with b, d -320.5, 29437.0 (Flanders), -570.0, 28612.6 (the Marne), -1323.6, 28560.8 (Verdun), -1808.5, 28200.4
  (Alsace): 61 of 65 aerodromes' marks on the original's Marne within two dots. The builder shows the map at half size
  from 10, 10 (every other dot); the debrief twice over. The marks are `mapicons.pba` in threes (8, 16, 32 dots): German and
  Allied aerodromes, German and Allied supply, rail yards, bridges, factories, German and Allied infantry, waypoints, the
  same marked, a tick, towns, villages; the cities' names are in the pictures themselves.
- **The game's day numbers** (certain): a single mission's day is the Julian day at the day's start, one less than the
  astronomers' noon number: the original's builder saves 2421745 for 1 June 1918.

## The Paint Shop (`rbshell.vol`, `redbaron/rbpaint.js`)

Who may use it (certain, 0x432f90): the squadron's senior pilot (no other of it with a higher rank, or the same rank and more points)
for his own plane and the squadron's; an ace (five victories) for his own; no one else ("You do not have the rank ...", `rmsquad.dat`).
The shop is `rmmark.bmp` in `rmmark.pal` with `rmmark.pba` (heading, Paint Plane, Squadron Ops, the blank plate up and down): his
squadron's planes that day in rows 43 dots apart from 85, a plate each for Self and Squadron Assignments: None Available, Unassigned or the
configuration's name, which opens the Configurations list (`paintcfg.pba`) with Unassign first. Paint Plane is `rmpaint.bmp`,
`rmpaint.pal`, `rmpaint.pba`, its words `rmpaint.dat`: the parts in the order of the plane's own material list, the pictures
of a part by number (the squadrons', then from 191 the aces'), stopping at either end; Apply, Cancel, Import, Export, Load (`paintcfg.pba` 0), Save
(13, a name of eight letters), Plane List (`rmpaint2.pba`), `impexp.pba` for the textures, `mssgpnt.pba` for its messages (`mssgcp`, `mssgpl`, `mssgpr`
are the same box for the campaign, the planner and the preferences). A `.cfg` of its `Paint` folder is 272 bytes: u32 0xFABB, u32 the
plane, 15 parts of 16 bytes from 8 (0xff, the picture's number, a file name), the name at 248. Ours are kept in the browser, and
a picture comes in and goes out as a `.bmp` of 256 colours, 256 by 256 at most, as the game's.

## After a mission (`rbshell.vol`, `Data/Video`)

A medal: `alymedal.bmp` (`germedal.bmp`) in the medal's own palette, the ceremony's film (by medal and nation: `brmedbr`, `usmedfr`, `usmedus`,
`frmedfr`, `germed`), then the medal's film at its own place, then three lines (`debrfstr.dat` 60 to 65). A letter: the same pictures or
`alydisp.bmp`, `alycourt.bmp`, the sheet `prompage.bmp` or `discpage.bmp` at 162, 81, its words from `dis*.txt`, and Continue to a film
(`alypromo`, `alylabor`, `alyshot`, `alyhang`). The films share one set of browns, which the pictures are drawn in. The plates are `book.pba`'s.

## The words that end a flight

`Data/tpref.dat` 2000 to 2006: landed, too damaged to fly, died, the mission complete, incomplete, in hostile territory, bailed out.

## Sounds (`rb.vol`'s numbered `.wav` files; the shell's in `rbshell.vol`)
Read by `redbaron/rbsound.js`. Which file plays for which event, and every figure the game plays them by, is in the
ruleset `rulesets/redbaron/sounds.yaml`, worked out from `Baron.exe` and marked there line by line as certain (the code
was followed), reading (the use is certain, our name for the sound is not: we have not heard them) or ours. No data
file says any of this: `FMPARAMS.DAT`, `OBJDAT.DAT` and `Acspecs.dat` hold no sound numbers; it is all in the program.

- **The files**: plain RIFF WAVs, 8-bit, one channel. The game names a sound by four bytes written as hex: `80`, the
  sound's number, `00`, `00` (`80070000.wav` is sound 7). The program's sound library wants the canonical header (`fmt `
  and `data` where a plain writer puts them); loops go round the whole sound, and the `smpl` chunks some carry are not
  used. A few numbers are in the program's table and not in the archive; some files are in the archive and never asked
  for. The ruleset lists both.
- **The table in the program**: for each sound number, how far away it can be heard (in feet) and which group of voices
  it plays in. Five groups, each with its own number of voices that can sound at once (explosions, engines, guns, other
  effects, and the sounds close to the player).
- **How a sound is heard**: the listener is the camera, wherever it is, with no muffling inside the cockpit. Loudness
  is the sound's own volume less the distance as a share of its range, squared, and nothing past its range. So a sound
  set at half volume is heard at a quarter beside you; and for a sound quieter than full, the square falls to nothing
  part-way out and rises again towards the edge of its range (the program does this; we keep it, and the ruleset may
  turn it off). Left and right go by the arc cosine of how far the sound lies to the side, widened a little; then, as
  the sound library pans, the near ear stays full and the far ear falls in a straight line. The note rises and falls
  with the listener's and the source's speeds along the line between them, against a figure for the speed of sound
  that the program takes from the file's own sample rate. A playing rate is written as a fixed-point share of a base rate.
- **Voices**: a new sound takes a free voice of its group; with none free it takes the quietest playing one's, if that
  one is quieter than itself. A sound pushed out that loops for ever waits and comes back when it can be heard and a
  voice is free; any other is over. A sound too quiet to hear gives its voice up. A new sound with no voice is dropped
  unless it loops, when it waits.
- **Engines**: each plane gets one of three engine sounds by its number in the game's list of aircraft (three rotary
  scouts, three late strong scouts, and the default for all the rest); a fourth set is in the archive and never given
  to a plane. Each set is four sounds: running (loops on the plane, at its kind's volume), cutting out (once: negative
  load, the fuel's last, a misfire whose chance grows with the square of the engine's damage), running down (once, as a
  dead or switched-off engine slows past a mark) and starting (the player's own, switched on and still slow). The
  running note's rate is a straight line in the engine's turns a minute, its own for each kind. The note starts once the
  engine is on, not cut and fast enough; it stops when the engine dies or its damage is near total.
- **The air and the ground**: the wind past the plane is heard only while the player's own engine note is not (a dead or
  stopped engine), its rate and loudness rising with his indicated speed. Touching down is heard once; rolling on the
  ground loops between two speeds. A plane on fire carries a fire loop. The airframe creaks once as the load passes each
  of two shares of a wing part's limit (less its damage), now and then with the other of two creaks; the player alone
  hears his pilot strain past a share of what that pilot stands.
- **Guns**: each gun kind in `Acspecs.dat` (by its gun places) has three looping sounds while the trigger is held:
  firing, jammed and empty; one kind has its own empty sound. Overheating is heard once. The machine guns on the ground
  loop their side's own sound while firing; the anti-aircraft guns' shot is heard at the gun.
- **Hits and breakage**: a round striking plays the strike; a part whose damage passes a share of its strength plays its
  own (wings, tail and wheels each have one); a wing part breaking off, the propeller destroyed (once), the pilot or
  observer hit or killed, and a shell's splinters each have theirs. Explosions on the ground are one of three by chance;
  bursts in the air have their own; into water, a splash. A rocket fired, a falling bomb (a loop it carries to its burst)
  and a man falling from a plane have theirs (with the ini's `Bunny` switch on, his stands in for the rocket and the bomb).
- **Ground objects**: the observation tower alerted, the church, the ambulance (driving, and its bell on the way out) and
  the tanks moving each loop their own sound.
- **The shell**: the buttons' click, pages turning and books closing, and the projector with the intelligence films are
  in `rbshell.vol`, named; so is the engine starting heard once as a flight is entered. The menus' and briefings' music
  and the spoken reports are in `Shellsnd`.

On the page: the sounds are made from the player's own files when a flight begins; the fight's planes, the mission's
bombs and ground targets drive them. Ours, where our flight keeps less than the game's: an engine's turns a minute (from
its top speed in `FMPARAM3.DAT`, its power and its airspeed), a plane's whole damage standing in for its engine's, the
pilot's own limit, and how long a gun's loop is held after its last round (our fight counts rounds, not a held trigger).
The engine's cut under negative load is in the ruleset but off, as our flight does not cut the engine. A copy lacking a
file has a sound of ours in its place. Sound and Volume are in the Options; Sound (and M) in the air. Sound fade, a
Classic / Rabblings option: Rabblings (to begin with) keeps a sound silent past where it reached nothing; Original plays
the program's rule.

## Not read yet
The units of a division's record in a single mission's `.DAT`, the campaign's news and history, the intro's
Indeo 4 pictures (not practical: see the shell above), the small (320-wide) panel and the 2D cockpit's other pictures
(worked out but not drawn, as above), what the multiplayer program (`Baronmmp.exe`) does with the sounds, and the further test the program makes before the
wheels' touchdown is heard.
