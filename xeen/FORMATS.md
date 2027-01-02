# World of Xeen file notes

## Which release this is, and how it was worked out

Read, compared and tested on our own bought copies from GOG:

| Game | GOG number | What was used | Size, start of its SHA-256 |
|---|---|---|---|
| Might and Magic 4-5: World of Xeen, CD version | 1207661233 | `WORLD/XEEN.DAT` (the game program) | 353,511, `8bf78b4850d5973c` |
| | | `WORLD/XEEN.EXE` (the film program) | 137,737, `c5ade865b4d1f632` |
| | | `WORLD/XEEN.CUR`, `WORLD/DARK.CUR` | 286,045, `0daf969e769b791e`; 386,264, `8d7885bb5ff534b5` |
| | | `XEEN.CC`, `DARK.CC`, `INTRO.CC` inside `GAME1.GOG` | 13,438,429, `8c0ac4c0650080cc`; 11,288,403, `e3a39812ed90ae83`; 12,393,360, `025decc2f768b1c1` |
| Swords of Xeen | 1207661243 | `XEEN.DAT` (its game program) | 619,778, `a25257adb8d34bef` |
| | | `SWORDS.EXE`, `SWRD.CC`, `SWRD.CUR` | 231,852, `424f2bad378460b4`; 13,026,924, `617609c56be3b232`; 242,048, `695de552714091d2` |

The CD version is the reference for World of Xeen. The floppy version's files lying beside it load too, but nothing is measured on them but their saves.

How each thing below was worked out: by reading the files' bytes and looking at what came out; by reading the two programs with a disassembler script of our own (built on Capstone), where "1813:0d05" is a place in `XEEN.DAT` as segment:offset; and by running the games in DOSBox 0.74 and comparing pictures dot by dot, sounds by spectrogram, and hit points as they changed in its memory. Each source file says at its top which places its rules came from.

**Licence statement.** Everything in `xeen/` and `rulesets/xeen*/` was written for this engine and is under the engine's own licence (`LICENSE.md`). For one part, the first draft of the script runner, there is no record of what it was written from: see "The script runner" below. Read: the player's own copies of the games, and general descriptions of the AdLib (YM3812) chip's registers. Used: three.js (MIT) for the 3D layouts, and the engine's own shared files.

Another project's records were followed at first, and this says where and what became of it. Versions before `8251aab` (23 December 2026) stated in their own comments that three things followed how ScummVM, a GPL project, records the game's code:

| What | Where | Now |
|---|---|---|
| The script tables: the actions of "who will", the skills, the conditions and how many bytes a value takes | `script-data.js` | Read again out of the CD's `XEEN.DAT` with our disassembler in `8251aab`; the places are at the top of the file |
| Where a fall ends | `script-data.js`, `fallTarget` | The same: 070d:0339 and 070d:03e0, and 06e0:02da in Swords' program. Three falls had been wrong and were put right |
| What a power adds to a thing's price | `rulesets/xeen/items.yaml`, `tools/xeen_ruleset.py` | The same: the tool reads the numbers from the player's program each time it is run |

**The script runner.** `runLines`, `scriptValue`, `give` and `take` in `main.js` were first written in `4be6c1c` on 12 December 2026, when the tables above still followed ScummVM, and there is no record of what they were written from. On 24 December they were read whole, command by command and value by value, against the CD's program with our own disassembler: 210b:0004 (the commands), 1b98:05ee (tests), 0fcc (give and take), 2905 (set), 254e (finds), 2d0d (harm). Swords' own runner (1fac:0009 and what it calls) follows the same rules for the commands its scripts use, but for its endings and two things: its item numbers are six further on, and its command 24 has no rule about the line after a spoken one. Its commands 47 and 60 differ too; none of its scripts has them. What differed was written again from there; what agreed was left as it stood. So the runner is checked against the game; about where its first lines came from this can say nothing. The rest of the code from before 23 December has not been gone through line by line for either.

No pictures, sounds, maps, story, dialogue or program code of the games are kept here; those come from the player's files while they play. Names are (of things, spells, monsters, people and places, in the rulesets and tables), and so are single labels and the short pieces, four words at most, by which a line of the program is found. What a screen says when that line is missing is in our own words (`ours.js`). `tests/xeen_words.js` checks it, and compares with the player's files when it is given their folder. Places, sizes and rules of the program are written down as numbers in our own form.

