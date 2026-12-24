# Ultima Underworld file formats, as this reader uses them

The byte layouts were taken from the community's published format notes (the "Ultima Underworld 1 and 2 Formats Specification" kept by the Underworld Adventures project) and checked against the GOG release of both games. The code is our own: none was copied. Below are the points we worked out, or found to differ, while making the games run.

- **One disc, two games.** GOG's `game.gog` is a plain CD image. `UW/` and `UW2/` hold the installed games. `import/iso.js` reads single files from it, so the 33 MB image is never loaded whole.
- **Size.** 128 height units are 4 squares; a floor step is a quarter square; a wall picture (64 dots) is one square. Wall pictures are fixed to the world from height 0, not to each floor.
- **Walls belong to the square you stand in.** A wall is drawn with the wall picture of the open square that faces it.
- **Doors.** The opening runs from a quarter to three quarters of the square and is 0.8125 high. The door picture is 64 dots tall with the top empty.
- **Triggers** with bit 1 of the flags clear go off once and are gone; with it set they stay.
- **Stairs in the second game** are a picture on a wall. The trigger stands in the solid square behind it and goes off when you walk into it.
- **Messages** (text trap): string `quality x 32 + owner` of block 9, in both games.
- **Levers** (object 353) keep their position (0 to 7) in the flags; the moving platforms of level 1 stand at position + 1.
- **Conversations.** A slot's saved notes are its whole variable area, not only the private part. `gronk_door` takes (shut, y, x) and `place_object` takes (y, x, thing): the reverse of the published notes. In `do_offer` the last word is the "yes" line and the rest are refusals.
- **UW2 creature pictures**: the offsets in every page of a creature are numbered from the creature's first picture. Colour 253 is a floor shadow.
- **UW2 `WEAP.DAT`**: eight blocks of 97 bytes: a count (31); three lengths; the order of pictures for slash, bash and stab (low five bits: picture); then 31 x and 31 y positions, measured from the bottom left of a 208 by 128 view.
- **Portraits**: `CHARHEAD.GR` picture = conversation number - 1, in both games.
- **The play screen (classic.js), measured on DOSBox screenshots by matching each .GR picture.** First game: `MAIN.BYT` (palette 0); the 3D window is 172 x 112 at (52, 19); its centre of view is 90 across and 62 down inside it, and its lens is 90 game pixels across and 71.7 down (the game's pixels are taller than wide on a 4:3 screen). Second game: `BYT.ARK` picture 4; window 208 x 126 at (16, 18), centre (108, 68), lens 100 across and 83.5 down. `COMPASS.GR` 0-3 are the rose turned by sixteenths (sixteenth & 3) and 4-19 the red point at north, one for each sixteenth you face; their places are in `classic.js`. `FLASKS.GR`: 0-12 red bands from the bottom, 25-37 blue, 50-62 green (poisoned), 75 the empty glass; a full flask is the first twelve bands. `LFTI.GR` (first game) holds each command icon dark then lit; in the second game the six icons are one picture, `OPTB.GR` 0, lit in `OPTB.GR` 1. The parchment is colour 42 (first game) or 113 (second) with `SCRLEDGE.GR` 0 and 5 at its ends. The weight you can still carry is written with `FONT5X6P` in colour 224 (first) or 136 (second).
- **Light (view.js).** Darkness step = start + shading x (depth + lead / 8) / 10, from `SHADES.DAT`, with depth straight ahead of the eye (not the distance); each step turns a colour number into another through `LIGHT.DAT` (16 rows of 256), whose last row is black. Between two steps the original lays a checker of the two, one game pixel square.
- **Creature pictures** are 80 dots to a square (things' pictures 64): measured on the second game's castle guards.

## SCD.ARK (second game only): scheduled events

An archive of 16 blocks, read with the same reader as LEV.ARK. In each block, byte 0 is the number of event rows. Bytes 4 + level × 4 and 6 + level × 4 hold, for each of the 80 levels, the clock value the block last ran at and the next row to look at. The rows start at byte 324, 16 bytes each and in time order: [0] the clock value the row waits for, [2] the level it acts on (255 any, 246 + n world n), [3] delete after running, [4] what it does (1 goal and target, 2 move people, 3 kill, 5 set off the scheduled triggers in a square, 7 one of seven further kinds given by [5], 8 attitude, 9 a variable, 10 a test that lets the following rows run, 11 remove; a negative value marks a row that only a test row runs). Block 0 follows x-clock 0, the time of day in 72 steps of 20 minutes; block n follows x-clock n.

How it was worked out: from the description in UnderworldGodot's src/scd/ (MIT licence, copyright (c) 2023 Hank Morgan, https://github.com/hankmorgan/UnderworldGodot), checked against the player's own SCD.ARK, whose blocks 0, 1, 14 and 15 hold 51, 78, 6 and 84 rows in this shape. UWXtract (GPL-3.0) also decodes the file; its code was not read or used.

## Added in the second pass (24 December 2026)

- **PANELS.GR** has no sizes of its own: three whole pictures, 83 x 114 (first game) or 79 x 112 (second): 0 the body and pack, 1 the rune bag, 2 the character panel; drawn at (236, 7) / (235, 7).
- **The character panel** (both games): name centred, class and level ("1ST", "2ND" ...) on the next row, then STR, DEX, INT, VIT, MANA, EXP right-aligned at x 312 / 309, rows 7 apart, in FONT5X6I; six skills at a time below in colour 104 / 201 (the second game's list begins with "SKILL PT"), the two buttons scroll one skill at a time.
- **An open bag** (first game): INV.GR 6 at (235, 80) over the pack's circles, the open bag's own picture (OBJECTS.GR, the next number: sack 128 → 129) at (241, 64), BUTTONS.GR 27 at (296, 70) when more lies below and 28 at (306, 70) when scrolled; each scroll is a row of four.
- **The map**: BLNKMAP.BYT (first game) or BYT.ARK 0 (second), in palette 1 of PALS.DAT. Squares are 3 x 3 pixels from (7, 4), north up; a seen floor is the parchment's colour + 2 to 4 (61-64 over 58-61), water 177/178, a wall a row of the solid square beside the floor at + 6 to 8; the level's number in FONTBIG, colour 45, after "Level". LEV.ARK blocks 27-35 (first game) hold what has been seen: per square, low nibble the square's type (0 not seen), high nibble how it is shown.
- **Options** (OPTBTNS.GR): first game, pictures 1-5 (35 x 108) at (4, 10) over the icons, buttons every 15 rows from 2 down, dark and lit as separate pictures (6-45), headers 46-56; second game, pictures 3-7 (80 x 116) at (236, 5) over the body panel, rows of 16 from 2 down, lit by the same rows of pictures 8-12, headers as 16-row strips of 13 (detail), 14 (save, restore, turn sound) and 15 (music or sound on or off). The words are strings block 1 (161-168 first game, 175-183 and 288 second).
- **The first game's PLAYER.DAT inventory**: records of 8 bytes (the levels' object layout) from 0x138, numbered from 1; the 19 slots (helm ... backpack 7) are 16-bit link words (number x 64) from 0xF8; the count of records + 1 is a 16-bit word at 0xD3, and the player's own object record holds the head of the list at 0xDB; only bytes 1-0xD2 are scrambled. (From UnderworldGodot's notes, MIT, checked by the original loading such a save.) Runes known: bits of 0x45-0x47, the first rune the top bit.
- **3D models**: the textured four-sided face (codes 0xA0, 0xD2) gives its corners as plain vertex numbers, one byte each.
- **Looking up and down**: four steps each way, the picture slides 9 of the game's pixels a step (the second game's steps were taken to be the same).
- **Creatures**: 50 picture dots to a square in the first game, 80 in the second.

