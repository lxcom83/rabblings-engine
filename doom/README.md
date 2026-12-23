# Doom in the Rabblings engine

Doom II, Final Doom (TNT: Evilution, The Plutonia Experiment) and The Ultimate Doom, from the player's own WAD.
Open `doom/index.html`, choose the game's folder or its WAD, and play.

- `dassets.js`: the game's pictures, colours, light tables and sounds.
- `dmain.js`: the game page (start-up, menus, the maps, the status bar, pickups, doors).
- `rulesets/doom/`: `rules.yaml` (the player, menus, map order, status bar) and `things.yaml` (every thing a map places).
- Tests: `node tests/doom.js` (hand-made data only).

Status: Stage 2 in progress. See `ORIGINAL-VS-OURS.md` for what matches the original and what is still to come.
Shared with Ascension's map import: `import/doom/wad.js` (maps) and `import/doom/wadmesh.js` (building the level).
