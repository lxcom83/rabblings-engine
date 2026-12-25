# Blade of Destiny: where every number comes from

The Rabblings Engine's Blade of Destiny player is a clean rebuild (Lucas, 23 Dec 2026). Every file offset, table
position and rule it uses is proved here from the player's own files (the English GOG release), the original running
in DOSBox, or our own disassembly of `BLADEM.EXE` / `GEN.EXE`. Nothing is taken from any other project's source, symbol
list or documentation. A number with no proof here is not used.

Tools: `re1/ov1.py` (BLADEM.EXE overlays and handler tables), `re1/chr_evidence.py` (hero records), DOSBox captures
(kept on our machine only).

## Hero record (`*.CHR`, 1754 bytes; the same record sits in saved games)
Checked on the six ready-made heroes (ARBOSH, HJALDIS, RHENAYA, TALIMEE, TAMION, YARANO) and on the copies in
`START___.GAM`.

| Bytes | Field | Proof |
|---|---|---|
| 0x00, 16 | name | readable, matches the names on the original's party bar |
| 0x10, 16 | alias | readable; equal to the name for all six |
| 0x21 | class 1-12 | the three heroes with spells (12, 8, 9) are exactly the three with astral energy |
| 0x22 | sex | 1 for Hjaldis, Rhenaya, Talimee; 0 for the men |
| 0x23 | height (cm) | the dwarf 130, the others 168-201; each inside its class's range in GEN.EXE (below) |
| 0x24, u16 | weight | (height - base) x 40 for every hero, the same rule as Star Trail |
| 0x26 | god 1-14 | in range for all |
| 0x27 / 0x28 u32 / 0x2c u32 | level, experience, money | level 1 and 0 experience on fresh heroes |
| 0x34 + 3k | attribute k: normal, now, change | good qualities 8-14, bad 2-8, now = normal on fresh heroes |
| 0x5e / 0x60 s16 | life max / now | dwarf 40, warriors 30, elves 25: equal to the class table's starting life |
| 0x62 / 0x64 s16 | astral max / now | 0 for non-casters, the class table's value for casters |
| 0x66 s8 | magic resistance | small values, varying with the attributes |
| 0x68, 7 / 0x6f, 7 | attack / parry per weapon group | 4-12, parry never above attack + 2 |
| 0x108, 52 s8 | skills | never below the class's base skills; 11-16 of them raised, the creation's spent budget |
| 0x13e, 85 s8 | spells | non-zero only for the three casters |
| 0x8a | place in the party 1-6 | in START___.GAM: 1 Arbosh, 2 Rhenaya, 3 Hjaldis, 4 Talimee, 5 Tamion, 6 Yarano, the order of the original's party bar in DOSBox |
| 0x7c | carries a kit | 1 once the saved game's heroes have their kit |
| 0x194 | magic school | 6 for Yarano, the only magician; 0 for the others |
| 0x196 + 14k | item slot k (23): u16 item, u16 count, ... | every hero in START___.GAM carries item 45 (FOOD PACKAGE) x 2; Talimee carries item 10 (ARROW) x 20 |
| 0x2da, 1024 | portrait, 32 x 32 | draws as each hero's face |

**Not yet proved** (left out of the clean reader until they are): 0x89, 0x7a, 0x7f, 0x80, 0xaa bits, 0xae + 5k
(illnesses), 0xd6 + 5k (poisons), 0x195, the item slot's bytes 4-8. All are zero on fresh heroes; they need a saved
game from later play, or the program's own code, to prove.

## Hero generator tables (`GEN.EXE`)
Found by content (a run of class numbers), not by address. Checked against the six heroes: each hero's starting life
and astral energy equal their class's entries (Yarano's 7 extra astral points are the magician's conversion), every
height falls inside its class's range, and no skill is below its class's base value.

## Saved game (`*.GAM`)
In `START___.GAM` (the party in the temple of Travia in Thorwal, per the original's screen): town 1 = Thorwal, year 15
(the intro's "It is the year 15"), a position and facing inside the town. The gods' favour block reads zero at the start
and is not proved yet.

## Program (`BLADEM.EXE`)
Borland C, FBOV overlays at 0x25f50 (133 rows, 99 overlay stubs).

- **Dungeon handlers:** a table of 15 far pointers at file 0x1fca0, one per dungeon, each into its own overlay (75-89).
  Each handler packs the party's square as level x 4096 + x x 256 + y (DS:0x2b9d level, DS:0x2b6c x, DS:0x2b6e y)
  and compares it square by square.
- **Routines the handlers call** (named from what their results do): 0:0x3ed3 sprintf; overlay row 95 entry 5 shows a
  text box; row 95 entry 6 asks yes or no and returns it; row 6 0x2f: random 1..n; row 101 entry 0 tests a hero's skill.
  The dungeon's texts are reached through the far pointer at DS:0xc2a9.

## Still to prove before release
Tables in `roa1.js` that came with the loader and are not yet proved here: the dungeon start squares
(`DUNGEON_START`), the square kinds (`DTILE`), the archive's file-name list and the saved game's favour block. Each gets
its proof (the program's own code or the original in DOSBox) or is replaced.

## Placeholders (roa1/roa1placeholders.js)
Talks, dungeon features (chests, levers, resting, splitting the party), road events and the endings are not decoded yet:
each says so in the game. Doors use our own interim rule (a door listed in the dungeon's data with a force, pick or
spell number is locked; that number is the test's penalty) until the program's door routine is decoded.

## Voices in battle (Lucas, 23 and 25 Dec 2026)
Blade of Destiny has no speech files. The Rabblings option "Spoken spells" takes Star Trail's: `SPEECH.DAT` holds the formulas of
85 spells, each in a man's (`MSPnn`) and a woman's (`FSPnn`) voice, and the two games number their spells the same way.
- **The player loads both games' files** for it; either two folders, or one zip with both games in it (Lucas: a smart
  user will merge them). The two share no game file names; Star Trail's `START.GAM` is not mistaken for this game's.
  The shared loading screen opens zips; this game still has its own opening page and moves to the shared one next.
- Classic stays silent, as the original. Without Star Trail's files the game plays the same, without voices.
- Written (`roa1options.js`, `speakSpell`): with both games' files loaded the right clips play. Not yet heard in a whole fight.
- To look into: which of Star Trail's 82 numbered sounds (`FXnn` in `FX.DAT`) belong to battles.
