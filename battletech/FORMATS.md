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
The tiles are the same in both versions. In the heading the words from byte 389 on are turned round on the Amiga.

## Not read yet
The rest of the heading (people, shops, doors), buildings' insides (`.BLD`, `builds.bld`), animations (`.ANM`), the Amiga's sounds (`snd`), saved games, and every rule in the program.
(ours, from how they look) which sheet each map uses.