Notes on the files, worked out by reading the player's copies and checking the results by eye.

## Archives (.CC and .CUR)
- 2 bytes: number of entries. Then 8 bytes per entry: name number (2), position (3), size (2), unused (1).
- The entry list is scrambled: for each byte, rotate left by 2, then add a key that starts at 0xAC and goes up by 0x67 each byte.
- Names are not stored. The name number is made from the upper-case name: start with the first letter, then for each next letter rotate the 16-bit total left by 9 and add the letter.
- File contents in `.CC` are XORed with 0x35. `.CUR` (the starting state of the maps) is not scrambled.
- Maps live in `XEEN.CUR` / `DARK.CUR`; art and the monster list live in `XEEN.CC` / `DARK.CC`.
- **A new game's maps are in the `.CC` itself** (07ff:1324 in the CD's program): the first five parts of `XEEN.CC`, or six of `DARK.CC` and `SWRD.CC`, one behind the other, are the whole `.CUR`, cut into pieces because a part can be 65,535 bytes at most. Start a New Game writes it out over whatever `.CUR` is there. So a CD image without a `.CUR` is complete, and the `.CUR` in an installed folder is only what the last game left: GOG's `WORLD/XEEN.CUR` has forty of Vertigo's monsters moved and squares walked on, its `SWRD.CUR` a used line, the floppy `DARK.CUR` is a half-played game. We always begin from the archive (`XeenWox.start`) and use the `.CUR` only where an archive holds none. Checked: the start made from the archives is the same as the original's own first save after Start a New Game, but for the name, the smiths' goods and the time played.

## Maps (`maze0NNN.dat`, `mazexNNN.dat` for 100+), 892 bytes
- 256 x 2 bytes: one per square, row by row, y going north. Four 4-bit wall numbers: west (low), south, east, north (high).
  Outdoors the same bits mean: ground type (low), scenery such as mountains and trees (next), a feature (next).
