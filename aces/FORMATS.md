# Aces Over Europe: the game's files, as read here

Read from the files of the DOS release (1993) and our own tests. Nothing of the game is kept in the repository: every byte
comes from the player's own copy, in the page. Numbers are little-endian. "Our reading" marks what the files suggest but do
not prove.

Where this came from: the layouts below were worked out from the files, and each is checked against every file of its kind
(`node tests/aces.js <folder>`). Two things were known beforehand from public descriptions of Dynamix's DOS formats and then
tested rather than taken on trust: that the LZW pads to blocks of eight codes after a fresh start, and that VQT pictures are
a quadtree. No code from elsewhere is used. The quadtree's split rule as first assumed was wrong and was corrected from the
files (the lengths only come out exact one way).

## What is shared with Red Baron 3D, and what is not

| | Aces Over Europe (3Space 1.x, DOS) | Red Baron 3D (3Space 2.5, Windows) | Shared code |
|---|---|---|---|
| Archive | DYN: names and sizes in a row | VOL: tagged blocks with an index | none: each its own reader |
| Packing | by number: 1 run-length, 2 LZW | by number: 3 LZHUF | `dynamix/files.js` `RabDyn.unpack`: one numbering, all three |
| Palette | `PAL:` `VGA:` 256 x 3 bytes of 6 bits | `PPAL` 256 x RGBx of 8 bits | none |
| Pictures | `BMP:` with BIN+VGA halves, VQT quadtree or SCN rows | `PBMP` plain rows | none |
| Shapes | TBL: 16-bit points, flat colours, no pictures | DTS: float points, texture points, material lists | none: both end as Three.js groups in metres |
| Maps | flat ground of coloured polygons, objects on it | TED: a grid of heights and pictures | both end as `RabFlyGround.build` input |
| Flying, fighting, the ground mesh | | | `flight/` as it is |

