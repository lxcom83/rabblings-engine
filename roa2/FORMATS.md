# Realms of Arkania 2 (Star Trail) file notes

Our own notes, made by looking at the bytes of a copy of the game (the GOG release, CD version, `STAR.EXE` of 1,370,208
bytes) and testing guesses in the lab page.

**What was read, and with what.** The player's own files: `STAR.EXE`, the `.DAT` archives, the films. The program was read
with our own small scripts around the Capstone disassembler, and the original was run in DOSBox 0.74 to compare screens.
The printed manual gave the names of rules. No other project's code or notes were used for Star Trail.

**Proof that the pictures are read right.** `node tools/roa2_bytes.js <STAR.DAT>` unpacks every AIF, ACE and NVF picture
and reports any with packed bytes left over. In this release all of them use every byte, but for one 14 x 7 frame of
`GHAUPTMA.ACE` whose last run asks for 35 bytes more than the file holds. All numbers are little-endian. "6-bit colour" means a VGA value 0 to 63;
the top two bits are sometimes set as flags, so we read `value & 63` and scale to 0 to 255.

## Archives: `DATA/STAR.DAT`, `RAW.DAT`, `FX.DAT`, `SPEECH.DAT`, `STARCD.DAT`

| Bytes | Meaning |
|---|---|
| u16 | number of entries, n |
| n × 20 | u16 kind (0 or 1, not needed), 14-byte name (ends at a 0 byte), u32 offset |
| rest | the blocks; an offset counts from the end of the table (byte 2 + 20n) |

A block runs to the next entry's offset, the last one to the end of the file. Names repeat (`DUMMY`, `DUMMY.3D`, often empty).
The program opens files by their entry number, so the numbers matter. The `.FN` files beside each archive are just the names again.

## 3D models (`*.3D` in STAR.DAT)

Each file is scrambled with a 16-byte key, XORed byte by byte from the file's first byte:
`57 AF 5F BF 7F FE FC F9 F3 E6 CD 9A 35 6A D5 AB`. 367 of the 368 non-empty models read cleanly with it; `F3WALL10.3D` does not and no map uses it.

