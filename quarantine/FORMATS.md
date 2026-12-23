# Quarantine file formats (our own notes)

Read from the files and from SKIPIT.EXE's code (an LE / DOS4GW program), and checked against the game running in DOSBox. No code is copied.

## The CD
- **NRG (Nero 5).** The "NER5" footer points to a "DAOX" track table. Track 1 is data, in 2048-byte sectors; the ISO 9660 filesystem starts 150 sectors in. Tracks 2-12 are CD audio: 16-bit little-endian stereo at 44.1 kHz.
- **The game program** is `SKIPIT.EXE`. `DUKDOS.EXE` only plays the Duck TrueMotion films (`BQUAR*.AVI`, 320x184, 15 fps).

## Pictures
- **IMG.** A GIF stream behind an "IMAGEX" header. It holds a 320x200 picture with its own 256-colour palette.
- **SPR.** One count byte, then (width, height) byte pairs, then each picture's pixels. Colour 0 is see-through.
  - World sprites (people, vehicles, objects, effects) and wall sheets are stored row by row.
  - Dashboard and screen pieces are stored in VGA's four planes: every fourth column together, one plane after another. These are ASKFONT, BFONT4, BODA*, CABFONT, COPYFONT, CWICON*, FONT2, INAMES, MAPICONS, MONI*, OPTIONC, OW*, PACK*, RADAR2, RICONS, SAVEFONT, UZISPR2, WAYP2, WHEELSPR and WRADAR*.
- **FLI.** Standard Autodesk FLI (magic 0xAF11): COLOR_64, BRUN, LC and BLACK chunks. The header speed is in 1/70 s, but the game plays INTRO.FLI at about 32 frames a second.
- **Fonts.**
  - FONT.SPR and FONT2.SPR start at the space character. FONT2 glyphs are 4x5 with no gap, as on the wayfinder.
  - CABFONT holds the dashboard's figures:
    - 0-9: cyan digits; 10 ':'; 11 '$'
    - 13-22: green digits; 23-32: red digits
    - 54-63: big green digits; 64-73: big yellow; 74-83: big red
    - 128-159: the compass strip, 32 headings starting at north
    - 160-169: white digits
  - WAYP2:
    - 0-7: lit arrows, clockwise from up; 8-15: dark arrows
    - 16-20: the labels REPAIR, PICK UP, WEAPON, EXIT, DROP OFF
    - 21: the point; 22-31: digits; 33-36: the battery gauge
  - SAVEFONT starts at the space character; its glyphs are 19 pixels tall.
- **Sky** (SKY, KSKY and so on). The skyline sits in the top 80 rows. It is drawn about 10 rows down and scrolls one pixel per pixel of view as the cab turns.

## A district
- **MAP.** u16 width, u16 height, then a u16 per square, row by row:
  - bits 0-6: the block
  - bits 8-9: a quarter-turn, (x, y) → (512 − y, x) per turn
  - bits 10-15: unused by drawing
- **BLK.** u16 1, u16 count (128), then (a, b, c, d) u16 per block. After that, each block's data in turn:
  - *a floors*, 18 bytes each: flag, texture, texture turn, height (signed byte × 4 + 20; smaller is higher), then 4 vertices of (x, y, 1) bytes × 32 units. A square is 512 units.
  - *b walls*, 18 bytes each:
    - n: signed segment count
    - a byte
    - i16 values: dx, dy, h, x, y, z
    - i16 kind
    - two bytes: the picture's set and sprite when kind > 0
    - Each segment hangs from height z down to z + h. When kind < 0 each segment takes its own style; −kind is the first.
  - *styles*: 2c bytes in four groups. The program only reads the first group and skips the other three. Each entry is (set, sprite): floors take entries 0..a−1 (the sprite is the floor texture), and walls follow in order. Set 0 is the floor picture; sets 1-15 are the district's 15 wall sheets.
  - *d objects*, 12 bytes each: x, y, z, sheet, picture, size.