## Added in the third pass (24 December 2026): what came from where

Everything below was measured on DOSBox screenshots of the GOG originals or read from the games' own files; nothing in this list was taken from UnderworldGodot (MIT). Where UnderworldGodot's notes were used before, they are named: its places for the conversation screens were replaced by these measurements; its notes on the first game's PLAYER.DAT inventory (records from 0x138, slots at 0xF8, count at 0xD3, list head at 0xDB) are still the source of those offsets, checked by the original loading such saves; `scd.js` and `special.js` remain ports with their MIT notices.

- **The second game's PLAYER.DAT inventory**: the same layout as the first game's but after the scrambled 0x37D bytes: the record count + 1 is a 16-bit word at 0x37E, the player's own record (whose link at 0x386 heads the list) follows, the 19 slots are link words from 0x3A3, and the 8-byte records start at 0x3E3 (measured: a save so made loads with the things in the pack).
- **Conversations, first game** (CONVERSE.GR): 0 the name bars at (43, 0) and (139, 0), 1 the trade boxes at (82, 9) and (139, 9), 2 the portrait frames at (43, 9) and (195, 9), 3 and 4 the paper's rolled ends at (42, 48) and (42, 126), whose dark middles the paper (colour 42) covers from (52, 51), 172 x 81, with SCRLEDGE 10 (left, x 52) and 16 (right, x 220) every 27 rows, both turned a step (of six) for each line scrolled off. Text from (59, 53), 6 rows apart, 13 lines, colour 46, your words 38; names at bar + (5, 2) in colour 101. Trade things at box + (9, 2), (30, 2), (9, 20), (30, 20), crosses at box + (6, 9), (48, 9), (6, 27), (48, 27), white (11) when in the deal.
- **Conversations, second game** (BYT.ARK 2 over x < 236, and x 236-320 below y 160, and the last six columns): portraits at (2, 3) and (168, 3), the talker's name at (71, 70), yours ending at x 164 on row 2, colour 199; paper colour 113 from (17, 79), 206 x 81, sides SCRLEDGE 10 at x 17 and 16 at x 219; text from (24, 81); twelve trade crosses (8 pixels: a plus two rows tall) at x 71, 113 / 120, 162 and y 20, 38, 56, black (1) or white; the message scroll during a talk from x 4 to 316 (SCRLEDGE ends at 4 and 312).
- **The message scroll's ends** (SCRLEDGE 0-4 left, 5-9 right) turn one step for each line scrolled off the five, two for each new set of answers and at the end of a talk.
- **SCRLEDGE.GR**: 22 pictures, 4 wide: 0-9 29 tall (the message scroll's two ends, five steps each), 10-21 27 tall (the conversation paper's two sides, six steps each).
- **LEV.ARK, second game**: block 160 + level is the map (a byte a square, low nibble 1-9 a seen square's type, 0 or 10/11 not drawn); block 240 + level the map's notes, 54-byte records: 50 letters ending in 0, the x of the words, and their height from the screen's foot (the letters' tops at y = 199 - that). The first game's blocks 27 + level and 36 + level are read the same way.
- **The second game's map**: the pin is five pixels (an orange cross, 251 and 252) above the square; the notes in colour 78; no marks for doors.
- **SHADES.DAT**: 8 rows of 12 bytes: shading, start, lead (signed), reach, then 16 and 16 (rows 0-1) or 16 and 15 (rows 2-7), whose use was not found. The first game's lights' rows are their brightness from OBJECTS.DAT's light table (0xd62): candle 1, torch 2, taper 3, lantern 4.

