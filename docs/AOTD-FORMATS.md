# Aces of the Deep: the game's files, as read here

Read from the files of the DOS floppy release (Dynamix, 1994, version 1.0 by its own release notes) and our own tests.
Nothing of the game is kept in the repository: every byte comes from the player's own copy, in the page. Numbers are
little-endian. "Our reading" marks what the files suggest but do not prove. The CD release has not been seen; it should be
run through `tests/aotd.js` before anything here is trusted for it.

Where this came from: the layouts below were worked out from the files, and each is checked against every file of its
kind (`AOTD_DIR=<the game's folder> node tests/aotd.js`). Three things were read out of the game's own program
(`SIM/SUBSIM.EXE`, by disassembly) rather than guessed: the nine-byte header in front of a file of the shapes' archive
and that its packing number 9 is LZHUF; the run coding of the depth map; and that 11025 is the only usual sample rate the
program holds. No code from elsewhere is used.

The readers: `aotd/aotdfiles.js` (`RabAotd`), and `aotd/aotdmodel.js` (`RabAotdModel`), which makes a shape into a
Three.js group. Both run in the page and in node.

## What is shared with the other Dynamix games

| | Aces of the Deep (1994, DOS) | Aces Over Europe (1993, DOS) | Red Baron 3D (1997, Windows) | Shared code |
|---|---|---|---|---|
| Archive | DYN, and VOLN for the shapes | DYN | VOL | DYN: `RabAces.dyn`, used as it is |
| Packing | LZW in chunks, LZHUF in VOLN | run-length, LZW | LZHUF | `dynamix/files.js` (`RabDyn`) |
| Palette | `PAL:` `VGA:` | the same | `PPAL` | `RabAces.palette` |
| Pictures | `SCR:`, `BMP:` with BIN+VGA halves or SCN rows | the same, and VQT | `PBMP` | `RabAces.screen`, `RabAces.pictures` |
| Shapes | DTS: the tree of Red Baron 3D's shapes, in 16-bit numbers, flat colours | TBL | DTS: floats, pictures | none: each its own reader; all end as Three.js groups in metres |
| Tables | dated tables (`SUB.DAT` ...) | its own | dated tables, the same header | none yet (the header is the same as `RabRB`'s) |
| Music | HMP (HMI's MIDI) | Sierra's sound files | | none |

So this game sits between the two: it keeps Aces Over Europe's archives, pictures and palettes, and already has the
shape tree and the dated tables that Red Baron 3D uses three years later.

## The inventory

417 files on the disk, 11 MB; with what is inside the three archives, 720. A listing of every one, with its size and
role, is made by `inventory.js` of the working tools (not in the repository; its output holds file names only).

| Kind | Count | What it is | How we know | Read |
|---|---|---|---|---|
| `DYN` | 2 | Archives: `SIM/AOD.DYN` (161 files: the simulator's pictures, screens, palettes, tables, the chart), `SHELL/SW/SHELLVOL.DYN` (90: the menus' pictures, screens, palettes, fonts) | begins "Dynamix Volume File" | fully |
| `VOL` | 1 | `SIM/SHAPES.VOL`: the 52 shapes (`.DTS`) | begins `VOLN`; the names | fully |
| `DTS` (in VOL) | 52 | 3D shapes: 3 U-boats, 12 merchants and tankers, 9 escorts, 9 warships, 9 aircraft, a patrol boat, 4 wrecks, torpedo, shell, bombs, depth charge, flare | drawn and looked at | fully (one face type's purpose unknown) |
| `LST` (SIM) | 1 | `SHAPE.LST`: the shapes' names in the order the tables number them | text | fully |
| `BMP` (in DYN, 73; loose, 10) | 83 | Pictures. 49 are the sea chart's pieces (`MAP00` to `MAP66`); the rest dials, faces, explosions, the sea and sky bands, the conning tower's views, medals, flags | chunks `BMP:` `INF:` `BIN:` `VGA:` or `SCN:` `OFF:` | fully (the base colour of the SCN pictures other than the chart is not known) |
| `SCR` (in DYN) | 27 | Full screens of 320 by 200: periscope, binoculars (UZO), bridge, three control rooms, damage, log, radio, chart table, torpedo room; the menus' paintings | chunks `SCR:` `BIN:` `VGA:` | fully |
| `PAL` (in DYN, 37; loose, 5) | 42 | Palettes; one a screen, and one for each weather and for night | chunks `PAL:` `VGA:` | fully |
| `DAT` (in DYN) | 43 | 31 dated tables (boats, torpedoes, ships, aircraft, ports, routes, convoys), the depth map, the stars, colour tables, and a few leftovers of the making | header of date and time; sizes come out exact | structure fully; fields in part |
| `DAT` (loose) | 11 | Colour tables (`SHADES.DAT`, `ACES_SHD.DAT`, `CTRLSHD.DAT`), the hand-over between menus and simulator (`SIMIN.DAT`, `SIMOUT.DAT`), settings (`CONFIG.DAT`), the hall of fame (`TOP_CAR.DAT`, `TOP_MISS.DAT`), the radio and rumour texts (`RADIOLOG.DAT`, `RUMORLOG.DAT`, scrambled) | names in them; sizes | not read |
| `RAW` | 109 | Sounds: 8-bit unsigned, one channel, no header. 76 are the crew's voices (`1EA` ...: station 1 to 7, E English or G German, then the phrase), 33 effects (engines, sonar, depth charges, alarms, hull creaks) | the bytes rest at 128; names | fully (rate from the program) |
| `HMP` | 21 | Music: HMI's MIDI | begins `HMIMIDIP` | fully, as MIDI events |
| `BNK`, `DIG`, `386` | 6 | The sound system's own: AdLib instruments, drum samples, drivers | begin `ADLIB-`, `HMIDIGIP` | not read (not needed) |
| `DDA` | 16 | Animations: the intro, medals and ranks, the torpedo room's loading | u16 frames, frame sizes | header only |
| `BMD` (in DYN) | 12 | Effect scripts: smoke, fire, splashes, each naming a picture file | chunks `VER:` `EXT:` `PRF:` `BMD:` | not read |
| `FNT` (in DYN, 22; loose, 7) | 29 | Fonts, of two kinds (fixed cells; and with a width for each letter) | chunk `FNT:` | not read |
| `TEM` | 69 | A menu screen laid out: its pictures, labels, boxes and buttons, with places and words | names and rectangles in it | items and words; not each kind's own numbers |
| `CRN` | 68 | A menu screen: its name, its layout and its palette (100 bytes) | text in it | trivial |
| `DEF`, `BDF`, `XDF`, `ADF`, `LBD`, `DDF` | 34 | How buttons, boxes, text, labels and edit fields look (fonts, colours, picture pieces) | text in them | not read |
| `ST#` | 20 | Lists of words: months, boat types, weather, the eight parts of the war | u16 count, lengths | fully |
| `LST` (SHELL) | 3 | Articles: the vehicle preview, the top commanders, the historical missions | text, entries begin `@` | fully |
| `TXT` | 3 | The game's sentences (`SIM/LANGUAGE.TXT`, `SHELL/SW/SHELL.TXT`), the install notes | text | as text |
| `EDG` | 4 | The edge of what is seen through the periscope and the binoculars, row by row | rows widen and narrow as a circle | the periscope's; the binoculars' two barrels not |
| `SHD` and `SHADES` | 4 | `SHADES`: the 16 colour ramps lit faces use. `.SHD`: 256-byte colour tables for haze, sun and the chart | sizes; ramps fit the palette | `SHADES` fully; the tables as bytes |
| `ALI` | 1 | `COMMON.ALI`: colour mixing tables, our reading (for softened edges) | 229 KB of palette indexes in rows of 8 | not read |
| `BIN` | 1 | `ACELIST.BIN`: the historical aces (names, tonnage) | offsets, then names | not read |
| `EXE`, `BAT`, `INI`, `CFG`, `HLP`, `INF`, `LOG`, `ID`, `README` | 23 | Programs (never run here), settings, the installer's own files | | not needed |

`SHELL/PROTYPER` is the layout tool the menus were made with, shipped with the game by the look of it; its own screens
are among the `TEM` and `CRN` files.

## VOLN: the shapes' archive (`RabAotd.vol`)

`VOL` and the letter `N`; u32 24; u8; u8 folders; u16 length of the folder names; the folder names if any; u16 files;
u32 bytes of the list. The list is 18 bytes a file: its name (13 bytes), u8 folder (255 for none), u32 offset. At a
file's offset: u8 packing, u32 unpacked length, u16 date and u16 time as DOS writes them, then the stream up to the next
file. Packing 9 is LZHUF, the same as `RabDyn.lzh` (a 4096-byte window of spaces, matches of 3 to 60); 2 is the bytes as
they are; the program knows a 7 as well, which no file here uses. Every one of the 52 unpacks to its stated length.

## DTS: the shapes (`RabAotd.shape`, `RabAotdModel.build`)

Objects of `u16 type, u16 version (20), u32 size, body`, one inside another: the tree Red Baron 3D's shapes have, with
16-bit numbers in place of floats and other type numbers.

- **8 shape, 12 levels of detail, 7 group, 11 ordered group, 13 sorted group**: i16 -1, i16 0, u16 radius, i16 centre x,
  y, z, u16 count, that many objects, then a tail.
  - 12: u16 0, then for each level the size on screen it is used up to (the coarsest first; the last is the finest).
    The ships have five levels, the aircraft four, the wrecks and weapons one.
  - 13: u16 count, then planes of 14 bytes: i16 normal x, y, z (2048 long), i32 distance (normal . point = distance),
    u16 the child in front, u16 the child behind; a child with 0x4000 is one of the group's objects, without it another
    plane. From the eye's side of each plane the far child is drawn first. Checked: over all 1,751 planes, 99.4% of the
    children lie on the side of their plane that this says (`RabAotd.drawOrder`).
  - 11: its objects are drawn in the order written (a plate, then the marking on it); u16 0.
- **4 mesh**: u16 indexes, u16 points, u16 colours, u16 faces; the index list (u16 each); the points (i16 x, y, z:
  corners, and the normals, which are points 2048 long); the colours (`u16 colour, u16 kind` each, four to a material);
  the faces, each an object of its own.
- **Faces**: u16 the normal's point, u16 a point that lies on the face, u16 corners, u16 where its corners begin in the
  index list, u16 its material (the number of its first colour). Types 9 and 18 add u16 where a second run of indexes
  begins: a normal for each corner, for smooth shading. Type 2 is a line through its points, not closed (rails, rigging,
  derricks). A face of one corner is a dot (portholes, lamps). Types 3, 16, 17 and 18 are filled; what tells 16 from 17 is
  not known. Type 1 has no material and is not drawn here; its purpose is not known (171 of 13,241 faces).
- **A material's four colours**: the front, the front at full detail, the back, the back at full detail. Kind 0 is a
  plain palette colour, 0x400 a lit one whose colour is the number of a ramp, 0x1400 not drawn. A hull plate is lit in
  front and not drawn behind; a flag is plain on both sides; rigging, rails and windows are "not drawn" in the first of
  each pair, which is how the game's low detail setting leaves them out (seen by drawing both).
- **Ramps** (`SIM/SHADES`, `RabAotd.ramps`): sixteen of `u16 first colour, u16 steps`. The greys rise in the palette and
  the blues and the hull's red fall, so the model uses a ramp from its darkest colour to its lightest whatever way it
  lies. Which end the game takes for full light was not read from the program: our reading.
- **Axes and size**: x across, y forward, z up. A unit is a centimetre, our reading from the sizes: the Type VII comes
  out 70.5 m long, the Tribal 114.7 m, the Nelson 214 m, against 67, 115 and 216 in fact.
- **No pictures**: every face is one colour.

`RabAotdModel.build` gives a Three.js group in metres (x across, y up, bow toward -z), faces seen from both sides made
twice, markings lifted a hair over their plates.

## The chart (`RabAotd.chart`, `depthMap`, `project`)

- **Pieces**: `MAP00.BMP` to `MAP66.BMP` in `AOD.DYN`, `MAPrc` for row r and column c: 49 pictures of 320 by 200, one
  chart of 2240 by 1400 from Central America to the Urals and from the equator to 72 north.
- **Codes**: each piece is rows of runs (`SCN:`). Its first byte is the colour its runs count from, 18 or 19; with that
  taken off, the codes run on across all 84 seams as they do inside a piece (neighbouring pixels are alike 95% of the
  time across a seam, 96% inside) and mean: 0, 10, 2, 6, 5, 3 the sea from the deepest
  to the shelf; 1, 4, 8, 9, 7 the land from the lowest to the highest; 11 ice; 13 rivers.
- **Colours**: which palette colours the game paints the codes with was not found (`MAP.PAL` has a row of sixteen chart
  colours that does not fit them as they stand). The chart is drawn here in colours of our own.
- **Projection**: Mercator. x = 1581.9 + 15.885 x longitude; y = 1392.2 - 13.149 x the Mercator latitude in degrees.
  Fitted to fourteen capes read off the chart, a few pixels out at most. The pixels are the screen's, 1.2 times as tall
  as wide. The game's own tables agree: the nine U-boat bases land on the coast, and the 101 grid squares tile the sea.
  **The simulator's own** (round 18, 0x34064, used once `MERIPAR.DAT` is read: `RabAotd.useMeripar`, `chartCell`): a place
  is held as whole minutes times 2048, the longitude from 100 W (0x310F4); x = that x 2239 / 0x1085FFF; the latitude's
  8-minute step indexes `MERIPAR.DAT`'s meridional parts (after 50 u16 of head, 556 i16: 0, 32, 64 ... the 540th, 72 N,
  25339), shared out linearly between two, then y from 1400 at 0 down to 1 at the 540th (0x4F70C: b0 + ((v - a0)(b1 - b0)
  + (|a1 - a0| - 1, signed as b1 - b0)) / (a1 - a0), the quotient truncated). The fit above lies about 6 pixels west of it.
- **The sea's depth round the boat** (round 18, 0x112D0, 0x113B4, `RabAotd.seaDepth`, `underKeel`): 35 by 23 squares of
  `DEPTHMAP.DAT` copied about the boat's square; the 23 by 23 nearest weighed 23 - |dx| - |dy|. On land -1; on deep water
  60000 - 16 x the weight of the squares not deep, 20000 at least; on the shelf, by the weight s of the land squares,
  22600 - 9 s (2000 at least; over 20000, 20000 - s), from 2289 4500 - s, from 4500 0; centimetres. The boat's bottom
  (+0x372) is this less 500; the depth under the keel the status line prints (0x3B024) is (her depth + bottom) / 100, 999
  past 400. Off Lorient's way out: 18649, DUK 181.
- **Depth** (`DEPTHMAP.DAT`): u16 width (2240), u16 height (1400), a u16 offset for each row, u16 the length of what
  follows, then the rows as runs. A byte below 0xC0 is two bits of depth and six of length; from 0xC0, two bits of depth
  and twelve of length with the next byte. 0 land, 1 the shelf, 2 deep water. It lies on the chart pixel for pixel: it
  agrees with the chart's codes on sea and land in 97.6% of pixels (the rest are lakes and inland seas, which it calls land).
- **Places**: `SUB_PORT.DAT` (the nine bases from Bergen to Bordeaux, each with a second point out at sea),
  `AIRBASE.DAT` (fourteen Allied air bases with a range and the aircraft flown from each in four parts of the war),
  `GRID.DAT` (the navy's lettered chart squares, two corners each), `PORTLIST.DAT`, `SS_PORTS.DAT`, `BASE.DAT`. Places are
  whole degrees and minutes as two i16, north and east positive.
- **Sky**: `STARS.DAT`, 480 stars of six bytes: u16 0 or 1 (the fainter), u16 right ascension, i16 declination, 65536
  to the turn. The first two are where Alioth and Alkaid stand.

## The tables (`RabAotd.table`)

A dated table is the date and the time it was written as text (20 bytes), u16 rows, u16 bytes a row, u16 fields, zeros
to byte 100, then the rows. All 31 are exactly 100 + rows x size long. They are game data: read from the player's copy
when the game runs, never copied into the engine or its rulesets. What each holds, as far as it is read (fields are
u16 unless said; "checked" means against the sizes and speeds the game's own vehicle preview prints):

| Table | Rows x bytes | What a row is |
|---|---|---|
| `SUB.DAT` | 7 x 76 | A U-boat type, in the order of `SUBTYPE.ST#`: length and beam in centimetres (checked), the deepest it may go in centimetres (our reading: the later Type VII alone goes deeper), six bytes of bow tubes and their reloads, stern tubes and their reloads, and torpedoes carried outside fore and aft (they add up to the torpedoes the preview gives each type), the shape's number; the rest (speeds, fuel, battery, guns) not labelled yet |
| `TORPEDO.DAT` | 5 x 40 | A torpedo type: three settings of speed in knots and run in metres (the steam torpedo's three differ, the electric ones' are alike), the warhead in kilograms |
| `LOADOUT.DAT` | 24 x 24 | Which torpedo types a boat carries in which tubes, by type and part of the war (our reading) |
| `MERCHANT.DAT` | 11 x 34 | A merchant or tanker: class, the shape's number, tons (our reading: those credited when it is sunk), length, beam and draught in centimetres, speed in hundredths of a knot (length and speed checked) |
| `WARSHIP.DAT` | 11 x 39 | A cruiser, battleship or carrier: class, shape, length, beam, tons, speed (checked) |
| `ESCORT.DAT` | 11 x 48 | An escort: shape, tons, length, beam, speed, depth charges and hedgehog loads (checked) |
| `PLANE.DAT` | 12 x 48 | An aircraft: its number (58 to 69, which `AIRBASE.DAT` uses), shape, speed in km/h, ceiling in metres, range, weapons |
| `SSPEEDS`, `DSPEEDS`, `ESPEEDS` | 7 x 66 | Speed tables, 33 steps each: our reading, submerged, diesel and electric by telegraph setting |
| `ACCEL.DAT`, `BEARING.DAT`, `RADAR.DAT`, `DETECT.DAT`, `EYBALL.DAT`, `MERIPAR.DAT` | small | Curves: acceleration, detection by eye, radar and sound by range and bearing |
| `ROUTE.DAT` | 43 x 38 | A convoy route: its number and up to four points in degrees and minutes |
| `CONGEN.DAT` | 84 x 18 | A rule for making convoys: from which port to which, in which parts of the war, along which route |
| `PORTPAIR.DAT`, `PORTLIST.DAT` | 36 x 8, 18 x 36 | Which ports trade with which; a port's four approach points |
| `PATROLS.DAT`, `VIIPATRL.DAT`, `IXPATROL.DAT` | 16 rows | Patrol areas by part of the war for each kind of boat |
| `U_TANKER.DAT` | 30 x 14 | Where supply boats wait |
| `TONNAGE.DAT`, `ACONVOYS.DAT` | not dated | Tonnage targets; the convoys of the historical missions (not read) |

Convoy make-ups are not one table: `CONGEN.DAT` picks ports, period and route, and the sizes (small, medium, large),
escort strengths and air cover come from the word lists the menus offer and from numbers in the program.

## Screens, pictures and palettes

Read with the Aces Over Europe reader as it stands: `PAL:` 256 colours of 6 bits; `SCR:` two packed halves of four bits
a pixel; `BMP:` a list of sizes, then the same two halves for every picture in a row, or rows of runs. Here the packing
is LZW throughout, and LZHUF in two of the menus' screens. A screen's palette has its name (`SCOPE.SCR`, `SCOPE.PAL`);
the three control rooms share `CONTROL.PAL`; the bridge and what is seen through the glasses take the weather's palette
(`CLEAR`, `CLOUDY`, `OVERCAST`, `STORM`, `NIGHT`).

`TOWER1` to `TOWER4.BMP` are the conning tower's four views in sixteen steps each (our reading: the roll of the boat).
`SEA.BMP`, `SKY.BMP`, `CLEAR.BMP` and `STORM.BMP` are the bands the sea and sky are built from.

## Menu screens (`RabAotd.template`)

`.TEM`: u32 the screen's number, its name (20 bytes), u32 count, a u32 offset for each item counted from the end of that
list, then the items: u32 type (1 button, 2 label, 4 and 5 pictures, 8 box, others the lists and cycling choices), the
item's name (20 bytes), i16 x, y, width, height, then what its kind needs (a picture's file, the words, which look to
draw it with). The reader gives places, sizes and the words. `.CRN` ties a screen's name to its layout and palette.

`.EDG` (`RabAotd.edges`): u16 0, u16 spans a row, u16 first row, u16 rows, then for each row where the view begins and
ends. Read for one span a row.

## Sound

- **`.RAW`** (`RabAotd.sound`): unsigned bytes, one channel, no header. 11025 a second (the only usual rate among the
  program's numbers; the file does not say).
- **`.HMP`** (`RabAotd.music`): `HMIMIDIP`; u32 length at 0x20; at 0x30 u32 tracks, u32 ticks a beat, u32 beats a minute,
  u32 seconds; tracks from 0x308: u32 number, u32 length with these twelve bytes, u32; then events: a delay in sevens of
  bits, the low ones first, the last byte marked by its top bit, then a MIDI message whole (no running status); `FF 2F`
  ends a track. All 21 songs read to the end of every track. The names ending `L` are, our reading, the General MIDI
  and AdLib arrangement.

## Fonts (`RabAotd.font`)

The simulator's own `4X6.FNT` is a third kind: `FNT:`, u32 size, u8 width (4), u8 height (6), u8 first (32), u8 count (96),
then a byte a row for each letter, its leftmost pixel the top bit (read since; the chart's panel uses it).

`FNT:`, u32 size; u8 kind (0xFF one bit a pixel, 0xFD a byte a pixel, 0xFE not read: SW_PROP.FNT), u8 widest, u8 height,
u8 baseline, u8 first letter, u8 letters (0 for 256), u16 unpacked length; then a packed part (`RabDyn.packed`: u8 packing,
u32 length; packing 1, run-length, throughout): u16 offset of each letter, a byte width of each, then the letters' rows. A
one-bit letter is rows of whole bytes, the first pixel the high bit; a colour letter is a byte a pixel, 0 see-through, 1
to 3 the colours its look gives, 4 and up palette colours as they are. Checked on all 29: every letter's offset and size
fall inside the data.

The big buttons' words (SW_BTN.DEF, a one-bit font) are drawn three times, the shadow a pixel down, the dark edge a
pixel up, the face last: matched to the original's main menu with no pixel different.

## Menu items in full (`RabAotd.template`)

After the 32 bytes every item has: 12 bytes (the third its alignment, 1 centred), then by type: a label (2), a box (8), a
list (9), an edit field (15): u32 its look, and for a label 4 bytes and its words; a button (1): its words, u32 look, u32
the screen it leads to (the number of another layout: 2000 Single Mission ...; 104 leave the game), u32 its key (13
Enter, 27 Escape); a box to tick (14): its words, 2 bytes, u8 ticked, a byte, u32 look, u32 its number in the program; a
choice (17): its words, u32 look, u32 number, 4 bytes, the word list (20 bytes), u16 the first choice, its title; a
picture (4, 5): the file (20 bytes) and u16 which of its pictures (left out: the first), drawn centred in its place; a
line (6): u16 its colour. `.CRN` (`RabAotd.screenFile`): u32 number, the name, the layout's, the picture's and the
palette's names, 20 bytes each.

Looks (`RabAotd.look`: u32 number, name, font or picture, then u16s): `.DEF` and `.BDF` for buttons, choices and boxes
to tick, `.XDF` for boxes, `.ADF` for labels, `.LBD` for lists, `.DDF` for edit fields. Numbers repeat between kinds
(the item's type says which file). The colours a look gives were matched to the original's screens (`aotd/aotdshell.js`).

## The tables' fields (`RabAotdGame.read`)

Offsets in bytes within a row; u16 unless said. Checked against the vehicle preview's own figures (VEHICLE.LST).

- `SUB.DAT` (76): 6 length cm, 8 beam cm, 28 deepest cm, 44 to 49 bow tubes, bow reloads, stern tubes, stern reloads,
  outside fore, outside aft (bytes), 50 fuel in tonnes, 58 the shape's number.
- `DSPEEDS.DAT`, `ESPEEDS.DAT`, `SSPEEDS.DAT` (66, a row a type): eleven orders of three i16: speed in hundredths of a
  knot, fuel, battery (our reading: the diesels' fuel use and charge, the motors' drain, the snorkel's).
- `TORPEDO.DAT` (40): 16 1 for an electric torpedo, 18 three settings of (knots, metres, 0), 36 warhead kg, 38 our
  reading the arming run.
- `MERCHANT.DAT` (34): 0 class (freighter, tanker, troopship), 4 shape, 6 tons, 12 length cm, 14 beam, 16 draught,
  18 speed in hundredths of a knot, 24 u32 (reading: its strength).
- `ESCORT.DAT` (48): 0 class (destroyer, frigate, corvette, sloop from 1), 6 shape, 10 tons, 14 length, 16 beam,
  18 draught, 20 speed, 36 depth-charge throwers, 40 depth charges, 42 hedgehog loads, 44 and 46 (reading: ranges).
- `WARSHIP.DAT` (39): 0 class (light cruiser, heavy cruiser, battleship, carrier, patrol boat, escort carrier), 6 shape,
  12 length, 14 beam, 16 tons, 20 speed.
- `PLANE.DAT` (48): 0 number, 12 shape, 14 km/h, 18 ceiling m, 22 range km, 36 cannon, 38 rockets, 40 depth charges, 42 air-dropped homing torpedoes (round 18: planes 67, 68, 69; 0x8EE0 to the plane's +0x198, dropped after the stick at 0x40B03; while one runs the clock is held to 32x, 0x1CC2C).
- `PATROLS.DAT` (32): four corners of degrees and minutes; `VIIPATRL.DAT`, `IXPATROL.DAT` (16): eight weights a row,
  one for each part of the war (reading: shares of 1024).
- `ROUTE.DAT` (38): u16 number, u16, u16 points, points of degrees and minutes; `CONGEN.DAT` (18): i16 from port, to
  port at 4, first and last part of the war at 8 and 10, route at 12, at 16 1 a slow convoy (game: 0x2CB46; round 14).
- `SUB_PORT.DAT`'s second u16: two bytes, the first and last part of the war the base is used (reading).
- `LOGMSG.DAT` and `RADIOMSG.DAT` are text: dated log and radio messages, one a line.

## The career (`aotd/aotdcareer.js`, `rulesets/aotd/career.yaml`)

Followed in SHELL/PS.EXE (an X-32 program). Its code lies in the file at the address the disassembly gives (jump tables
add 0x483A); its data at the address plus 18490. The end of a war patrol is the function at 0x6B12: it reads the
patrol's sinkings (0x7407: records of 10 bytes, a type at +2, a class at +4, u32 tons at +6), takes the realism factor
(0x6919), and by the mission's kind (table 0x45DAC) gives a single mission's medal by its score or plays the career's
rules: the part of the war's shares (0x45700), the medals by the one held (table 0x45DC4 to 0x6F71 ... 0x701C),
promotion (0x709A), a new boat (0x7D81, weights 0x45DE0, numbers 0x45EA8), the crew (0x720B), the flotilla (0x7F36,
classes 0x45E18, bases 0x45E60). A new career is 0x7C80 (first boats 0x45DD8, the parts of the war's first days 0x46928).
The throw is 0x1660E: s = s x 0x41C64E6D + 0x3039, the high half's low 15 bits. Day numbers count from 1 January 1900.

Realism (0x66A6 to 0x6AEF): a word of bits, 0 to 7 the boxes in the order of REALISM.TEM's names held at 0x4536C, 8 to
11 the Combat Level, 12 to 14 the Sailing Model; the factor (0x6919) starts at 100 and each box left off multiplies it by
its share (0x45ACC), then the two levels' (0x45ADC, 0x45AE4); the three defaults are the words at 0x45AA4.

## The simulator's rules read so far (`SIM/SUBSIM.EXE`)

An X-32 program like the menus'; here code and data both lie at the file's offset less 0x486A. The tables are loaded into
one object (0x2A660 on): ESCORT.DAT at +0x215, MERCHANT.DAT at +0x426, WARSHIP.DAT at +0x59D, TORPEDO.DAT at +0x74B.
The throw is the menus' own (0x43BE8).

- **The torpedoes a boat sails with** (0x1B71C): LOADOUT.DAT row = the boat's class (0x78030: 0, 0, 1, 1, 1, 2, 2 for
  the seven types) x 8 + the part of the war; its 24 bytes are slots: 4 bow tubes, 2 stern tubes, 6 bow reloads, 2
  stern reloads, 6 outside fore, 4 outside aft (our reading, matched to SUB.DAT's tube counts for every type); 0 empty,
  else the TORPEDO.DAT row plus one. SUB.DAT's tube bytes 44 to 49 are copied in beside it.
- **Escorts** (0x197A2, 0x1980C): a row is thrown until its byte 8, the first part of the war it serves in, has come, and
  its speed (byte 20) is at least the convoy's; a second chooser wants a destroyer (class 1). Hunting groups (0x19884)
  take the sloop or the Captains from their parts of the war.
- **Warships** (0x19A1C): rows of class 0 or 1 whose bytes 8 and 10 (first and last part of the war) take in the date.
- **A crew's quality** (0x19944, for escorts' and warships' crews; round 7 misread it as air cover): throw & 1023 under
  24 x part of the war, expert; under 48 x, trained; else green.
- **Air cover** (the mission's byte +0x4F of SIMIN.DAT, from the menus' "yes,no" list, 0 yes): 0x2E004 sets the convoy's
  group +0x2B to 1, and 0x1A24E/0x1A2B0/0x1A3BC/0x62DC build a carrier group 0x64000 + (throw % 2048) x 200 cm off (4.1 to
  8.2 km): one escort carrier in service (+0x26), one to four cruisers (+0x28, by 0x19A1C), escorts (1 to 4, and 1) x 2 one
  time in two. The convoy's report (0x77D0, at most once per 0x28000 of the clock, timer +0x37): the first quiet or HF/DF
  escort of the three nearest the point gets event 8; the carrier (0x6AC4 to 0x36538) launches PLANE.DAT 62, and 63 from
  the fifth part of the war, once for each target (the last four kept at 0x3648C). Reports come from a merchant's lookouts
  (0x2F797, at 1.5 times the reach), a warship's (0x363CE), a torpedo's hit (0x12729), an aircraft (0x3FC26).
- **SIMIN.DAT** (1321 bytes; the simulator reads the first 0x6F; the shell's record at PS.EXE 0x64DDA): +0x06 the part of
  the war, +0x41 the boat (byte), +0x47 crew, +0x49 convoy, +0x4B warship, +0x4D escort, +0x4F air, +0x51 pack, +0x53 time,
  +0x55 weather, +0x59 the kind (2 a convoy). The menus open on these, the last choices.
- **Sighting** (0x36F90(E, k), every step): the target's height (SUB.DAT +0x46 surfaced, +0x42 the mast) gives a size, its
  share of the reach from the table at 0x76FBC, times the visibility [0x79578] (0xF0BC: 0x588040 x the season's figure
  [0x79576] (0x792B0) less 1/8 a weather step less the sea's share, x the daylight 0xF054, + 0x30D40); k = 0x200 a
  merchant: 1.5 times.
- **Depth charges against the boat** (0x1E010 to 0x2410, Vulnerable Boat bit 0x40 of [0xA5D39]): the distance (0xBCEC) to
  the nearest of bow, middle and stern (15/16 of half her length); under 0x1770 cm pushed up or down by 0x1770 less it
  (unless +0x184, lying on the bottom; past the bottom +0x372, the sea's depth less 5 m (0x113B4; 0xC350 none known),
  0x12D9C lays her 0.5 m above it); under 0x7D0 destroyed (0x1F550(2)); else 0x927C0 / distance points to the compartment
  0x23B0 gives (|bearing + 0xC000| >> 12: 0 to 3 kept, 4 to 7, 5 to 7 to 4 to 6), less its armour (+0xA: 50, the last 1000),
  to a part by the cumulative chances at +0x17 of each 9-byte part (0x713C4, 0x5E a compartment); a part's damage is a byte
  per cent, capped at 100 (0x26DC; the points added as a byte).
- **Ramming** (0x23C38, parts at 0x2A2C), **BOLD** (0xBF50 release, 0x38CD4 kept at 0x996C8 for 4 minutes within 2.5 km,
  12 when throw & 1023 < [0x79440 + period]), **the box search's turn** (0x15384: +0x4000 if 0x16030, else +0xC000),
  **a partner's station** (0x15878: 0x27100 cm at heading + 0xC000), **the ahead-thrown bombs** (0x1E2BC: +0x91 -40200
  cm a minute, set -32500), **the aircraft's release** (0x40460: the intercept's frames (0x32C4C) x [0x996A8] - 0x1555 +
  throw % 0xAAA; then 0x409F0 drops one and the rest every 0x1388 cm of flight; guns 0x40684 every 0x88C).
- **A merchant's tonnage** (0x2FC00): u32 tons at 6 plus throw % the spread at 10; at least 2,000; three times in four
  (throw & 3) put to ((tons / 1000) + (throw & 3)) x 1000 - 1000. A tanker's figure at +0x58 is 10, others 8.
- **Torpedoes**: byte 10 of TORPEDO.DAT is the first part of the war a type is issued (0x1D4B7); the three settings are
  (u16 knots, u32 metres) at 18, 24, 30 (0x1C470).

- **A scatter by the Combat Level** (0x1311C, purpose not yet sure): a range and a bearing, each given a throw of error by
  the realism word's Combat Level bits: Expert (0x800) up to 1,000 and 455, Hard (0x400) 500 and 273, Medium (0x200) 200
  and none, Easy none; the range itself capped at 50,000. It is not used in ours until what it aims is known.

- **Dud torpedoes** (0x23754 on striking, 0x2AF70 on the run): only with the realism word's 0x02 box. x = the u16 at
  0x793B0 + 2 x part of the war (700, 200, 100, 48, 32, 32, 32, 32), out of 1024. On striking the figure is x - x>>2
  (sar 2 at 0x237C2); on the run x>>2 (sar 2 at 0x2AF90). The Combat Level then takes off x>>1 (Easy), x>>2 (Medium),
  x>>3 (Hard), nothing (Expert) (and ah,3 at 0x23803 picks it). A torpedo whose byte +0x14F is 0 (unarmed, our reading)
  is a dud whatever the throw. The throw is (0x43BE8) & 1023 against the figure.
- **The deck gun's aim** (0x1311C, the "scatter"): called from 0x12D1F (the call is to 0x13119, three no-ops before it,
  which is why a search for 0x1311C found nothing) while the gun's firing bit (+0x376 & 2) is set, once every 0x88 of the
  clock ([0x990D3]). No shot when the gun's damage (0x316C: the damage table at 0x713DA, compartment 7, part 1) is over 90.
  The elevation is worked from the target's range (its height x 64 / range + range x 0x3D4 / 128, at most 50,000); the
  Combat Level adds a throw (Expert +-1000, Hard +-500, Medium +-200) and to the bearing (Expert +-455, Hard +-273, of
  65536 a turn); the gun's damage adds +-10 a point to each. 0x1E480 makes the shell, its owner at +0x89 and 0x233FC (the
  splash) as what it does on striking water.
- **A ship's strength** (0x2FD3F, a merchant): u16 at +0x12E (and its full strength at +0x130) = tons / 8 = s, then
  s - s/3 + throw % (s/2).
- **A torpedo's hit** (0x238F1, after the dud test): the ship loses 800 + throw % 400, Easy 200 more, Medium 100, Expert 100
  less; at 0 or under she sinks; else she sinks anyway when throw % 100 is under 15 (Easy 25, Medium 20, Expert 10). On
  the player's own boat (0x23884, Vulnerable Boat on): 30 + throw % 20 to the damage model (0x2A2C), halved on Easy and
  Medium, half again more on Expert.
- **A shell's hit** (0x23AC0): a ship loses 20 + throw % 20 (Easy +10, Medium +5, Expert -5); by the object's kind (its
  table's +0x14, the jump table at 0x75B48): kind 1 is the player's boat (10 + throw % 20, less 10 on Easy, 5 on Medium,
  5 more on Expert, to the damage model), kind 2 always sinks, kind 6 sinks when throw % 100 is under 4 (Easy 8, Medium
  6, Expert 2), kind 10 when throw % 400 is; kind 11 and the boat lose no strength. Which kinds are which ships is not read.
- **A projectile striking anything but its owner** (0x23EF8 to 0x859C): throw % 100 decides whether it counts: Easy always,
  Medium 70 in 100, Hard 40, Expert 10; it then takes 2 off the target's strength (our reading: small arms or flak on
  aircraft).
- **Sighting** (0xD390, for each observer high enough, over the list at [0x90389]): the target's speed (+0x120, full at
  3000), its aspect, a blind arc (0xBA20), the player's boat's optics (0xD228: compartment 4, part 0's damage over 49 blinds
  it, under that it cuts the reach); then 0xD27C: reach = the Combat Level's figure (0xD1E0: Easy 2,400,000, Medium
  2,200,000, Hard 2,000,000, Expert 1,800,000) x (1024 - the darkness [0x990C0] / 2) x the above, against the range. A
  second reach (0xD2E4, 0xD32C: 12, 11, 10, 9 million) for something larger (not read).
- **Timers by the Combat Level**: 0x6A78 (16.16 figures 320, 160, 88.9, 44.4 at 0x71E0C) ages something over 27 steps
  (0x6E08, 0x783C: a plotted contact's age, our reading); 0x10CD4 (7.625, 3.75, 2.8125, 1.875 at 0x72974) another (0x10D20).
- **BEARING.DAT** (36 u32 from offset 100): read at 0xA928 by the rudder's angle in whole degrees (0 to 35); the turn
  for that angle (it rises to about 37,000 and flattens past 30 degrees). **RADAR.DAT** (11 rows of 12 bytes) is loaded
  into the tables at +0xA55 (0x2A8CC); its use was not found. **DETECT.DAT** (26 u16: 32767 six times, then
  1 - k(k+1)/400 of it) and **EYBALL.DAT** (21 pairs rising evenly to 255) are not named in either program: likely left over.
- The sounds' table (0x79830, 20 bytes a sound: u32 kind, 16 the name): 0 TORP3 to 106 7GE; 8 SONAROUT, 9 SONARRET.
  0x419DC plays a sound by its number (its own numbering, not this table's order; a debug line "going to play sound %d").
- **The clock** ([0x990D3], u32): 32768 a minute (reading: the ping count at 0x16E50 takes (elapsed x 60) >> 15 as
  seconds and pings once in 5; a skip of 0x1E0000 is an hour).
- **The escorts' ASDIC** (0x16774, from the sweep at 0x16AF1): every 5 s (0x16E50) a ping, its beam stepped about the
  escort's aim (+0x20A) by 0, +5, -5 degrees (0x38E); the boat must be deeper than 4.5 m (-450), at no more than 25 degrees
  down (0x11C7), not astern within 15 degrees on a throw of one in two (0xB9F8: 0x7555 to 0x8AAA), within 4 degrees of the
  beam (0x2D8); then the reach (0x36D2C): A = 22727 + 227273 x sin(angle down), E = A + (250000 - A) x sin(aspect),
  reach = 22727 + (E - 22727) x (1024 - [0x990C0] / 2) / 1024 (the weather), times (1 - stir) for the escort and for the
  boat (0x38D98: up to ten BOLD decoys kept at 0x996C8 (read in round 7 as explosions: put right), each stirring the water within 250000 for 0x20000 of the clock,
  fading with both). Lengths in centimetres (reading: 2,500 m beam-on). On a contact the escort's state takes event 7.
- **The escorts' hydrophones** (0x16F20, from 0x16FD4): a boat deeper than 7.5 m (-750); reach = T[(speed + 16) >> 5] -
  T[(400 + depth) / 800] from the 32 figures at 0x73134 (speed in cm/s, depth in cm: reading), times the stirring; the
  player's boat's speed is raised by [0x90330] / 1024 of itself first (0xBFD4: not read). A gate before it ([boat+0x1B3]
  against its type's +0xE) not read.
- **The escorts' states** (names in the program: QUIET, DIRECTED_SEARCH, SONAR_SEARCH, SURFACE_ATTACK,
  DEPTH_CHARGE_ATTACK, CHASE_HFDF, BOX_SEARCH, SLAVE, SINKING, INVALID_TRANSITION, CHASE_RADAR_CONTACT) and behaviours
  (SENTRY_WALK, RANDOM_WALK, RETURN_TO_STATION, TOKEN_, THOROUGH_ and SERIOUS_DEPTH_CHARGE, PLASTER_ATTACK,
  CREEPING_ATTACK, RAM_SUBMARINE, CIRCLE_CONTACT, RENDEZVOUS, RENDEZVOUS_ABREAST, ON_STATION). 0x14BD0 (escort, event):
  the new state is the u32 at 0x72C50 + state x 64 + event x 4 (11 states by 16 events), then a jump by the event
  (0x72F3C). Read from it: event 7 (an ASDIC contact) puts every searching state into SONAR_SEARCH; event 11 into
  DEPTH_CHARGE_ATTACK; event 2 into SURFACE_ATTACK; event 13 into BOX_SEARCH; event 12 back to QUIET; event 8 into
  DIRECTED_SEARCH; event 15 into CHASE_RADAR_CONTACT; event 14 into SLAVE (another escort's lead). What raises each other
  event, and how each behaviour drops its charges, not read yet.
- **Events sent** (pushes before 0x14BD0): 7 on an ASDIC contact (0x14470, 0x16C1B); 11 (into DEPTH_CHARGE_ATTACK) at
  0x15063 after the escort works out where the boat will be (her last place led by her speed over the time since, into
  +0x18C) and at 0x150A7; 12 (back to QUIET) from eleven places; 13 (into BOX_SEARCH, its box +0x1FE set to 0x4000) at
  0x15342; 8 (DIRECTED_SEARCH) at 0x154DC; 10 and 5 from the station-keeping code (0x147D0 to 0x14952); 14 (SLAVE) at
  0x15818 with the behaviour RENDEZVOUS.
- **Units** (read from the escorts' code): lengths in cm, speeds in cm a minute (+0x34, +0x11C; +0x120 holds the same in
  1/100 kn: v x 60 / 1852, 0xA414), times in the clock's 32768 a minute ([0x996A8] the clock a minute); 0x28EE4 is a x b >> 15,
  0x28F02 a x b / c, 0x28F10 (a << 15) / b, 0x28EAC a x b >> 10.
- **The escort's figures** (0x17244, from the convoy's builder 0x19D7C): her crew (0x19944: a throw of 0 to 1023 under 24 x
  the part of the war expert, under 48 x trained, else green; the convoy's +0x25, its escorts' count: under 3 green, under 5
  no better than trained), her give-up time +0x1C2 (minutes from 0x79280 by crew and part of the war, << 15, times the Combat
  Level's share 0x794B0 by 0x330D8), HF/DF +0x1D4 (0x79470), the ahead-thrown weapon +0x1D5 (0x79480), the noise-maker +0x1D6
  (0x79460: streamed at 12 to 18 kn within 500 m of the point, 0x14574; ASDIC and hydrophones off while it is), her radar
  (+0x202 its reach, +0x206 its kind: a throw of bit 0x10 the part of the war's own set from 0x793F0, kind 2; else from the
  third part the part before's, kind 1; times the Combat Level's share). Her throwers (0x1C12C, +0x218): 4 throwers, 2 rails,
  100 charges, for every escort (ESCORT.DAT's charge figures are not used). The convoy's +0x323 (0x19E3C): a support group of
  four more escorts joins a convoy of more than six escorts from the fourth part of the war.
- **The states' work** (0x145E4, by the state through 0x72F10): QUIET with RETURN_TO_STATION back to station (0x1659C);
  DIRECTED_SEARCH to the point, SONAR_SEARCH on reaching 2.5 km plus the point's spread (0x5466 a step: about 7 kn); SONAR_SEARCH
  the plan below (0x14ED0) at 12.5 kn (10 with a partner); SURFACE_ATTACK at the boat, guns within 4 km, SONAR_SEARCH 2 minutes
  after she is lost under; DEPTH_CHARGE_ATTACK: the ahead-thrown weapon at 350 to 450 m (0x16330), a box search when she has
  passed the point (0xB99C), creeping at 5 kn; CHASE_HFDF and CHASE_RADAR_CONTACT to the point, back to QUIET within 500 m;
  BOX_SEARCH by its timer (0x15384, event 0x17): legs growing by 800 m (0x13880), a right angle each (0x16030 picks the side),
  QUIET when both the fix and the box are older than her give-up time; SLAVE: RENDEZVOUS at top speed to her leader, abreast
  within 3.2 km, ON_STATION within 200 m, then her leader's state's work (0x154C4).
- **The events' own work** (0x14BD0 after the table, through 0x72F3C): 0 a walk thrown; 2 (a sighting) and 7 (an ASDIC or
  hydrophone contact, 0x16C1B, 0x16E17, 0x17089) the point and the fix's time set to the contact's place, shared with her
  leader and partner (0x1447C: a partner nearer the point with her throwers ready takes the attack, 0x15B98), and for 7 her
  speed 12.5 kn; 8 (sent to a point, 0x170B4); 10 her speed 12.5 kn and the box's time; 11 into DEPTH_CHARGE_ATTACK: top
  speed, her arrival timed by her top speed (event 0x18, 0x2B24F -> 0x15154) and one charge rolled at once (0x1C300); 12 into
  QUIET: partners let go, RETURN_TO_STATION, 12.5 kn if the convoy makes 12 kn or less, else her top; 13 into BOX_SEARCH; 14
  into SLAVE (0x157E8: joining a hunting escort, chained two deep; the convoy's 0x6B0C sends its nearest quiet escorts while
  fewer than three, and fewer than the part of the war, hunt); 15 into CHASE_RADAR_CONTACT (0x16763).
- **The plan** (0x14ED0): the point within 60 degrees of her bow (0x2AAA): when her throwers are ready (0x1C368), she is within
  30 s at her top speed of it (top x 0x4000 >> 15) and the fix is under 5 minutes old (0x28000): top speed; a fix under a
  minute old (0x8000) is led by the boat's own course and speed over its age (0x327CC) and her depth taken; event 11.
  Otherwise she steers for it. Not within 60 degrees: with PLASTER_ATTACK, or a throw of bit 4, and her throwers ready, event
  11 at once; else 12.5 kn, turning for it, or, too close to turn (+0xF0), one charge rolled, her course held and a box search
  when she has run past. Either way, QUIET when both times are past her give-up time.
- **Arriving** (0x15154): further off than two minutes' run (at least 40 m) and a throw of bit 0x20 clear: planned again.
  Else the full pattern (0x1C200), unless (that throw clear, not plastering) the boat is 50 m or more above the point's depth:
  then the ahead-thrown weapon. The pattern: the first four throwers' charges (0x1E128) thrown out at 16.33 and 15 m/s (0x661,
  0x5DC: reading cm/s) at their bearings off the bow (0x7366C: 60, -60, 90, -90, 30, -30, 120, -120 degrees), one rolled at 3
  m/s astern, each set by 0x1C1A4 about the point's depth (shallower than 25 m: 25 m; to 65 m: evenly from 25 m to as far past
  the boat; deeper: within 40 m either way); throwers + rails taken off the charges and the throwers reloaded 10 minutes later
  (0x50000). A charge sinks at 180 m a minute (+0x91, -18000). The boat is warned (0x1520D: she is the target, her hydrophones
  under half damaged, within 250 m, deeper than 30 m): "Depth charges in the water!" (event 0x3E) or "Whistle bombs in the
  water!" (0x3F). Then the point's depth is the boat's, and the attack is handed to her partner (0x15AE4: the partner takes
  her state and attack, she becomes SLAVE) or she goes back to SONAR_SEARCH with a box search 10 s later (0x1555).
- **The ahead-thrown weapon** (0x16330): fitted (+0x1D5), an hour since the last (0x1E0000), the boat within 22.5 degrees of the
  bow on a firing solution (0x32838): sixteen bombs (four rows of four, 5 m apart) thrown at 65.33 and 30 m/s (0x1985, 0xBB8),
  about 400 m ahead; the sound 0x24.
- **The attack for a leader with partners** (+0x28C, 0x155F4, called for her when a partner follows her, 0x1554D): her
  throwers reloading (0x1C368) and the fix under 2 minutes old: CIRCLE_CONTACT; else a support group with her convoy (its
  +0x323) and the point shallower than 15,000 (+0x1A2, which as written is true of any depth under the surface: depths are
  negative): CREEPING_ATTACK; else, a support group, the fix 2 to 6 minutes old: PLASTER_ATTACK (never reached as written);
  else SERIOUS_DEPTH_CHARGE. TOKEN_ and THOROUGH_DEPTH_CHARGE and RAM_SUBMARINE are named but never set. The partner's part
  (0x154C4): plastering, abreast of her leader at 12.5 kn; creeping, her leader's own partner circling the point at 500 m
  (0x14B20, a step of 0x413 each call) at 5 kn, the others abreast; serious or circling, circling the point at 12.5 kn.
- **The escorts' radar** (0x37270, from 0x1674A each step): for each boat, near the surface (above 4.5 m) her surfaced height
  (her type's +0x46: SUB.DAT 400 to 600 cm), else a raised periscope or snorkel her mast's (+0x42: 100 or 200 cm); the radar
  horizon (0x36DD4) from the heights' mean less 100 (the escort's aerial 0x383 + 300 cm) by the table at 0x76FFC (64 to 32768
  at 0x77024: 5.7 to 129 km); the target's size (0x36E7C: h/7 + 6h/7 x (sin of the angle down + sin of her aspect), at least h)
  and its share of the set's reach (0x36C5C, the table at 0x76FBC: a step, 30/1024 for under 1 m to all of it at 250 m).
  Within it: event 15; within 1.25 times, a boat with a warning receiver of the radar's kind or better (+0x19D) is warned
  (her vt+0x78). RADAR.DAT itself (loaded at +0xA55) has no use that was found.
- **The aircraft** (0x3FFBC, each step): beyond 185.2 km (0x11A97C0) of the boat she leaves; approaching (+0x179 1, 0x3FE10)
  a boat near the surface; attacking (2) in four phases (+0x190): 0 turned away until not lined up (15 degrees, 0xAAA) or
  beyond 3 km; 1 down to 50 m (0x8648, 0x1388), turning in, phase 2 within 15 degrees and 2 km; 2 the run (with depth
  charges at 0x5A744 cm a minute, 222 km/h), phase 3 within 1 km and the release timed (0x4045E, event 0x14: the time to
  the boat less 10 s and a throw under 5 s: its unit not settled), her guns (0x40682: bursts 0x88C apart) while lined up on a
  boat above 8 m; 3 guns while lined up, else phase 0; out of weapons (0x3FF80) home. The release (0x409F0): a salvo of
  rockets (+0x195), up to four depth charges (+0x196: one now, the rest 50 m of her track apart, events 0x15) set at 25 m
  (0x4083C), with "Depth charges in the water!" for a close, listening boat, or one bomb (+0x198, 0x40880).
- RADAR.DAT is loaded into the tables at +0xA55 and its flag +0xAD9 set (0x2A8CC); no other use of either was found.
- **The firing computer** (the TDC object at 0x9907C; its figures set at 0x41616: +0x2E 117, +0x30 4186, +0x32 290). On
  locking a target (0x3AD7C, from 0x259EA): on Easy (0x100) none, and its quality (+0x40) full; else three throws, under
  117, 290 and 4186; the crew ([0xA5D23]: 2 elite takes a quarter off each, 0 green adds a quarter), then the Combat Level
  (Medium a quarter off, Expert a quarter on); then by the target's range (+0x44): within 25000 (250 m) none at all and the
  quality full, else each times range / 500000 (5 km). The range is taken as range x (1 + e1/1024), her speed as speed x
  (1 + e2/1024) but no more than 9/8 of her top speed (+0x11C), her course plus e3 (of 65536 a turn). The quality
  (0x3AFA0: 1024 - (1024 - q) x range / 500000) only colours the plot (0x25A16). The errors are thrown again only on a new
  lock: watching her longer does not shrink them.

Read in round 9:
- **Units**: [0x996A8] is the clock's ticks a frame (0x41722: 0x8000 / (frames a second x 60), times the time
  compression, 0x2E9BE); the event queue at [0xA6902] counts the clock's ticks (546 a second).
- **The aircraft's release** (0x40249 within 0x186A0 cm of the intercept point; 0x40460): 0xAA10 turns her onto the
  intercept's heading; event 0x14 at clock + frames x [0x996A8] - 0x1555 + throw % 0xAAA; 0x409F0 (the event) lets go
  +0x195 bombs (0x40778) at once, up to four of the +0x196 depth bombs (0x4083C now, event 0x15 for the rest at
  0x1388 x [0x996A8] / speed ticks apart), a +0x198 torpedo (0x40880). The load (0x8E44): +0x195 bombs, +0x196 depth
  bombs, +0x198 torpedoes, +0x192 rounds, from the plane's table at +0x26, +0x28, +0x2A, +0x22 + 0x24. A depth bomb
  (0x1E128: vertical 0, horizontal the plane's speed in cm/s, her heading, set -2500) falls by 0x1DBAC (+0x81 += +0x7D
  each frame, gravity -58800 cm a minute a second at 0x1DB6C), its horizontal speed zeroed on the water (0x1E0B2), then
  sinks at +0x91 (-18000) and goes off at its setting (0x1E094 to 0x1E010).
- **Guns**: a gun (0x1BC14: +0 rounds, +4 next shot, +8 reload ticks, +0x10 target, +0x14 aim 0x400, +0x16 quality);
  0x1BCAC sets the next shot 8 reloads on (called when there is no target, 0x2F869); 0x1BCD4 fires: none past 0xC3500 cm
  or 0x6000 off the bow; k = ((0x400 - aim) x quality >> 10) x 0xC350 / max(range, 0xC350); a throw & 0x3FF over k
  misses by (excess x 8 + 0xFA0) cm at the bearing (+0x8000 three times in four) +- 0x400; aim -= aim >> 4; the shell
  0x1E368 (harm +0x8D 0x32, 500 m/s). Guns made: the boat 0x13E3E (220 rounds, 0xCCC), escorts 0x17837 (1000, 0xCCC),
  warships 0x3685A (10000, 0x444), armed merchants 0x2FE5E (0x1999 + throw >> 3), aircraft 0x3F8B3 (1000, 0x10000).
  0x23DB8 each frame: each thing that strikes (its kind's +0x20) against each target (0xDFB4 a cube, 0xAF50 half its
  travel + 0x1F4 of four points), harm over 10: 0x23390 and 0x23AC0, else a spark (0x23508). The aircraft's round
  (0x40684, 0x1E480: harm 1, vertical -0x7A8, horizontal 0xC350) only sparks. 0x23AC0 on the boat (kind 1): DLG 50,
  sound 0x16, and with Vulnerable Boat 0x2A2C (points: throw % 20 + 20 - 10, the realism word's 0x100 -10, 0x200 -5,
  0x800 +5).
- **The hedgehog's fuse**: its kind 0x73FBC's +0x20 is 0x1E228 (returns 0): it never strikes; its step 0x1E094 goes off at
  the setting (-32500). Thrown up 0x1985, out 0xBB8 cm/s (0x164A6), sixteen (0x16330).
- **Damage's effects** (0x2C14 after each part's damage, 0x26DC): ten words at 0x90324 (effects 0 to 9), each the sum of
  weight x part % then / 10, at most 0x400 (0x2BEC); the weights (got by running 0x2C14 under emulation over the program,
  one part at 100 at a time) are damage.yaml's effects. Used: 0xC23C (kind 1 the diesels' use +E4, 3 the motors -E1, 5
  the change of depth -E3, 7 the turn -E2, 6 none while the compressor is damaged), 0xC32C (top speeds), 0xC09C (kind 0
  fuel leak by E8 squared, 2 the battery 0x1000000 x (1024 - E5) / 1024, 4 the water). The part record (9 bytes at +0x16
  of the compartment): damage, cumulative share, an effect routine (two batteries: 0x24F8), a word (low byte the repair
  time, x3 over 90 %, halved under 50 %, less by the crew (0xA5D23: green 0, veteran 1, elite 2)), the repair counter.
- **The water** (0xC09C kind 4): in = (0x800000 << 15) / P(depth) x (E7 / 1024) squared, P from 0x72328 (49152, 40960,
  32768, 24576, 16384, 8192 by 50 m, 2048 past 300 m); pumps (0xBF98: not in silent running +0x1A5, a battery) out =
  0xCCCCC x (1024 - E9) / 1024, times (depth + 200 m) / 50 m when under 50 m of that; the net (+0x178) halved or
  quartered by the crew (0xBB5F), per frame at +0x17C; the bilge +0x174 (0x800000 full), the tanks +0x170. 0x120CB: past
  0x900000 together, leaking and not rising, DLG 13 and a reason (0x10 pumps over 400, 0x12 no battery, 0xF deeper than
  200 m, 0x52 silent running, 0x11 else); at under 175 m the bilge goes into the tanks (0xBE20, ours not).
- **Contact broken**: 0x2DBA0 by the mission's kind [0xA5D35] (2 and 3: 0x2DBC3 event 0x28 at + 0xF0000; 4: event 0x35);
  event 0x28 (0x2B155) again at + 0x78000 and 0x105F4: 0x13418 looks at each ship in [0x90389] for one within 0x2DC6C0 cm
  or within 1.25 x its +0x48; none: 0x1F550(7), the mission over with ODD_TEXT 7 (the texts at 0xA667E; DLG at 0xA6726).

Not read yet: when the convoy's 0x6B0C is called, the plane's height at the release (0x8648 sets the height wanted;
the climb rates +0x48/+0x4C from 0x36DD4), the bilge into the tanks (0x121A6, 0xBE20), the rest of the effects' uses (0xC32C beyond the top speeds).
The shell's rule's kinds (0x23AC0) are the objects' own (the saves show them): 1 the boat, 6 a merchant, 10 an escort, 11 a
warship (2 not seen).

## BdU's radio traffic on a war patrol (round 14, `aotd/aotdbdu.js`, `rulesets/aotd/sea.yaml` bdu)

- **Tables**: `PORTLIST.DAT` (36 bytes): u16 the port's number, then four places (i16 degrees, i16 minutes, latitude then
  longitude), the harbour first; `PORTPAIR.DAT` (8): u32 from, u32 to (the 36 pairs that send convoys); `CONGEN.DAT` +0x10
  is 1 for a slow convoy (not a reversal, as earlier read); `GRID.DAT` +5 u16 how a square is cut (0 to 16) and its name up
  to 4 letters and figures ("BF31"); `PATROLS.DAT` areas by their whole degrees (0x2ABC0: the first holding the place).
  The simulator loads them into [0x79580]: +0xF0F portlist, +0xF13 portpair (+0xF27 count), +0xF17 route, +0xF1B congen
  (+0xF29), +0xF1F grid (+0xF23), +0xF2B patrols.
- **The clock**: the event list's time starts at 0 when the simulator starts and counts 546.13 ticks a second (32768 a minute,
  0x1E0000 an hour); an event fires when its time is below the clock's (unsigned, 0x37E8C), so a time that wrapped past 0 waits
  for 91 days, i.e. never.