- 256 bytes: square flags; the low 3 bits pick the floor from the floor-number-to-surface list (0 = the style's usual ground). 8 = under a roof (the party sees a ceiling, not sky). 16 = the square's script runs by itself; without it the player has to press space.
- Map number, then the maps to the north, east, south and west (2 bytes each), two flag words (in the second, 0x8000 = outdoors, 0x4000 = dark: nothing is seen without a Light spell).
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
- Wall numbers were tried one by one in the original: see `xeen/doors.js`. Byte 818 is how hard the map's locks are to pick, 821 its grates and 822 its doors and thin walls to bash, 825 the damage of a sprung trap. 816 is the first wall number that stops the party (7, or 6 on most maps of Swords). 820 is never read by the World's program; it lies where a door's own strength would.

## Map events (stage 2)

Worked out from the data in all three games, and for some commands from the program. What the licence statement above says of the runner holds for the meanings below too.

- `maze0NNN.evt` (or `mazexNNN.evt` for 100+) holds a map's events, in the .CUR file. Its text is in `aaze0NNN.txt` in the .CC file: strings separated by zero bytes.
- Each event line is: length byte, x, y, direction (0 N, 1 E, 2 S, 3 W, 4 any), line number, command, then the command's bytes. x and y count from the map's corner and can run past 15 into neighbouring maps, like the .mob positions. Lines on one square form a small program. A program runs when its line 0 matches the way you face (or 4 = any); lines marked 4 carry on from any direction. Squares far off the map (75,76 or 100,100) hold subroutines.
- Text codes: `\x03c` centres a line, `\tNNN` sets a column, `\x0bNNN` sets a height. Classic's windows (`screen.js`) follow them; the other layouts drop them.

The common commands (`runLines` in `main.js` names all it knows beside their numbers):

| No. | Meaning | Bytes |
|---|---|---|
| 1, 41, 43, 51, 52, 55 | show text | text number |
| 2, 3, 4 | door or sign text | text number |
| 5 | a person talks | name text, speech text, portrait, ... |
| 7 | move to a map | map, x, y |
| 8, 9, 10 | if a test holds, jump | test kind, value, line |
| 12 | take one thing, give another | kind, value, kind, value (gold 0x22 and experience 0x10 use 4 bytes) |
| 16 | place a monster | monster, x, y, ? |
| 17 | town service (shop, inn, temple, ...) | which |
| 18 | stop | |
| 20 | treasure | |
| 24 | a line of this square becomes another command (0: it does nothing from now on) | line, command |
| 25 | call a subroutine | x, y, line |
| 26 | return | |
| 32 | who will do it? a hero is picked; what they are asked for and the square's name | action, text number |

Tests: 0x2c is the last yes/no answer (0 = yes, 1 = no or "carry on"); a text line followed by "if 0x2c is 0" is a yes/no question. 0x14 is a quest flag (give or take kind 0x14 sets or clears it). The others are in `scriptValue`.

## Party (maze.chr, maze.pty)

- Both are in each game's .CUR (and in its save files). `maze.chr` holds 30 characters of 354 bytes: name (16 bytes), then sex (16), race (17: Human, Elf, Dwarf, Gnome, Half-orc), class (19: Knight, Paladin, Archer, Cleric, Sorcerer, Robber, Ninja, Barbarian, Druid, Ranger), seven stats from byte 20 in pairs (Might, Intellect, Personality, Endurance, Speed, Accuracy, Luck), level at 35, hit points at 342, spell points at 344 (both 2 bytes).
- `maze.pty`: party size at bytes 0 and 1, then the character numbers from byte 2 in marching order; facing at 10, x at 11, y at 12, map at 13; gold at 638 and gems at 642 (4 bytes each). Day at 612, year 614, minutes since midnight 616, food 618 (2 bytes each). The quest items carried start at 747, one byte each, in the order of the ruleset's list. Checked: Clouds starts in Vertigo with 800 gold and 10 gems at 8:00 on day 1 of 610.
- Give/take and tests share "kinds": 0x22 gold, 0x23 gems, 0x14 quest flags, 0x15 special items and keys (the Rettig pyramid door tests 0x15 for 0x5E). The rest are in `give` and `take`.

## Town services (command 17)

The number is the building, in the same order as the game's town music list (bank.m, smith.m, guild.m, tavern.m, temple.m, grounds.m): 0 bank, 1 blacksmith, 2 guild, 3 tavern, 4 temple, 5 training. A sign reading "Training" stands by a 5 on Darkside, which agrees. Higher numbers are special places (Swords signs: 15 Shield Smith, 16 Exotica, 17 Magic Shop).

## Item names (XEEN.DAT)

The game program's data file XEEN.DAT (in the WORLD folder for World of Xeen, in the main folder for Swords) holds the item names as zero-separated text: weapon and armour names, then a list of special items that starts with "bogus". A special item's number (give/take kind 0x15) minus 81 (World of Xeen) or minus 87 (Swords) is its place in that list. Checked: Halon swaps the Ever Hot Lava Rock (0x6B) for the Widget (0x74); Swords' well takes a Magic Coin (0x6C); the Rettig door wants 0x5E, the Key to Rettig's Pyramid; Darkside's gemsmiths hand out the Ruby, Emerald and Sapphire Rocks (0xA1-0xA3). The player loads XEEN.DAT from their own copy; it is optional.

## Treasure kinds (seen in command 20 and give/take)

- 0x42: a random item; the number (1-6) is how good it is ("42 04 42 04 42 04" = three good items from a burnt camp). `goods.js` makes them the way the program does.
- 0x6A: food (1 byte; what a search among trees can turn up).
- 0x10 (4 bytes): experience for each hero; 0x64 (4 bytes): experience shared out among those standing.
- In a treasure (command 20) 0x64 is gold and 0x65 gems, a random amount up to the number.
- Ordinary item names: XEEN.DAT, from "long sword" to the special list: weapons, then armour (from "robes"), jewellery (from "ring"), other things (from "rod"). Swords adds the Elder weapons.

## Monsters (command 16 and .mon frames)

- Command 16 brings one of the map's own monsters (its number in the .mob monster list) to x, y: bytes are monster, x, y, then one more. Monsters parked at -128,-128 in the .mob wait for such a command.
- `NNN.mon` has 8 standing frames that loop; `NNN.att` has the attack frames.

## Monster list fields (xeen.mon, dark.mon: 60 bytes each)

Name (16 bytes), experience (4 bytes at 16), hit points (2 at 20), armour 22, speed 23, attacks per round 24, strikes (2 at 26), damage per strike 28, gold (2 at 42), picture number 47. Checked: Slime 50 exp / 2 HP, Giant Bat 60 / 10, Snake Man 5000 / 50, Cloud Golem 175 HP, Robber Boss carries 400 gold. The rest of the 60 bytes (resistances, kind of attack, whom it goes for, how it looks) is in `readMonsters` in `xeen.js`, and the fights follow the program (`fight-rules.js`).

**Swords of Xeen's monsters are in its program** (`XEEN.DAT` of Swords, read at 0959:0896; the table begins the program's segment 3ea0): 151 records of the same 60 bytes, number 0 without a name, number 1 Whirlwind. Its archive also holds World of Xeen's `xeen.mon` and `dark.mon`, but the program never opens them; 26 of Darkside's first 95 have other numbers in Swords, and 95 to 150 are its own. Checked in play: number 55, a blue thief, on maps 24 and 38.