| Bytes | Meaning |
|---|---|
| u16, u16 | vertex count, face count |
| vertices | s16 x, y, z. y points down; a square runs from -86 to 86 in x and z; floors sit at y 60, dungeon ceilings at -80 |
| | x = 32767 starts a moving vertex: y is a frame count, z unused, then that many x, y, z (doors, water, buoys) |
| faces | u16 corner count, u16 flags, then: |
| flag 8 set | picture name (ends at a 0 byte, e.g. `f1w01.raw`, any capitals), then per corner u16 vertex, s16 u, s16 v in the picture's own pixels (0,0 is its top left) |
| flag 8 clear | three u16 values, then u16 vertex per corner. With flag 0x40 the face is an invisible place to click and the first value is its number (1 a house's door, 100 and up chests, wells, shelves, doors, secret walls). Without 0x40 the three values are a 6-bit red, green, blue (rare: swamp water, buoys) |

Moving pictures: faces with one or two corners name the extra frames of the pictured face before them (`Z1FIRE1`, then `Z1FIRE2`, `Z1FIRE3`).
Later faces on exactly the same corners, the same way round, with a picture of the same name stem are frames too (`SMOKE2`, `SMOKE3`, `SMOKE4`).
The same corners in the opposite order are the face's back, often with its own picture: both sides are one-sided then, and a face
is seen from the side where its corners go counter-clockwise (after flipping y). A different picture on the same corners the same way
round lies on top (moss on a wall).

Moving corners: models whose names hold DOOR, SEC (secret walls), GATE or BLOCK have 16 frames that open them; the lab plays them
when the door is used and lets you through once it is more than half open. Others loop by themselves: trees (24 frames), buoys (50),
brooks and swamp water (10).

Flags, as far as we can tell: 0x08 pictured; 0x10 colour 0 of the picture is see-through (leaves, webs, palisades, grilles, water);
0x20 seems to mark flat faces (floors and ceilings), and 0x80 appears on some floors; 0x40 a click place, not drawn. 0x01, 0x02, 0x04 and 0x100 are not understood yet.

## Pictures (`*.RAW` in RAW.DAT): "ROH"

| Bytes | Meaning |
|---|---|
| 28 | `(c) 1991 by Ulrich Walther`, 0x1A, 0 |
| 4 | `ROH\0` |
| u16, u16, u16 | last column, last row, colour count n. The sizes are the highest pixel numbers: a picture 168 wide says 167 |
| n × 3 | 6-bit colours, the picture's own palette |
| (last column + 1) × (last row + 1) | colour numbers, row by row from the top; the file ends here (429 of 430 pictures match exactly) |

Face u and v values run from 0 to the last column and row, so the lab divides by those.

Each picture has its own small palette. Colour 0 is not always black or unused (some floors use it as a real colour),
so we only make it see-through on faces with flag 0x10. `DARKSKY.RAW` is not a ROH picture and no model uses it.

## Palettes (`*PAL.AIF`, `PHEXTEMP.AIF`, `BLUT.AIF`)

`AIF\1`, header to byte 30, then 256 6-bit colours. Read, but not needed for drawing: every picture carries its own colours.

## Maps (`*.MAD`)

| Bytes | Meaning |
|---|---|
| u16, u16 | columns, rows |
| columns × rows × u16 | squares, row by row; row 0 is north, column 0 is west (matches the clue book's town maps) |

Low byte of a square: its kind, a row in the level's `.CYB` table. High byte: in towns, the kind of place: on Kvirasim 1 temple, 2 inn, 3 and 4 taverns, 5 healer, 6 merchant, 7 herbalist, 8 the market squares, 9 the way out. Dungeon maps leave it 0.

## Square kinds (`*.CYB`)

256 rows of 3 bytes: model number (in the level's model list), turn, flags.
Turn: the low two bits are quarter turns, each taking a model's (x, z) to (-z, x). Checked by house fronts: turned this way,
787 of 790 house fronts in the six towns face a street. 0x80 in the turn byte is set on houses, trees and water but not on
palisades or bushes; not understood yet. The third byte is 0 or 1; not understood yet. `.DBG` files have the same shape.

Which squares block the way is not read from the game yet. The lab says a square blocks when its model closes three or more
sides with upright pictured walls (houses, wall blocks, palisades), or when it is a pit whose floor sinks below y 60 (water).

## The level table in `STAR.EXE`

Rows of 18 bytes, one per level: u16 STAR.DAT entry numbers of the `.MAD`, `.CYB`, `.DBG` and `.INF` files, the palette `.AIF`
and a picture file (`.NVF`), a u16 we do not use, then a far pointer (u16 offset, u16 segment) to the model list.
A far pointer is a place in the program as loaded: file position = (header paragraphs at byte 8 of the MZ header) × 16 + segment × 16 + offset.

The model list is rows of 3 bytes: u8 model number, u16 STAR.DAT entry number of a `.3D` file. Number 254 is a gap to skip;
255 ends the list. We find the table by looking for four entry numbers in a row that name `.MAD`, `.CYB`, `.DBG` and `.INF`
files, so no fixed places in the program are needed. The GOG copy has two tables: six towns (Kvirasim, Gashok,
Finsterkoppe, Lowangen, Tiefhusen, Tjolmar) and sixteen dungeon levels. Finsterkoppe's map appears in both, once as the
dwarf town and once with the mine's models (`BINGE1.CYB`).

The towns' model lists hold `BLUESKY.3D`, a large dome drawn round the viewer.

## Places (`*.INF`)

100 rows of 256 bytes: u16 column, u16 row, the place's name (ends at a 0 byte), e.g. "Temple of Peraine" at column 16, row 8
in Kvirasim. Unused rows start with 0xFFFF. Dungeons have none. The rest of each row is not understood yet.

## Ways between levels (our own linking)

Where stairs lead is in the game's program code, which we do not read, so the lab links levels itself. A stair model reaching
150 or more below the floor goes down; one reaching 150 above goes up. Levels are grouped by their `.CYB` name without digits
(`FINAL`, `BLUT`, `BINGE`). Then, in order:

1. Two or more stairs that line up once one map is shifted against the other are paired. The Blood Peaks need this: level 1's two
   stairs up sit 19 columns to the west of level 2's stairs down.
2. A down stair and an up stair on the same square or next to it are paired (the final dungeon, the dwarf mine).
3. A guess: when only two levels of a group still have unpaired stairs, as many down on one as up on the other, they are paired nearest
   first (Blood Peaks levels 2 and 3). The lab says when a link is a guess.

Holes, pits and chasms drop you onto the same square of the level that this level's stairs lead down to. Teleporters, the
remaining stairs, exits, gates and the towns' travel squares are marked but not followed yet.

## Heroes and rule tables (`roa2chars.js`)

**Heroes** are 1519-byte records. The six ready-made heroes are `CHARS1.DAT` in `GAMES` (or `TEMP`), back to back. The
eight people who can join the party are the `*.NPC` files in `STAR.DAT`.

| offset | what |
|---|---|
| 0x00 | `DSA VERSION`, then version bytes |
| 0x10 | u16, probably the portrait |
| 0x12 | name (16 bytes); 0x22 a second copy of the name (16 bytes) |
| 0x32 | u8, nonzero only for the joining people (meaning unknown) |
| 0x33 | class 1-12, in the order of the class names in `GLOBLTXT.LTX` (Jester ... Silvan Elf) |
| 0x34 | 1 = female; 0x35 height in cm; 0x36 u16 weight in ounces; 0x38 god (1 = Praios); 0x39 level |
| 0x3a | u32 experience; 0x3e u32 money in copper bits (10 bits = 1 silver, 10 silver = 1 ducat) |
| 0x46 | 14 attributes, 3 bytes each: current, normal, change. The 7 good ones, then the 7 bad ones, in the manual's order |
| 0x70 | u16 life points (normal, then current), 0x74 the same for astral points |
| 0x7a | attack values for the 7 hand-to-hand skills; 0x81 their parry values (attack + parry = base values + skill) |
| 0x11a | 52 skill values, signed |
| 0x14f | 86 spell values, signed; the first is unused |
| 0x1a6 | a magician's school |
| 0x91 | hunger, 0x92 thirst (0 sated to 100) |
| 0x1a8 | 31 item places of 27 bytes (0-14 worn, 15-30 the pack): u16 item number, and at +6 a u16 that holds a count or wear. The rest is not read yet |

Which life-point value is the normal one is a guess: one joining person has 4 out of 43.

**Names.** `GLOBLTXT.LTX` is a list of texts, each ending with a 0 byte. From index 5 are the 14 gods, from 51 the 12 class
names (from 63 their female forms), from 75 the 52 skills, from 127 the 7 skill groups, from 134 the 85 spells, from 219
the 12 spell groups. The groups are not stored with the skills and spells, so we assign them from the order of the lists.
Item and monster names (`ITEMS.LTX`, `MONNAMES.LTX`) hold both forms: `kni.fe.ves` is knife or knives.

**Starting values.** `SKBVALS.DAT` has 13 rows of 52 signed skill values. Row 0 is empty, then one row per class.
`SPBVALS.DAT` has 6 rows of 86 spell values, for the warlock, druid, magician and the three elves.

**Items.** `ITEMS.DAT` has 14-byte rows, one per name in `ITEMS.LTX`, with row 0 the empty hand:

| offset | what |
|---|---|
| +0 | u16 picture |
| +2 | u16 kind (2 is a weapon) |
| +4 | weapon skill (1 edged ... 8 thrown) |
| +5 | row in a weapon table (not read yet) |
| +6 | u16 weight in ounces |
| +8 | u16 price |
| +10 | price unit in bits (the price in bits is +8 times +10) |

## Monsters, weapons and armour (`roa2combat.js`)

**Dice** are stored as two bytes: a plus value, then a byte whose high 4 bits are the number of dice and whose low 4 bits
are the die: 1 is d6, 2 is d20, 3 is d3, 4 is d4, anything else d100 (read from the program's roller, stub 76).

**Monsters.** `MONSTER.DAT` has 48-byte rows, one per name in `MONNAMES.LTX` (row 0 unused).

| offset | what |
|---|---|
| 0 | number; 1 picture; 2 armour (RS); 3 fights with a weapon |
| 4 | 7 attributes as dice pairs (courage ... strength); 0 for animals |
| 18 | life (dice pair); 20 astral points; 22 magic resistance (signed plus) |
| 24 | experience for beating it; 25 attacks per round; 26 attack; 27 parry |
| 28 | damage (dice pair); 30 second attack's damage |
| 32 | movement points; 35 level; 36 size; 37 is an animal |
| 38 | u16 missile shots, 40 their damage; 42 u16 thrown weapons, 44 their damage |
| 46 | treasure (meaning not checked); 47 special kind (2 for skeletons, 1 for mummies and spiders, probably undead and poison) |

**Weapons and armour** are two tables in `STAR.EXE`, found by pattern: the sword row `1 4 14 2 FF 0 0`, then the cudgel row,
8 bytes apart. A weapon row is 8 bytes: d6 count, plus, strength threshold (99 for none; each point of strength over it
adds 1 damage), breakage (-99 for unbreakable), missile row (-1 for none), attack change, parry change, and the fighting
picture. Just before the weapon table, after its own row of FF, is the range table. It has one 8-byte row per missile row:
the damage change in each of 7 distance bands (-99 means out of reach), then a byte we have not worked out. The long bow
reads 2 2 1 0 0 -1 -2, and the throwing star 1 0 0 -1 and then out of reach. After the last weapon comes a row of FF, then armour rows of 2 bytes: armour (RS) and hindrance (BE). An item's
byte +5 is its row in the table that fits its kind (kind bit 2 for weapons, bit 1 for armour). For armour, byte +4 is
where it is worn.

**Hero equipment.** Item place 3 is the weapon hand. Places 15 to 22 are the backpack; we count armour in places 0 to 14.

## Battles (`roa2battle.js`)

**Packed data.** The pictures are packed in the PowerPacker style. There are 4 table bytes (the offset widths for the four
copy kinds), then the packed bits, then 4 closing bytes: the 24-bit unpacked size (big-endian) and a count of bits to
skip. The bits are read from the end backwards, 32 at a time, lowest bit first, and the output is filled from its end.
- A 0 bit starts plain bytes: their count is 1 plus 2-bit numbers, added while each is 3. Then come that many 8-bit bytes.
- After plain bytes (or straight away after a 1 bit) comes a copy. A 2-bit kind k gives the length k+2. For kinds 0 to 2,
  the offset has as many bits as table entry k. For kind 3, one more bit picks 7 bits or table entry 3 for the offset,
  then 3-bit numbers are added to the length while each is 7.
- A copy takes bytes from offset+1 further on in the output.

**AIF pictures** (the battle backgrounds `DUNGBACK`, `CITYBACK`, `LANDBACK` and `SHIPBACK`, all 320 x 200):
- `AIF\1`, u16 kind, u16 width, u16 height, in a 30-byte header.
- Kind 3: u32 L, then L+4 packed bytes, then a 768-byte palette (6-bit; 255 means this picture does not set that colour).
- Kind 0: the palette at 30, then plain pixels.

**ACE figure sets** (heroes, monsters):
- `ACE\0`, u16 version, u8 sequence count, u8 speed.
- Then 16 bytes per sequence: u32 offset, u16 id, u16 width, u16 height, s16 hotspot x, s16 hotspot y, u8 frames.
- Each frame: u32 length L, s16 x, s16 y, u16 width, u16 height, u8 kind, u8 unknown, then L bytes. Kind 0x32 is packed
  (after a u32 copy of the length). Kind 2 is byte runs: a count n below 128 copies n+1 bytes, and 128 or more repeats
  the next byte 257-n times. Two frames in the whole game use kind 1, which we leave blank.
- The file's last 768 bytes are its palette. It only sets its own colours; the rest are magenta.
- A file with only one film (count 1) has no table: from byte 8 u16 width, u16 height, u8 frames, u8 play mode, then the
  frames as above (`FI_CALC.ACE`, the loose armour pictures, scene details: 53 files, all read to their exact end).
- Facings, for the films and for `FIGHT.LST`: 0 down-right (a column on), 1 down-left (a row back), 2 up-left, 3 up-right.
- Each film's number, plus 2 for each facing: 1 standing (179 with a bow, 187 with a spear), 2 half way round to the next
  facing, 14 one step, 22 two steps, 30 struck by magic, 119 casting, 167 drinking. One film for all facings: 9 lying,
  38 falling. 195 to 198: turned to stone, one apart.
- Striking and parrying go by the last byte of the weapon's row in `STAR.EXE`: 0 knife or bare hands 71 / 111, 1 staff or
  mace 55 / 95, 2 sword 39 / 79, 3 axe 63 / 103, 4 bow 143, 5 thrown 135, 6 spear 151. Monsters use 71 and 111.
- Read off a film of the original by matching every picture (1, 2, 14, 22, 32, 69, 75, 103, 125 and 185 were seen); the
  others are told by what they show. A step's film carries the figure along by itself from the square it starts on.

**Figure numbers.** The ACE files in `STAR.DAT`, in archive order from `M_GAUKLE.ACE`, make one list:
- Heroes are 0 to 19: male then female for jester, hunter, warrior, rogue, Thorwalian, dwarf, witch, druid, magician and elf.
- A monster's picture byte counts in the same list. For example, 21 is `ORK.ACE`, 32 is `PIRAT.ACE` and 67 is `THORWALE.ACE`.

**`FIGHTOBJ.NVF`**, the battlefield objects:
- Kind 3: u16 count, then per picture u16 width, u16 height, u32 length; then the pictures (u32 length, packed pixels);
  then u16 colour count and a palette.
- All-white pictures are masks and all-black ones are shadows. We skip masks and draw shadows half dark.
- Where each stands on its square: `STAR.EXE` has two i16 for each of the first 128 pictures (GOG copy: file offset
  0x2b79e; found by the pairs of pictures 73 to 76: 3,5 0,5 -2,5 0,4). Left edge = the square's middle - half the width
  (rounded down) + the first; lower edge = the middle + the second.
- Drawing order: column by column, each from the highest row to the lowest.

**`SCENARIO.LST`**, the battlefields:
- u16 count, then 621-byte rows: name (20 bytes), background (0 dungeon, 1 town, 2 land, 3 ship), and 25 x 24 squares, row by row.
- A square is 0 for open ground, FE for off the field (outside the picture), or 50 and up for battlefield object (value - 50).
- The middle of square (column c, row r) is at (10 + 10c + 10r, 116 + 5c - 5r) on the picture. Checked pixel for pixel against the
  original (fight 131, `FST000`).

**`FIGHT.LST`**, the 171 battles:
- u16 count, then 216-byte rows.
- Name (20 bytes), then u16 battlefield (counting from 1).
- 20 monsters of 5 bytes: monster number, column, row, facing, round it joins.
- 7 hero places of 4 bytes: column, row, facing, round.
- 30 u16 items, and u16 ducats, silver and copper: what the party may take after winning (checked in play).
- All 2,514 placements land on open squares of their battlefield.

### The battle screen (`roa2classicfight.js`), measured in DOSBox on 24 Dec 2026

The whole field on one 320 x 200 picture. Compared with ours at the same moment of the same fight (131): the field, the
fighters and every menu agree pixel for pixel, but for the mouse arrow.
- **Whose turn:** name at 1,1; portrait (`CHEADS.NVF`, `CHEADS2.NVF` when badly hurt) in a red frame at 1,9, 34 x 34; life at
  x 36 to 38, astral at 40 to 42, 31 high with a dark line on top. A monster shows its standing figure in a frame 42 high.
  Whoever is pointed at or struck: the same with the name below, the frame ending at y 190.
- **Squares:** two pixels to a step. Yellow under whose turn it is, blue under the pointer (a line of them for spells and
  missiles), 22 x 11; red round a foe too far to strike, 18 x 9.
- **Boxes:** right edge x 319 and middle y 70 for a fighter on the left half, left edge x 0 and middle y 130 on the right half.
  Texts are `FIGHT.LTX` 0 to 107, the line below is `HLIST.LTX`.
- **Star:** 8,146 to 83,194 with the damage at 42,167. Red a hero hurt, green a monster, yellow parried, dark blue (8,32,125)
  missed, blue a fumble (then red: "gets hurt"). Light red for armour is from the manual only.
- **Time:** a film's picture lasts 4/30 s. The target shows for about 2.7 of them, both turn to each other, the parry begins one
  before the swing, the star comes 1.33 into it and stays about 0.97 s. A spell's spark hops a square every 0.077 s.
- **What flies** (`FIGHTDIV.ACE`): 239 a spell's spark; one for each facing: 204 arrows, 241 knives and stars, 245 spears. 217 is the toadstool.
- **Computer combat:** `FI_CBACK.NVF` at 54,45; shadows `FI_CALC.ACE` at 62,52 (six pictures a second), then `FI_DEAD1` when the
  heroes win or `FI_DEAD2`; heads at half size (every second pixel) from x 63, 28 apart, y 25, with life and astral 36 high; over a head a skull
  (`CHEADS` 123) for the dead and `ICONS` 2 for those out of it; the monsters' life in all from 64,160, 200 wide.
- **After:** a win asks which things to take, one at a time, then says the money. A defeat shows `DEATH.AIF`.
- **Not seen yet:** missiles in flight and their pace, wounded faces' exact limit (8 of 36 did, 17 of 36 did not), the films for
  a potion, what the original says of experience. Our rules have no fumbles yet, the original has.

## Fights

The default rules are the game's own, read from the program: see "A blow, from the program" below. Every number is in
`DEFAULT_RULES` (`roa2combat.js`) and in `rulesets/startrail/combat.yaml`.

On the battlefield (`roa2battle.js`):
- Heroes and monsters move up to their movement points along the grid lines, not through objects or people. Heroes have 8;
  that is our stand-in until we read the game's own rule for loads.
- A fighter strikes a neighbour in one of the four grid directions, as the manual says.
- Each turn, every hero may move and then strike once. Then the monsters step towards the nearest hero and strike.
- Monsters with a later round join when that round starts, if their square is free.
- A hero holding a bow or thrown weapon shoots at anyone not next to them ("A shot, from the program"). Close up, that hero
  fights bare-handed.
- Monsters with missile shots or thrown weapons in their file shoot when no hero is next to them. Their reach comes from the
  short bow's or throwing star's row (ours).
- After a win the lab lists the battle's items and money.
- The manual says a missile reaches up to 10 squares (`missile_max_squares`). We do not check line of sight yet.
- Spells: see the next section.
- Not yet: fleeing, ammunition, line of sight, and the game's own monster tactics.

## Spells (`roa2spells.js`)

The spell table is in `STAR.EXE`. We find it by its shape: an all-zero row (the unused spell 0), 85 rows of 12 bytes,
then a row starting with FF. In GHunt's copy it starts at 0x26bb6. Spell `i` is row `i`, and its name is GLOBLTXT.LTX
string 133 + `i`. The bytes of a row are:

| byte | meaning |
|---|---|
| 0 | where the spell comes from (0-5; matches the caster traditions, names not worked out) |
| 1-3 | the three attributes tested: 0 courage, 1 wisdom, 2 charisma, 3 dexterity, 4 agility, 5 intuition, 6 strength |
| 4 | astral cost; -1 (FF) means it depends on the effect |
| 5 | when it can be cast: -1 outside battles, 0 any time, 1 battles only |
| 6, 7 | whom it is aimed at. 7 = 3 is a foe, 7 = 2 is a hero, 7 = 0 is nobody or the caster; the exact meanings are not worked out |
| 8 | a flag, not worked out |
| 9 | 1 when the target's magic resistance counts against the caster |
| 10 | the spell's group or picture, not worked out (143-158) |
| 11 | always 0 |

Checks that this reading is right: Balm of Roond tests wisdom/intuition/charisma, Fulminictus wisdom/agility/strength,
and all seven Increase spells cost 7 and test the attribute they raise, as in the 3rd edition rules.

Heroes keep their magic resistance at byte 0x78 of the hero record (Gorm 1, Viraya 1, Calissa 4, Mirena 5, Iris 6,
Norat 7). Monsters roll theirs from MONSTER.DAT byte 22. Byte 34 of a monster with astral points looks like an index
into a spell list (0-12; 255 for Arkandor), but we have not found that list yet.

**What each spell does** (read from the program, 23 Dec 2026). A table at DS:0x2fc (DS starts at file offset 0x265e0) has
8 bytes a spell, the first four a far pointer to its routine: 1-8 in stub 302, 9-26 in 127, 27-48 in 128, 49-71 in 129,
72-85 in 130. `BATTLE_SPELLS` (roa2spells.js, and `battle_spells` in the ruleset) is those routines written as numbers;
`roa2magic.js` is what they do outside a battle, with the SPELLS.LTX line of each.

- **The test** (stub 98, entry 0x703; skills use the same): three d20 added up, plus the difficulty, less the value, against
  the three attributes added up. Two 20s always fail. The difficulty is the target's magic resistance when byte 9 is set,
  +5 against Arkandor. A spell known worse than -5 cannot be tried.
- **A failure** costs half, rounded down (1 stays 1); 5 to 10 for a spell without a fixed cost.
- **A round** is 9 ticks of the clock (5400 an hour), so 0x5a ticks are ten rounds and 0x1c2 fifty.
- **Damage:** Fulminictus 3d6 + level; Ignifaxius d6 a level put in (up to the caster's level + 1). Neither is stopped by
  armour, both cost what they really did, never more than the caster has or the target had. Ignifaxius also takes a tenth of
  its damage off the armour and half its level off attack and parry; the ice creature (picture 27) takes twice as much.
- **Shaking it off:** at each of its turns a monster is free with (round + n) in 100, never over 50: n is 10 asleep, 5 tied,
  pacified or dancing, 2 petrified, dominated or a toadstool. A hero wakes with 74 in 100 and stays under everything else.
- **Under a spell** a fighter's attack and parry change: blinded -6, tied -2, dancing -5, stone or toadstool 0. Monsters hit
  at a hero under Chameleony at -5, at one doubled once with half their attack, twice with a third. Darkness: -4 for all.
- **Calling demons:** Blood & Furor tests at +4 and one in two times +5, then at -1 or 0; Heptagon at +6, then +0; Conjure Elemental at +2.
  Each can cost its points for nothing, or bring a Zant or Heshthot against the party.

**Monsters' spells** (stub 120): 14 of their own, at DS:0xa02, 10 bytes each: cost, target (1 its own side, 2 a hero next to
it, 3 any hero), reach, three attributes, resisted, own side, u16 group. Lists of five at DS:0xa98; MONSTER.DAT byte 34 says
which list (255 none), byte 33 marks magical creatures. A monster with 5 astral points and 5 movement points left
tries one at random, up to five times, before it shoots or strikes. Dice code 4 is d4 and 5 is d100.

Not the same on purpose: the program's healing spell for monsters hurts a badly wounded friend by 4 (a slip: it reads "no
cost" as the amount); ours heals 7. Not read yet, so (ours): what Darkness' Power's shadow
does (we give one more attack a round), and where a panicking fighter runs.

**Three spells that surprise** (25 Dec 2026): **Guardian** asks for points, takes them, and adds points + level to a number nothing
in the program ever reads, so in the original it protects nobody. Ours does the same under the original's rules; the Rabblings rules
let it soak up that much damage (`magic_shield`, ours). **Witch's Knot** only sets the caster's action to "none". **Exposami** names
the foes still on their way.

**Outside a battle** (`roa2magic.js`): all spells are in. Transversalis costs 20, has no test, and fails in dungeons 10 and 16 (the
costs are lost). Destruction costs 5 to 50 at random and refuses items of type bit 6 and numbers 255 and 256. Analyze compares how
well the test went with a table at DS:0x345a (item, margin, line). Ocean's Floor: 7 x party / 2 points for each 5 minutes; Visibili:
5 points for each 5 minutes; Silentium: 5 points, 5 minutes. The clocks of these three are kept, but nothing in the engine asks for them yet.

## Places in towns (`roa2towns.js`)

`SUBLOCS.DAT` lists every place in every town: 180 rows of 3 bytes, the towns one after another in the order of the
level table (Kvirasim 9 places, Gashok 22, Finster 11, Lowangen 73, Tiefhusen 28, Tjolmar 37, which adds up to 180).
The town sizes are our own count, from the maps' place numbers, the talk files' numbers and the kinds in each run; they
are not stored as such.

| byte | meaning |
|---|---|
| 0 | kind: 1 temple, 2 tavern, 3 inn (also hotels and pensions), 4 shop, 5 smith, 6 healer, 7 warehouse, 11 special place (Kvirasim's market, Gashok's mill), 12 brothel, 15 way out, 17 house |
| 1 | the place's row in that kind's table (255 = none) |
| 2 | another number for some kinds (text or talk, not worked out; 255 = none) |

Which building is which place, best first:
1. By name. Town talk files are numbered by place (`KVIR01` is Kvirasim's place 1, `LOW33` Lowangen's place 33), and
   the talk's `NAME` matches the name in `<...>` of a building in the `.INF` ("Smith <Thorin Bromkop>"). Checked: in
   Kvirasim, Gashok, Tiefhusen and Tjolmar every name match agrees with the map.
2. By the map. A town square's high byte in the `.MAD` is the place's number in its town, counted from 1 (Kvirasim,
   Gashok, Tiefhusen). Finster's few marked squares are one off from its talk files, so names win there.
3. By kind, in `.INF` order (marked guessed). Lowangen and Tjolmar leave the high byte 0, so buildings without a named
   person (temples, most inns) are matched this way. Merchants, herbalists and armourers go to general, herb and
   weapon shops, which `SHOP.DAT` tells apart.

Each table starts with an unused row 0 and ends with a row starting FFFF:

| file | row | bytes |
|---|---|---|
| `SHOP.DAT` | 13 | s16 price change (percent, our reading), s16 a second price value (the same in most shops; much higher in five Lowangen shops, not worked out), kind (1 weapons, 2 herbs, 3 general goods), size (2-19), 3 × u16 items always in stock, a flag |
| `INN.DAT` | 6 | s16 price change, u16 quality, a byte (10-100), a flag |
| `TAVERN.DAT` | 7 | s16 price change, u16 quality, a flag, u16 |
| `HEALER.DAT` | 5 | s16 price change, quality, two flags |
| `SMITH.DAT` | 4 | s16 price change, quality, a flag |
| `TEMPLE.DAT` | 1 | a flag per temple (no FFFF end) |

`ITEMS.DAT` byte 11 is how common an item is (0 = never sold, 20 = everywhere).

What the lab does with them (our rules; the numbers are in `PLACE_RULES` and the YAML file):
- A shop stocks items of its kind whose commonness is at least 20 minus its size, plus its always-stocked items. Weapon
  shops sell weapons, armour and ammunition, herb shops herbs, potions and poisons, and general shops everything else.
- Prices are the item's price with the shop's price change. Weapon shops come out at +250% to +400%, which looks too
  high, so that field may mean something else for them.
- A shop pays half an item's price. A night at an inn costs 1 silver a head before the inn's change and brings back
  1d6 life and astral points. A tavern meal costs 2 silver a head; hunger and thirst are not kept yet. A healer
  charges 2 silver a life point before their change. Temples take gifts; smiths have nothing to mend yet.

## Conversations (`roa2talk.js`)

`*.TLK` files are plain-text scripts (164 of them). 20 others with the same ending are binary state machines (see "Binary
conversations" below); one more (`FRP25B3.TLK`) is an empty text stub.
`#` starts a comment. The header comments name the file's own action and condition numbers, for example
`3 - Dwarvenpit : Topic Finsterkoppen on`. Then:

- `PIC n` (the face picture), `TOLERANCE n` (how many questions the person puts up with), `NAME "..."` (a comment after it
  gives the role, such as `# Priest (Dwarf male)`).
- `TOPIC KEY` blocks, keys from `TOPICS.TOP` (100 lines of `KEY "Label"`). `INTRO` is the greeting, `GETOFF` the goodbye.
- Rows: condition, action, then a quoted text (continued by the quoted lines that follow), or `LIST`, `LIST_TRUE`,
  `LIST_FALSE`, `NOTMORE` or `NULL`. `END` closes the file.

`STDTALKS.LTX` holds the standard lines, in this order (our reading): 16 for running out of patience, 16 greetings, 16
"I don't know", 16 "nothing more", 8 goodbyes, 8 cold refusals. Then for Elves, Dwarves and Orcs 4 questions and 8 + 8
answers (the "true" and "false" lists); for Weather, Lodgings, Food and Travel 4 questions and 8 answers; then one
question for each story topic in `TOPICS.TOP` order from `ZWERGENBINGE` on, until lines named `Dummy`.

How the lab plays a conversation (our reading of the scripts):
- Asking a topic uses the next unseen row whose condition holds. A row with a condition goes before a plain one. Rows that
  are lists can be used again. Each person remembers what they have said, between conversations too.
- Conditions: if the file says "percent", the condition holds half the time. If it says the party must be in the town
  concerned, it holds for the town we are in. Otherwise it holds once that person's action of the same number has happened.
- `LIST` takes a line from the topic's standard lists (true and false mixed); `LIST_TRUE` and `LIST_FALSE` from one list.
  A topic with no standard lists gets "I don't know". `NOTMORE` gives "nothing more" and drops the topic. `NULL` gives
  "I don't know".
- Actions: -1 offers lodgings, -2 offers food, 99 and 98 end the conversation (98 is "end or give information" in the
  comments). Other numbers are the file's story actions. Those that switch a topic on ("Topic ROGOLAN on") do so for
  every later conversation, and such topics stay hidden until then. An action described as throwing the party out ends
  the talk.
- After `TOLERANCE` questions the person loses patience and the talk ends.
- Taverns in Lowangen and Gashok also have customers to talk to (`TAVLOW*`, `TAVGAS*`). The market traders (`MARKET*`)
  are not placed yet.

## Overland travel (`roa2travel.js`)

- `ORKLAND.AIF` is the travel map: a 30-byte header (width at byte 6, height at byte 8, both u16; 560 x 640 here), then one byte per pixel, unpacked, then the 768-byte palette (8-bit colours) at the very end. `AMAPPAL.DAT` and the header's own palette area do not give the right colours.
- `ROUTES.DAT` holds the road drawings: after a short table we do not use, runs of u16 (x, y) points, each run starting after the pair FFFF FFFF. There are 262 runs, one per `SECTION.DAT` row, in the same order, drawn from the row's first point to its second. The drawings sit 16 pixels left and 20 pixels up from the picture (its border), so we add (16, 20).
- `SECTION.DAT` has 10-byte rows: point A, point B, the direction out of A and out of B (0-7), two small numbers not worked out, the length (byte 6; it follows the drawn length closely, correlation 0.956, so we take it as miles), the kind of way (0-5, 9), a number that is mostly 0-3 and 50 on some mountain sections, and a flag.
- Places are not stored with their points in the data we have read; the game keeps that in `STAR.EXE` code. The names are `GLOBLTXT.LTX` strings 356-374 (Kvirasim, Gashok, Finsterkoppen, Lowangen, Tiefhusen, Tjolmar, then the villages). Which point is which place is our own reading, from where the roads end and the printed map: Kvirasim 1 (its road leaves the map to the north), Gashok 2-4, Finsterkoppen 5, Lowangen 7 and 9, Tiefhusen 12-16, Tjolmar 19-20, Reichsend 24, Nordhag 25, Arsingen 27, Svellmia 28, Sibra 29. The other villages (Ansvell, Aumond, Hillhouse, New Lowangen, Yrramis, Hilvalla, Norhus, Hiltorp) are not placed yet.
- A journey takes the shortest road by miles. Stand-in rules (`TRAVEL_RULES`, also in the YAML): 30 miles a day; each hero eats one `ration package` a day and gets 1 life back overnight; without one they lose 1 life (never below 1). The game's own travel speed, weather, camping and road encounters are in `STAR.EXE` code and not read yet.

### The travel screen (`roa2screen.js` drawRoad, `roa2journey.js`), measured in DOSBox on 24 Dec 2026

- **`SECTION.DAT`, the small numbers worked out:** byte 4 is the landscape (0 steppe, 1 forest, 2 river meadows, 3 swamp, 4 mountains, 5 mountain valley, 6 boat, 7 ferry) and byte 5 the road's quality (0 imperial road ... 7 hardly a path, 8 river). Each picks its three texts in `MMASK.LTX` (30 + 3 x landscape, 54 + 3 x quality). Byte 9 is 1 on the 30 roads the party knows from the start; the original draws only known roads (checked against every road in three captures).
- **`MMASK.LTX`** 0-14 are the five speeds, 15-29 the five kinds of weather, three texts each.
- **NVF kind 4** (`WEATHER`, `LANDS`, `STREETS`, `HORSE0-4`): u16 count, width, height, u32 lengths, then each picture run-length packed (7F, count, value).
- **Layout:** the map window is 240 x 200 at the left, one map pixel to a screen pixel, centred on the party and kept inside the map's border (16 and 20 pixels). Panel `MMASK.NVF` at x 240; time of day 244,30; sky (`WEATHER.NVF` 0-4 by day, 5-9 by night), landscape and road at 244,56; the horse 244,137 over `HORSEBAK.NVF`, whose two rows of hills scroll by 0-42 pixels, the near one faster; icons 53 at 241,175 (the way) and 52 at 268,175 (view a hero). The horse grazes (HORSE0) at a stop, HORSE4 gallops on an imperial road under clouds, HORSE3 there in the rain. The landscape is not darkened at night.
- **Compass `ROSE.NVF`** at 10,10: picture 0 the star, 1-8 orange points (N, S, W, E, NW, NE, SE, SW), 9-16 the same in blue for the chosen one. Directions in the file run 0 north, clockwise.
- **Marks:** known roads white, the planned route (or, without a plan, the way walked) 162,20,4, places 2 x 2 red, the party a red ring of radius 3 that blinks at a stop.
- **What happens:** the signpost asks `GLOBLTXT` 448; then Travel System (`FEATURE` 0) with Commence Marching and Route Planning. A planned leg runs through crossings where only one known road goes on. While marching a right click opens Travel Options, View Character, Travel Information. Dusk (`FEATURE` 3) comes as the sun reaches the box's right edge, midnight forces a camp (6). The road's camp has the picture `CAMP2` and icons 69 actions, 25 talent, 11 magic, 40 disk, 51 party, 17 sleep, 71 former settings.
- **OUR READING:** miles an hour by road and weather, what a force march costs, how often there is a fight or water, which gate of a town lies at which road point (matched by side), the roads a visitor at the camp fire describes (those within 45 pixels), and the pictures for swamp and for roads of quality 2 to 7. **Not there yet:** events along a road section (`SECTION0-6.LTX`), roping up and securing in the mountains.

## On the road (`roa2camp.js`)

- **Skill table in `STAR.EXE`:** 52 rows of 4 bytes: the three tested attributes (0 courage, 1 wisdom, 2 charisma, 3 dexterity, 4 agility, 5 intuition, 6 strength) and how many tries a hero gets to raise the skill on a new level. The nine combat skills read courage three times (they have no test). The table is followed at once by the skill groups as (first skill, count) byte pairs `0 9 9 10 19 7 26 6 32 9 41 9 50 2`, which is how we find it (0x267fe in our copy).
- **Road battles in `FIGHT.LST`:** RFIGHT01-15 are set around a camp fire, so they are fights at night; RFIGHT51-65 have the same foes in the open, so they are fights by day. The RFnn_k battles are variants we do not use yet. Which battle can happen on which road is decided in `STAR.EXE` code.
- **Texts:** `CAMP.LTX` (camp menu, watches, hunting, herbs, thieves, night visitors), `FEATURE.LTX` (travel menu and messages), `ALL_SECT.LTX`, `SECTION0-6.LTX`, `POINT.LTX`, `POINT1.LTX`, `POINT2.LTX` (the road events, with their choices). The lab uses the camp texts; the road events themselves are not wired, because what starts them and what each choice does is in `STAR.EXE` code. `POINT.DAT` (660 bytes) and `FEAT049.DAT` are not worked out.
- **Stand-in rules** (`CAMP_RULES`, also in the YAML): each evening every hero eats one ration package (anyone's); the hungry do not heal overnight. Jobs for the night: hunt (Track test; 1 + points left / 3 rations), look for herbs (Herb Lore test; a herb weighted by how common the item is), keep watch (up to 3 watches, 10% chance a guard dozes off; a Perception test to raise the alarm), or sleep (1d6 life and 1d6 astral back). Chances per day: 12% a road fight, 5% a herb by the road; per night: 10% a fight, 6% a thief, 8% a visitor. Tests use The Dark Eye 3rd edition rule (three d20, skill points pay for the excess).
- **Not yet:** weather (`WEATHER.NVF` icons), water and thirst, the game's travel speed by kind of road, force marches, roping up in the mountains, the night visitors' choices, lost and found ways.

## Gear (`roa2chars.js`)

- A hero record has 23 item places of 27 bytes at 0x1a8: 0-14 are worn, 15-22 are the pack. The people who join the party show that a piece of armour sits in the place given by its item group (0 head, 1 armour, 5 legs, 10 torso, 14 feet) and the weapon in hand in place 3. We put shields (group 9) in place 9, which no hero record shows yet. Jewellery (amulets in place 8, rings in place 4) is not handled.
- Two-handed weapons (group 6) and shields cannot be held together (our rule).
- The ready-made heroes carry nothing; the game gives starting gear in its code. Stand-in `STARTING_KIT` (also in the YAML): clothes, a water skin and two ration packages for everyone, the cheapest weapon of 1D 5S or more for the hero's best close-combat skill, and padded armour and a leather cap for Warriors, Thorwalians and Dwarves.

**Starting gear.** `STAR.EXE` holds it as u16 item numbers (GOG copy: 0x2a478): 30 45 45 72 49 for everyone (water skin, two
ration packages, blanket, pants), then four for each of the twelve classes (0xffff nothing). Shoes come on top, a woman with
nothing for her upper body gets a shirt, and a long bow comes with 20 arrows in place 12. Checked against the `CHARS2.DAT` the
running original keeps in `TEMP`.

## Instant Battle (`roa2instant.js`, `roa2instantui.js`, `roa2points.js`): ours

Two armies of up to 20, heroes and creatures mixed on either side, on the ground of one of the game's own fights. Nothing of
it is the original's; it uses the game's creatures, heroes, fields and battle rules. It never touches a saved game.

- **An army** is a list of creatures' numbers and heroes as fighters. `deploy` places both alike: a close group round the middle
  of the places the game's fight had, hand-to-hand fighters in front, archers and casters behind. The same army on both sides
  wins 50% (seven armies at 800 fights and three with spells that frighten at 1,500, both sets of rules: 46 to 54%).
- **In the battle engine** a creature may be the player's (`monster` set, side `party`: the player moves it) and a hero the foes'
  (`fight.monsters[i].hero`). `fight.instant`: no pack gives up when beaten below a share of its life (that rule is one-sided),
  casters of both sides cast with a foe next to them (heroes in the game's own battles do not when the computer plays them), and what was called into the fight does not keep a fallen side in it.
- **Points:** an ordinary Orc is 100. Every creature has its own number; a hero's comes from their harm a turn (against an
  ordinary and a well armoured foe), staying power, life, attack, armour and damage, plus their battle spells. A side: the sum, a
  bonus for a front line with others behind, and help (healing, blinding) only as far as there are
  fighters to use it. In a list a helper counts as in a company worth 1,500; in an army, as what the help is worth there.
  Chance = 1 / (1 + (theirs / ours) ^ steep), steep about 8 to 9: a 10% lead in points already wins about 7 fights in 10.
- **Where the numbers come from:** `tools/roa2_trials.js` plays random armies against each other, `tools/roa2_points.py` solves the
  points. 90,000 fights each (25 Dec, with the blows read from the program) with the original rules and with the Rabblings rules at Quicker fights on (preset `upgraded`; with it
  off the same points are used, and the measured chance makes up for it). On the tenth kept out of the solving the favourite was
  said to win / won: 55/57, 65/65, 75/77, 85/85, 94/93 (Rabblings 55/54, 65/64, 75/76, 85/86, 94/93).
- **What points cannot do:** one number says nothing of who is good against whom. Three heroes of one class against creatures of the
  same points win 25 to 70% of the time, by class and level; three Druids only 2 to 25%. So the screen **plays the very match-up
  shown** up to 300 times in the background and shows that chance; Easy, Even and Hard try their pick out and correct it.
- The chance is for the computer playing both sides, not for a person playing one.

## Rule presets (`roa2combat.js`, `roa2spells.js`)

- **Original** (the default): the game's own attack and parry rules as we read them.
- **Faster** (GHunt's option): attack +3 and parry -4 for everyone, and +2 to every spell cast. Failed-cast costs and magic resistance do not change. Pick it in the lab next to "Save rules as YAML"; the YAML records which preset was chosen.
- Measured over the game's 171 battles with the ready-made heroes and the starting kit, played by the computer 3 times each: the share of swings that wound goes from 37% to 58%, battles take 10.7 rounds instead of 15.5, spells work 52% of the time instead of 39%, and the party wins 28% instead of 26%. Both sides gain, so fights get shorter rather than easier.

## Shop prices

- The weapon shops' price field (+400% in two Lowangen shops, +250% in Tiefhusen) is read correctly as far as we can tell. The base prices in `ITEMS.DAT` match the Clue Book's weapon list (for example a knife 5 silver, a long bow 50, a halberd 75). Lowangen's general shops are also +100% to +200%, while the other towns run from -20% to +50%. Lowangen and Tiefhusen are the towns nearest the Orc war, so we take the high prices as the game's war prices. The second price field differs only in Lowangen's general shops (1500-2300) and is not worked out.

## Experience and levels (`roa2levels.js`)

- Hero record: level at 0x39, experience at 0x3a (u32).
- **Experience table:** the manual (p. 43) gives level 2 at 5,000, 3 at 15,000, 4 at 30,000, 5 at 50,000 and 6 at 75,000. That is 2,500 × level × (level − 1), which is The Dark Eye's table times 50. Every person who joins the party fits it, well past level 6: Korima is level 7 at 105,800, Vinsalter level 10 at exactly 225,000, and Ingramosch level 17 at 685,600.
- **Monster experience:** `MONSTER.DAT` byte 24 (Orc 8, Ogre 20, Tusk Tiger 50). Stand-in: times 50 (the table's own scale), shared between the heroes still standing after a won battle.
- **A new level** (manual p. 43): +1 to a positive attribute of the player's choice, negative attributes down 2 points in all, life up to +6 (we roll 1d6). Magic users share 8 points between life and astral. Skill increase attempts: 20 (Magicians 15), at most the skill table's tries per skill. Spell attempts: Magicians 40, Druids and Warlocks 25, Elves 20, at most 3 per spell. The increase roll is The Dark Eye's: 2d6 above the current value (3d6 from 10 up), to a maximum of 18. Combat skill raises go to whichever of attack or parry is lower.
- Stand-in: tries are spent on the hero's best skills and spells first. The game lets the player pick (Advanced Mode); that choice is not in the lab yet.

## Saving

- The lab saves the party (gear, money, life, experience, levels), the map, the place and the chosen rules in the browser's own storage. The game's own save files are not read yet.

## Story events in the program (`roa2events.js`, `events/*.js`)

The map files carry no event marks: each place's events are code in STAR.EXE's overlays. How we found and read them:

- **Overlays.** After the loaded part of the program comes `FBOV`, a u32 size, then a u32 file offset of the program's
  segment table and a u32 count. The table has 8-byte rows: u16 segment (in the loaded program), u16 size, u16 kind
  (1 = always loaded, 3 = overlay stub), u16. Code calls another part with a far call whose segment field is a byte offset
  into this table, not a segment. An overlay stub starts `CD 3F 00 00`, then u32 offset of its code (counted from 16 bytes
  after `FBOV`), u16 code size, u16 fixup size, u16 number of entry points; from byte 0x20 come 5-byte entries
  `CD 3F`, u16 offset in the code, 0.
- **Handler table.** 22 rows of 8 bytes (4 zero bytes, then a far pointer to a stub entry): the event handler of each
  place, dungeon levels first in the level table's order (Final 1-3, Nature, Phex temple, Blood Peaks 1-3, the mine below
  Finsterkoppen, Dwarven Pit 1-7 with 6A and 6B sharing one), then the towns. Found by looking for 22 such pointers in a
  row. Dwarven Pit level 1 (`BINGE2`) is overlay entry 10 of one overlay; its routines spill into the next overlay.
- **Handler.** Called with a message and the square: (u16 message, u8 row, u8 column). It builds `column << 8 | row`
  (after taking off the map's offset) and compares it with fixed squares. Messages: -2 the party walks onto a square;
  1 the automap asks for a label; 0x64 and up, the party uses an object on the square (the message follows the object's
  model; on BINGE2 0x66 braziers, 0x67 portal, 0x68 skeleton, 0x69 reliefs, 0x6A altar, 0x6B hammer and anvil,
  0x6C chests, 0x6D the shaft, 0x6E the corridor floor).
- **Texts** come from the level's text file through a table of far pointers (`line × 4`). Common helpers: show a text,
  yes/no box, menu of up to 4 lines, pass time, skill test (hero, skill, modifier), attribute test (hero, attribute,
  modifier; attributes in the hero record's order), damage, give/take/find an item, open a chest (CHEST.DAT row), open a
  loot pile (SPOIL.DAT list), move the party.
- **State.** Each event keeps one-byte flags in the program's data (bag searched, ring taken, torches lit, key stuck in the
  lock, ...); the scripts name them `pit ...`.

- **Map changes.** One routine writes a square of the live map: (row, column, model number, u16, frame+1 or -1). The
  number written is the level's model number (as in the model list), not the `.CYB` kind. Events use it to drop a floor
  into a pit, put down or lift a block of stone, show a found trap or a pulled lever. The scripts write these as
  `{cell, model}`; the lab keeps them with the saved game and rebuilds the level.
- **Shared Pit routines.** One overlay holds what all Dwarven Pit levels share, with its texts in `BINGE.LTX` (loaded by
  STAR.DAT file number): the rat holes (a menu: look, reach in, hold a torch; which hole is an argument) and the chimney
  shaft at B18 (up and down between levels; the top level's slab; the bottom level's rope). The shaft moves the party by
  changing the level number in the party record and putting it at C18.
- **Program data.** Some events read fixed data from the program's data segment, for example the Gnome's table of
  places (rows of u16 column, u16 row, u16 level) and the answer to his riddle. The scripts do not copy these: the answer
  is taken from the text that says it (`answerFrom`), and the places are written as squares.
- **BINGE3** (Dwarven Pit level 2) is overlay entry 7 of the overlay after BINGE2's, spilling into the next one. Steps:
  three crossbow traps (Perception to spot them, agility to dodge), a floor plate and a lever that arm and disarm two of
  them, a block that seals the party into a room where the air runs out (damage 10-20 to everyone at 5, 12 and 18 steps)
  unless they get the crank mechanism going with a crank and the chain or a rope, a lever that drops a hall into a pit
  with a fight (FIGHT.LST TRAP1) and a ramp to climb out, the Gnome Mumpitz in a chest with a running score of rudeness
  that decides where his spell sends the party, and a riddle for the rich silver key.

SPOIL.DAT is a run of lists: u16 length in bytes, then (u16 item, u16 count) pairs. 63 lists in the GOG copy.

The decoded events are written as data (`events/binge2.js`, `events/binge3.js`): the game's texts by file and line, the game's tests,
damage and items, and the squares in the clue book's names. Lines marked OUR READING are where a helper's meaning is a
guess (for example "10 of something" given after the ring and the vision, and how many coins the altar starts with).

**Later levels.** Each level's script names the handler it comes from in its head comment. Things found on the way:
- The handler's position argument is the square of the object used (or the square stepped on), `column<<8 | row`; the
  object messages (0x64 and up) follow the order of that level's object models.
- `s080:2c3` changes a square: (place, row, column, model, 0, frame); the scripts write `{cell, model}`.
  `s080:329`, `:359` and `:38c` start a fight with one, two or three monster groups (monster number, count; MONSTER.DAT
  numbers counted from 1); `s209:c14` starts a FIGHT.LST battle by row (TROLL_FIGHT is 170). The last battle passes 0x493,
  which is no FIGHT.LST row (not decoded; the lab uses a stand-in group).
- `s185:5fd(column, row)` puts the party on a square; the level number is the byte at +0x22 of the party record
  (FINAL1-3 = 1-3, NATURE 4, PHEXTEMP 5, BLUT1-3 6-8, BINGE1-7 9-16).
- `s323:1fc(party, skill, modifier)` is a test of the whole party (Stealth in the Blood Peaks).
- Level 14, "FINSTER (BINGE1)", shares FINSTER.MAD with the town; the lab keys scripts by the name in brackets.
- The final dungeon's shared routines sit in one overlay with the square, fight and teleporter helpers. The teleporters
  on FINAL3 (and PHEXTEMP) send the party at random to one of the other teleporters.
- Town handlers (one overlay entry per town) mostly set the party's "location" byte (+0x1e of the party record) to a
  place code when it steps on a gate or exit; the story events hang off particular house squares. Conversations are
  menus (`s303:37f`: prompt, up to three answers), and Hensger's fee in Tiefhusen is a running sum each answer moves.
- Program constants: the riddle answers of the Phex temple and the FINAL3 statue are texts in the data segment
  (`STAR.EXE#ds:xxxx`); the four numbers the FINAL3 combination lock accepts are immediate operands of four `cmp word
  [bp-6], n` instructions in a row (`STAR.EXE#lock:0..3`). Both are read from the player's copy, never stored.
- Clue-book square names past column Z use the characters after Z: `[`, `\`, `]`, `^`, `_` and the backtick.

## Road events (`events/roads.js`)

- The travel routine (overlay 332, entry 0) runs at each road point the party reaches. Its travel record holds the point
  just reached at +0xc0 and the next one at +0xc1 (`SECTION.DAT` point numbers). It loads a text file by the point's number
  (`POINT2.LTX` for points up to 32 except 17 and 18; `POINT1.LTX` for 17, 18 and points above 100 except 187;
  `POINT.LTX` otherwise) and then switches on the point number to that point's event routine.
- Points with an event: 7 and 9 (the Orc camp before Lowangen), 17 and 18 (Rorkvell, taken by the Orcs), 21-32 (the
  villages: an Elvish village, Hillhouse, New Lowangen, Reichsend, Nordhag, a village on the Svellt, a deserted town on the
  Svall, Svellmia, a temple of Tsa, Hilvalla, Norhus, Hiltorp), 41 and 100 (the mages after the Salamander Stone), 44,
  45, 97, 119, 132-134 (the edges of the Brinask swamp: enter it after an optional tithe; which edge of the NATURE map each point leads to is the reverse of the swamp's exit table, below), 48, 65, 114, 131, 142 (sights and dead ends), 66 and 187
  (Orc patrols that take the party prisoner), 83 (Artherion's warning arrows), 87 (his cabin), 103 (the castle ruins
  and the secret passage into Lowangen, which takes the `Lowangen key`), 106, 170, 171 (caves into the Orcs'
  stronghold), 183 (the cabin by the lake), 189 (the basilisk's dead forest), 196 and 197 (on the river boats; not
  played).
- So the village points come from the game itself; `roa2travel.js` names them (three names are matched by our guess).
- An event that leads off the road (into a cave, the stronghold's prison, or Lowangen) sets a code in the game's state
  (0xfa-0xfe) that the main loop acts on; which cave leads to which way into the stronghold is our reading.
- Villages: the inn is location code 0x81; the lab plays it as a night's rest at the standard price.

- The switch's handlers for points 39, 40, 104, 117, 128, 185 and 198 are empty functions, so every road point with an
  event is now in `events/roads.js`.
- River points 196 and 197 (stub 78 0xcff, 0xd97) run once in the game (byte DS:0xd27, set by the boat-travel loop in
  stub 92 after point 197): the holed boat (wait 2 hours), the second landing and the brigands (FIGHT.LST row 94,
  FRP197_1); then the party's route bytes are set to point 48 (0x30) and the boat journey ends there.

## Leaving levels, facing and turning
- The swamp's exit handler (stub 310, object 0x69) maps each edge square to a road point: (41,31) 44, (0,6) 45, (47,6) 97,
  (35,0) 119, (24,31) 132, (3,31) 133, (0,16) 134. Leaving clears the party's dungeon byte (+0x22) and writes the point
  into both route bytes (+0x37 from, +0x38 to), so the journey goes on from there. Declining turns the party round
  (facing +2). Script step `{road:n}`; the lab opens the travel map with that point as the start.
- The party's facing is byte +0x1c of the party record (0 north, 1 east, 2 south, 3 west). Steps `{turn:n}`,
  `{ifFacing:...}` and `{move:..., face:...}`.
- Phex temple (stub 89): the teleporter at (21,28) works only when not facing north and sends the party to (23,30);
  pilfering the offering bowl ends on (27,29); both through the shared FINAL helper at stub 80 0x47c (ids 0x15, 0x1d;
  random facing). Squares (31,29), (33,29), (35,26) turn the party round. The hatch object (model 0x78) at (30,3) leaves
  the dungeon: town 5 (Tiefhusen) square (20,28), facing south, and takes item 170.
- The meeting scene (stub 5 0x8bb): first menu option 0 or the final 'draw weapons' starts FIGHT.LST row 165 (ALTAR,
  via s209:c14) and sets the 'Hensger offended' byte the Tiefhusen handler reads; option 2 lowers 14 dword favour
  counters (DS 0xef7 + 4*god) by 20 and god 9's by 15 more. Script step `{favour:...}`.

- FINAL3's demon column (object at (1,30), stub 82 -> stub 80 0x680; byte DS:0xd12 once): gives items 327 (helmet) and
  328 (dragon claw); s149:e71(party, 30) picks the hero best at skill 30 (Animal Lore); with more than one hero,
  s149:11be picks the frightened one, then a four-way menu (s303:1c6) loops while DS:0xd13 is set: 1 damage 1..6;
  2 a chosen talker tests attribute 2 (Charisma) at +4, +6, +8...; from the third failure the talker takes 1..6 and,
  on a Violent Temper test (attribute 13) at 2 minus that modifier, hits back for 1..10; 3 a chosen caster with at
  least 5 astral points tests spell 15 (Meekness) and pays 6; 4 s136:0 drops the hero from the party.
  Script steps `{swap}`, `{cast}`, `{dismiss}`.

- Gashok (stub 265; entries 0x435 ambush, 0x578 ash, 0xa91 street, 0x5a5 burning). Every step first calls the ambush
  (byte DS:0xce5, once): s149:136f(party, class) tries classes 7, 12, 10, 11, 9, 8 in turn, then anyone; 15 damage.
  Market squares (10,11) (14,11) (15,12) (15,14) (14,16) (11,16) (10,14) (12,13): ash text once (DS:0xce6). The street
  meeting needs DS:0xcbb (set at Artherion's cabin after his story), night (game time outside 0x93a8..0x190c8) and 30
  in 100 per step; once (DS:0xe2a); sets DS:0xd7a. Its last menu falls through (answer 1 hears lines 37, 38, 39).
  The burning is called by the inn routine (stub 283) while the countdown DS:0xd59 (set to 3 by the house visits)
  reaches 1: s053:a3b(hero, skill 36 Ritual, +3) picks line 3 (DS:0xd78) or 4 (DS:0xd79). Scripts' `night` steps and
  `'*'` squares; pick `classes:`.
- Tiefhusen (stub 374 entry 5, 0x1226), from the inn routine when Hensger is offended (DS:0xced) in town 5: bailiffs
  (lines 62-65; DS:0xe71 prison; party to town 2 Gashok (14,11); 2..10 damage each) or, with byte DS:0xcb6 clear, Orcs
  (66, 67; 100 damage each until nobody stands). DS:0xcb6 is also a picture switch: the inn routine sets it from
  whether the party carries item 297 (the Order's document).

- Tavern scenes are conversation actions (stub 386, called with kind 1 and an action code): Tiefhusen's drunk (stub 374
  0xc1e; each round costs 1 heller via s317:16a; hearing him out sets DS:0xcea, which the meadow scene with Hensger
  needs) and Gashok's fanatics talk (stub 265 0x813, the third time action 0x62 comes up, counter DS:0xd51; sets
  DS:0xcba, 0xcda, 0xcb9). The lab offers them from the tavern panel (scripts' `tavern` steps).
- DS:0xe71 means the party was carried off and wakes in a room at the inn (the inn routine, stub 283, sleeps them).

## Binary conversations (`roa2talk.js` `parseBinaryTalk`, `roa2events.js` `runTalk`)

Lowangen's houses (LOW47-LOW68, LOW47CD), the streets of Lowangen (`L_STREET`), the swamp (`SWAMP`), the Blood Peaks
(`BLUT`) and the golem (`GOLEM2`) talk this way. Layout (little-endian):

- u16 partner count; then 12 bytes a partner: u32 (a pointer the game fills in at run time), u16 first string, u16 name
  string (counted from the file's first string; 0xffff none), u16 head picture, u16 (0 or 1, not worked out).
- For each partner: u16 state count, then 8-byte states: text (counted from the partner's first string; 0xff none),
  flags (0x80 = the program acts on this state), three answer texts (0 none), three next states (0xff ends).
- u16 text length, u16 string count, then the NUL-separated latin1 strings.

The program (stub 176) shows the state's text, with its answers as a menu, then, when the flag is set or the whole first
word is 0xffff, calls stub 177 with a block: +0 partner, +2 state, +4 next state (0xffff = take the state's own),
+6 the file's STAR.DAT number, +0x18 the string table, +0x1c the speaker line. Stub 177 is one long test of file,
partner and state; its helpers are in stub 7. With answers, the chosen answer's state is next; without, the first.
Which partner a house talks with is the house routine's choice (stub 20): `s176:0(buffer, file, partner, 0)`.

The scripts carry these actions as `talks[file][partner][state] = steps` (with `{next:n}` choosing the state).
Decoded for Lowangen: the Council's donations (weapons by value: under 2000 -> thanks, 2000+ -> honorary citizenship,
10000+ with the Magistrate's document -> 250 ducats; food by ration packages: 50 and 200), Master Eolan's partners 0-5
(DS:0xcf2 quest state 0 gate, 1 Jandora's address, 2 hostages taken, 3 done; two heroes stay as hostages, the party
goes through the tunnel (stub 295 0x479) to road point 103 (party +0x37/+0x38); back with Agdan (NPC 5) partner 4, a
bit of his record partner 3, without him partner 2), Jandora's price (stub 7 0xf9a: 300/400/500 ducats by the purse,
200 less for Dragan's favour, +100 when you cannot pay; DS:0xd38), the Vinsalter (translations of items 331/332 for a
ducat; with Dragan's errand a Charisma test at +4, then NPC 8 joins: s311:8a3(n) = NPC n joins), Ailian (FIGHT.LST 163,
164 then SPOIL 55, DS:0xcfa / 0xcd7), Vindaria (FIGHT.LST 151/152, then SPOIL 0 or 1), the guard house (stub 7 0xb1d:
each hero loses the first pack item, the rest unless d100 <= 50/30/0), the gates (FIGHT.LST 149 north, 150 south),
Deringorn (item 330, 1..4 damage each), traders (stub 7 0x1015 fills a shop table at DS:0xc1fa; the house routine
opens the trade screen, stub 130). s023:acb(kind, say) is the town guard chasing the party (GLOBLTXT 413-415).

Text talks call their story actions in stub 386 (kind 1, action, row): for Dragan (`LOW62`) action 1 gives the next of
his three errands (stub 387 0x97b; DS:0xd01 counts them; DS:0xcf8 Vinsalter, 0xcf4 brooch, 0xcf3 package), 2-5 give one
tip each (inn, food, Black Jandora DS:0xcfd, weapons DS:0xd00), condition 1 is "an errand was turned in" (DS:0xd02).
The page ties these to script flags (`talkActions`, `talkConditions`).

Item use is in stub 34: heather (item 334) on a caught swamp rantz (326) turns it into Agdan Dragenfeld (USE.LTX 99,
100; DS:0xe21; 350 adventure points). Scripts' `uses` (item name -> steps); the lab's "Use item" button.

Lowangen's doors: the town handler (stub 298) compares the square (column << 8 | row) against a table of 73 squares and
sets the location to 0x80 + the place number; places 46-69 are houses, house n being place n+41 (stub 20 entry n-3).
Scripts' `doors` (`'column,row': place`); the lab links these doors first.

## Battle numbers from the program (`roa2combat.js` DEFAULT_RULES, `roa2battle.js`)
Read from STAR.EXE with our own disassembly (Borland overlays: a far call's segment is the overlay row x 8, its offset
0x20 + 5 x the entry). Hero record offsets are the in-memory record (the CHARS file's layout plus the battle fields).
- **Attack mode:** byte 0x4fa (0 normal, 1 aggressive, 2 careful; the Check Values menu lists Normally, Aggressively,
  Carefully). When the hero attacks it becomes byte 0x8b: +2 aggressive, 0 normal, -2 careful.
- **Attack and parry values:** AT = attack[weapon kind] + weapon AT change (0x88) + 0x8b - BE/2 (rounded down);
  PA = parry[weapon kind] + weapon PA change (0x89) - 0x8b - BE/2 (rounded up). Never below 0. BE is byte 0x44.
- **Guard:** action 3. A guarding fighter's parry is +3 (also +3 for a fighter about to act this way in the spell code).
  The fighter's movement points go to 0.
- **Actions:** 1 move, 2 attack, 3 guard, 4 cast, 5/6/8 the item submenu (use, change weapon, drop), 7, 0xa quit
  and reload, 0xb repeat, 0xc nothing / done. Attacking takes 3 points off byte 0x45 (movement points).
- **Movement points** (each round): 8; strength = attribute 6 value + change (bytes 0x59, 0x5a); carried weight (word
  0x4ed, ounces) at 50 x strength or more -1, at 75 x -2 more, at 100 x -2 more; a hero under the haste effect (0xb2)
  +4; at 110 x strength or more just 1; carrying item 340 costs one more (above 1). Never more than 12.
- **Turn order:** no initiative roll. A coin toss (random 0 or 1) decides which side starts unless the fight sets it
  (fight field 0x1ea: 2 heroes first, 1 monsters first). The sides then take turns; the side whose turn it is takes 1
  turn if it has no more fighters left to act than the other side, otherwise (its count / the other's count) turns
  (whole numbers), all of them when the other side has none left. Heroes take turns in party order (the first who
  still has an action, byte 0x95: 1 a round, 2 under haste), monsters in list order.
- **Potions** (item use switch): healing potion (145) 10 LP; strong healing (146) 1d20+10; super healing (296) 40;
  magic potion (154) 10 AE, strong magic potion (155) 30 AE, these two only for classes 7 and up. Never above the
  maximum. The dice helper is dice(count, sides, bonus).

### A blow, from the program (25 Dec 2026)
Overlays 229 (hero at hero), 230 (hero at monster), 231 (monster at monster), 232 (monster at hero). `rules.blow: "program"`.
- **Attack:** a hero adds 4. A target struck at already this round is hit at +2 more and **cannot parry** (a flag cleared each
  round). Darkness: -4 on both. Guard: parry +3.
- d20 at or under the attack value hits. A 20 is a **fumble** when a second d20 is over attack - 9; if not, it counts like any
  other roll, so it still hits at 20 or more.
- **Parry:** d20 at or under the parry value. A 20 is a fumble, and lets the blow through, when a second d20 is over parry - 7;
  if not, it counts like any other roll.
- **A fumble** rolls 2 to 12, each as likely: 2 the weapon breaks (only a hero attacking), 3 to 8 the other one gets a blow
  (d20 at or under their value), 9 to 11 hurt oneself for d6, 12 nothing more.
- **Critical hit** (only a hero at a monster): the roll is under 2 + half the round (the first round counts as 0). It goes
  through all armour and adds d10.
- **Wear:** when the parry roll equals the attack roll, both heroes' weapons wear. With a breakage above 3, d12 + breakage over
  15 breaks it; otherwise the breakage goes up by 1 (20 at most; -99 never breaks). A broken weapon is bare hands: d6.
- **Magical creatures** (MONSTER.DAT byte 33) take nothing from weapons that are not magical (ITEMS.DAT byte 12).
- **Computer combat window:** attack +2, and every wound counts twice.
- Hero item slot, byte +4: 1 broken, 8 made magical, 0x80 recognised; +6 is the wear.

### A shot, from the program
- A hero's value is (wisdom + agility + strength) / 4 + the skill, less the last byte of the weapon's range row, less 2 a
  distance band, plus 2 a step of the target's size. d20: 1 hits, 20 misses. Bands end at 2, 4, 6, 9, 15 and 20 squares.
- A monster shoots with its attack value; the hero may then duck: d20 at or under (courage + agility + intuition) / 4.

### Poisons, from the program (25 Dec 2026, `roa2poison.js`)
Nine, five bytes each from 0xe8 + 5k in the hero record: state (0xff runs, 1 easing off), a counter, strength lost, agility lost,
flags (1 its effect is on, 2 a healer knows which it is). One step is **five minutes** (overlay 166).
| | Poison | What it does | Level |
|---|---|---|---|
| 1 | shurin bulb | d6 life a step; after 6 steps also 1 strength and 1 agility a step, death at 0 | 6 |
| 2 | arax | from step 2: strength and agility -2; over after 120 | 5 |
| 3 | fear poison | courage -2, all seven negative attributes +2; over after 7 | 4 |
| 4 | sleeping poison | asleep for 20 steps | 5 |
| 5 | golden glue | 2d6 - 3 every 12 steps; over at a step above 2d6 | 5 |
| 6 | toadstool | d6 + 2 every 12 steps, 48 steps | 4 |
| 7 | lotus | 2d6 a step, 24 steps | 10 |
| 8 | kukris | 50d6 a step, 3 steps | 12 |
| 9 | bane dust | magic users only: d6 + 2 astral points a step, over at a step above 3d6 | 15 |

What shurin took comes back one point at the cure and then only every 128 steps: the program asks for "not n, divided by 12".
**Cures:** Treat Poison (overlay 104) is tested once to know the poison and once at level - 5 to draw it, once in four hours. The
spell (128) costs the levels of all poisons and has no test. A healer (245) asks 20 silver a level and succeeds at d100 up to
120 - 5 x the healer's number - 5 x level; a failure costs half. The antidote helps against 1 to 4. **No monster poisons anybody**; the
"poisoned needle" of a chest only wounds. Poison comes from one kind of chest trap (9), the thorn tree of FINAL.LTX (2) and drinking it.

### Light, from the program
A torch burns 10 and a lantern 100 quarters of an hour (the resident clock); a burnt torch is gone, a lantern goes dark. **Nothing in
the program asks whether a light burns** except one cave web: the original's dungeons are no darker without one.

### Using things (`roa2use.js`)
ITEMS.DAT type bits: 4 can be used, 8 food, 32 taken by mouth (herbs with byte 4 = 0). Overlay 83 sends the rest to the routine
in byte 5. Built: food, herbs, potions, elixirs, poisons, torch, lantern, oil, tinderbox. Not built: recipes, books and
documents, keys on a ring, instruments, whetstone, heather, fire powder. Ours: what a sound night's sleep is worth, and the lines for the
attribute elixirs, which have none.

### Chests (overlay 158, `openChest`)
Force it (strength), pick the lock (needs lockpicks) or cast Foramen (6 astral points, 3 for a failure), against three numbers from a
table by the chest's strength (`CHEST_KINDS`, DS:0x3e12). Traps, byte 7: 0 strain 2d6, 1 gas 2d6 (each time), 2 needle 3d6,
3 Ignifaxius 5d6 (twice), 4 bane dust; the others go off once. Kinds 11 and 13 have their own key. Money is in silver.
Keys: the Blood Peaks' second level has two guards' posts (stub 324, 0x303 and 0x635) whose Orcs lose the pliers key (302) and
the golden spectacled key (222); the box of its third level gives the copper disk (120; stub 141, 0x14ad). The iron key (306) and
the skeleton key (266) are in the program's list of keys (DS:0x3078, for the key ring) but we found nothing that gives them, so
chests 26 and 31, which only they open, can also be forced, picked or opened by Foramen like a kind 11 chest (ours).

## The play screen (`roa2screen.js`, `roa2classic.js`)
Measured from the original in DOSBox (CD version, 23 Dec 2026) and read from STAR.EXE.
- **Icons:** every screen hands its icon numbers (ICONS.NVF) to one routine (overlay row 261, entry 12): towns and
  dungeons 12, 15 or 45 (join: possible or not), 29 or 68 (next party: possible or not), 39, 11, 65 or 47 (camp: allowed
  or not), 40; temple 21 0 1 40 64 2 7 6 8; tavern 21 13 25 57 58 8; inn 21 13 19 8, with a room 21 13 19 25 11 17 8;
  shop 21 22 24 25 8; buying 23 26 27 8; selling 23 28 8; healer 21 30 31 32 (59) 8; smith 21 18 8; depot 21 48 49 8;
  town camp 9 25 11 17 8.
- **View:** x 15-222, y 2-136 (208 x 135, the size of the place pictures). Camera: 168 pixels of focal length, the
  horizon 4 pixels under the middle, eyes 49 units over the ground. The sky is one flat picture, the same in all four
  directions. Things get lighter with distance and nothing is drawn past about five squares; at night they go dark
  within three.
- **Models:** a model's own x axis runs west. A building's door is on its north side, turned by its square's quarter turns.
- **Walking:** a square or a quarter turn at a time ("Walk Stepwise" is on by default); walking into a door goes in, and
  the party comes out with its back to the door. A house shows GETOFF_n.BOB and a line of GETOFF.LTX.
- **Scroll boxes (POPUP.NVF):** columns of 32 pixels; 28 pixels high plus 8 a row; the right edge 16 pixels right of the
  pointer, the middle at its height, kept on the screen. Portraits 64 x 64 at (16,16). Number boxes add 40.
- **Conversation:** TALKMASK.AIF, the head HEADS.NVF[PIC - 1] at (10,10), name at (45,8), topics from (224,3).
- **AIF kind 2:** byte runs from byte 30 (as `unrun`), the palette in the last 768 bytes. **NVF** kinds 0, 2 and 5: see `readNVF`.
- **Clock:** START.GAM's TIME block, 5400 ticks an hour: the game starts at 08:05.
- **Shop prices:** the shop's change is worked on the price in its own coin and rounded up; selling brings half of that,
  to the nearest silver.
- **Portraits of the opening:** DIALOG.NVF 2 (Elsurion) and 3 (Alatzer). **Temple emblems:** TSYMBOLS.NVF[god - 1] at (83,0).

## The automap (`roa2story.js`)
AMAPBACK.AIF is the parchment. Each level's row in the level table names its tile file at +10 (u16, a STAR.DAT number);
the tile's number is the low byte of the square. The party stands at (160,128) and the map moves under it. Squares are
shown once the party has stood on or beside them.
**A click on a square** (overlay 145; TJOLMAR.LTX 37 to 40) takes the party there when a way over known squares leads to it. Only
in towns; below ground the game says to use the teleport spell, and Transversalis opens the same map for one jump, to any square
one can stand on. The program has a list of square numbers for each place (pointers at DS:0x3c1f for the dungeons, 0x3a66 for
towns); ours asks the map itself whether the square is free.
The program puts the party there at once, so nothing on the way happens; that a click takes no time is ours. A flag 0x40 on a square forbids the jump; we have not found
what sets it. (Shared automap planned: this drawing becomes Star Trail's adapter.)

## Hunger and thirst (`roa2needs.js`)
Read from stubs 98, 99, 135 and 153. Hero record 0x91 hunger, 0x92 thirst, 0 to 100. Each hour awake +2 and +4, asleep a
third of that (whole numbers: 0 and 1). Over 90 the hero eats or drinks unasked, from anybody's pack. At 100, a life point
an hour, awake only. A camp feeds those over 60 and gives drink to those over 70. An inn's or tavern's meal takes 90 off
both. ITEMS.DAT kind 8: byte 4 is 1 for food, 0 for drink; byte 5 how much. A water skin (30) holds two drinks. The bread
bag (184) and the magic skin (185) keep their need at 0.

## How the story ends (`roa2story.js`, `events/final*.js`)
Two items are named Salamander Stone: 279 is the real one, 252 the imitation. Arriving on FINAL3 with the real one, a
stranger takes it. Winning battle 0x493 brings it back, Ingramosch (NPC 2) joins, and the passages open. Leaving FINAL1
for Tjolmar then plays OUTRO01 to OUTRO09.FLI with OUTRO.LTX 0 to 8, line 10 last, and line 9 first when the party is
split. The story is lost when the whole party is dead, when Ingramosch is dead, or twelve midnights after the theft in
Lowangen (SEQUENCE.LTX 45 to 48).

## Not read yet

`.NVF` (picture sets), `.LTX` (text; the town and dungeon texts and events),
`CYBER.DAT` and `VISIBLE.TAB` (the game's own view tables), `GBSPELL.DAT` and `SPELLS.LTX` (spell lists and messages), sounds and music, the overland travel map.

### Gavron and the streets of Lowangen (stub 297, L_STREET.TLK)

Gavron's theft is armed inside house 7 (stub 20 entry 4) when DS:0xec0 is set, the party carries item 0x117 (the Salamander
Stone) and DS:0xd5d is clear; it sets DS:0xe3b. Stub 297 entry 4 then fires from the town handler on the gate squares
(6,5) (5,6) (5,5) (6,6) (7,6) (6,7) (9..12,42) with arg 0 and (28,4) (29,5) (30,4) with arg 1: it takes items 0x117 and
0xfc and sets DS:0xded, 0xe1a, 0xd5d, 0xd5e. Its own words sit in an s372 resource this loader does not read, so the
script says it in TAVERN/GLOBLTXT terms instead (OUR READING).

The sighting is stub 361 at 0x820 (texts TAVERN.LTX 144-147): town 4, DS:0xd5d set, evening, DS:0xe84 == 0; "After him!"
sets DS:0xe84 = 1, shrugging sets 0xfe. The chase is stub 297 entry 0 (0xf25), run by s107 0x433 after every step while
DS:0xe84 > 0, dispatching on 0xe84-1 through the table at 0x14f6 = [0xf54, 0x11bf, 0x11bf, 0x11bf, 0xf54, 0x11bf, 0x13cc,
0x14a9]. State 1 moves the party to (8,25) and asks L89; states 2,3,4,6 move to (11,20) (8,16) (12,12) (17,9) and test
skill 22 Streetwise at +5 on the rear hero (pass L108; fail drops one or two heroes through s136:0, or ends the chase at
L93 when two or fewer are left); state 5 moves to (13,6) and asks L94 (L90 catch up / L91 follow on); state 7 moves to
(23,13) and tests skill 13 Stealth at +2 for everyone; state 8 moves to (26,11), sets DS:0xcfa = 3 (Ailian's third state)
and says L95. Catching him runs L92, L96, L99/L107, L100/L101, L102-L106 and sets DS:0xcfc, the Vindaria lead.

The street encounters are stub 297 entries 1-3, tried in the evening while word 0x2093 is set (the handler clears it).
Entry 1 counts ration packages (item 0x2d): 5 or more a hero always, 4 three times in four, 3 a half, 2 a quarter; it
rolls DS:0xd4c = rnd(15)+5 thieves and opens L_STREET partner 0. Entry 2 counts pack weapons (item table +0x2 bit 1):
25 always, 20 three in four, 15 a half, 10 a quarter; it rolls DS:0xd4b = rnd(5)+3 guards (the %d in the text) and opens
partner 1. Entry 3 takes every ration package. The s177 hooks: partner 0 state 3 = FIGHT.LST 157 HOLDUP, state 4 = the
food is handed over; partner 1 state 3 branches on rnd(0xd4b) (<= 2 state 4, <= 4 state 5, else 6), states 4 and 5 run
the guard chase s023:acb(1|2,0), states 6 and 7 confiscate weapons, state 8 is FIGHT.LST 158 PATROL and state 9 runs
acb(3,0). s023:acb's first argument picks the escape roll: 0 a d10 (2 or less gets away), 1 away, 2 caught, 3 away with
the town named; its texts are GLOBLTXT.LTX 413-415.

### Finster's doors (stub 13 entry 0)

Four squares are real places: (18,8) -> place 2, (21,21) -> 3, (18,29) -> 7, (30,12) -> 10 (passed as 0x80+place, as in
Lowangen). While the Dwarves are angry (DS:0xd71, set with DS:0xd5a at s013:8dd after FINSTER.LTX 16) only (30,12) still
opens; the others, and every other door in the town, give FINSTER.LTX 0 ("no answer to your knocking") and a second try
costs three hours, after which the door opens only when (party+0x26 + party+0x2a) % 4 is zero. DS:0x20a2 is the CD
version's flag (the same one that picks LOW47CD over LOW47); on the CD a place numbered 14 opens there instead.

### The last three binary talks (SWAMP, BLUT, GOLEM2)

`SWAMP.TLK` has two partners. Partner 0 is the Lizard Men of Ansvell (the village at P23 in the swamp, square (15,16)):
the handler shows NATURE.LTX 7 and opens the talk the first time (DS:0xd35); the talk ends for good once the party has
sworn to leave them in peace (DS:0xd54, state 2) or insulted them (DS:0xd53, state 4). They ask for the egg-eating
monster in the middle of the swamp to be killed; that fight is one monster (MONSTER.DAT 114) at (28,16)/(28,17), armed
only after the village talk and once (DS:0xe8d), and winning sets DS:0xd55, which sends state 0 to state 8 - their
thanks, where the program plays a resource we do not read and half an hour passes (OUR READING: the text alone).
Partner 1 is the crone in the cabin at B12 (square (1,27), model N_WITCH): she only talks while Master Eolan's errand
is running (DS:0xcf2 == 2), asks for the sorcerer's crystal ball (item 337, DS:0xd56 at state 6) and, brought it, turns
on the party at state 9 (FIGHT.LST 169 HEXE_FIGHT); beating her sets DS:0xd56 = 0xff and the cabin stays shut.
The sorcerer's tower at (41,7) only opens once she has asked (DS:0xd56): the program builds its own group there
(not a FIGHT.LST row, so the lab uses a stand-in) and a win sets DS:0xe87, after which NATURE.LTX 20 says it is burnt
down. The rantzes on the way to Agdan are FIGHT.LST 155 SUMPF12 with word 0x2069 = 3 at (29,8)/(30,8).

`BLUT.TLK` has a partner each for the two prisoners in the Blood Peaks' second level (stub 114): the Orc Thurazz of the
Brodi clan in the cells at (1,13)/(1,14) (DS:0xe8a) and the knight Praiodan vom Tann at (1,19)/(1,20) (DS:0xe8b).
State 3 of each has them join the party (s311:8a3 with NPC 1 and NPC 3).

`GOLEM2.TLK` has one partner, the Golem of Ingerimm's forge (stub 2, the BINGE7 handler). States 1 and 5 ask each hero
in turn for an item; only item 316, the stone medallion, counts (the program compares it and keeps it, s321:b44), and
then DS:0xe33 lets the forge scene (BINGE7.LTX 62-64, 67-68) run. Anything else sends the talk to state 4, where he
asks again, and state 6 turns the party away.

### Traders in houses (stub 7 0x1015)

A talk's trader action builds a shop of the program's own: `s007:1015(party, k)` writes the same fields SHOP.DAT holds -
price change, the change on what he pays, what he deals in (1 weapons, 3 general) and how big his stock is. The three
of them are k=1: +200%/+900%, general, size 5; k=2: +300%/+1400%, general, size 8; k=3: +150%/0%, weapons, size 7.
Raisha Rotenegger (house 25, LOW66) opens her door to Dragan's name (state 13, trader 2) or a mistaken one (state 12,
trader 1), and house 26 (LOW67) deals in weapons at state 0. The scripts carry those numbers in `{trader:{...}}` and
the page lays the wares out the way it does a shop's.

### Market traders' talks

`MARKETWM/WF` (armorer), `MARKETGM/GF` (merchant) and `MARKETHM/HF` (herbalist) are text talks for shopkeepers who have
no talk of their own, one pair for each kind of ware; the role line names the race and sex (Dwarf, Human, Elf).
OUR READING: the shop's last byte picks between the two, and the page offers that talk in a shop with no talk of its own.

### The road people's talks

Each road point that has someone to talk to carries a text talk named after it: `FRP21B.TLK` is the Elf woman of the
Elvish village (Fiana Moonlight), `FRP87.TLK` is Artherion, `FRP183B.TLK` the hermit, and `FRP22B`..`FRP32D` the people
of the other villages; `FST000`..`FST204` are the people met on the road (a basilisk slayer, a tinker, a ferryman, two
barons, a shepherd, a huntress). Only the Elvish village's own text (POINT2.LTX 17) offers a talk as a choice, so that
one is wired; which point or section shows each of the others is in the travel code and is not worked out yet.

### Illnesses (stub 52)

A hero's record keeps seven illnesses in five bytes each from 0xc0, counted from 1 (block 0 is unused). The first byte
is 0 while the hero is well, 0xff once an illness has been caught and 1 while it runs; the next bytes count its days
and how far it has gone. Their names are GLOBLTXT.LTX 44-50 (Tetanus, Numbskull, Blue Cough, Paralysis, Battlefield
Fever, Frostbite, Rabies) and the signs of them CMASK.LTX 11-17, in the same order; a healer's words are HEALER.LTX 2
and 13 and Peraine's cure MIRACLE.LTX 28.

`s052:71d(hero, illness, chance)` rolls a d100 and, if it comes out at or under the chance and the hero does not have
that illness already, catches it. The places that call it: the cistern in the bottom level of the Dwarven Pit (stub 2 -
the second illness at 10% for a soaking while lifting the grate, 20% for diving into the hole, 10% for slipping in while
putting the grate back), the chest of rusty tools in the Dwarven Pit's second level (stub 40, the first illness at 10%),
and the frozen fountain of the final dungeon (stub 83, the sixth at 20%). The scripts carry these as `{sicken:k,
chance:n}`.

The road routine (stub 90) rolls them too: it reads the weather (s382:94) and the season (s375:231) and then, for each
hero standing, looks at what covers their head (worn place 0) and their feet (place 14) - bare-headed in the worst
weather is 6% of the second illness, a hat alone 3%, hat and hood 1%, and bare feet in the cold 3% of the sixth after a
d96 of 9 or more. The lab has no weather yet, so it does not roll those.

OUR READING of what an illness does: the lab keeps the fact of it, shows it on the hero's sheet, and an ill hero loses
a life point in the night instead of getting any back, at an inn or in camp, until a healer cures it (twenty life
points' worth) - the program's own course of the illness, through those five bytes, is not worked out.

### Jail and the Poltergeist

`s023:7f4(days)` throws the party in jail: it shows the cell picture, walks the party to column 28, row 13 of the town
map, writes the days into every hero's record at 0xb1, and takes about one pack item in five from each of them - items
whose table row has bit 6 of the type set are left alone. Then it sits in a loop that passes twelve hours at a time
until a hero's days have run out. The scripts carry it as `{jail:{days:n, to:'square'}}`.

The Poltergeist of the Phex temple (stub 89): opening the chest with Phex' helmet at [19 sets DS:0xea0 = 1, starts a
counter at DS:0x1017 and puts model 20 (PH_GHOST) on the square in front of the party; while he stands there a spell
thrown at him only makes him worse (PHEXTEMP.LTX 69, DS:0xea0 = 3 then 2). After 2000 of the program's own ticks he
takes Phex' helmet (item 350) and shield (item 351) back and vanishes, the square is cleared again, and which of
PHEXTEMP.LTX 62-66 he says depends on who was carrying them. OUR READING: the lab counts steps instead of ticks and
says PHEXTEMP.LTX 66 whoever carries them.

The last battle and the sorcerer's tower are started as battles 0x493 and 0x495, which are not FIGHT.LST rows (the list
has 171): the program keeps a battlefield of its own for them (0xf1 against the usual 0xb3) and builds the groups in
code. Those two still use a stand-in group.

### The weather (stub 382) and the season (stub 375)

`s375:231(clock)` reads the month out of the clock and looks it up in three month lists: 7, 8 and 9 give season 0,
10, 11 and 12 season 1, 1, 2 and 3 season 2 and anything else season 3. `s382:a2(state)` walks the weather: the state
keeps a place on a wheel of ten; every day the program adds a d5 less three to it, one less in season 2 and one more
in season 0, wraps it into 0 to 9 and reads the weather off the table at the stub's 0x1ba, which is
[2, 3, 4, 3, 2, 2, 0, 1, 0, 2] - 0 is the finest weather and 4 the foulest. `s382:94(state)` hands the weather back.
roa2camp keeps the same wheel (nextWeather, seasonOf, WEATHER_WHEEL) and the page walks it one place a day on a
journey, so the illnesses the road routine rolls (see above) can be rolled too.

### The battles the program builds itself

Battle 0x493, the last battle, is built by stub 223: it lays its own field out of three coordinate tables at DS:0x5a20,
0x5a4e and 0x5a62 (pairs of column and row, ended by 0xff, marked 0xcc, 0xcd and 0xfd), sets a dozen single squares to
the pictures 0x90 to 0x9b, places the party from the seven four-byte rows at DS:0x5b2e, has Ingramos (the second of the
people who can join, s311:8a3) join, and then makes four creatures: MONSTER.DAT row 99, the Combat Magician, three of
them by column 3 row 16 and the fourth at column 12 row 12, each with the program's own sprite 0x9f. Winning it sets
DS:0xbdf0 and the game is over.

Battle 0x495, the sorcerer in his tower in the swamp, is built the same way by stub 14, with one creature of the same
row 99 and the sprite 0x42.

The data segment of the program sits at file offset 0x265e0 in this copy (found by the string "MOOSE" at DS:0x31fa);
every DS address above is read from there.

### Praying for a miracle (stub 22)

Each god has two bytes of his own: a factor at DS:0x2a5c and how many miracles he may send at DS:0x2a6b, in the order
the gods are named in GLOBLTXT.LTX 5-18. Factors: 2, 15, 10, 20, 5, 10, 1, 15, 3, 15, 5, 10, 0; counts: 9, 9, 10, 17,
6, 10, 10, 18, 10, 19, 8, 15, 0 (Praios, Rondra, Efferd, Travia, Boron, Hesinde, Firun, Tsa, Phex, Peraine, Ingerimm,
Rahja, the Nameless, who sends nothing). A prayer costs ten of the god's favour; the chance of being heard is the
factor times the favour divided by a hundred, plus the count, against a d100. Heard, the program rolls a number under
the count and reads the miracle off the god's bands (the jump table at the stub's 0xc4b), which is why the small
miracles come up far more often than the great ones:

| god | bands (number rolled -> MIRACLE.LTX line) |
| --- | --- |
| Praios | 0-5 -> 1, 6-7 -> 2, 8 -> 3 |
| Rondra | 0-5 -> 4, 6-7 -> 5, 8 -> 6 |
| Efferd | 0-5 -> 7, 6-8 -> 8, 9 -> 9 |
| Travia | 0-10 -> 10, 11-15 -> 11, 16 -> 12 |
| Boron | 0-3 -> 13, 4 -> 14, 5 -> 15 |
| Hesinde | 0-3 -> 16, 4-6 -> 17, 7 -> 18 |
| Firun | 0-6 -> 19, 7 -> 20 |
| Tsa | 0-10 -> 21, 11-15 -> 22, 16-18 -> 23 |
| Phex | 0-5 -> 24, 6-8 -> 25, 9 -> 26 |
| Peraine | 0-16 -> 27, 17-18 -> 28 |
| Ingerimm | 0-5 -> 29, 6 -> 30, 7 -> 31 |
| Rahja | 0-8 -> 32, 9-13 -> 33, 14 -> 34 |

MIRACLE.LTX 0 is the prayer that was not answered. roa2towns.pray does all of this; the page prays in a temple, takes
the god from the temple's name and keeps the favour with the game. OUR READING: the lab acts on the miracles it can
(Tsa healing the party, Peraine curing an illness, the life points Travia, Tsa and Peraine give, and being brought back
among the living) and says the rest.

### Where the course of an illness lives (stub 56)

Stub 56 is the routine that carries each hero's illnesses on. It loads POISON.LTX (entry 0x32) and walks the seven
blocks: an illness that has been caught (its first byte 0xff) counts up in the second byte, and once that passes 13 it
breaks out - the byte becomes 1 and the hero is told (the resource's twelfth line). While it runs the hero loses 2d6 of
life (s053:1c9) and, when they are still on their feet, a point of the sixth attribute (s137:fb) as the third byte
counts on. The lab does not run this course yet: it keeps the illness, costs the hero a life point a night, and lets a
healer or Peraine cure it.