- **Convoys** (0x2C8FC at the start, event 0x1C after): for each PORTPAIR a convoy that sailed a throw (0..32767) x 0x2760
  ticks ago (up to a week), then one each 0x10E00000 + throw x 0xB40 ticks (0x2C9A4: 6 to 8 days). 0x2C9BC: the CONGEN rows
  naming the pair (either way round) whose parts of the war hold this one; one at random; speed 0x2EF0C(800, 500) for a slow
  row (5.00 to 7.99 knots, kept x100 at +0x30), else (1200, 800). 0x2C794: start at the first port's harbour; the way is its
  four places, the route (backwards when the pair names the row's ports the other way round), the second port's four places
  last to first; returns the straight distance between the harbours in nm (0x30A5C). 0x2C19C moves it on by the time sailed.
  +0x32 the course, +0x34 the course to its next place (both the program's angle, minus the compass), a throw x 2 until its
  first event 0x1B (0x6261), which moves it on (0x5EF4) a throw under 240 minutes apart (0x2B1EB): convoys move in steps.
- **Its report** (0x2CC76, 0x6F20 by the part of the war p): a throw & 1023 over [0x791FC + 2p] (133, 266, 205, 102, 307,
  512, 205, 205): none. Else b = [0x79174 + 2p] (-1, -1, 1, -2, -2, -2, 2, 2): b >= 0 a U-boat's (2); else k = -(b+1) and
  a throw & 1023 less [0x79228 + 4k] (424 or 400): under 0 a U-boat's, under [0x7922A + 4k] (124 or 600) BdU's (1), else
  both (3). The time: t1 = (i16) 0x1A8CE0 / speed (290 nm), t2 = (i16) (distance x 0x1770 / speed), then
  **t1 << ((15 + (t2 - t1) x throw) & 31)** (0x2CCB7: the shift takes the throw, not a range; read as a precedence slip in
  the source) less the time already sailed, zero none; event 0x1D (a U-boat's) or 0x1E (BdU's) at the clock plus it; for
  both, 0x1E then 0x1D an hour and a throw x 0x5A0 ticks later. So a report may come at once (at the harbour), in a day or
  two, after the patrol, or never: as the original was seen.
- **The texts** (into the radio log 0x9845C by 0x35DE0, which drops them while the boat is deeper than 10 m (+8 < -1000 cm)
  or her radio is over half damaged (0x316C), else logs, pops up the Sound Man and cuts the compression):
  BdU's (0x6EDC, 0x1AF5C): MISC 141 "Grid " + the square (0x3B624) + "\n" + MISC 18/19 + "\nBdU" (a constant at 0x73630).
  Inbound (MISC 18, [0xA6482]) when the word +0x34 is under 0x2000 or over 0xA000, else Outbound (MISC 19, [0xA6486]): by
  the compass, outbound from 135 to 315 degrees. A U-boat's (0x6E58): its number (0x10494) (throw & 0xFFF) % 60, 200, 400,
  800, 1600, 2400, 3200, none in the last part; 0 sends nothing; an odd throw: "Grid" + square + in/outbound + "\nU-" +
  number (0x1AE3C); else "Grid" + square + "\n" + ODD_TEXT 25 with the course (-(+0x32) x 360 >> 16) and +0x30 / 100
  (0x1B04C) — its "\nU-" number is written after the line's own end (the end found one past the 0, 0x1B0CA) and never
  shows. The course word turned the program's way: compass = (65536 - word) & 0xFFFF.
- **The grid square** (0x3B648 with 0x3B9AC and 0x3BAB8): the place in whole minutes (0x30FE4), the first GRID.DAT row
  holding it ("XXXXXX" at 0x77E90 if none); its cut (+5) gives four numbers (a, b, c, d) (the switch at 0x77E9C: 0
  (3,3,3,3), 1 (3,3,2,3), 2 (3,3,1,3), 3 (3,3,2,1), 4 (4,1,-,-), 5 (3,1,-,-), 6 (2,1,-,-), 7 (3,3,-,-), 8 (2,3,-,-), 9
  (3,3,3,1), 10 (3,3,3,2), 11 (2,5,3,1), 12 (3,3,1,2), 13 (2,5,-,-), 14 (5,2,-,-), 15 (2,4,-,-), 16 (4,2,-,-)); each figure
  cuts the square left to right into columns and top to bottom into rows (the remainder one minute each to the first ones)
  and gives '1' + row x columns + column; the third and fourth letters by (c, d) and (a, b) with the name's own figures
  added, then two cuts of 3 x 3. Ours (aotdbdu.js gridMin) gives the same at all 454,560 places of a 9-minute lattice
  over the chart as the program run under emulation (unicorn over 0x3B648).
- **Kept on the chart and shadowed** (0x1B274, 0x1B420): on a war patrol ([0xA5D35] 4) only in the parts of the war
  marked at 0x79278 (2, 4, 5), with the convoy in PATROLS.DAT's areas 3 to 6 and within 360 nm (0x168) of the boat: two
  slots (0x991A0, 0x99213). A U-boat's report of one kept with no shadower sends one (0x18DF4, its own number by 0x10494,
  0x18AC4 places her 1.5 visibilities ahead on its way); state 2 (0x184F5) each hour while within 2 visibilities (0x188D0)
  sends the "Course" form from her own place, the course 0x32DF8 (-0x800 + (throw + throw) >> 6) and the speed 0x32D74
  (x 3/4 + x/2 x (throw + throw) >> 16); then (0x1858A) with the daylight [0x79574] over 0x50, the convoy's +0x22 set (its
  ships made, below) and more than one torpedo in her tubes (0x1BA68) she goes in to attack (state 3) and reports no
  more, and 0x1B540 tells the boat to attack if BdU's record of her is "shadowing" (round 15).

