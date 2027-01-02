# BattleTech: The Crescent Hawk's Inception: what its files hold

Worked out from the player's own files alone. Used: the Amiga disk "Battletech Version 2.3" (plain copy) and the DOS release (1988).
`btfiles.js` reads both versions and tells them apart by the file itself.

## The two versions
Same file names, same tile numbers, same maps. So either version's art can be put on the same map. The Amiga's colours are its own (16 from 512); DOS uses the 16 EGA colours.

## Pictures (`.CMP` 320 x 200, `.ICN` tiles 16 x 16)
| | Amiga | DOS |
|---|---|---|
| Starts with | 16 colours, two bytes each, 0RGB with 0-7 a part | nothing |
| Then | length of the rest, big-endian | length of the rest, little-endian |
| Then | a byte: 1 packed by rows, 2 packed by columns | the same |
| Unpacks to | four bitplanes, one after another | two dots to a byte, left one high |

Packing: 1-127, that many bytes follow; 128-255, the next byte 256-n times; 0, a two-byte count (in the machine's own order), then the byte to repeat. Every picture unpacks to exactly 32,000 bytes with nothing left over.

The Amiga program doubles each colour part (code at hunk 0 + 0x1c4a0), so the brightest is 14 of 15, not 15.

`MAP.ICN` on the Amiga is the exception: not packed, laid out as on an Atari ST, and only tiles 80-249 (the DOS sheet's first 80 are not in it).
Sheets: `BTTLTECH` the outdoors, `DESTRUCT` the same after a fight, `ANIMATE` the moving tiles (pictures 1-30: three for each of the tiles 87-91, the Arena's crowd, 105, 106, 107, 111 and 113, the fences; the next one each time the main loop goes round, in every town but the one after the attack), `STARLEAG` the Star League base, `MAP` the star chart.

## Maps (`MAP1.MTP` to `MAP15.MTP`; on the Amiga joined in one file, `MAPS`)
541 bytes of heading, then the tiles, a byte each, in blocks of 8 x 8, block after block. Width and height are bytes 3 and 4. Map 15 is the star chart: no heading, 32 x 24.
The tiles are the same in both versions.
The heading: bytes 1, 2 where in its field the map begins (in patches); 5, eight people, 16 letters each; 133, sixteen houses, 16 letters each; 389 and 421, their doors across and down; 453 and 485, where one stands on coming out; 517, which building each house is; 533, where the townsfolk go next from each house. Doors are words: the field in the high bits, half tiles in the low seven; the Amiga has the bytes the other way round.

## The world
16 x 16 fields of 64 x 64 tiles, moved over by half tiles. Only the towns are in files. The rest is grown by the program from a chart of 16 x 16 heights by halving and nudging, then drawn with 16 edge patterns. `btland.js` was checked against the original's own routine: 451,584 tiles, none different. Places: a chart of 16 x 16 says which map lies in which field (map 1 becomes map 11 once the Citadel has fallen).

## Buildings (`.BLD`; on the Amiga joined in `BUILDS.BLD`)
A length, then bytes under a simple cipher (take 0x57 off, flip with 0x69). On the Amiga the words are also in letter pairs: a byte over 127 is two letters, by a table in the program. Inside is a script: text, and commands from 228 to 255: windows, menus, yes or no, go to, set and test, money, skills, films, someone joining. All are in `btgame.js`, `script`. 48 numbered jobs (command 245) are done by the program.

## Films (`.ANM`; on the Amiga joined in `ANIMATION.ANM`)
88 x 88 dots, two to a byte. 32 letters for the frames and then 18 bytes of speeds, a number they are multiplied by, then each frame as changes flipped into the one before.

## The program
Its messages and tables are read from the player's own program file (`btprog.js`), never kept here: DOS 1.03 (EXEPACK) and Amiga 2.3. Another release is refused with a plain message.

## Checked against the original running (DOSBox, DOS 1.03)
The opening view dot for dot; a walk of 167 steps worked out on our map takes the original to the Training Center's door; pocket money every 256 turns.
This DOS copy never gives the written test; the Amiga one does.

A whole game played by a robot in ours, and 185 places of it taken over by the original through its own saved games: the land is the same dot for dot (`tests/battletech.js` keeps the rules; the rig itself needs the player's files and is not in the repository).
Houses, lists and the first rounds of a fight were played key by key in both with the same dice.
**Printing text**: a word that does not fit goes to the next line; a full window rolls up; a line that ends exactly at the edge does not leave an empty one. **Colours** differ between the two programs (on DOS lost health is red), see `tint` in `btgame.js`.
**A chosen answer stays lit** while the next text is printed below it.
**In a fight** the original shows a unit by turning its colours over (ink ^ 15) and a route with small arrows from a table in the program (`arrows` in `btprog.js`); ours does so in Classic, and draws frames and lines in the other looks.

## The original's saved games (`btsaves.js`)
`GAME1` to `GAME6`, 3913 bytes from DOS and 3929 from the Amiga: people, 'Mechs, what has been seen of the land, the 100 variables, money and shares, townsfolk, kit, and the place. They can be brought in from the folder and given back; a DOS one goes in and comes out byte for byte the same, and the original loads it. The Amiga's form is read from its program only.

## Ours, or not compared yet
- **Ours:** the letters (the original uses the machine's own), the settings menu's wording, the frames round units in the 2D and 3D fights, keeping games in the browser, the number pad.
- **Not compared yet:** films and sound by ear, the story's later fights as whole scenes, and the Amiga version running.

## Fights
Read in the Amiga program 2.3 and checked against it by running its own routines on the same positions: the computer's choices of 1057 units (one apart, because of our test's own window on the map), and 110 whole rounds, dice, hits, wounds, heat and steps alike, but for a few that came from the test's stand-in animations. DOS 1.03 holds the same tables.
- **Units**: 0-3 our 'Mechs, 4-11 our people, 12-15 enemy 'Mechs, 16-23 enemy people. A round has twelve beats: each unit takes a step, then may fire one weapon.
- **A 'Mech's record** is 125 bytes: 0 name (15, then a 0), 16 tons, 17 armour (11 places), 28 structure (8), 36 and 37 joints of the left and right side (low half leg, high half arm), 38 heat sinks, 39 ammunition (10; 255 needs none), 49 walking, 50 jumping, 51 slots (left arm 7, left torso 7, right arm 7, right torso 7, left leg 2, right leg 2, middle 2, head 1), 86-116 the same when whole, 117 engine, 118 gyro, 119 sensors, 120 life support, 121 pilot, 122 rider, 123 kind (for refits), 124 refits done.
- **Weapons** are 18 bytes (17 in DOS): name, [11] damage, [12] shots (bit 7: harms only people), [13] heat, [14] near and middle range, [15] far, [16] the skill used.
- **Kept as they are**, though they look like slips: distances halve the longer way; from an odd place the ground's cost is read a tile to the side; enemy 'Mechs shoot with Jason's skill; an enemy's kick looks for its legs in the map of what has been explored; cover counts only for units in sight of Jason; the computer judges each weapon's range by the one after it in the table.

## Mods, and programs that have been changed
Every 'Mech in the program is found by the shape of its record, and every table by a mark (a number made from its first 16 bytes) when it is not where it was: so a program with more 'Mechs, other lists or moved towns is read as it is. A town's doors and the places in its scripts go with it. What a changed program does in new *code* cannot be read; that needs a mod here.
A mod is `MODS/<name>/metadata.yaml` and any of these, laid over what the program says:
- `mechs.yaml`: `mechs:` a list; an `id` already there changes only what is written, a new one adds a 'Mech: name, tons, walk, jump, engine_heat_sinks, arms (hands or guns), look (walker or man), refits_as, armour and structure by place, slots by place: weapon names, or `{weapon: srm_4, shots: 25}`, or `heat_sink`.
- `encounters.yaml`: who turns up: `practice`, `wild`, `arena_lent` (in the lent 'Mech), `arena_own` (in one's own; eleven names are thrown for with two dice, any other number is even odds), `lent`, `trainers`, `raiders`, `arena_guards`, `hangar`, `rescued`, `crowd`.
- `world.yaml`: `towns:` a list of `id`, `across`, `down` (0-15 each).

## The painted land (Rabblings)

Switch "Land": Original or Painted. `btground.js` says what each dot of a tile is, `render/ground2d.js` paints it. Tiles 0-15 water and shore, 16-47 wood, 48-63 rock, 64-67 grass, 69-78 road; from 79 on the towns, where grass, flat floors and roads are painted and the rest is the original's own. The Star League's sheet (14) keeps its own pictures.

## Three looks, one game

Decided by the owner, 1 January 2027: Classic, 2D and 3D, with the same game underneath. The menu's Look sets three switches: `land` (Original, Painted), `solid` (houses, 'Mechs, trees and boulders Flat or 3D) and `view` (the camera Flat or Leaning). The rules (`btgame.js`, `btfight.js`, `btwork.js`) never read them: a 'Mech in a wood is as slow and as well hidden in every look.
2D is the painted land with the same houses, 'Mechs, people and trees seen straight from above, 3D the same from a leaning camera.
In 3D a 'Mech wades between standing trees that lean out of its way, where the original cuts the lower part of its figure off; in water it still sinks.

## 3D 'Mechs (Rabblings)

`btmechs.js` stands a model (`models/<name>.glb`) where the game would paint the figure; its table MODEL says which 'Mech has one (all seven kinds the game has, our own designs). Models are made by `tools/rabblings_mech.py` in Blender; their parts: hips > torso > gun_l, gun_r, and hips > thigh_l > shin_l > foot_l (and _r), each turning about its X axis.

## 3D buildings (Rabblings)

`bttown.js` sorts the tiles for `render/town3d.js`, with a second table for the sheet of the town after the attack. Tiles 87-91, the Arena's stands, get tiers and a crowd.

## The small window's pictures in three looks (2 January 2027)

`btfaces.js`: Classic shows the player's own films and shop pictures sharpened (chequered dots evened out, Scale2x twice, a light blur; the menu's Small films can put them back dot for dot). 2D and 3D show six new Rabblings portraits (`faces/*.jpg`) for films 2, 5, 12, 13 and the two shop pictures 18 and 21, in the original's place and time; the other films stay the player's own, sharpened.

## The Star League cache (2 January 2027)

Map 14 and sheet `STARLEAG`, loaded over the field of the first town (12,12), the rest filled with tile 245; the map room is map 15 (32 x 24, no heading) with sheet `MAP`, filled with 241. Tiles from 33 (cache) and 139 (map room) cannot be walked on; what is bumped into acts: 126-128 a closed door, 182 and 183 a terminal, 40 a ladder or the store, 58 and 61 the generator, 77 the transmitter, 131 and 165-167 boxes, 245 at 1-4,84 the wall that crumbles, from 246 the father's 'Mech. In the map room 148 is the ladder, 151-240 a star (bit 0 clear: lit), 140 and 141 the panel.
Tables (program data, both versions): `termX`, `termY`, `termKind` (33 terminals; kind 0 red, 1 blue, 2 yellow; the code is the terminal's number), `doorX`, `doorY`, `doorShow`, `doorRed`, `doorBlue`, `doorYellow` (12 doors, the last is the way in), `password` (seven stars, as places in the map's 8 x 8 blocks), `hallDots` (overhead map colours).
Variables: 54 the password is known, 58 inside, 59-61 the code key (255: none), 62 white code, 63 the father's 'Mech seen, 64 power, 65 store found, 66 in the map room, 67-78 doors open. A game saved inside starts again at the way in, as in the original.
In 2D and 3D `bthall.js` raises it from the same map: walls, doors that open, terminals and boxes by `what(tile)`, with textures of our own.

## Sound (`btsound.js`)
Both versions number their effects alike; the game waits after some of them before it goes on.
- **Amiga:** file `SND`, 19 records, each `u16 rate, u32 length`, then signed 8-bit samples. The program holds a player for tunes that nothing ever calls: there is no music.
- **DOS:** effects are little scripts for the PC speaker, found through a table of words in the program's data (0x5008 in 1.03), 18 of them. The title tune is `WWOODBT.SIF`, for the speaker or, in the same file, four voices at once.
- **(ours)** The speaker effects are timed by the processor in the original; here they last as long as on an 8 MHz AT. Which of the two ways the tune plays is a switch, "Title tune".
