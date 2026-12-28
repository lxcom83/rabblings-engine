# Sea's models: what each is, and its level

The art notes for the ship models in this folder (docs/MODEL-QUALITY.md: every model's level is written down, and a
stand-in is always marked as one). Used by Sea (`deep/`) and by Aces of the Deep on the Rabblings side
(`aotd/aotdview.js`, which draws the same files for the kinds of ship it has a model for). Both games show them only in
their Rabblings look; Classic Aces of the Deep draws the game's own shapes.

| Model | What it is | Level | LOD0 / `_lod1` / `_lod2` triangles | Pictures | Built by |
|---|---|---|---|---|---|
| `uboat-type-viic` | Type VIIC, early 1942: Turm 0 with the Wintergarten and one 2 cm C/30, 8.8 cm SK C/35, net cutter, jumping wires, twin screws and twin rudders | **Target** | 15,308 / 3,869 / 700 | two 2048 sets (hull, tower and guns: base, normal, ORM) and the 1024 deck-slat tile | `tools/rabblings_ship_hd.py -- viic` |
| `ship-corvette-flower` | Flower-class corvette, modified, 1942: long forecastle, 4-inch BL Mk IX, Hedgehog, 2-pdr pom-pom, two Oerlikons, Type 271 lantern, Western Approaches scheme | **Target** | 19,112 / 4,797 / 650 | two 2048 sets (hull, upperworks) and the 1024 steel-deck tile | `tools/rabblings_ship_hd.py -- corvette` |
| `ship-freighter` | Three-island tramp steamer of the 1930s, about 5,500 tons (the game's figures), in wartime grey, 1942 | **Target** (triangles a little over the Target range, inside the ceiling) | 12,512 / 3,149 / 499 | two 2048 sets (hull, upperworks) and the 1024 deck-plank tile | `tools/rabblings_ship_hd.py -- freighter` |
| `uboat-type-ixc` | Type IXC U-boat | Stand-in | about 2,600 / 870 / none | one 1024 colour picture | `tools/rabblings_ship.py -- ixc` |
| `ship-tanker` | Tanker, about 8,200 tons | Stand-in | about 3,000 / 1,000 / none | one 1024 colour picture | `tools/rabblings_ship.py -- tanker` |
| `ship-destroyer` | British fleet destroyer, about 1,350 tons | Stand-in | about 3,300 / 1,100 / none | one 1024 colour picture | `tools/rabblings_ship.py -- destroyer` |
| `ship-trawler-armed` | Armed trawler | Stand-in | about 2,300 / 770 / none | one 1024 colour picture | `tools/rabblings_ship.py -- trawler` |

Every Target model here also has its `_damaged` copy (holed at the waterline and scorched; the corvette's and the
freighter's foremast broken), a `collision` node (a few boxes, under 200 triangles, never drawn), `walk` (the decks people
stand on, never drawn) and `ladder_<n>` empties (the foot of each ladder, `extras.top` its top).

Plain markings: none of these models carries a flag, ensign, pennant number, name, emblem or national marking in its
paint. The U-boat's tower has no emblem (many boats carried one; it is left off, and the tower is finished without it).
Markings are for the game to lay on as decals, Plain by default (docs/MODEL-QUALITY.md, Offensive symbols).

Sources for each are written in its builder spec (`VIIC`, `CORVETTE`, `FREIGHTER` in `tools/rabblings_ship_hd.py`).
