# Thunderscape file formats (our own notes)

Worked out by us from the game's files and from reading how its program loads them. No code was copied from anyone. Nothing from the game is in this repository: players load their own copy, and it never leaves their device.

## The CD image (GOG `game.gog`)
A raw CD image: 2352-byte sectors, MODE2, data at +24, ISO 9660. The game is under `THUNDER/`: `THUNDER.DAT`, `THUNDER.GLB` and 22 `*.MAP` files. `thunder.js` (`openImage`) reads only the parts it needs, straight from the file.

## THUNDER.DAT
`u16 count, u32 directory`. Each entry: `u32 offset, u32 size, u32 name offset` (from the directory start). Marker entries group the pictures: palettes, flats, walls, monsters, objects, sprites, text, slugs.
- Palette: 768 bytes, 6-bit colour. `genpal` is the main one.
- Flat (floor/ceiling): 64x64 raw bytes.
- Wall: `u16 height/4`, 64 `u16` column offsets, columns of `4*h` bytes from byte 130.
- Sprite: `u16 centre, u16 width`, column offsets (an offset of 0 is an empty column; a column's data ends where the next column with data begins); each column is runs of `(top, bottom, pixels)` with rows counted from the bottom, and each run's pixels go from its top row down. Colour 0 is see-through. The game draws objects, items, people and creatures at half size: a picture pixel is half a height unit (Theros at the dock is 95 screen pixels tall from 1.8 squares away).
- `slugN`: lines spoken by characters (script event 78).

## Sound (installed game folder) and voices (CD)
- `SOUND/<n>.MEL`: a 24-byte header of six numbers, then 8-bit unsigned sound. The numbers: 0; the rate, or -1 for a random rate between the third (high) and fourth (low) numbers so a repeated sound varies; the two rates; 1 to play once or -1 to loop until stopped; a volume change. Numbers: 1-4, 1001-1135 (effects the maps use), 2000-2032, 10001-30040 (creatures). `.BNK` and `.RPT` are the game's bank lists.
- `VOICE/<n>.RAW` on the CD: 8-bit unsigned spoken lines, 22050 a second, numbered like the `slugN` lines they go with.
- Doors play 1000 + their sound number, 1117 when they have none.

## MAP files
Tagged chunks: 4-byte name, `u16 version`, `u32 size`. In order: MAP, MAPC, MAPF, MAPN, MAPW, MAP1, MAP2, CUBE, OBJ, OTXT, DOOR, DTXT, ITEM, ITXT, MON, TTXT, TRIG.
- Maps are 64x64 squares. Heights are in wall pixels; a square is 64.
- MAPF/MAPC/MAP1/MAP2: floor, ceiling, slab underside, slab top. Picture and height per square; a square's height is its north-west corner, so floors slope. Ceiling 4000 is open sky.
- MAPN/MAPW: walls on each square's north and west edge: front and back picture, bottom, height, picture offset.
- CUBE: 56-byte blocks (lifts, steps, levers, plaques). `u16 id` (pieces that move together share it), `u16 x, y` (64 per square), `i16 z` (bottom), `u8 width` at 8, `u8 depth` at 10, `u16 bottom flat, top flat` at 12, four side walls (north, east, south, west) at 16, height = `u16 at 26 - u16 at 24` (0 = the side picture's height), `u8 flags` at 28.
- OBJ, DOOR, ITEM, MON: things with x, y, z (64 per square) and a picture.
- DOOR records: x, y is the corner of the door's square; the front picture by name (`wallN`) at +0x1b, front and back as picture numbers at +0x25 and +0x27 (lump numbers; the walls start at 207), a flags byte at +0x29.
- Doors in the game (from its door loop): state shut 0, open 1, closing 2, opening 3; an open amount from 0 to 63 (or the door's height) that grows by its speed each tick; flags say which edge (north or west), whether it slides up, down or sideways, whether it is locked (8) and whether it stays open (32). An open door shuts itself after 200 ticks unless it stays open, and waits if someone is in the way. Where these flags sit in the file record is not pinned down yet, so the player works out the edge from the map and slides every door up.
- MAP: `u16 width, u16 height`, then five 64x64 byte layers. Layer 1 is each square's light (signed: higher is darker; the map editors' filler value is often 100). Layer 3 is its light group (0-15); the game keeps it in a per-square word whose high byte is layer 4. Layers 0, 2 and 4 are not yet known.

## Light
Read from how the game's renderer works:
- `THUNDER.DAT` `fadetob0`-`fadetob5`: 127 rows of 256 colours, one table per palette (`genpal`, `pal1`-`pal5`). Row 63 is the picture as drawn, row 0 is white, row 126 is black.
- Darkness of a pixel = `5 + 4 x (square light + group level) + distance` (distance in wall pixels, 64 a square), kept between -640 and 639. Row = `63 + darkness x 63 / 640`. So an unlit square fades to black 10 squares away, and negative light brightens toward white.
- Walls, floors and ceilings take the light of the square being drawn. Objects and doors carry a light of their own in their records (not yet read).
- A per-square "passing light" from spells and missiles is added each frame (not done yet).
- Light groups: 16 levels that start at 0 on each map and that script event 28 sets. Each group runs on its own clock of game ticks.

| Event 28 bytes | Meaning |
|---|---|
| 0 | group (0-15) |
| 1 | type: 0 steady (low), 1 blink (low for time A, high for time B), 2 pulse (hold low for A, ramp to high, hold for B, ramp back), 3 random blink (random times up to A and B), 4 flicker (a random level between low and high, at random times up to B), 5 steady (low) and clears passing light |
| 2, 3 | time A, time B (game ticks) |
| 4, 5 | low and high level (signed) |
| 6 | starting phase |
| 7 | ramp speed for type 2: the level moves by ticks x 2^n (n negative halves instead) |

Ticks are counted once per pass of the game's main loop, so their speed followed the computer it ran on; the player runs 18 a second, about what a fast 486 gave.

## Objects, people and the starting view
- OBJ records with a picture name at +0x1b are things to see; the picture is that name. Records with no name there are unseen markers the scripts use, named at +0x3c (a person's standing place such as `Theros`, a call point).
- THUNDER.GLB `GOBJ`: object types laid out like map objects (type number u16 at +0x19, picture name at +0x1b); `GOTX`: their names (`u16 length, name, u16 type`). A marker named like a type (Theros = type 52 = `npcrhino`) is where that person stands; script event 92 x,y makes them leave.
- The game starts the party on the dock at square 8,52 of GRAYMT_1, facing east (checked against the original's view of Theros). Facing in scripts: 256ths of a turn, 0 = east, rising anticlockwise.
- The 3D picture fills only the window inside the frame (screen pixels 18-302 across, 16-166 down), 90 degrees across.

## Items, the paper doll and pouches
- GITM item records (142 bytes): for potions and scrolls (kind 6), +0x3f is the spell cast and +0x41 its power. The spell numbers count the program's table with two places added: 9 (not in the table) and Cure Disease at 12, which the table keeps last; worked out by matching every scroll named for its spell. +0x3b is the item's picture on the paper doll (`PAPRDOLL.SHP`) and in the pouches (`ICON.SHP`). Doll pieces are full-size pictures drawn at the doll's corner (202,13); a weapon in the right hand sits 11 pixels higher.
- Items page: four pouches of eight (bag pictures GEN 23/24 at 15,151 / 36,151 / 15,167 / 36,167), the pouch grid (GEN 1) at 71,94 with 29-pixel places, Drop (GEN 12) at 71,152 and Use (GEN 14) at 150,152. A picture larger than its place is cut at the edge.
- MAIN.EXE: the default party's statistics are a 20-byte block (found by its values), followed by their starting items, seven item numbers each (0xffff none). The companions' item lists come just before it.

## Combat Menu, spells and the screens
- The Combat Menu bar is COMBAT.SHP 0 at 0,164; the active character's portrait at 20,171 and health bar at 50,171; nine icons from 66,171, 26 apart; each icon has four pictures (plain, lit, pressed, shaded). The icon's name shows in gold at 144,191 and "<name>'s last order was : <order>" at 20,147. Menus, icon numbers and which are shaded: `rulesets/thunderscape/combat.yaml` (checked in DOSBox and against the rule book's hot keys).
- Orders are given character by character; then the round is fought with the party's portraits showing; blows read "Giant Bee attacks Delias and hits in the leg for 1" with a red splat (ALL.SHP 40) and the damage on the portrait.
- "ready and use weapons" is an order: the character's sheet opens when the round reaches them.
- The Cast Spell panel is SPELL.SHP 0 at 64,30: the spell list (alphabetical, the chosen one blue) at 91,40 in 7-pixel rows, Cast (1) at 205,41, Exit (5) at 205,54, mana at 225,85 and cost at 225,112 (centred), the power bar (9) at 91,112.
- Creature records (MON) hold their fight values (checked against the running game): armour for each of the nine kinds of damage, u16 from +0x7c (100 or more: unharmed by it); for each of two "hands" d6 dice for the nine kinds at +0x8e/+0x97 and signed bonuses at +0xa0/+0xa9; blows per round +0xb6/+0xb8; attack per hand +0xba/+0xbc; defence against blows +0xbe and against missiles +0xc0; flags +0xdb (1 resists magic five times as well and takes half spell damage, 2 is untouched by it).
- MAIN.EXE keeps three CD tracks per map (explore, explore again, fight), 22 maps in order (`music.yaml`).
- Automap MAPBACK with MAPBTTS buttons at 229/270 across and 95, 109, 123, 137 down, Journal at 242,173. Options OPTIONS with OPTBUTS: Off/On (2-5) at 127,41 / 248,41 / 127,63 / 248,63 / 248,109, labels Low-High (6-8) at 214,95, Easy-Hard (9-11), Short-Long (12-14), Exit (15) at 142,182. Load and save LOADSAVE: four places at 14,11 / 197,11 / 14,98 / 197,98; Save, Load, Exit, Dos at 136,143 / 154 / 165 / 177. Shops STORE.SHP: shelves 4-10 light where the goods are, the keeper's face (1-3) at 0,140, Buy/Sell (11/14) at 12,3, Steal (20) at 59,3, Identify (23) at 217,3, Exit (17) at 264,3. Party death: DEAD 0 then DEAD 1. Spell pictures: HEAL, FIREBALL, ACIDRAIN, DISIN, FLASH, MAELSTOR, WHIRL, WEB, DEATH, BREATH, BARRIER, TWINKLE.

## Creatures
- MON records: u16 type, x, y, z (64 a square), the name at +0x19, at +0x2f the creature's entry number in THUNDER.GLB, at +0x48 the experience for beating it, at +0x4a / +0x4c its health now and at most (Giant Bee 20, Shadow Cat 35, Troll 125). Type numbers mean the same creature on every map (15 Mountain Cat, 16 Giant Bee, 9 Troll...).
- THUNDER.GLB: each creature entry has its number (u16) just before its first frame's name, e.g. `sctwlk00` (the Mountain Cat). 35 picture sets. Walking frames `xxxwlkNN`: 5 views (front, front-quarter, side, back-quarter, back), N/5 steps each, view by view; the other three views are mirrored. `xxxatkNN` (attack) and `xxxdthNN` (death) are seen from the front.
- Fights (rule book pages 7-10) are turn based: when creatures reach the party the Combat Menu opens and each character picks an action. The default party is Gonchar (fighter), Delias (healer), Fylo (wizard) and Turoc Luckrider (thief), set up in MAIN.EXE:
  - statistics (Strength, Dexterity, Intelligence, Willpower, Health): Gonchar 21 15 11 10 17, Delias 15 14 15 17 13, Fylo 10 19 20 13 12, Turoc 10 19 13 15 17 (the rule book confirms Gonchar's 15 Dexterity and Fylo's 20 Intelligence);
  - health points start at the Health score and mana at Intelligence;
  - character record: name at +0, statistics at +0x14 and +0x1e, health at +0x28/+0x2c/+0x78, mana at +0x154/+0x158/+0x80, 18 skills as words at +0xc0..+0xe2 (the rule book's 12 combat and 6 non-combat skills; the order is being matched), race at +0xee, gender at +0xef (1 male, 2 female), and starting items from a table of item numbers.
  - Skill rules from the rule book: a combat skill works at its points or at Dexterity if that is higher (Intelligence for non-combat skills); another attack per 150 points (100 for martial arts).

## Scripts (TRIG and TTXT)
TRIG starts with a 64x64 grid of `u32` (non-zero = scripts here), then the scripts in square order (x outer, y inner). Square 63,63 holds shared scripts. Each script: id, name, conditions (`u16 type` + 20 bytes) and events (`u16 type` + 20 bytes plus a link).
TTXT holds the map's texts: `u16 id, u16 length, text`. `~(1*word)` marks an answer button.

What we know so far:

| Event | Meaning |
|---|---|
| 33 n | show map text n (a question if it has answer marks) |
| 78 n | a character says line n (`slugN`) and speaks it (`VOICE/n.RAW`); lines queue up |
| 29 n / 86 n | play `SOUND/n.MEL` / stop it (for looping sounds) |
| 15 type square height a b | make one creature of that type on the square (the game allows 50 at once); a and b are not known yet |
| 94 | ask the waiting question now |
| 13 n | the events for answer n start here |
| 14 n | jump to mark 13 n |
| 14 -v | jump to the mark numbered by flag v; carry on if there is none |
| 19 / 20 sq | open / shut the door on square sq (y*256+x) |
| 21 / 22 sq | lock / unlock it |
| 10 x y h | set the floor height of square x,y |
| 80 n / 81 n | names a shared script / runs it |
| 50 v x [1] | set flag v to x; with 1 after it, to the value of flag x |
| 25 x y z map facing | move the party (map 0 = this map; facing 65535 = keep) |
| 34 n v s axis | move block n: axis 0 slides along x to v, 1 along y, 2 up or down to height v; s is the speed |
| 1 n | wait a moment |
| 28 ... | set a light group (see Light) |
| 72 dir repeat strength x y | push the party: dir 0 north, 1 north-east, round to 7 north-west; strength in height units (64 a square). With repeat, a current that pushes every tick while the party stays on square x,y (rivers, slides); without, one shove. x or y can be a flag (negative) |
| 67 ? eye | in water: the party's eyes stay this high above the surface (50 is normal, smaller is deeper). The first number is not known yet |
| 66 | out of the water: eyes back to normal |
| 70 square layer | remove a slab face on that square (1 underside, 2 top): weak floors and pit traps give way |
| 11 x y edge front back bottom | put a wall on that edge (1 north, 0 west) with these pictures and bottom height; its height is the picture's |
| 2 sq / 3 sq | work the door on square sq (open or shut) / lock or unlock it |
| 73 v / 74 v | add 1 to flag v / take 1 from it |
| 9 x y distance edge speed | slide the wall on square x,y (edge 0 west, 1 north) up or down by distance; speed 0 at once, otherwise 4 units a step, a step every speed-1 ticks |
| 12 square edge | remove that wall (edge 1 north, 0 west): it can be walked through |
| 82 block picture | the block's sides showing this picture switch to the next one, and back (levers, buttons) |
| 52, 53, 62, 83, 84 | item, gold, experience, joins, leaves (guesses) |

| Condition | Meaning |
|---|---|
| 1 | standing on square (y*256+x) |
| 4 | the player uses the square |
| 5, 6 | the player steps on / stands on it |
| 28 v x | flag v equals x |
| 29 v x | flag v is below x |
| 37 n | the player uses block n (a lever, drawer or plaque); 0 = uses anything on this square |
| 38 sq s | the door on square sq is shut (0), locked (1) or open (3) |
| 36 lo hi | the party's height is between lo and hi |

A script with no conditions runs when the party steps onto its square (and when they use it). Most are currents, wading, pits and teleports.

More events now done: 4 healing water (128 health and mana; 129 with 65535 second = mana, third = health), 26 the game is won, 55 n plays film n (2 = the ending), 59 n opens shop n, 62 n experience for each standing character, 78 n a spoken line (no text on screen in the classic screen, as in the original), 80 n marks a shared script that 81 n calls, 83 n companion n joins, 84 n companion n leaves, 90 129 skill points a book teaches a skill, 92 x y the person on that square leaves.

Anything else is shown in the player's Trigger log as "not done yet".

## Rules read from MAIN.EXE (23 Dec)
Read from the program's code with the game running in the DOSBox debugger (memory dumps, so every address is fixed up). Our code in `combat.js` and `index.html` follows these; the numbers are in the rulesets marked (game).
- **A blow** is a contest: the attacker rolls one die the size of the attack, the defender one the size of the defence; each roll is at least a quarter of its size. It lands when the attack roll is higher, and it is critical when it is more than ten times the defence roll (four when aiming for the vitals). Difficulty (0-100, 50 normal) scales creatures' attack and defence, and how rare criticals are.
- **A character's values**, set each round: per hand a skill (the weapon's, two thirds each with two weapons), blows = skill / 150 + 1 (martial arts / 75 + 1), the weapon's dice and bonuses plus Strength less its need, and its damage cap. Bare hands: Dexterity, 1d6 crushing plus Strength - 10 (kept within -4 to 6), martial arts when it is as high as Dexterity. Defence against blows and missiles starts at Dexterity; the shield skill or two thirds of acrobatics replace it when higher; a melee weapon parries at half its attack. The shield hand makes shield bashes, its damage the shield's defence / 15 in d6.
- **Orders**: close combat halves the foe's defence; mighty blow and vitals take the foe's defence off the attack; defensive attack halves the attack; berserk raises it by half and halves one's own defence; a defender who defends has 1.5 times the defence, one who dodges twice. Feint is attack against attack, lowering the foe's defences by the result. Hide: Stealth against the foe's attack. Confuse: Fast talk against the foe's experience / 10 (the program needs the talker to lose). Parlay: Fast talk against half the foes' experience; bribe: their health / 5 in gold, x2, x4 or half by the contest. Flee always works. Aiming does nothing. Stop thrust braces for a counter blow at the dice's most.
- **Shields** block: the shield skill against the blow's attack, adding the shield's defence (x5 on a critical).
- **Damage**: the worst of impaling, crushing and cutting, plus every other kind added on; each kind's dice, its bonus, its cap; backstab x4, mighty blow x3, vitals x2 on a critical (more on 3d6 above 13); armour stops 1 to its rating unless critical; impaling through a creature's armour x2, cutting x1.5. On a character the blow lands on the chest (1-5 on a d10), leg (6-7), head (8-9) or foot (10), whose armour counts.
- **Spells**: power L = (mana - cost) / cost_more + 1; strength = Cast spells / 10 x (L + 1). Damage spells always land: each kind's dice x L plus bonus, less armour. Healing (d + (L + 1) x d) d6. Destroy, banish, sleep, nets, blindness and charm are resisted by a contest of the target's experience / 5 (a character's Will x level) against the strength.
- **Levels**: experience over 500, 1000, 1500, 2500, 4000, 6500, 10500, 17000, 27500, then 15000 more each; health + max(d(Health), Health / 4), mana + max(d(Int), Int / 4); then skill points, the best of three rolls of d(Dex) for combat skills and of d(Int) for the others. Experience from a creature is shared evenly among those standing.
- **Shops**: shop n sells every item with shop bit n; buying costs cost x (200 - M) / 100 (at least a quarter), selling fetches cost x (100 + M) / 200, M the best Merchant skill. Stealing: Pick pockets against the shop's watchfulness.
- **Characters**: quick characters roll 2d6+6 five times, best first into the archetype's order, plus the race's adds; skills are the archetype's shares of a pool (180 - the rolls' total if under 74, else 100). Companions (event 83 n) are made by the program's join routine: statistics and items from two tables, the rest as it sets them.

## Spell pictures and level-up (read from MAIN.EXE)
- Each spell names its picture by an index at +0x37 into a list of eight-letter names (ACIDRAIN, BARRIER, BREATH, DEATH, DISIN, FIREBALL, FLASH, TWINKLE, MAELSTOR, SPELL, WEB, WHIRL, SMLTWINK); +0x38 picks the missile's frames. Frame times are 36 bytes a spell in a table (50ths of a second; 0 means one frame's drawing). The spell's sound is 2000 + its number. SMLTWINK is drawn 8 left and 8 above the target's portrait (portraits at 56, 91, 126, 161, 196, 231 across, 171 down); Acid Rain is drawn 8 times, 40 apart (routine 0x1fba84).
- Rising a level (0x214477): level + 1; health gains a roll of 1 to Health, at least Health / 4; mana a roll of 1 to Intelligence, at least Intelligence / 4. Then "Congratulations! name has made level n" and two lists of skill points: combat skills (0-11) with the best of three rolls of 1 to Dexterity (at least Dexterity / 4), then the other six with the same from Intelligence. The list window sits at 20,50 to 170,190: up to ten rows "name, value" at 21 across, scroll arrows at 10,14 and 10,107, points left at 77,119, done at 107,129. A left click adds a point to a skill, a right click takes one back but not below what it was when the list opened.

## Doors (MAIN.EXE 0x1bf9e9)
- DOOR records: +0x29 flags (0x10 the panel runs east-west, else north-south; 0x80 slides sideways, else lifts; 1 locked; 2 starts open and stays open; 4 can't be picked; 0x20 starts opening; 0x40 starts closing), +0x2a (1 stays open once opened, 4 the key is used up), +0x2b the key's item number, +0x2d speed (signed: negative sinks or slides the other way), +0x2e how far into the square the panel stands (64ths), +0x31 how hard the lock is, +0x35/+0x36 the opening and shutting sounds (1000 + n; 116 and 117 when 0).
- States: 0 shut, 3 opening, 1 open, 2 shutting. Each 50th of a second an opening door moves speed (pixels for a lift, up to the picture's height less 1; 64ths of a square for a slide, up to 63). Open for 200 ticks, it shuts unless it stays open; shutting pauses during a fight.

## Scripts (MAIN.EXE 0x1e4e46, 0x1e58bf, 0x1e5a0e, 0x1ea2f1)
- TRIG record: the first header byte is its flags (8 runs again each time the party comes back onto the square; 0 runs once). At run time a trigger also holds 4 (done), 0x10 (ran while the party stayed), 0x40/0x80 and a second byte of click marks, the square clicked and the item held.
- Clicks mark the triggers of the clicked thing's square: a wall on its north edge 8, on its west edge 0x10, a step 4, a door 2, an object 0x20, an item 1, a creature 0x80 (in the first byte), a block 0x40 (the held item and the block's number go with it). The marks are cleared once a trigger has been tested.
- Conditions (each must hold): 1 the party is on square a0 (y x 256 + x); 2 companion a0 is in the party (else go to mark a1); 3 companion a0 is in the party and fallen; 4-9 the marks 8, 0x10, 4, 2, 0x20, 1; 10 this trigger's creature was clicked; 11-17 the same marks with the item a1 used on square a0; 19 a skill test: who a0 (0x80 anyone, 0x81 the active character), skill a1 (the scripts' own numbering), how hard a2, else mark a3; 20 a statistic test (statistic a1 0-4), else mark a3; 21 race a1; 22 sex a1 (1 male, 2 female); 23 the 0x40 mark; 28/29/30 script number a0 equal to, under, over a1; 33 facing a0 (within 16 of 256); 34 facing between a0 and a1; 36 the party's height between a0 and a1; 37 block a0 used; 38 door on square a0 in state a1; 39 carrying item a1 (else mark a2); 40 item a0 used on block a1; 41 no creature of kind a0 left. 18, 24-27, 31, 32 and 35 are never true.
- Script numbers: under 251 a flag; 251 the party's x, 252 y, 253 eye height, 254 facing, 255 the last block used, 256 the held item, 257 the active character; 300 + n a roll of 1 to n; a negative number means the same as its positive (0x1e70dc).

## The view (checked against the running game, 24 Dec 2026)

- The 3D picture is 306 x 161 screen pixels at 7,5 (MAIN.EXE 0x1e01b9), with the frame drawn over it. The projection divides by distance with a scale of 153 (0x2a71e4), the same across and down in the game's own pixels, so 90 degrees across; the horizon is row 80 (0x2a71e8, moved by looking up and down between 39 and 150). The monitor then shows those pixels taller than wide.
- The party's eyes are 56 above the floor: standing on a floor at 500 the party's z (0x2ddc87) is 556. Conditions on the party's height take off the eye height word at 0x25503e (50), so they see 506.
- A square has four flat surfaces (MAPF, MAPC, MAP1, MAP2). Each is drawn from whichever side the eye is on, and the party stands on the highest one it can reach: in front of the shop at Grey Mountain the sand is MAP1 at 500, under an eave whose MAPC and MAPF are 595 and 596 with no picture.
- A square's height is its north-west corner, so its other corners come from the next squares. A square with a MAP1 surface has two levels (MAP1 and MAP2 below, MAPC and MAPF above); one without has one level. Corners join level to level: ground beside the shop meets the shop's ground, and the shop's roof still slopes down to its eave.
- Surfaces are not shaded by which way they face: only by the square's light and the distance.
- Creatures, objects and items stand on their picture's centre column (the first word), not the middle of the picture.