## Convoys met, BdU's orders, the boat's radio, the lookouts (round 15)

- **A convoy's make-up** (0x2CA88 to 0x2CC45, 0x67F4; sea.yaml bdu): a throw & 1023 against [0x7644C + 8p] and
  [0x76450 + 8p] (cumulative) gives the size 0 to 2, against [0x7648C + 12p] to [0x76494 + 12p] the escort's strength 0
  to 3; merchants (+0x24) 0x2EF0C(15, 5), (35, 20), (60, 40); escorts (+0x25) none, 2, 4 to 5, 7 to 9 (0x71DFC); +0x26 an
  escort carrier when [0x764EC + 4p] x the Combat Level's share ([0x794B0 + 2 x level]: 717, 819, 921, 1024) >> 10 >=
  a throw & 1023 (0x19BD8 picks her), +0x27 a battleship (WARSHIP class 2 in service, 0x19C74) when a throw & 1023 <=
  [0x7652C + 4p], +0x2B the carrier group by [0x7650C + 4p] likewise, +0x2A by [0x7654C + 4p] (the support group's battleships, round 16); the
  escorts grow by 4 x +0x27 + 2 x +0x26. Merchants: a throw % 11, a 9 or 10 thrown again seven times in eight
  (0x19F8A); their places from the slot table at 0x734F4 (66 pairs of column and row).
- **Smoke and meeting** (0x60CC, 0x36CA0, 0xBC6C, 0x193A8, 0x193F8): n ships (made: those afloat, +0x237; else +0x24 +
  +0x26 + +0x27 + +0x28), h = ((merchants ? 25000 : 12500) - 6250) x n / 50 + 6250, capped at 25000; the share from the
  table at 0x76F80 (pairs: up to a height, a share of 1024) times the visibility [0x79578] >> 10 is the reach. The
  distance is from its middle less +0x16. For the player's boat, the ships are made (0x193A8, +0x22 = 1 at 0x1978E) when
  the distance less a quarter is under the reach; it is seen when the distance is not over it; 0x193F8 gives them up
  (+0x22 = 0) when every one is 60 km (0x5B8D80 cm) from her.
- **BdU's record of the boat** (0x991A0 +0xF0, made at 0x1B5A4 as 2): 2 patrolling, 3 intercepting, 4 shadowing, 5
  attacking, 1 meeting a supply boat, 0 going home. After a BdU or U-boat (in/outbound) report: the report's place
  within 400 nm (0x1AF07) of her, the convoy the nearest to her (0x38968) and the record 2: 0x1282C sends "%s%d\n%s\n%s.\nBdU"
  (ODD 16, her number, MISC 23, MISC 141 and the square; at most once an hour, +0x36A) and the record becomes 3.
- **The boat's radio** (the radio tab's menu 0x78F10 -> 0x35ABC, only with her +8 at -1000 cm or above and her radio's
  damage under 51, else DLG 33 or 34): 0 Status Report: fuel line (MISC 17 under a sixteenth, MISC 16, ODD 24 none),
  torpedo line (MISC 13, 14, 15), an empty line, MISC 141 + square, "U-" number; 1 Request Orders: MISC 21, the same
  four (the number falls past the format's five); 2 Contact Report (the nearest convoy, seen by its smoke, else DLG 53):
  ODD 32 to 34 by its ships (over 39, over 15), MISC 11, the square, ODD 25 its course and speed, ODD 29 to 31 by its
  escorts (over 6, over 3), "U-" number, then a "Course" report of it (0x1B04C) and "shadow" twenty minutes on
  (0x133E0, event 0x24); 3 Battle Results: ODD 20, ODD 21 and/or 22 or ODD 23, "U-" number, and a grade (0xDBC0: tons
  over 5000, tons >> 14, warships x 2, at most 3) answered by event 0x2C to 0x2F; 4 S O S: MISC 12 and the number; 5
  Request Escort: MISC 87 and the number, then within 60 of a port (0x105C4) event 0x31 and the escort's arrival (0x27)
  half an hour on, else 0x32. Each is logged as sent (0x35258: no popup). Answers to 0 and 1 (0x1A9EC): fuel low, 0x2A
  (the supply boat, 0x118F4); no torpedoes, 0x36 (and the record 0 for 1); the record 0, 0x36; else for 1 by the
  record: 3 0x37, 5 0x38, 4 0x24, 1 0x39, 2 0x20 (half an hour and a throw x 0x78 on; the others a minute and a throw x 30).
- **BdU's answers** (0x1AD28, "%s%d\n%s\nBdU" with ODD 16 and her number; given only with her +8 at -800 or above, else
  tried again ten minutes on, 0x2B05B): 0x38 ODD 27 (record 5; none with the record 0), 0x2C ODD 12 if shadowing else
  ODD 11, 0x2D ODD 12, 0x2E ODD 13, 0x2F ODD 14, 0x31 MISC 89 (record 0), 0x32 MISC 88, 0x36 ODD 28 (record 0), 0x24 ODD
  17 (record 4), 0x39 ODD 18 with a full stop more (0x1AC4C, record 1), any other (0x37) ODD 15. 0x20 (0x1B118, not with
  the record 4 or 0): MISC 22 with her number and MISC 141 + the square, a new square (0x2A598) after the patrol's first
  59 minutes, else the one she has; the record 2. 0x2A: ODD 19 and the square of a place 4 km off her (0x1A32C), the
  record 1.
