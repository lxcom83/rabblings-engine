# BattleTech: The Crescent Hawk's Inception: what its files hold

Worked out from the player's own files alone. Used: the Amiga disk "Battletech Version 2.3" (plain copy) and the DOS release (1988).
Done so far: pictures, tiles and maps. `btfiles.js` reads both versions and tells them apart by the file itself.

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
Sheets: `BTTLTECH` the outdoors, `DESTRUCT` the same after a fight, `ANIMATE` moving tiles, `STARLEAG` the Star League base, `MAP` the star chart.

## Maps (`MAP1.MTP` to `MAP15.MTP`; on the Amiga joined in one file, `MAPS`)
541 bytes of heading, then the tiles, a byte each, in blocks of 8 x 8, block after block. Width and height are bytes 3 and 4. Map 15 is the star chart: no heading, 32 x 24.
The tiles are the same in both versions.
The heading: bytes 1, 2 where in its field the map begins (in patches); 5, eight people, 16 letters each; 133, sixteen houses, 16 letters each; 389 and 421, their doors across and down; 453 and 485, where one stands on coming out; 517, which building each house is; 533, where the townsfolk go next from each house. Doors are words: the field in the high bits, half tiles in the low seven; the Amiga has the bytes the other way round.

## The world
16 x 16 fields of 64 x 64 tiles, moved over by half tiles. Only the towns are in files. The rest is grown by the program from a chart of 16 x 16 heights by halving and nudging, then drawn with 16 edge patterns. `btland.js` was checked against the original's own routine: 451,584 tiles, none different. Places: a chart of 16 x 16 says which map lies in which field (map 1 becomes map 11 once the Citadel has fallen).

## Buildings (`.BLD`; on the Amiga joined in `BUILDS.BLD`)
A length, then bytes under a simple cipher (take 0x57 off, flip with 0x69). On the Amiga the words are also in letter pairs: a byte over 127 is two letters, by a table in the program. Inside is a script: text, and commands from 228 to 255: windows, menus, yes or no, go to, set and test, money, skills, films, someone joining. All are in `btgame.js`, `script`. 48 numbered jobs (command 245) are done by the program: those to do with 'Mechs and fights are not in yet.

## Films (`.ANM`; on the Amiga joined in `ANIMATION.ANM`)
88 x 88 dots, two to a byte. 32 letters for the frames and then 18 bytes of speeds, a number they are multiplied by, then each frame as changes flipped into the one before.

## The program
Its messages and tables are read from the player's own program file (`btprog.js`), never kept here: DOS 1.03 (EXEPACK) and Amiga 2.3. Another release is refused with a plain message.

## Checked against the original running (DOSBox, DOS 1.03)
The opening view dot for dot; a walk of 167 steps worked out on our map takes the original to the Training Center's door; pocket money every 256 turns.
This DOS copy never gives the written test; the Amiga one does.

## Ours, or not read yet
- The letters (the original uses the machine's own), walking speed, the settings menu's wording, and keeping games in the browser. The original's own saved games are not read yet.
- Fights, missions from the third on, 'Mech repair, refitting and ammunition, the Arena, the Star League base, and all sound.