## Spells (spells.xen)

`spells.xen` (in DARK.CC and SWRD.CC) is the list of spell names in alphabetical order, separated by zero bytes. Which class may cast which spell, and what each costs, are tables in the program; `tools/xeen_ruleset.py` reads them into `rulesets/xeen/spells.yaml`.

## Special places (command 17, numbers 6 and up)

The game program, not the map, knows where these lead. On World of Xeen 8 is a tower, 9 a dungeon, 10 a mine, 11 a sphinx, 12 a pyramid, 13 a town gate, and 6 the Warzone. Most play a short film first. `xeen/places.js` lists where each one leads and the key it asks for, collected by walking a party in and reading the save.

## Belongings (maze.chr)

Each character has four lists of 9 slots, 4 bytes per slot: weapons from byte 166, armour 202, jewellery 238, other things 274. A slot is: material, item number (counting from 1 in that category's XEEN.DAT name list; 0 = empty), bonus, worn (0 = carried; otherwise where it is worn). Material names are entry 0x3348 in DARK.CC and SWRD.CC (0 none, 1-36 elemental words like "flaming", 37-58 materials such as wooden, leather (38), silver (42), 59 on attribute words). Checked against the real game: Arturius carries a Sabre and wears Ring mail, Shield, Gauntlets, Leather boots and a Leather belt; his armour class there is 13; ours come from the program's table and give the same.
- Swords of Xeen's own shops by the signs and shopkeepers beside them: 14 Weapon Smith (Hans), 15 Shield Smith (Roland), 16 Exotica, 17 Magic Shop. Each opens only once its shopkeeper's quest flag is set by the town's script.
- Pyramids: every Clouds pyramid comes out in Castleview (map 29) at 25,21, except Shangri-La's, which leads to Castle Alamar's dungeon and back. Castleview's leads to the one outside Vertigo. They act when the player presses space.

## Map-changing commands

- Map names are in `xeen0NNN.txt` (Clouds) and `dark0NNN.txt` (Darkside, Swords) in the .CC files.
- 19: change a wall: x, y, side (0 N, 1 E, 2 S, 3 W), new wall number. Used by levers, skull puzzles and secret doors. We set that side and the matching side of the square beyond.
- 11: move an object: object number in the .mob list, x, y; 0x80, 0x80 takes it away (a destroyed outpost, an opened crate).
- 22: the party takes damage: amount (2 bytes), then one more byte (kind, not worked out).

## The program's own data (XEEN.DAT)
- A Borland C++ program: its data segment starts at 0x4d890 in the CD's file and 0x4c390 in Swords'. Words are kept as C strings with layout marks (`program.js` lists them); the window table and the little edge pictures lie in the code.
- `clouds.dat`, `dark.dat` (in DARK.CC and SWRD.CC): 12 bytes for each kind of thing: the first picture seen from its four sides, whether mirrored, and the last picture. `xeenpic.dat`, `darkpic.dat`: how many pictures each wall picture has.
- Maps 113 to 120 and 124 to 128 of the Darkside take things, monsters, wall pictures or walls from Clouds' archives (09cc:02b4; the list is in `main.js`, LENT).

## The window on the world (view-classic.js)
- 216 x 132 dots at 8,8, painted from two lists of places (0962 indoors, 1166 outdoors), 12 bytes each: picture, frame, x, y, how much smaller, how. How: 0x8000 mirrored, 0x4000 only rows 17 and down, 0x2000 cut off at the window.
- Smaller by n sixteenths: 16 masks of 16 dots say which rows and columns stay (17a2 in the code at 3853). A picture is shrunk and mirrored about its own frame (its left and width in the file), not about the dots drawn.
- Only walls of kind 5 and 8 ahead, and any wall but kind 2 at the side, hide what is behind them.
- The picture is drawn afresh every two ticks (of 18.2 a second). Water and lava swap pictures every four; the ground and sky are mirrored by turns as the party steps and turns.

## Packed film pictures (`.frm`) and films (INTRO.CC, XEEN.CC, DARK.CC; SWRD.CC `.int`)
- Two bytes that the window starts filled with, the size (high byte first), then LZHUF: an adaptive Huffman code with repeats from the last 4096 bytes (XEEN.EXE 0f91:a602).
- `.raw`: 64,000 dots; `.vga`, `.zom`, `.end`, `.int`: ordinary pictures; `special.bin`: what the films say, for players with no digital sound.

## Sound
- `.voc`: Creative Voice files, blocks 1, 2 and 9.
- `.m`: songs. `promus`, `blastmus`, `admus` ... : the sound drivers, each with 181 effects inside. The list of effects is where the driver's fourth entry looks (0adc in INTRO.CC's `promus`). The commands of both are at the top of `music.js`. The CD's settings choose `promus` (Sound Blaster Pro), which plays every note on two chips, one for each speaker. The game takes the driver from INTRO.CC, not the slightly older one in XEEN.CC: recordings of the original matched the first (0.99) and not the second.
- Which effect goes with what: `effects.js`.