- **Floor picture** (FLOOR, KFLOOR and so on): 320x200 with 64x64 textures, 5 across and 3 down. Its palette is the district's palette.
- **Wall sheets.** Fifteen per district, listed in the program:
  - Downtown: WALL1-15. Old Kemo: KWALL1-15. Projects: JWALL1-15. Wharf: WWALL1-15. Underground: SWALL1-15.
  - The Parklands: PWALL1-6, then POBJECT1-9 as sets 7-15.
  - Objects come from the 16th entry (OBJECTS, KOBJECTS and so on).
- **TEXTURE?.DAT.** Per wall sheet, a flag per picture: 1 see-through, 2 double sided, 4 animated.
- **DATA?.DAT.** The depth-shade colour that far things fade to. The program builds 16 shade tables from it.
- **BAY?.DAT.** 40-byte records, one per garage. The program writes them by scanning the map for garage blocks:
  - Downtown: 0x21 and 0x60
  - Old Kemo: 0x35, 0x36 and 0x77
  - The Parklands: 0x2c, 0x62, 0x6e, 0x72, 0x75 and 0x76
  - The Projects: 0x21 and 0x70
  - The Wharf: 0x21

  Each record holds: the turn + 1; the district; x and y as i32s, with a per-district offset; and a random number 1-19.
- **District names and order of play** (the program's list): Old Kemo (KCITY), Downtown Core (CITY), The Parklands (PCITY), The Projects (JCITY), The Wharf (WCITY), The Underground (SCITY).

## Words and numbers
- **ENC files** are XORed with 0x55 byte by byte.
  - FARE.ENC: 80 passengers. Each is a "/ NAME" line, then six quoted lines: asking, refused, accepted, grumbling, on time, late.
  - FARE0-4.ENC: each district's jobs, as A/B pairs. The first line starts with a two-figure code; the first figure is the kind (7 deliver, 5 bomb a place, 3 and 1 destroy, and others).
  - PW.ENC is the copy-protection table, in u16 groups (?, mph, weight, answer). It is not used.
- **ENEMY.ENC** is not XORed:
  - Three spawn lists of u16, each ending with 99, then a short table.
  - From u16 70: 21 records of (speed, gun, hit points, size, worth), matched to the program's 21 vehicle kinds: PUMTFR1, BOSSGUY1+2, CYCTSPR, 4X4SPR1, CYCTWIN, MAKOCAM, BTANKER1+2, CUBVSPR1+2, CAB1SPR, COMPSPR, OFF2, SPINSPR1+2, BLIMSPR1+2, FALCSPR, CHOPSPR1, RMBKSPR, NOMTSPR, TARGSPR1+2, YZBKSPR, MONSTSPR, JITNSPR.
- **SKIPIT.EXE texts:**
  - The start-up story, from "2022 AD".
  - Weapon King's goods and Repair Master's offers, as "#"-separated texts that run on one after another; a few stray bytes can stick to a text's start.
  - The garage names and the district names.
- **VOC.** Creative Voice files: 8-bit unsigned, rate = 1000000 / (256 − rate byte).
- **KEMOMAP1-4.ZZZ.** A 768-byte VGA palette, then packed picture data. Not read yet.

## Read from the running game (DOSBox debugger)
- The data object loads 0x1487C0 above its file address.
- The city number is the word at 0x9391A.
- The map's width is at 0x937BC and its height at 0x937C6.
- The map buffer pointer is at 0x932F8.
- The cab's five body points start at 0x930C8, the camera at 0x93474.
- The thing table starts at 0x8FC28, 0x7C bytes per thing. It holds x and y, a velocity, the kind (3 for a person) and a heading in degrees.

## CD music
- Track 2 starts with INTRO.FLI at start-up and stops at the menu.
- Old Kemo plays track 3 while driving. This was found by matching a DOSBox sound recording against each track.
