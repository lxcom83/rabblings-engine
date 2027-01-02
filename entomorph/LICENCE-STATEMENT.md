# Entomorph: what was read, used and written

- **Read:** the engine owner's own copy of the CD (Windows version 1.0, 21 September 1995): its data files, its `README.TXT`, and its program
  `PLAGUE.EXE`, disassembled on our side to learn the rules. The original was also run in Wine and watched, both by picture and by reading its memory
  while it ran the same steps as ours.
- **Not read:** no source code of the game, and nobody else's rewrite, decompile, tool or format description. None was found or needed.
- **Used:** the engine's own shared modules and Three.js as the engine carries it, and PDF.js (Apache 2.0, in `lib/pdf` with its licence) to show a manual the player supplies. No other library.
- **Written by us:** everything in `entomorph/`, `rulesets/entomorph/`, `tests/entomorph.js`, `tools/ento_ruleset.js`, `render/field2d.js`, `render/paint8.js`,
  `input/finger.js` and `import/cue.js`, `gamedisc.js`, `iff.js`, `macfont.js`, `winres.js` and `rar.js`. `rar.js` follows RARLAB's published
  notes for the archive's layout; the packing itself is not described there, so that part was written from general knowledge of the format and proved on archives of
  our own. No unpacker's source was opened for it, and it cannot make archives. No program code of the original was copied or translated line by line into these files. The rules were written down in our own
  words first and the code written from those notes.
- **Not included:** no picture, sound, music, film, map, script or story text of the game. The ruleset holds numbers and the names of things.
- **Tools used to work it out:** Python with capstone (disassembly), a small reading aid of our own that prints the disassembly more readably
  (private, not shipped), Wine, and a small hook of our own that let the original be moved on one step at a time.