## Our own saves
Kept by the engine's shared code (`lib/saves.js`), as games `xeen` and `xeen-swords`, for each copy of the game's files: `auto`, `place1` to `place10`, and `aside`, `aside2` to `aside20`: games that were in `auto` when another took its place. Every game carries a mark of its own, `gid`, to tell them apart; when all twenty are taken the one least far along goes, and the player is told. A damaged `auto` is moved to `auto-damaged`. As a file, one of these is a `.rabsave`. Its `data.save` holds `plays` (for each side: the party, purse, clock, marks, belongings and played time), where the party stands, and what scripts, doors and monsters have changed. Nothing of the game's files is in it. Saves from before 24 December 2026 (`xeenlab-...` in the browser) are copied in once and left where they were. Besides these fields a game brought in from the original has `orig` (below) and `brought`.

## The original's saved games (.WOX, .SAV), read and written by `wox.js`

Read from the CD's program (07ff:0047 to 1963, 1813:13d2, 1b98:55b4, 05ee, 0fcc) and Swords', and seen in saves made in DOSBox on 2 January 2027.

- **Files.** World of Xeen, CD: `XEENnn.WOX` and `DARKnn.WOX` in the folder the game runs from, nn 01 to 10. Floppy version: the same pair as `.SAV`. Darkside alone: `DARKnn` only; Clouds alone: `XEENnn` only. Swords: `SWRDnn.SAV`. Each is a whole `.CUR` archive with the same parts in the same order, the party and every map as they are now.
- **Which is which:** `maze.pty` is 812 bytes in Clouds, 1,530 in the CD's Darkside, 1,528 in the floppy Darkside and in Swords, whose maps end at 99.
- **The party of World of Xeen is in the Darkside's half**, also while it walks on Clouds. What Clouds' half has of it is old.
- **`maze.nam`** (31 bytes): the name given to the game (20 letters; letters of an older name can stand behind the closing zero), at 29 the side the party is on (1: Darkside; always 1 in Swords), at 30 a mark from 1 to 254. Two halves with different marks are thrown out by the original when it starts, so both are written with one.
- **One half only:** the original makes the other from a new game (07ff:0373). Without the Darkside's, it takes the party from Clouds' half and lowers levels above 24 to 25. Ours does the same and says so.

### maze.pty

