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

## The dated tables, read again
Every dated table (`lndmrks*.dat`, `lo*.dat`, the string tables and the rest below) is 20 bytes of date and time, u16
count, u16 record size, more header, and its records from **byte 100**: in every one of them in both VOLs the file's length
is exactly 100 + count x size. `RabRB.table` takes them from byte 99, so its field offsets are one more than the record's
own (`landmarks()` reads the kind at its 5, which is the record's 4). That gives the right kinds, sides and places, but its
`id` is not the record's id: the real one is the u32 at the record's 0 (`RabRBCampaign.landmarkIds`).

**Landmark kinds**, from the game's own words for them (`mission.dat` 200 to 210: aerodrome, city, supply dump,
railyard, bridge, factory, regiment, town, village, ammo depot) and from what the files hold: kind **0 is the aerodrome**
(the 358 of them are exactly `aerostr.dat`'s 358 aerodrome names, by id: 240 is Bailleul; their layouts `lo0200NN` are
hangars, tents and barracks; 86 of 86 sit on aerodrome ground on the Marne), **2 the supply dump** (`G1`, `A1`...; layouts
of tents, warehouses, trucks and AA guns), 7 the town, 8 the village. `RabRB.landmarks` still calls 0 'town' and 2
'aerodrome'; the map fit (`fitGeo`) comes out within a cell either way on maps 0 to 3 (it was tuned on kind 2), so the
names there are left for the branch that owns the fit to change.

## Strings (`rbshell.vol`: `mission.dat`, `briefstr.dat`, `debrfstr.dat`, `entystrs.dat`, `aerostr.dat`, `snames.dat` ...)
Dated tables of 84-byte records: u32 id, then the text (80 bytes, ending in 0). `entystrs.dat` names every object class by
`class x 100 + number` (902 large hangars, 807 Allied balloons, 808 German balloons, 1108 bombs), the same numbers as the
layouts' shapes. `briefstr.dat` 300 to 313 are the game's mission types: bomb, reconnaissance, attack, artillery spotting,
combat air patrol, barrage patrol, balloon attack, escort, balloon defense, infantry defense, attack support, barrage support,
offensive patrol, lone wolf patrol; 500 to 516 formations; 600 to 614 waypoint actions. `mission.dat` is the debrief's
verdict, built from pieces: 1 'Your mission was' + 2 to 7 (a failure ... a stunning success), 28 to 36 for the target, 16
and 19 to 25 for our losses, 18 and 27 for the escorted flight's, 38 to 42 for the enemy's.
`fnames0..3.txt` and `lnames0..3.txt`: first and last names for the game's own pilots, one a line, by nation.

## Squadrons (`SQUADRON.DAT`, in the Data folder)
No header; 189 records one after another (they end exactly at the file's end). A record: name (40 bytes, padded with `*`),
u32 id (its place in `snames.dat`), u32 role (0 bomber, 1 fighter, 2 reconnaissance, 3 bomber and reconnaissance:
`briefstr.dat` 200 to 203; the Jastas are 1, the Schlastas and Kagohl Staffeln 0, the FA units 3), u32 nation (0 German,
1 French, 2 British, 3 American: No. 1 is 2, the 103rd Aero 3, Esc Lafayette 1), u32 quality (0 to 4, novice to elite:
`briefstr.dat` 154 to 158; Jasta 2, Jasta 11, No. 56 and the 94th Aero are 4), u32 count of moves and that many
(aerodrome id, month, day, year), u32 count of planes and that many (plane, month, day, year from, month, day, year to).
Evidence: No. 1 Squadron flies the Morane Bullet from 1 August 1915, Nieuports 11, 17 and 24, and the S.E.5a from 1 January
1918, from Bailleul (240) then Ste Marie Cappelle, Clairmarais and Fienvillers in 1918; 1 RNAS moves from Teteghem. Every
aerodrome id is a kind 0 landmark's id, so a squadron's map and place on a day are known. `planesq.dat` (591 records of
u32 plane, u32 squadron) is the same list the other way round.

## Aces (`PILOTS.DAT`, in the Data folder)
8 bytes of 0, then 60 records one after another: u32 nation, five u32 skills (20,000 to 98,000), surname (26 bytes) and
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
day) at the front: the Dr.I from 13 August 1917, the Fokker D.VII from 13 May 1918.
`report.dat` (16 of month, day, year, number) and `camphist.dat` (281 of 16 bytes) belong to the campaign's news and history;
`mrattack.dat`, `mrdefens.dat`, `mrescort.dat`, `mrpatrol.dat`, `mrsuppor.dat` (12 x 12 floats: a row of fractions 0 to 1
and rows of -1, 0, 1, 2) look like the campaign's mission rating tables. Not read further.

## Object strengths and damage
`OBJDAT.DAT` (Data folder): 194 records of 100 bytes: u32 class, u32 number (the shape `cc nn`), i32 strength, i32,
six floats a box in feet (x, y, z least, x, y, z most: x across, y along, z up; a plane's spans its wings, the Fokker
E.III's 31 feet), then more numbers not read. A shape in parts has a record a part. Strengths: soldiers 100, a truck
1,000, an AA truck 1,500, AA and artillery guns 2,000, balloons 2,000, tents 1,500, hangars 7,000 to 9,000, warehouses and
churches 10,000, bridges 4,000 or 8,000, factories 15,000 (eight parts). Planes are 0 here: their damage is elsewhere.
`00damage.dat` to `2adamage.dat` (one a plane, named by the plane's number): 30 records of 67 bytes, the plane's parts:
u8 1, u8 part, u8, nine floats (three corners of its box), float strength (1,300 for a wing), float, then four (u8 part,
float share) links to the parts that go with it. `vdamage.dat`: 7 rows of 4 floats (speeds and shares). Not used yet.
The missions use OBJDAT's strengths: our round does 100 and our bomb up to 4,000 (our numbers, not the game's).

## Not read yet
The older shapes, levels 5 and 6 of the maps, the single missions the shell saves, the campaign's history and ratings,
cockpit panels, the films (`.flc`), the sounds (numbered `.wav`), `FMPARAMS.DAT`.