- **The lookouts** (vtable +0x6C 0xD724: on the surface 0xCE3C, under water 0xD390 the hydrophones): every aircraft seen,
  kind 0; else the nearest ship seen (0x3230C), an escort (type 10) within 500 m kind 13 else 3, any other kind 2;
  else the nearest convoy whose smoke is seen (0xBC6C), kind 1. 0x135EC (vtable +0x74) by kind: 0 DLG 21 (quiet
  0x20000), 1 DLG 2 (0xA0000), 2 and 14 DLG 24, 3 and 13 DLG 3 (0x50000 each, their own timers); the quiet time is put
  off on every call, said or not. The bearing is -(bearing - heading) / 182 (the program's angles), from the bow.
- **The briefing's first part** (PS.EXE 0x6271, the career at 0x64DDA = the save's record): +0x37 (days in port) 0:
  SHELL line 9; +0x42 (the boat's patrols, reset by a new boat) 0: line 8 with the days; [0x6540B] (the last patrol's
  damage) not 0: line 7; else line 11; then line 10 (with an empty second part, 0x6271), the square (+0x24) and the
  remark [0x657FC + 4 x (54 + 4p + throw % 4)]. Days in port at a patrol's end (0x6E37): 14 + throw % 14 + damage / 2.

## The clock, the ports' reach, support groups, the end of a patrol (round 16)