| Bytes | What | Bytes | What |
|---|---|---|---|
| 0, 1 | How many heroes, twice | 612, 614, 616 | Day, year, minutes |
| 2 to 9 | Their numbers in `maze.chr`, in order; 255 behind them | 618 | Food |
| 10 to 13 | Facing, x, y, map (a town of several parts counts as its first map, squares to 31) | 620 | Light |
| 14, 15 | Effects, music on | 624, 626, 628, 630 | Kept off: fire, electricity, cold, poison |
| 17 | The map whose inn was last used | 638, 642 | Gold, gems (4 each) |
| 18, 20, 21, 22 | Levitate, Wizard Eye, Clairvoyance, Walk on Water | 646, 650 | The bank's gold, gems |
| 19 | The corner shows the map | 654 | Seconds played |
| 23, 24, 25, 26 | Bless, Power Shield, Holy Bonus, Heroism | 658 | Rested since yesterday |
| 27 | 1: Warrior, 0: Adventurer | 659 | Game flags, 512 bits: Clouds and Swords 0 to 255, Darkside from 256 |
| 28 to 603 | Clouds' smiths: four lists (weapons, armour, accessories, other) of 9 x 4 smiths x 4 bytes | 723 | Auto notes, 128 bits |
| 604, 606, 608 | Won: Clouds, Darkside, the World | 739 | Quests, 64 bits: the Darkside's from 30 |
| 610 | A word the program sets as the party moves on (070d:084f). Leftover for us | 747 to 831 | Quest things, a count each: number 82 first (88 in Swords) |
| | | 832 to 1407 | The Darkside's smiths (also all of Swords') |
| | | 1408 to 1527 | 32 bits for each of the 30 heroes: what scripts remember of him |
| | | 1528, 1529 | CD only: text while people speak, speech on |

Bits are counted from the top: number n is `0x80 >> (n & 7)` of byte n / 8.

### maze.chr, besides what stands above

18 and 340: the side and map of the inn he was left at. 21 to 33 (odd), 34, 36, 38: what is added for a while to the seven statistics, armour class, level and age. 57 to 120: awards, two to a byte (number 64 on in the high half), but 73 and 81 in the high halves of 119 and 120, and 66 counts the Warzone. 121: his school's 39 spells. 160 to 162 and 310: Lloyd's Beacon, map, x, y and side. 163: 1 for who can cast. 164: the spell made ready; 165: what Quick does. 274 on: for other things the kind comes first and the power second, and the power may be 0. 311 to 322: resistances, his own and for a while, by turns. 323 to 338: the sixteen conditions. 339, 352, 353: no use found.

### The maps

- `.dat` 0 to 767: walls and squares as they are now; bit 0x80 of a square: its door or grate has been opened once. 860 to 891: the squares the party has stood on, for the map. 828 to 859: no use found, never changed.
- `.mob`: where things, monsters and wall pictures are now, and which picture a thing has (an emptied chest). Dead monsters stand at 128,128.
- `.evt`: a line changed by command 24 has its new command; a used-up square (14, 46) has 0 in all its lines. Nothing else changes, so the length stays.
- The floppy version's scripts lack the CD's spoken lines (60), and its lines are numbered on accordingly. Loaded on the other version's files, scripts are matched in their order round those lines.

### There and back

`orig` in our game holds, for each file it came from, only what differs from the player's own new game, as copy-and-insert steps (1 to 25 KB). On the way out the file is put together again from that, and a field is written only when our game has changed it since. So a save brought in and written out at once is the same file, byte for byte, with no field excepted: 31 saves the original wrote, of both games, by `wox.js` itself. With `orig` taken away, eight of them still came out the same but for the letters behind the name, Clouds' old party and 610: the names above cover everything else in them. In the page the seconds played have moved on by then, and nothing else. Left as they were because nobody knows them or nothing of ours touches them: 14, 15, 17, 610, 622, 632 to 637, 1528, 1529 of `maze.pty`, 339, 352, 353 of a hero, the letters behind the name's end, and the old party in Clouds' half.

What our game has and the file cannot hold is listed before anything is written (the button "... stay" beside the files): things and spells a mod added, a name over 15 letters, two heroes of one face, more than nine of a kind when nobody has room, numbers past what the bytes can hold, a plus on old treasure of ours, what lies on the ground after a fight, a view between two quarters, a difficulty of ours.

## The stone heads (aaze0NNN.hed, aazexNNN.hed)
- What the two heads on the frame answer with Clairvoyance: two bytes a square (left, right), 32 squares to a row, 2,048 bytes. 0 no, 1 yes, 2 nothing. Read at 09cc:05a9, shown while a question is up; command 36 changes the pair of the party's square.
