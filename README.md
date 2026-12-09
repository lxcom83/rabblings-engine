# Rabblings Engine

A first-person 3D engine for the browser, built on Three.js. It is planned to run three things. Only the first exists so far:

1. **Doom maps (working, in the Map Lab).** Load your own Doom, Heretic or Hexen maps (`.wad` or `.pk3`) and walk them with Rabblings materials, or with the file's own art.
2. **World of Xeen (planned).** Play Might and Magic: World of Xeen from your own game files, with its own rules, art and story. You walk freely like the later Might and Magic games instead of stepping square by square, and a Classic mode keeps the original one-square steps.
3. **Our own games (planned)**, starting with a Rabblings Ascension demo.

We ship no maps, art, music or text from any other game. Players load files they own, and those files stay on their device.

## Making games

- `docs/MODDING.md`: the game format (YAML files in a zip) that the map builder saves and loads, with examples from the sample game.
- `docs/AI-GUIDE.md`: rules, a template that loads cleanly, and a checklist for AI helpers writing games.
- `docs/index.html`: both guides as one web page, with the example games as zips. Made by `node tools/build_docs_site.js`: run it after changing the guides or the sample game.

## Folders

| Folder | What it holds |
| --- | --- |
| `import/doom/` | Doom-engine map reader (`wad.js`), level builder (`wadmesh.js`) and the Map Lab test page (`wadlab.html`) |
| `xeen/` | World of Xeen player (being built; see its README) |
| `tests/` | Node and browser tests. They use hand-made test files, never game files |

## Map kinds

The engine builds every world from three kinds of map, joined by doorways:

| Kind | Used for |
| --- | --- |
| Rooms (floor and ceiling heights per room, Doom style) | Doom maps, Ascension dungeons |
| Tile grid with smoothed terrain | Xeen outdoors |
| Tile grid rooms | Xeen towns, castles and dungeons |

## Tests

```
node tests/wad_fixture.js <dir>
NODE_PATH=<folder with three> node tests/wad.js
python3 tests/wad_lab.py <dir> <three r128 three.min.js>
```

## Licence

PolyForm Noncommercial 1.0.0, the same as Rabblings. See `LICENSE.md`. All code is our own. The Xeen player does not copy code from ScummVM or other projects.