The two games share an engine family but almost no file layouts. What they share is the forms the engine takes: a shape
becomes a Three.js group in metres (x across, y up, z back), a map becomes the grid `RabFlyGround.build` reads, an aircraft
becomes `{top, cruise, climb}` for `RabFlyPlane`. Aces of the Pacific (3Space 1.x, the same year's tools) is expected to read
with the Aces reader here; that is untested until its files are to hand.

## DYN archives
`Dynamix Volume File` 0, 26, eight bytes (u16 at 22 differs by archive; not read), u16 count at 32, u16 0. Then count
entries of [u16 hash of the name (not worked out), u16 length in 4-byte steps]; the first entry's length is the header's
own. Then each file: name of 13 bytes ending in 0, u32 size, the bytes, padded to a multiple of 4. No packing at this
level; the chunks inside are packed.

| Archive | Files | Holds |
|---|---|---|
| `SIM1.DYN` | 500 | The flight: cockpit pictures (BMP 139), palettes (33, one an aircraft), the world (`AW1.TBL` 82 shapes, `AW1.WD3`), effects (`AOP_COMM.TBL`, BMD 23), aircraft and vehicle data (DAT 67, DMG 54, BXL 57, FMD 9), cockpit edges (EDG 64), text |
| `SIM2.DYN` | 193 | Gauges (GAU, GL, GLT, BMP 31), flight models (FMD 12), the world's templates (`AW1.MBL`), aces (PLT 41), weapons (MEC 4), sound drivers and songs |
| `COMMON1.DYN` | 98 | The shapes: every aircraft, ship and vehicle (TBL 57), target pictures, fonts, `SHADES.DAT`, the main menu |
| `SHELL1.DYN` | 339 | Menus, briefings and the career: screens (SCR 33), palettes (35), animations (TTM 37), missions (`MISS0`-`27.DAT`), texts (`PLTEXT0.DAT` the aircraft table), a second copy of the world shapes |
| `INTRO1.DYN` | 33 | The introduction: screens, sequences (SEQ), four aircraft shapes |

## Chunks and packing (shared: `dynamix/files.js`)
A chunk is three letters and a colon, then u32 size; the size's top bit marks a group whose body is chunks. A packed chunk
is u8 kind, u32 unpacked length, the stream.
1. Run-length: a count byte; top bit set, the next byte repeats (count - 128) times; else that many bytes follow.
2. LZW: codes from 9 to 12 bits, low bit first; 257 codes known at the start; 256 starts afresh; a code that reaches
   2^bits widens the codes. After a fresh start the rest of the block of eight codes (of the width then in use) is skipped.
   Checked: all 256 packed picture chunks unpack to exactly their stated length.
3. LZHUF: not used by this game (Red Baron 3D's VOL entries use it, by the same number).

## Palettes (`.PAL`)
`PAL:` group holding `VGA:` 768 bytes, 256 colours of red, green, blue, 6 bits each. `ACES.PAL` is the flight's. Its
colours stand in ramps from dark to light (greys 0-15, then blue-greys, olives, greens ...). `SHADES.DAT`: 256 bytes, for
each colour how many darker steps lie below it in its ramp (0, 2, 3, 4 or 6): a shaded face of colour c is drawn between
c and c - steps by its light (our reading; the ramps' ends fit exactly). `DP_?PAL.$$$` (1024 bytes) and `PAL_MAPS.DAT`: not read.

## Screens (`.SCR`) and pictures (`.BMP`)
`SCR:` 320 x 200: `BIN:` and `VGA:`, each packed, four bits a pixel: BIN the low four, VGA the high four; a byte's high
half is the first pixel. `BMP:` holds `INF:` (u16 count, the widths, the heights) and one of:
- `BIN:` + `VGA:` as above, the pictures one after another (BIN alone: 16 colours). `AMG:` beside it on the map pictures: not read.
- `VQT:` with `OFF:` (u32 start of each picture; when OFF is just FF FF the pictures follow each other, each from a whole
  byte). A quadtree read low bit first. Four bits say which quarters are split again (8 top left, 4 top right, 2 bottom
  left, 1 bottom right; left and top take the smaller half of an odd size). A quarter not split is a block: a count of
  colours less one, in as many bits as (area - 1) needs (8 at most); then, if a table would not be shorter, every pixel as
  a byte; if one colour, that byte; else the colours and for each pixel an index of as many bits as the count needs.
  Blocks are written column by column. A 1 x 1 block is one byte. Checked: all 556 such pictures use exactly their bytes.
- `SCN:` with `OFF:`: rows of runs, for cockpit parts that take the aircraft's colours. A byte's top two bits: 0 next row,
  stepping back by the low six (plus 64 times the next byte when that is 1 to 63); 1 step forward (0 ends the picture);
  2 a run of the next byte; 3 that many colours of four bits. Colours are 0 to 15 over a base the game adds (not found).
  Most pictures begin with a "next row" whose step places the picture (kept as ox, oy). Checked: 296 of 297 end on their mark.

## Shape tables (`.TBL`): 3Space 1.x
Chunks `MAP:` (u16 count, u16, u16 name offsets, u16 length, the names), `APP:` (4 bytes a shape; not read), `GID:`
(far pointers to ground footprints: half sizes and outlines, used for what lies under a point; not read), `DAT:`.
`DAT:` begins with far pointers [u16 offset, u16 segment], one a shape; every offset inside a shape counts from segment x 16.

Shape: u8 flags (64 a solid object, 0 flat ground; 32 no box follows), u8 kind, u8 layer (flat shapes: larger lies
underneath), u8 shift, u16, u16 size in bytes, u16 levels, u16 level table offset, u16 radius, then unless flag 32:
i16 min x, y, z and max x, y, z. Level (6 bytes): u16 the size on screen up to which it is used (255 the finest),
u16 nodes, u16 offset. Node (14 bytes): u8 part (255 none), u8 its first point, u8 (a point or 255; not read),
u8 points, u16 points offset, u16 state (1 to 10; not read), u16 face block, 4 zero bytes. Nodes of a level usually
share one array of points; aircraft at the finest level use several. Face block: u16 0, u16 faces, u16 offset, u16 0.
Face (8 bytes): u8 flags, 4 colour bytes, u8 the point that is its normal, u16 offset of its corner list. Corner list:
point numbers, 255 ends; 254 starts a second list of one normal a corner (for smooth shading).

- Points are i16 x, y, z: x across (to the right), y forward (north), z up. Normals are points 2048 long.
- A node's first point is not drawn: it is an anchor set outside the part, by which the game ordered the parts from the
  eye (our reading). With a depth buffer it is not needed.
- Face flags: 1 has a normal and is seen from its front only; 32 shaded by its light; 64 ground; 128 filled. Faces
  without 128 (lattice masts, cranes, the Eiffel tower) are drawn here as outlines (our reading). Two corners make a line.
- Colour bytes: the first is the palette colour used here; the second is nearly always the same; the other two are for
  the game's other display modes (our reading).
- Parts: 0 the turning propeller (blades or streaks); others (1 wheels, 5 engine, 6 spinner, 7 tail, 8 body, 9 guns) are
  our reading from where they sit, used by the game for damage.
- Units: a tenth of a foot, times 2^shift. Checked against the game's own table: the 21 aircraft's wingspans come within
  13 in 100 of it. Ground shapes use shifts 1 to 10 (a runway 3, Paris 7, the sea tiles 7 to 10).

## The world (`AW1.WD3`, `AW1.TBL`, `AW1.MBL`)
`WD2:` group: `WHD:` (header; not read), `OB0:` objects of 26 bytes (u16 flags, u16 shape in `AW1.TBL`, i32 x, y, z, 10
bytes of 0), `MBL:` (u16 count, places of 22 bytes: u16 flags, u16 template with the top bit set, i32 x, y, z, u16 heading
of 65536 to the turn, 4 bytes). Positions are tenths of a foot, x east, y north.
`AW1.MBL` (in SIM2): u8, u16 count (18), then each template: name of 8 bytes, u16 objects, three i32 (its size), objects of
22 bytes like the places' (u16 flags, u16 shape, i32 x, y, z, u16 heading, 4). Templates: airbase1, airbase2, airfact,
aa_pos, cb_bat, fort, harbor, railyard, radar, supply, ol_ref, v1launch, city1, city2, farm, bridge1-3.
- The ground is flat. The sea is polygons (`lm1`-`lm7` and `tile`, `tile2`, `tile3`, colour 128); land is what they leave.
  Fields, towns, runways, roads, rivers and railways are polygons and lines on top; hills (`mount3`-`5`) are solid shapes.
- Checked: London and Paris stand on land with the Channel between them, Paris south-east of London, the Eiffel tower in Paris.
- The map is drawn smaller than life, and that is the game's own doing, not a misreading. `TARGET.1` (COMMON1) names 394
  places with their positions; 23 of them set against their real latitude and longitude give 2.73 real metres to one of
  these east to west and 2.49 north to south (London to Paris alone: 149 km here, 342 km in life). The same unit makes the
  objects life size: the aircraft match the game's own table of wingspans, hangars standing side by side in an airfield
  template do not overlap, and the sea tiles of three sizes meet edge to edge. So one unit serves both, and Dynamix drew
  Europe at about 1 to 2.6 to shorten the flights. Places are off by tens of kilometres from a true map (drawn by hand).
  The taped flights (`TAPES/*.VCR`) hold what the pilot did, not where the aircraft was, so they give no second measure.
- `TARGET.1`: the named places, their kinds and who holds them by date: see Places below.
- The land's own colour is not in these files' polygons: palette colour 0x61 is used here (our choice).

## Aircraft
`PLTEXT0.DAT` (SHELL1): u32 length, u32 count (21), u16 end of each text, then the texts: the description, then fields
parted by `@`: role, maker, date, top speed (mph), ceiling (feet), climb (feet a minute, or a word), range, crew, three
gun lines, three stores lines, engine, empty weight, length and span (feet), three ratings, loaded weight. Order:
Bf 109G, 109K, Fw 190A, F, D-9, Ju 88, Me 262, Ar 234, Typhoon, Tempest, Spitfire IX, XIV, Mosquito XVIII, VI, P-51, P-38J,
P-47, B-26, B-25, B-17G, B-24J. These give `RabFlyPlane` its top speed and climb.
`*.FMD`: 111 words, the flight model. Our reading so far: words 2 to 10 fall with height (power or thrust at nine
heights); 22, 25 ... 46 a second table of nine; 95 best turn in degrees a second (Spitfire IX 29, Me 262 17); 98 the stall
and 105 to 108 speed limits in twelfths of a mile an hour (Spitfire IX stalls at 90, Me 262 at 160). The rest: not read.
`*.DAT` (152 bytes an aircraft): word 6 the empty weight in pounds (P-51 7,125, Bf 109G 5,893); the rest (guns, armour,
damage) not read.

## Places (`TARGET.1`, COMMON1)
`TAG:` u16 count, then [u16 number, name, 0]. `DAT:` u16 count (403), then one record a place, read to the last byte:
u16 number; u16 count and that many [u16 day, i32 x, y, z] (where it is; one each, and the day is the day it is there
from: Normandy's Allied airfields appear after the landings); u16 0; u16 count and that many [u16 day, u16 kind]; u16 count
and that many [u16 day, u16 holder]; u16 0. Days count from 31 December 1899 (16162 is 1 April 1944, where the list begins).
- Kinds: 0 and 1 airfields (the templates airbase1 and airbase2), 2 supply depot, 3 fortifications, 4 harbour, 5 coastal
  battery, 6 rail yard, 7 road bridge, 8 bridge, 9 rail bridge, 10 V-1 site, 11 radar, 12 aircraft factory, 13 oil refinery,
  20 city; five places have none. Evidence: `FLTPLAN.DAT`'s group 24 names fourteen kinds in this order ("grass airbase,
  concrete airbase, supply base, fortified position, harbor facility, coastal battery, railroad yard, bridge, bridge,
  bridge, V-1 launch site, radar installation, airplane factory, oil refinery"), the places' own names agree (every
  "... Rail Bridge" is 9, every "... V-1 Site" 10), and all but four places stand on the world template of their kind.
- Holders: 1 the Germans; 0, 10, 11 and 69 the Allies (69 on every field in Britain; which Allied army the others are is
  our guess, not needed). Evidence: Laval Airdrome is 1 from 1 April 1944 and 0 from day 16289, 6 August 1944, the day it fell.

## Historical missions (`MISS0.DAT` to `MISS27.DAT`, `HISTTXT0.DAT`, `HIST0.DAT`, SHELL1)
A header of 54 bytes, then sections, each u16 which, u16 count and records of one length; all 28 files read to their last
byte this way. Header: u16 10; byte 7 the kind of mission; u16 at 10 the weather (0 to 3, our reading); u16 at 18 the day;
u16 at 20 the time of day (0 to 8, our reading); i16 -242 at 34, 40, 46 and 52 and the rest not read.
- Kind: 0 duel with an ace, 1 engage, 2 fighter sweep, 3 scramble, 5 escort, 6 intercept, 7 anti-shipping, 8 ground strike,
  9 close support, 10 "crossbow" (V-1 sites). Evidence: `STRINGS.DAT`'s first eleven sentences are one a kind in this
  order, and `BRIEF.DAT`'s groups are numbered the same; the 28 missions use 2, 5, 6, 7, 8 and 9 and their texts agree.
- Day: 16230 in `MISS0` is 8 June 1944, the day its text gives; `MISS1` 16481, 14 February 1945; `MISS2` 16203, 12 May 1944.
- 7, points (14 bytes): u8 0, u8 which of the player's waypoints it is (255 none), i32 x, y, z in tenths of a foot.
- 1, aircraft (24 bytes): u8 type (the aircraft table's order), u8 service (0 USAAF, 1 RAF, 2 Luftwaffe), u8 pilot
  (`PILOT0.TXT`'s order in SIM1: 0 to 15 novice, regular, veteran and expert of each service, 16 `player`, 17 on the aces:
  in "Lucky Thirteen" the other flight's leader is 17, `JJOHNSON`, and its text says Johnnie Johnson led), 9 bytes not
  read (byte 7 is 1, 5 or 6 on the player's aircraft alone), five pairs [u8 store, u8 how many] (255 none; which store is
  which is not read), u16 not read (0 to 256).
- 2, ships (16 bytes): u8 type (`SFNAME0.TXT` in SIM1, `GHOST` first: 9 is `LST`), u8 side (1 Allied, 2 German), rest not read.
- 3, vehicles (6 bytes): u8 type (`VFNAME0.TXT` in SIM1, `VGHOST` first: 9 `TRAIN`, 15 `CHURCHIL`), u8 side, rest not read.
- 4, airfields (10 bytes): u8, u8 service, i32 x, y. The first is the player's own.
- 5, groups (58 bytes): u8 what (0 aircraft, 1 ships, 2 vehicles); u8 orders (not read); u8 0 on the ground, else in the
  air; u8; u8 heading, 256 to the turn, anticlockwise from north (the B-17s of `MISS2` fly east-south-east at 174); 3
  bytes; u16 (0 on most of the player's side, not on all: not used); u16 how many; u16 the first of them in its
  section; u16 the point it starts at; u16; u8 squadron (not read); u8 count and three u16 (not read); u16 waypoints and
  u16 the first of them among the points; 6 bytes; u32 (a time, our guess; not used); i16 x, y, z it stands off from its
  starting point, so groups given the same point do not sit on each other; 12 bytes.
- 8, the waypoints' words: u16 count, u16 start of each, u16 9, u16 length, then for each of the player's waypoints
  "what is said on reaching it|the order|what is said on the way to it".
`HISTTXT0.DAT`: u32 length of the text, u16 count (112), u32 start of each, the texts: four a mission (its title, the
orders, what it is, what happened on the day). `HIST0.DAT`: u32 0, u16 13, then 13 lists [u16 number, u8 service, u16
count, count x (u16 mission, u16 kind)]: the menu's groups of missions (our reading; not used: the missions are listed by title).
Flown here: who flies what, from where, along which waypoints, on which day, with the game's words. Ours: the flying and
fighting, how strong a ship or vehicle is, that they stand still, and how the mission is judged. A long leg can be skipped
to 5 km short of the next waypoint, which is what the game's autopilot was for.

## Sentences (`BRIEF.DAT`, `DEBRIEF.DAT`, `FLTPLAN.DAT`, `STRINGS.DAT`, `MISC.DAT`, SHELL1)
u16 groups; each group u16 count and that many u16 starts; u16 the length of the text; the text, each sentence ending in 0
(most begin with a space). `BRIEF.DAT`: 12 groups, numbered as the kinds of mission (group 2 the three sweep sentences,
3 scramble, 5 escort, 6 intercept, 7 to 10 the strikes), group 11 the words that fill them (Allied, German, warships,
train ...); `%t` and `%u` are places, `%e` the enemy, `%s` a squadron. `DEBRIEF.DAT`: 16 groups: 0 the duel, 1 engage,
2 sweep, 3 scramble, 4 escort, 5 intercept, 6 convoy, 7 to 9 the strikes, 10 to 14 training, 15 "The mission was aborted".
Within a group the first sentence is the worst case (never found it), then the outcomes; their order differs by group and
is set down in `aoemission.js`. `MISC.DAT` group 4 has the pilots' grades (NOVICE, REGULAR, VETERAN, EXPERT).

## The cockpit (`<aircraft>.TTM` in SIM1, `<aircraft>.GAU` in SIM2)
The game draws the cockpit in 2D on the 320 x 200 screen, in the aircraft's own palette (`<aircraft>.PAL`).
`TTM`: chunks `VER:`, `PAG:`, `TT3:` (packed, kind 1) and `TTI:`. `TT3:` is a script of u16 codes whose low four bits count
the i16 arguments that follow (15: a string ending in 0, padded to an even length). Read here: `F05F` name the palette;
`1051` s: choose slot s; `F02F` name: load that picture file into the chosen slot; `A504` x, y, picture, slot: draw it;
`A524`: the same mirrored left to right; `0FF0`: the view ends. The first view that draws anything is the view ahead:
struts, panel pieces, the gun sight. The later views (sides, back, the wings, flaps and damage) and the other codes
(`A5A7`, `A506`, `A514`, `A534`, `0080`, `1111`, `1061`) are not read. 16 of the 21 aircraft have one. The five bombers
other than the Mosquitos (Ju 88, B-26, B-25, B-17, B-24) have no `.TTM`, `.GAU` or palette of their own in any archive
(checked: the game does not let the player fly them). Here they are given a twin's panel from the game's own pictures, without
its gun sight: the Ju 88 the Me 262's (German dials), the others the Mosquito VI's.
`GAU`: 14-byte name of a picture and u16 (`GABACK1.BMP`, 100: not understood); 14-byte name and two u16 (`GACMN.BMP`);
then one instrument a record of 28 bytes: 14-byte name of its face's file, u16 which picture in it, u16 x, y of the face
on the screen, u16 x, y of the needle's pivot within the face, u16 the needle's colour, u16 what it shows: 0 climb,
2 and 6 rpm or throttle, 3 height, 4 flaps, 5 speed, 7 and 17 gear and other lamps, 8 and 11 rounds left, 10 heading,
12 stall lamp, 13 and 14 temperature, 15 and 19 oil, 16 fuel, 18 rudder (our reading of the file names).
Drawn here: the view ahead with every face in place and needles for speed, rpm, height, climb and fuel, their sweeps read
by eye from the dials. Not yet: the heading dial's turning picture, the lamps, the rounds counters, flaps, gear and rudder.
`*.EDG` (four an aircraft: F, L, R, B): pairs of u16 a screen row, the left and right edge of what can be seen out of each
view (our reading); not used: the cockpit picture's own see-through pixels do the same job here.

## Sound
Read by `RabAces.sounds` (aces/aoefiles.js) and played by `audio/sci.js` (RabSci) on the shared AdLib chip of
`audio/adlib.js` (RabAdlib.OPL). The game's sound is Sierra's SCI1 sound system (Dynamix was Sierra's from 1990): the
resources and patches carry Sierra's own type bytes (`84 00` a sound, `89` a patch) and the drivers' banners name them.
There are no recorded samples anywhere: every effect, the engines and the guns included, is notes on the music drivers.

`SX0.OVL` (SIM2) and `SXCODE.OVL` (COMMON1; the same chunks, its MT-32 patch three bytes longer): group `SSM:` of packed chunks:
`M32` "Roland MT-32, MT-100, LAPC-I, CM-32L, or CM-64", `NLD` "MT-32 NoLoad Driver (not for shipping)", `ADL` "AdLib Music
Synthesizer Card", `TAN` "Tandy Three-voice and DAC", `PS1` "IBM PS/1 Audio/Joystick Card", `STD` "IBM PC or Compatible
Internal Speaker" (the drivers' code, banners as they read); `001` the MT-32 patch, `003` the AdLib patch, `101` a patch of
`89 00`, a table of 18 u16 offsets and 2-byte rows (not read; for one of the other drivers). The loose `ADL.DRV`, `MT32.DRV`,
`STD.DRV`, `IBMPS1.DRV` are the same drivers for the intro. `VMCODE.OVL` / `VMCODE_.OVL` (`OVL:` VGA, EGA, MCG, CGA, TAN,
HEG, EVG, EVA, TLR) are the video drivers, not sound.

**AdLib patch** (`003`, 2704 bytes unpacked): `89`, u8 n, a name of n letters (`AdLib - AOE `), then 48 instruments of 28
bytes, 2 bytes, 48 more (96). An instrument: two operators of 13 bytes in the AdLib instrument order (key-scale level,
multiple, feedback, attack, sustain level, sustained, decay, release, total level, tremolo, vibrato, key-scale rate,
connection: 1 frequency modulation), then the two waveforms. 91 of the 96 are frequency modulation. The engines are
noise-like (modulator at half the note, feedback 7, a half-sine carrier).
**The ADL driver's velocity table**: 64 bytes `00 0C 0D 0E 0F 11 ... 3F` (and a second starting `00 14`), found in the
`ADL` chunk by its shape; a note's velocity / 2 picks its level, read from the player's files (`RabSci.readLevels`).
**MT-32 patch** (`001`, 16899 bytes): `89`, u8 8, `MT32 -  `, three 20-letter screen messages ("ACES OVER EUROPE",
"DYNAMIX PRESENTS", "GAME  OVER"), u16 and a byte, a Roland system-area message (`F0 41 10 16 12 10 00 01 ...`), 48 patches
of 8 bytes (timbre group 2 = memory, timbre number, key shift 24, fine 50, bend range 12, assign, reverb, 0), u8 64 and 64
timbres of 246 bytes (a 10-letter name first), two bytes and patches 48 to 95, then more not read. Only the names are used:
they name what each sim sound is, since the files give it no other name.

**A sound** (each `SNG:` of `SIMSNDS0.SNG`, packed; each `DAT:` of the SX files): `84 00`, then a table: a device byte and
its channels, rows of 6 bytes (u16 0, u16 offset, u16 size, counted from after the `84 00`) to `FF`; the table ends with
`FF`. Devices seen: `00` AdLib, `0C` MT-32, `12` PC speaker, `13` Tandy, `09`, `06`, `07` (General MIDI in two sounds),
`16`. A channel: u8 MIDI channel (low four bits), u8 (high four bits a priority, low the voices it wants), then waits and MIDI
events with running status: a wait is a byte of 60ths of a second, `F8` adding 240 with more to come; `FC` ends the
channel; program 127 on channel 15 (`CF 7F`) marks the loop point, other events on channel 15 are the game's cues;
controllers 7 (volume), 10 (pan), 64 (sustain), 75, 76, 78, 80 seen. Channels are shared between devices by offset.
The AdLib driver plays nine melodic voices; no sound uses the chip's rhythm mode (channel 9 is an ordinary channel here).

`SIMSNDS0.SNG`: `SSM:` of 38 `SNG:` and one `INF:` of 38 two-byte rows (0 or 1, then 3: not understood). Named by the
timbre of each sound's MT-32 program: 0 BOMBREL2, 1 *bomber, 2 (none: program 79), 3 ROCKETSUS, 4 ENEMEXP-CS, 5, 6 and
18 BIGEXP-CS, 7 and 33 *radialext, 8 FLAK-CS, 9-11 CANON2-CS, 12 MACHGUN (one round, 5 ticks), 13 LANDGEAR, 14 ENEMY GUN,
15-16 SELECT/TAB, 17 WRONG, 19 *lcoolint, 20 RICOCH3-CS, 21 ROCKETS-CS, 22 SKIDMARKS, 23 SPLASH2-CS, 24 RICOCHET1,
25 *multint, 26, 29 and 34 *multext, 27 *radialint, 28 and 32 *lcoolext, 30 *bomber, 31 *AIRFLANGE (MT-32 only),
35-36 BURNER, 37 BURNER NP. The engines are one held note (48) that loops at tick 36; the game varies them as it flies.
`SHELL.SX`, `INTRO.SX`: `SND:` of `INF:` (u16 1, u16 count, the ids), `TAG:` (u16 count, then u16 id and a name to 0),
`FNM:` (the same with the old file name, `SFX\M_SELECT.SND`), and a `DAT:` each: u16 id, two bytes (7 0 for effects,
3 3 or 3 1 for songs; 7 2 for three intro sounds), the packed sound. SHELL: 24 SELECT, 25 TAB, 26 WRONG, 36 teletype,
1002 AOEMENUS (51.6 s, loops), 1003 CREDITS, 1004 SIMKILL, 1005 SIMCAP, 1006 SIMCRSH, 1007 SIMEJECT, 1008 SIMINJ,
1015 MEDALS. INTRO: 27 _intpln, 31 LOGOSTAR, 33 gun_12mm, 1000 DYNAMIX, 1016 AOETHEM2 (63.9 s, loops at 12.1 s).

**Playing them here**: the AdLib part of each sound on our own chip; each of the page's sounds (music, engine, each effect)
gets a chip of its own, so effects never take the music's voices. The engine is chosen by the kind of engine the aircraft
table names (radial, liquid-cooled, two or four engines, bomber, jet), outside or from the seat, and bent by our own
reckoning of revs from throttle and speed (the game's own rule is not read). Guns, hits, blasts, bombs and the end songs
(SIMKILL, SIMCRSH, MEDALS) follow the shared fight. The MT-32 parts are not played: their timbres are the MT-32's own
synthesis and only their names are read.
**Provenance**: `audio/sci.js` is our own, written from the public descriptions of Sierra's SCI sound resources and patch
files (the format of the device table, channels, waits and loop point) and of the AdLib instrument layout, and checked on
these files; the chip (`audio/adlib.js`) is our own, from the published YM3812 register behaviour. No GPL or other
emulator or interpreter code was copied or consulted as code. Every instrument and table comes from the player's own files.

## Not read yet
The name hash of the DYN index; `APP:` and `GID:` of the tables; node state and the third node byte; the second to fourth
colour bytes; the base colour of SCN pictures; `WHD:`; most of FMD and DAT; DMG, BXL (hit boxes), GL/GLT (guns), BMD (effects), TTM and SEQ (animations), the unread bytes of the missions (orders, stores, squadrons), SQUAD0 and ACE0 (squadrons and aces: names seen, layout not read), PLT (aces), MEC (weapons), fonts, the MT-32 parts of the sounds and the `101` patch, the taped flights (`TAPES/*.VCR`), the map pictures' `AMG:` half.