## Added in the fourth pass

- **Films (CS*.N00 scripts)**: command 7, "repeat", plays the last n frames again a[0] times, n being the command's frame stamp (the death film: 36 frames at 10 a second, then the last 5 frames ten times); command 3 waits a[0] steps of about 1.08 s (999: until a key). Measured on DOSBox at 20 frames a second.
- **Conversation text**: a "say" ending in \m is followed by [MORE] and a key; block 7 strings 0 and 1 are "You cannot talk to that!" and "You get no response.".
- **CURSORS.GR** (both games): 0 the cross, 1-8 the moving arrows (1 up, 2 down, 3 left, 4 right, 5/6 turn left/right, 7/8 forward and turn), 9 the red circle, 10 the blue cross, 11 the red X, 12 the quill (map), 13 the anvil, 14 a tall quill, 15-18 small marks.

## Added in the sixth pass

- **Films, command 8 (open a part)**: a[0] names the film whose part file is opened, as its octal file name read as a decimal number (0 is CS000, 1 CS001, 40 CS040), a[1] the part; 996 is the second game's random pick. The first game's ending and all of Garamon's dreams open the intro's (CS000) parts.
- **Films, command 0xe (lip-sync)**: plays the last a[0] frames over and over while the voice lasts, then a[1] times more (measured on DOSBox with speech).
- **WIN1.BYT and WIN2.BYT** (first game, palette 7): the "Congratulations" screen and the empty scroll of the summary that follow the ending film, each until a key. The summary is in FONTCHAR colour 92 (places in front.js); its words are strings 187-190 of block 1 and the labels of block 2 (17-22 values, 23+ classes, 31-50 skills).
- **DATA/UW.CFG** (first game): lines "driver port irq dma sound", "... speech", "0 cuts"; speech driver 1 is the Sound Blaster (-1 takes the defaults).
- **Second game, talking**: goal 8 with a target (gtarg) means walking somewhere; such people say "You cannot talk to that!".
- **Second game's PLAYER.DAT things**: the things in the pack must be chained from the first by their next links (quality word, next x 64), as the player's own list; slots alone show nothing.
- **Second game's trade boxes**: pictures at box + (75, 13), (94, 13), (75, 31), ...; the in-deal cross is 33 with 35 at its sides and 36 on top.

## Added in the seventh pass

- **Second game, quest 143**: the film to play when a talk ends, as its number + 1 (Lord British's first talk 33: CS040; Nystul's last 3: CS002, the ending). The quests: 0-127 bits (four to a 4-byte group from 0x67 of PLAYER.DAT), 128+ bytes from 0xE7; x-clocks bytes from 0x36E (file offsets; from UnderworldGodot's notes, MIT, checked on the original's saves).
- **Second game's end screens**: BYT.ARK 8 and 9 in palette 0 (the first game's WIN1.BYT and WIN2.BYT), the summary in colour 82 from strings 202-205 of block 1, then the credits film.
- **Second game's films**: command 5 ends a segment and opens the next part file (N01, N02, ... N07, N10 ...), unless an 8 came straight before it; 8's a[1] is the part its following segment plays. A panorama (14) is a window 160 rows tall over the LBACK pieces, with the part's picture drawn over it (colour 0 clear), in the part's colours, stepping at the part's rate. Command 13 (a, b, c) steps from frame a to c at the part's rate while the colours turn from those on the screen to the part's.