- **Places and distances**: a place is minutes x 2048 (x: longitude minutes + 0xBB8000, i.e. 50 degrees, y: latitude
  minutes; 0x310F4 from SUB_PORT's degrees and minutes, 0x30FE4 back). 0x309D0 measures with the raw differences (the
  longitude's minutes are not shortened by the latitude) as the larger plus half the smaller (0x4AAC4), and 0x30A5C
  rounds that to whole minutes ((d + 0x400) >> 11). Beyond 0x12C000 (600 minutes) it takes the great circle instead.
- **The nearest port** (0x10528): SUB_PORT's nine rows at [0x79580] + 0xADA, 0x28 bytes each; a port counts when the part
  of the war [0xA5CE2] lies within its bytes +2 to +3 (Kiel and Wilhelmshaven 0 to 7, Bergen and Trondheim 2 to 7, the
  French ports 1 to 6); its own place (+4, not the place outside it). 0x105C4: under 60 of the minutes above, the port's
  index is kept at [0xA5D5A] for the escort's arrival (event 0x27, 0x2DF5A). Off Lorient that is about 40 nm due west and
  60 due south.
- **Time compression** (the structure at 0x99298): +0x404 the compression asked for, +0x406 its step (0 to 12 in the table
  of 1 to 4096 at 0x76754, 0x2EC8C), +0x408 the frame rate, [0x996A8] the clock's ticks a frame (546 a second), held under
  the least of up to 256 caps (+4 on, 0x2EDA8). Caps are added (0x2ECD0), changed (0x2ED74) and taken off (0x2ED48) by
  each thing in the water; the compression made is a sixteenth of a cap (seen: 0x1000 shows 0256x, 0x200 0032x):
  an aircraft 0x2004 when made (0x91DB), 0x404 on its run (0x869E), 0x2004 again (0x881F); a convoy with its ships made
  0x2002 (0x193E0), 0x1000 within the visibility [0x79578] (set from 0x990E3 at 0x2DCF5), 0x2001 past twice it
  (0x2C627); a depth charge 0x400 (0x1D001); an object made at 0x1CC2C 0x200 (not named); the boat's own 0x400 or none
  (0xCC94, 0xC5AD). The status line (0x3B09B) prints the compression made (ticks a frame x frame rate x 60 / 32768) and
  the one asked for. Steps set (0x2EC8C): an aircraft called 0 (1x), a ship or escort called 3 (8x, 0x1398D, 0x137D5),
  BdU's order to close a convoy 3 (0x1AD1C), the patrol area reached 3 (0x2B1C0), crew reports 0 or 3 (0x11D73 to 0x12F8F).
  BdU's reports and answers set none (seen).
- **The patrol's starting hour** (0x2DCB8): the war patrol's clock is the sun's at her place: noon less the equation of
  time, 0x10AA8: d days from 21 March (the date at 0x72950), B = (2d << 15) / 365 as a turn of 65536, 2 x (0x2770A sin 2B
  - 0x1E8F6 sin (B + 0x3777)) in 1/32768 minutes (seen: 15 Nov 39 11:45, 23 Jul 42 12:06, 13 Aug 42 12:04).
- **Event 0x35** (0x2DBF5, then every 15 minutes, 0x2B17C): 0x10614 compares the first four of the boat's square with the
  orders' square (0xA5D00); when they match, the Navigator's DLG 55 and the clock to 8x, once.
- **A convoy's support group** (0x1A24E, 0x1A2B0, 0x1A3BC, 0x62DC): when the convoy's ships are made and +0x2B or +0x2A
  is set, a group is made 0x64000 + (throw % 2048) x 200 cm off in a thrown direction (0x1A32C, again if on land), as a
  convoy record of its own: +0x26 an escort carrier for +0x2B, +0x27 one or two battleships ((throw & 1) + 1) for +0x2A,
  +0x28 (throw & 3) + 1 cruisers, +0x25 escorts as many as those three together, twice as many one time in two; its
  pointer at the convoy's +0x293 (0x7524 makes its ships). 0x6AC4: a contact report launches the convoy's own carrier's
  aircraft (+0x26), else the group's (+0x2B).
- **The end of a war patrol** (seen): an escort arrives half an hour after Request Escort (whatever the answer's time);
  ODD 6 "You have returned..." in a raised box (x 40 to 279, y 130 to 159, two light rows over two dark, sides 105 and
  121, the words at 50,140) over any crew popup that is up, until a key; then the quay and the summary.
- **The patrol summary** (PS.EXE 0x46005, "%d %s %d\n%s %s\nU-%d, %s U-boat\n\n%s: %d\n%s: %ld\n%s: %ld\n\n%s: %ld\n%s:
  %ld\n%s"): the date is the day the patrol ended, the last line "%s: %s" with SHELL MISC 102 (Crew quality) and 103 to
  105 (green, veteran, elite); no medal, rank or days-in-port line (seen in rounds 12 and 16).
- **The radio page's font** (F8, SW_SML4): the glyph's 1 is the dark (60, 60, 85), 2 the middle (97, 97, 121), 3 the light
  (154, 154, 178), every line a pixel lower than ours had it. The tab bars lie on rows 186 to 199.
- **The big titles** (look 3200, SW_MEDM): each word's top 6 below its place whatever the place's height (22, 24, 25).

## The CD's On-Line Manual (`OLM/`, `aotd/aotdolm.js`)

Sierra's own book engine (SIERRA.EXE with RESOURCE.MAP / RESOURCE.000: the engine's scripts, fonts and pictures) and its
pages as loose files. Read here from the files alone:

- **Pages** (`N.SCT`: 1 to 99 English, 1001 on French, 2001 on German; drafts as 27H, 27ME ...; ART35 is another game's
  design document, 80 to 96 Sierra's catalogue): 70 the next page's name (10 bytes, END for none), 80 the page before's,
  90 the title (40 bytes, the PC's letters), 130 the chapter (40); from 170 its screens, each u16 where the next begins,
  u16 where the one before began (0xFFFF), u16 its letters' count, u16 its kind, the letters (codes |fN| a font, 4
  headings and capitals, 2 small; |cN| a colour, 126 a link), then 12-byte records: `V` 0 its photograph (u16 number,
  0xFFFF none, two words, x, y), `M` 0 a film linked from its words (x, y, the film's number = N.RBT, the words' begin and
  end in the file), `B` 0 another page linked the same way (x, y, the page's number, begin, end).
- **RESOURCE.MAP**: kinds as u8 kind + u16 where its entries begin, ending in kind 0xFF; entries u16 number + u32 place in
  RESOURCE.000. There: u8 kind, u16 number, u32 packed size, u32 size, u16 packing (32: LZS, ANSI X3.241), the bytes.
  Kinds 0 photographs (332), 1 whole screens (30), 2 scripts (96), 6 (4), 7 fonts (13), 9 (3), 11 a palette (1), 15 (68),
  17 (96).
- **A screen** (kind 1): u16 header size (14), u8 cels (1), ..., u32 at 6 the palette; its cel's 42 bytes: u16 width,
  height (640 by 480), ..., u32 at 24 its pixels (unpacked).
- **A photograph** (kind 0): u16 header size, u8 loops, ..., u32 at 8 the palette, u8 at 12 a loop's size (16), u8 at 13
  a cel's (36); loops from header + 2 (u8 at 2 its cels, u32 at 12 where they lie). A cel: u16 width, height, s16 x, y, u8
  the clear colour, u8 packed (bit 7), u32 sizes, then u32 at 24 its control bytes, 28 its colours, 32 its rows' table (a
  u32 each row into each). Control under 128: that many colours; 128 to 191: the next colour (low 6 bits) times; 192 up:
  that many clear. The first loop's first cel is the photograph; the rest turn the page.
- **A palette**: 25 its first colour, 29 u16 how many, 32 its kind (0: 4 bytes each, a used flag first; 1: 3), colours at 37.
- **The manual's rooms** (kind 17, the scripts' heaps; `RabAotdOlm.roomScreens`): each room's object (marked 0x1234) holds its
  whole screen 18 words on: 10 the contents (screen 2), 100 the book (1), 110 the U-boat (300; 301 its other side), 120 the
  interviews (7), 200 the game's reference (5), 300 history (3), 400 the appendix (4), 500 the maps (6), 600 the main map
  (10), 700 the period map (12); 130 (a commander's film and life: screens 20 to 28) and 410 (the credits: 40 to 47) set
  theirs as they go. Each room's buttons are named in its heap (historicalButton, gameRefButton, mapButton, appendixButton,
  videoLibButton, uBoatTourButton; uWarButton, uForceButton, equipButton; tutorialButton, ashoreButton, atSeaButton,
  tacticsButton; techSuppButton, custSvcButton, biblioButton, glossaryButton, creditsButton, sneakButton; kretschButton ...).
  Screen 1111 is another game's (Sierra's catalogue).
- **Films** (`N.RBT`, 35, 358 MB): "SOL", version 3; not read yet (Sierra's Robot).

## The CD's opening film (`INTRO/INTRO.DFL`)

A FLIC (0xAF12, 1,166 frames of 320 by 160 by 8 bits, 71 ms each), with three kinds of chunk not in the FLIC standard:
21 names its sound (INTRO.RAW, raw 8-bit samples), 22 three words (reading: its sound's marks), and 20, the pictures,
packed a way of Dynamix's own (PLAYFLIC.EXE): not read yet, so the film is not shown.

## The CD's historic missions (`SIM/SAVE/HIST00` to `HIST15.SAV`, `RabAotd.histSave`)

The simulator's own saves of each of HISTORIC.LST's sixteen missions (17 to 29 KB; SUBSIM.EXE's savegame.cpp writes the
objects as they lie in memory between u32 marks, 0xF5 to 0xFF). Read here:

- The header: 0 the description ("Just a test"), 50 the commander (20 bytes), 76 the grid square (4), 42 u16 the day (1 is 1
  January 1900: the article's date, or the night before), 46 u16 the part of the war (0 to 7), 48 u16 the minute of the day
  (reading).
- Each object behind u32 0xF3 and u32 its kind (1 the boat, 6 a merchant, 10 an escort, 11 a warship), then its memory:
  +0 x, +4 z (i32 cm; z is to the north), +8 its depth (cm, negative under the surface), +0x184 (a warship's +0x1A8) a
  pointer to its row in the tables (ESCORT.DAT at the tables' +0x215, 48 bytes a row; MERCHANT.DAT +0x426, 34; WARSHIP.DAT
  +0x59D, 39; the tables' own address, which differs between the saves, is the one that puts every pointer on a row), a
  merchant's +0x58 10 for a tanker, else 8; the boat's type (SUB.DAT's row) at +0x195, her heading u16 at +0x10 (65536 a turn, anticlockwise from north) and
  speed i16 at +0x11C (1/100 kn) (HIST00: 254 degrees compass, 12 kn; the original's chart read 255). The merchants' and
  escorts' +0x10 are all 0.
- The convoy (0xF5, then 0x334 bytes): +0x25 its escorts' count, +0x30 its speed in 1/100 kn, +0x323 its support group.
- Some saves hold the boat at 0, 0 or the convoy's ships about the convoy's own centre: then where the convoy lies from the
  boat is taken from the article.
- The convoy's route (round 18): +0x30F its place (i32 longitude, i32 latitude, as the boat's: minutes x 2048, longitude from
  100 W), +0x2B5 up to eleven places of four i16 (latitude degrees, minutes; longitude degrees, minutes; minutes signed as
  the degrees), +0x30D how many, +0x2A7 the next (0 in all sixteen), +0x34 the course past the last (u16, anticlockwise;
  not the course now: HIST00's 222 is the reverse of its route), +0x32 the course now (0 in the saves). The simulator steers
  it at the next place (0x5E50, bearing 0x31258) and turns on within 10 minutes of arc (0x30A5C). HIST00: at 59 56 N
  32 28 W, for 61 38 N 29 49 W, 61 48 N 21 20 W ...
- The floppy's install disk 3 is not in the owner's archive (round 18): reading RESOURCE.002 waits for it.
- The floppy's HIST00 to HIST09 are on its install disk 3 (RESOURCE.002, CHUNK.INF's list); its 4.27 simulator plays the
  CD's files of the same names (seen in DOSBox).

## Training (round 18)

`SHELL/SW/TRAINING.TEM` (screen 2010, laid out as the Historic screen: Roster from `TRAIN.ST#`, IdxLabel from `TRAINTXT.ST#`,
Select 2600, Realism Panel 2500, Cancel 2000, an anim_box) and `TRAINING.CRN`; no button of either release leads there.
SUBSIM.EXE builds `SAVE\TRNGnn.SAV` for mission type 1 (0x1FA3C) and has no set-up of its own for it; no such file exists on
the floppy, the CD or in CHUNK.INF's install list. Ours: `rulesets/aotd/training.yaml`.

## Music

`.HMP` events (above) run at about 120 a second: every song's last event over its own length in seconds (the u32 at 0x3C)
comes to 120 to 126. The instruments are AdLib's own `.BNK` layout (MELODIC.BNK programs 0 to 127, DRUM.BNK by note):
`ADLIB-` at 2, u16 used, u16 instruments, u32 the names' place, u32 the data's; names of 12 bytes; data of 30: 2 bytes,
two operators of 13 (key scale, multiple, feedback, attack, sustain, sustaining, decay, release, level, tremolo, vibrato,
key-scale rate, connection) and two wave bytes. Read by `aotd/aotdsound.js` for the shared AdLib player.

## Round 10: the shell's files and sums (read, and checked on the original's screens in DOSBox)

- **`SHELL\SW\TOP_MISS.DAT`, `TOP_CAR.DAT`** (the hall of fame, `RabAotd.hallOfFame`): u16 count, then each record 0x6F bytes
  (+10 the name, 20 bytes; +0x2F u32 tonnage; +0x33 u32 score; +0x39 u16 ships sunk) and 10 bytes for each ship sunk (u16 day,
  u16 kind: 6 merchant, 10 escort, 11 warship; u16 the ship's class: for a merchant 0 merchant, 1 tanker, 2 troop ship; u32 tons).
- **`SHELL\SW\GAME00.SAV` to `GAME09.SAV`** (a career saved, `RabAotd.careerSave`, written by `careerSaveWrite`): its title
  (40 bytes, "Kretz in port 10/1/39"), then one record as the hall of fame's: +2 u16 the day (days from 1 January 1900, the same
  count as `RabAotdCareer.dayOf`), +4 u16 the career's first day, +6 u16 the flotilla (reading), +0x20 u8 the rank, +0x23 u8
  the base, +0x24 a grid (5 bytes), +0x3F u16 the boat's number, +0x41 u8 her type; the bytes between not read (kept as they
  were when written back). A save written by ours over one of the player's was loaded by the original (its View Career showed
  the rank, tonnage, ships, score and each sinking as written).
- **`SHELL\SW\RUMORLOG.DAT`** (the nightclub, `RabAotd.rumors`): u16 count (307), then LZHUF (`RabDyn` kind 3) to the end;
  each rumour u16 year (39), month, day, u16 (15), u8, u16 length, the words. `SIM\RADIOLOG.DAT` is packed the same way (its u16
  count reads 0): each message u16 year, month, day, u8 hour, u8 minute, u16 length (high byte first), the words; "!" first: important
  (`RabAotd.radioLog`).
- **PS.EXE's sums**: the mission's difficulty (0x5164, tables 0x456B0 to 0x45700: career.yaml `mission_difficulty`), a single
  mission's score (0x6C2E: the realism factor, then the difficulty, half for a boat lost); the summaries' formats (0x46005 the
  career's, 0x46051 a single mission's); the career places' rows (0x75AD "%d - %s", an empty one "[%s]").
- **Menu items**: look 2030 is a sunken box of two rings; button look 1004 is a place to press drawn by the picture under it;
  list look 1010 has rows of 9 (the tight list); a box to tick (type 14) with alignment 2 or 3 is the realism screen's: a 14 pixel
  box beside a button of 119 (left or right). `GETFROML.TEM` is the list a choice opens, `TWOBUTTO.TEM` and `ONEBUTTO.TEM` the
  shell's questions.
- **`DDA`** (films, `RabAotd.dda`; its codes made right in round 13): u16 frames, u16 the rate (frames a second, reading), u32,
  u32, u32 the longest frame; the first frame after u16 0x0101 and a u32 length, each other after a u32 length. A frame is drawn
  over the last on a screen 320 across, byte by byte:
  - `01` to `7F` n: copy the next n colours;
  - `00` n c: a run of n of colour c;
  - `81` to `FF`: skip (code & 0x7F) pixels;
  - `80` u16 k: k = 0 the frame's end; top bit clear a skip of k; top bits `10` a copy of the next k & 0x3FFF colours; top bits
    `11` a run of k & 0x3FFF of the next colour.

  RANK.DDA's first frame is four long runs of colour 1 (64,000 pixels), the medal films' first frames long runs and copies (the
  reader before round 13 took every `80` code for a skip, so RANK.DDA drew on nothing and read as a one-colour mask). A film's
  last frame may be a loop's way back (RANK.DDA's seventh puts the screen back as its first left it); the rank ceremony's loop
  (PS.EXE 0xE60F) shows frames 0 to 5 only. The reader returns the frames cut to the box where the later frames draw, with `bg`,
  the first frame's colour round it. The menus' films (CONV, WARS, HIST) are 101 by 50 at the screen's corner, drawn in their
  anim_box.

## Not read yet

The chart's own colours; face types 1, 16 against 17; which end of a ramp is full light; the tables' remaining fields (LOADOUT.DAT, ACCEL, BEARING, RADAR, DETECT, EYBALL, TONNAGE, U_TANKER); the simulator's own
the rest of SIM/SUBSIM.EXE's rules (above); `ACONVOYS.DAT` (neither program names it: perhaps unused); `SIMIN.DAT` and `SIMOUT.DAT` beyond the sinkings' records; the career and
the port animations' sprites (0xCF9A); `BMD` effect
scripts; the SW_PROP font; the looks' own numbers (matched by eye instead); `COMMON.ALI` and the `.SHD` tables' use; the binoculars' edge; the base
colour of the SCN pictures other than the chart (the conning tower, the crosshairs).

## After a patrol: the simulator's report and the shell's films (round 12)

The summary's last line (round 18, PS.EXE 0x8142, by the outcome at 0x64E4C): 3 home "Crew quality: <green|veteran|elite>"
(a career only); 4 the war over (set at 0x6EFD when the part of the war passes 7) SHELL.TXT 135 WAR OVER!; 2 captured 136
CAPTURED!; 0 lost, 1 by aircraft, 5 a fatal error 137 KILLED IN ACTION!. The films by the same outcome (0xCA1A, jump table
0x469DC + 0x483A): 0 paper 0, 1 paper 2, 2 paper 1, 3 home (port, then a medal's or a rank's paper and ceremony), 4 the port
and paper 5 (no ceremony), 5 paper 6.

- **AOD.EXE** runs the programs by their exit codes (jump table after its names): 0 to DOS, 1 the opening film, 2 the shell afresh,
  6 the shell after the simulator (seen in DOSBox with a stand-in simulator).
- **SIMOUT.DAT** (the shell reads 0x5C2 bytes to 0x64E4A, then the records, PS.EXE 0xC1EE): +0 u16 the day it ended, +2 u16 the
  outcome (0 lost to charges, 1 to aircraft, 2 captured, 3 home, 4 the war over, 5 and 6 other: an abort wrote 6; table 0x469DC,
  0xCA1A), +4 u16 the ships sunk, +0xE u16 the port the boat came to (0, 1 Norway; 2, 3 Germany; else France: the port film's
  quay, 0xD9ED: the port she lies at; set to the flotilla's base only when a career begins, 0x7D74, written back to SIMOUT.DAT before
  each patrol, 0xC2C6, where the simulator starts her, 0x2DF54, and moved only when she asks by radio to put in within 60 of a port,
  0x35D01 and 0x105C4), +0x5BF cut short, +0x5C1 the damage (days in port 14 + 0..13 + half of it), then 10 bytes a ship (u16 day, u16
  kind: 11 warship, 10 escort, else merchant; u16 class; u32 tons).
- **The port** (0xCF9A(home)): played going out (home 0, 0xCA04) and coming home (1). 320 steps of 2 pixels, 5 ticks each; the
  quay (0x46A60) with CROWD.BMP 0 at x - 3 and 4 at x + 17 (x, y by region at 0x46A6C: 23,120; 23,120; 23,101), SMOKE.BMP 0 at 183,0
  on PORT.SCR only; each step (0xD644) CROWD 1 to 3 at 23 (feet y + 3), 5 to 9 at 126 (feet y + 3), 10 to 20 at 200 (top y - 4), each
  on every third step; the boat's pieces (0x46A34) home at x, x - 319, x - 639, going out mirrored at -x (+111 a Type II), 319 - x,
  639 - x; the emblem (0x46AA8); home only, the lines (0x46A78, 16 bytes a class: mast head x, y; bow end x, y; stern end x, y; the
  ensign's x, y) and up to 24 pennants (0xD38D: warships PENNANTB, escorts PENNANTR, merchants PENNANTS; first frames 0x46AB4; six
  pixels apart down the bow line, from the 13th the stern line upside down); the ensign (0xD58C, 17 frames, home mirrored). The blit's
  flags (0x1ED12): 2 mirrored, 1 upside down. Fades over the first and last 16 steps.
- **The paper** (0xDC36), **the medal** (0xDA98, films 0x46B9C by the step) and **the rank** (0xE5AE, RANKPART.BMP parts and the
  glints 0xE7E4): as aotd/aotdfilms.js sets out. The medal steps: 1 Knight's Cross, 2 Oak Leaves, 3 Swords, 4 Diamonds. RANK.DDA:
  above (`DDA`). The rank's pieces go by the new rank (0xE63F: up to 1 RANKPART 6 to 9 and 0 to 2; 2 the sleeve 10 to 13 and 3 to 5).
- **Radio** (SUBSIM.EXE 0x35E68, event 0x2B362): RADIOLOG.DAT read at the start (not for kind 5), as many messages as the u16
  at the file's head says (read raw before unpacking, 0x35F74, 0x35F97: 0 in the English floppy and CD, so none; 455 in the French
  and German), messages before the start passed,
  each next one timed in seconds (x 0x222); due while the boat is deeper than 8 m, tried again in an hour (0x1E0000); "!" marks one
  announced (sound 3). Logged into the one log the F8 page shows: one entry a page, its date and time at 70,19 (time at 130), its
  lines from 70,39 each 10 pixels, "Last Log entry." under the newest (seen in round 13); BdU's own traffic (event 0x1D) is
  written there too.
