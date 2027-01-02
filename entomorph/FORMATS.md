# Entomorph file formats (our own notes)

Worked out by us from the player's own CD (Windows version 1.0) and from reading how its program loads and uses the files. No code was copied
from anyone, and nothing from the game is in this repository. Every layout below is read by `formats.js` unless another file is named; all files
of its kind on the CD were read to the end with it. Numbers are little-endian, `s16`/`u16`/`u32` as usual. Places are given down first, then
across, as the game stores most of them; exceptions are marked. 9999 means "none" everywhere.

How each was worked out: first by looking at the files (counts and offsets that add up to the file's length), then by reading what the program
does with each field, then by painting every map and picture and laying them against the original running.

## The disc
Track 1 is Mode 1 with raw sectors of 2352 bytes (data at byte 16), an ordinary ISO 9660 disc. Tracks 2 to 16 are the music. `import/iso.js` reads
the first, `import/cue.js` finds the others. The game is not packed on the CD; the install programs are not needed.

| Folder | Holds |
|---|---|
| `ENGINE/` | `SYSFILE.LIB` (letters, panels, lists), `PC.LIB` (the hero), `PIC.LIB` (full pictures and scenes), `SPELLS.LIB` |
| `WORLDS/` | One `.LIB` for each world |
| `GPLS/` | `GPLn.COD`, the scripts |
| `SFX/`, `VOICE/`, `CINE/` | Effects, spoken lines, films |

## `.LIB`
`u32 count`, then for each part `u32 offset, u32 length` from the start of the file.

## Picture libraries (HLIB)
`"HLIB"`, `u32 size`, `u32 count`, `u32`, then `count + 1` offsets from the start of the library. Each picture:

| Byte | |
|---|---|
| 0 | `u16` height |
| 2, 4 | `s16` hot spot, down and across |
| 6 | width divided by 4 |
| 7 | low four bits: 5 plain, 8 a palette, 9 put together from others of the same library |
| 8 | `s16` a span the program uses when it clips; **not** the width |
| 10 | `u16`, top bit: the picture lies mirrored in the file |
| 12 | the dots, a row after the other |

Kind 9 has a count at byte 13 and six bytes for each piece from byte 12: which picture, down, across (`s16` each from the piece's third byte).

## Animation tables
`u16`, `u16 count`, then 8 bytes for each: `u16 offset, u16 rows, u16 bytes to a row, u8 kind, u8 flags` (1: has shadows, 2: keeps its shadow). With no
rows the first number is simply a picture. A row: three boxes of four `s16` (0: the feet, what bumps; 1: the body, what is hit and pointed at; 2: the
reach of a blow), `u16` number of pictures, the pictures, and with shadows two `s16` and as many pictures again.

## A world (`WORLDS/*.LIB`), twelve parts
| Part | |
|---|---|
| 0 | The world block, below |
| 1 | Ground pictures, 16 x 16. The first is the palette, 768 bytes after its header |
| 2 to 9 | Four times a picture library and its animation table |
| 10 | The things |
| 11 | The paths |

**World block.** `u32`, `"GRP2WLD2"`, then pairs of `u32 offset, u32 length`: the script run on entering (`u16 file, u16 entry`), the map, two walking maps,
colour tables for light and shade (256 bytes each), one colour table laid over the whole world.

**Map.** Nine `u16`: cells across, cells down, 16, a spare, 16, the highest ground picture, 2, bits to a picture number (7 to 11), and more we do not need.
Then a `u16` for each cell: picture in the low bits; bits 11 to 14 the storey (0 ground, else drawn among the things, that many cells higher in depth);
bit 15 not drawn now (roofs). Two worlds store a wrong length for this part; the rows are what counts.

**Walking maps.** `u16 rows, columns, 3, 1, bytes to a row`, then one bit for each 8 x 8 dots, left one highest; 1 is shut. The first is for feet, the second for
what flies. Below the last row the original reads on into what follows in the file, and so do we.

**Things.** Three `u16`, then 1000 places of `u32 offset, u16 length, u16 kind`: 0 empty, 1 a person or creature (260 bytes), 2 a thing (168), 3 a region
(26), 4 an effect (80). Place 8 is the hero, 16 to 63 are for what is carried from world to world. The fields we know are named at the top of `things.js`
(`O`) with their byte offsets: our records are the original's, byte for byte, so the two can be compared directly.
A region: name, state byte (0x20 on entering, 0x40 while inside, 0x80 on leaving), script and entry with who sets it off in the top bits, a built-in
effect with four numbers, and its box.

**Paths.** `u16 count, u16`, then `u16 offset, u16 size` each. A path: `u16 points, s16 name, u16 flags` (1: goes round), then 16 bytes a point: **across**,
down, 0, script, entry, what to do on arriving, two numbers for it.

## Scripts (`GPLS/GPLn.COD`), read by `script.js`
A table of entries and byte code of 166 instructions. Numbers in it are operands with their own small language: constants, the script's own words and flags, the
game's words, flags and 42-letter strings, and fields of things, joined by sums. Text letters are turned round by two bits. `script.js` lists every instruction.
Things are called by negative names, or by their place.

## Letters
Macintosh bitmap fonts: a header, a strip of bits with a table of where each letter begins, and a table of offset and advance.

## Full pictures
IFF `FORM PBM `: `BMHD`, `CMAP`, `BODY` packed as runs, and `CRNG` for the colours that turn.

## Sound
- Effects, `SFX/n.MEL`: 24 bytes (`+4 s32` rate, all 11025), then unsigned 8-bit samples, one channel.
- Spoken lines, `VOICE/*.RAW`: unsigned 8-bit, 22050 to the second, one channel, no header.
- Music: CD tracks 2 to 16.
- Films, `CINE/*.SMK`: Smacker, read by `import/smk.js`.

## Mouse pointers
Numbered cursors with names inside `PLAGUE.EXE`, in Windows' usual resource tables (`pointers.js`).

## Saved games of the original (`SAVEn.DAT`)
Read and written by `origsave.js`. `compare/saves.sh` checks it: a save of the original's played on in both, and one of ours played on in both.

| Byte | |
|---|---|
| 0 | `u16` 4 |
| 2 | the name, 32 letters |
| 34 | palette, 768 |
| 802 | a small picture, 130 x 90 |
| 12502 | `u16` worlds visited, 64 `u16` which, 64 `u32` where from byte 18855 |
| 12888 | 106 bytes: the clock, current world, camera, options, music |
| 12994 | 101 bytes of flags, 800 words, 200 double words, 80 strings of 42 |
| 18855 | for each world: what every thing is doing (1000 x 32), 50 routes of 134 bytes, the table of things; each packed as runs, in linked blocks of 12 bytes of header (`next`, room, used) |

What a thing is doing, 32 bytes: 0 state; 1, 3, 5, 7 four numbers; 9 and 10 the script when it is done; 12 and 18 the scripts of meeting and leaving (file, entry, how near with
0x4000 for "need not be seen", who); 24 its route (-1 none, 0x4000 more when a new one is to be looked for); 26 where it goes, or when it began; 30 how it goes round things.
A route, 134 bytes: how many points, which is next, direction at 6, seen at 8, when to try again at 10 (`s32`), then up to 30 points from 14.
The 106 bytes at 12888 are named one by one in `read` and `write`.

Runs: a count 0 to 127 is that many bytes and one more as they are; -1 to -127 is one byte, repeated 1 minus the count.

Our own saves are the engine's (`lib/saves.js`), with the same small picture.
