# The Rabblings level format (`rabblings-level/1`)

One file format for the ground of any Rabblings game: the rooms and storeys the map editor makes, and open land with
hills, rivers, fields, towns and airfields. Rabblings Skies is the first game to fly over it; a walker game (in the style
of the big-robot games), a tank game or a boat game can read the same file. The reader and checker is
`levels/level.js` (`RabLevel`, in the browser and in node); the land generator is `levels/landgen.js` (`RabLandGen`).
Nothing in it belongs to any one game.

## Why it is like this

- **Text, and readable.** A level is a JSON file (YAML is read too, when `mod/yaml.js` is loaded). Places, objects,
  points and lines are written one to a line, so a person can read a level, change a town's name or move a hangar by
  hand, and a change shows as a line or two in a diff.
- **The big grids are packed.** A 40 km map at a cell every 100 m has 160,801 heights and 160,000 land types. Written
  out as numbers that would be over a megabyte. Heights are packed as *delta* (each a whole number of steps, 0.1 m
  unless said, written as the change from the one before; smooth ground changes little, so most changes take one byte;
  then base64). Land types are packed as a *run-length text* (`40g12f3o`: forty grass, twelve fields, three forest),
  which is short for real country and still readable. The first Skies level is about 300 KB in all.
- **One cell size for each level.** A 100 km flight map can use cells of 200 m, a 10 km walker map cells of 10 m; the
  rest of the format is in metres and does not change.
- **Separate objects.** Towns and airfields are not painted into the ground: each building, tree and unit is an object
  with a kind, a place, a heading and a scale, so a game can draw it as a model and a plane can land among them.
- **The sea is land too.** Heights may be negative: a sea bed is a height below the water level. A level may be
  mostly sea, with coasts, harbours and islands. Nothing assumes the ground is above water, or that anything flies.
- **Open lists.** Land types, kinds of place, object, line, point and area are open: a game reads the ones it knows
  and keeps the rest. A level made for one game loads in another.

## Places on the map

Metres. `x` east and `y` north, from the map's south-west corner (`land.origin` moves that corner). Heights (`h`, `z`)
are metres above sea level, negative below it. Headings are degrees clockwise from north. A game's own world may be
laid out differently (the flight games use x east, y up, z south: `RabLevel.world(x, y, h)` gives `[x, h, -y]`).

## The file

```json
{
 "format": "rabblings-level/1",
 "id": "vale", "name": "The Vale", "author": "Rabblings", "about": "...",
 "era": "ww2",
 "lines":   [ {"kind": "river", "id": "river", "name": "The Wend", "width": 90, "points": [[8500, 40000], ...]} ],
 "places":  [ {"kind": "airfield", "id": "ashby", "name": "Ashby Field", "side": "blue", "x": 8000, "y": 8500, "h": 126.5, "r": 1200,
               "runways": [{"x": 8000, "y": 8500, "length": 1400, "width": 50, "heading": 70}]} ],
 "objects": [ {"kind": "hangar", "x": 7840, "y": 8270, "heading": 160, "scale": 1, "place": "ashby"} ],
 "points":  [ {"kind": "nav", "id": "east-gate", "name": "East gate", "x": 30000, "y": 20000} ],
 "areas":   [ {"kind": "zone", "id": "flak-wendham", "name": "Guns at Wendham", "x": 28300, "y": 12600, "r": 1800} ],
 "scatter": [ {"kind": "woods", "on": "forest", "seed": 4418, "edge": 0.0167, "inside": 0.0038},
              {"kind": "hedges", "on": "fields", "seed": 4420, "gap": 0.12, "trees": 0.07} ],
 "damage":  {"scenery": [{"id": "obj:12", "kind": "cottage", "how": "wreck", "x": 18820, "y": 73.8, "z": -25230, "h": 160, "s": 1}],
             "craters": [[18830, 25210, 6.5]], "bridges": ["bridge:bridge-2"]},
 "land": {
  "size": [400, 400], "cell": 100, "origin": [0, 0], "water": 0,
  "generator": {"seed": 4417, "height": 420, "hills": 9000, "roughness": 0.55},
  "heights": {"encoding": "delta", "step": 0.1, "data": "...base64..."},
  "types": {"encoding": "rle", "names": ["grass", "fields", "forest", "mud", "water", "snow", "sand", "concrete", "town", "rock"], "data": "40g12f3o..."}
 },
 "rooms": { "maps": [ ...the map editor's rabblings-map/1 maps... ], "start": {...} }
}
```

A level has `land`, `rooms`, or both. Every list may be left out (it is then empty).

### `era`

Optional: the years the level was made for, `"ww1"` (1917-18) or `"ww2"` (1943-44). It is only where a game starts when
nothing else says (a level opened on its own in Skies is flown as a free flight of that era, with the other a button away):
a mission's own `era` comes first (`docs/MISSION-FORMAT.md`), and one level serves both. Flown in another era than its
objects were set down for, a game dresses it to suit (`flight/world.js`, `ERA`). In `ww1`:
- the runways are not drawn: the airfield is its grass, and wheels roll on grass everywhere (`surfaceAt`);
- a `hangar-steel` becomes a `hangar-canvas`; `nissen` huts and the `control-tower` are left out;
- everything else stands as it is: the wooden and canvas hangars, the windsock, the villages, the woods.

An object may also say outright which era it belongs to, `"era": "ww1"`: it is then left out of any other, and never
changed. An object left out keeps its number, so `obj:<n>` names the same thing in every era and damage carries across.

### `front`

Optional: a front line across the level between two sides, which moves with a campaign's date (`levels/front.js`,
`RabFront.level(level, date)`). Our own levels are made-up country, so this is how a Great War campaign's front, which
moved through 1914-18, is laid across one.

```json
"front": {"sides": ["blue", "red"], "name": "The line",
          "points": [[40500, 1500], [35000, 7400], [30000, 12100], [21000, 21200], [1500, 40500]],
          "shifts": [{"from": "1914-10", "by": 0, "name": "Dug in"}, {"from": "1917-03", "by": 3500, "name": "Their withdrawal"},
                     {"from": "1918-06", "by": -4200, "name": "Their offensive at its height"}, {"from": "1918-11", "by": 7000}]}
```

| Field | |
|---|---|
| `sides` | `[left, right]`: the side whose ground is on the left walking the line from its first point to its last, and the other |
| `points` | the line, `[[x, y], ...]` in metres |
| `lines` | instead of `points` and `shifts`: whole dated lines, `[{from: 'yyyy-mm', points, name}]`, each holding from its month until the next |
| `shifts` | `[{from: 'yyyy-mm', by, name}]`: from that month the line stands `by` metres toward the right side's ground (the left side gains; negative: the right side gains), until the next entry |
| `toward` | optional `[dx, dy]`: the way a shift moves the line (default: square to the line from its first point to its last, toward the right side) |
| `name` | what the line is called on a briefing map; a shift's or a dated line's `name` is used while it holds |

The Vale's front (`tools/make-skies-level.js`) is dug in across the middle and moves as the real Western Front did, scaled
down (the Vale is 40 km across): forward in late 1916, well forward with the German withdrawal of March 1917, back past
Wendham in the spring offensive of 1918, and forward past Millbrook and Wendham by the Armistice. The airfields stay on their
own sides throughout.

### `land`: open ground

| Field | What it is |
|---|---|
| `size` | `[cells across, cells up]`, whole numbers, 1,024 a side at most (a larger level is refused when opened) |
| `cell` | the side of a cell in metres |
| `origin` | the map's south-west corner in metres (default `[0, 0]`) |
| `water` | the water's height in metres: below it is sea, lake or river |
| `heights` | the corners' heights, `(across + 1) x (up + 1)` of them, row by row from the south, each row from the west. Between corners the ground is two triangles a cell, split from the south-west corner to the north-east, as `flight/land.js` draws it (`RabLevel.heightAt`) |
| `types` | each cell's land type, row by row from the south, by `names` (default the list below); `letters` may give the run-length letters if a game adds types of its own (a type not in the list gets a capital letter) |
| `generator` | optional: how the land was first made, for the record (the grids are what count) |

The land types: `grass`, `fields`, `forest`, `mud`, `water`, `snow`, `sand`, `concrete`, `town`, `rock`. In the run-length
text they are `g f o m w n s c t r`.

Packings (`RabLevel.encode`, `RabLevel.decode`): `delta` (above), `rle` (above), or `list` (plain numbers, handy for a tiny
level written by hand: `"heights": [0, 0, 1, 2]`).

### `lines`

Roads, lanes, railways, rivers, canals, walls, hedges, power lines: `kind`, `points` (`[[x, y], ...]`, two or more), `width` in
metres, and an `id` and `name` if wanted. A `lane` is a village's side street (the generator's `village` lays them out). A river line is where the water runs; the land under it is cut below the water
level by the level's maker (the generator's `river` does both). A `stream` or a `canal` is narrower and is not cut into the
land: a game lets its bed into the ground where it is drawn near (`world/country.js`, `flight/country.js`). Any water line may
say its kind for the land games, `water: deep | bank | ford` (else by its width, `world/country.yaml`).

### `places`

Things with a name that missions and maps talk about: `kind` (`airfield`, `town`, `bridge`, `target`, `harbour`, `base`,
...), `id`, `name`, `x`, `y`, and more by kind:
- `r`: how far the place reaches, metres;
- `side`: whose it is;
- `runways`: rectangles, each `{x, y, length, width, heading}` (its middle, its size, the way it points);
- a bridge: `heading`, `length`, `width` and the `line` it carries.

### `objects`

Everything that stands on the land as a thing of its own: buildings, trees, wrecks, units waiting to be placed.
`kind`, `x`, `y`, optional `z` (height, else on the ground), `heading`, `scale`, `id` (optional: else it is known by its
place in the list, `obj:<n>`), `place` (the id of the place it belongs to) and `era` (optional: only in that era, see above). A game draws a kind it knows as its model,
and may leave out a kind it does not. A building's `heading` is the way its front (its door) faces.

The kinds with models of our own (`flight/models/scenery/`, made by `tools/rabblings_scenery.py`; each has a far copy, and
each building a wreck):

| | kinds |
|---|---|
| trees | `tree-oak`, `tree-beech`, `tree-poplar`, `tree-pine`, `tree-orchard`, `tree-stump` (shell-blasted), `hedge` (a 10 m piece, laid end to end); `tree` is any broadleaf |
| village | `cottage`, `cottage-b` (cream walls, slates), `farmhouse`, `barn`, `terrace` (a row of three), `church` (with its steeple), `shop` |
| airfield | `hangar-canvas` (a WWI Bessonneau), `hangar-wood`, `nissen`, `hangar-steel` (WWII), `control-tower`, `windsock`, `fuel-tank` |
| military | `gun-pit` (sandbagged, with its gun) |

Older levels' kinds are read as the nearest of these: `house` a cottage, `hangar` a steel hangar, `tower` the control
tower, `tank` a fuel tank, `hut` a Nissen hut, `tent` a canvas hangar, `shed` a barn.

### `scatter`

Things too many to list one by one, made when drawn from a seed, the same every time, piece by piece near the camera
(`flight/scatter.js`): `kind`, `on` (the land type they stand on), `seed`, and by kind:
- `woods`: trees through the land type (`forest`), `edge` trees a square metre at a wood's edge (1/60), thinning to
  `inside` further in (1/260); `trees` the mix, `{"tree-oak": 4, "tree-beech": 3, "tree-pine": 2}`;
- `hedges`: 10 m hedge pieces along the edges between fields (and between fields and grass), `gap` the share left open
  for gates (0.12), `trees` the share of pieces with a hedgerow tree (0.07);
- anything else: `per_cell` of that kind in each cell of the land type (on average; fractions allowed), as
  `{"kind": "tree", "on": "grass", "per_cell": 0.25}` for lone trees in the meadows.
None stands on a road, lane, railway, runway or building. A game whose ground blends its land types with wandering
edges says where it looks a place up (`warp`), so the woods stand where its woods are drawn.

### `damage`

Optional: what is knocked down, the way a game keeps it after a fight (`RabFlyWorld.damage()`), so a level can be saved
as it was left, or a campaign carry it on:
- `scenery`: `[{id, kind, how, x, y, z, h, s}]`, each thing down, by its id (an object's `id` or `obj:<n>`, or the id the
  scatter gave a tree or a hedge piece), `how` `wreck` (its wreck is drawn, a tree its burnt stump) or `gone`; `x, y, z`
  its place in the game's world (y up), `h` its heading and `s` its scale, so it is drawn without building its piece;
- `craters`: `[[x, y, r], ...]` in map metres: scorched marks on the ground (only marks: the land's heights are not dented);
- `bridges`: the bridges down (`bridge:<place id>`).

### `points` and `areas`

Named points (`kind`, `id`, `name`, `x`, `y`, optional `z`): nav points, waypoints, spawn points, a submarine's
rendezvous. Areas: the same with a circle (`r`), a rectangle (`w`, `h`, `heading`) or an outline (`points`): sectors,
patrol areas, minefields, anti-submarine nets, no-go zones.

### `rooms`: the map editor's maps

The map editor (`editor/model.js`) saves a game as `{format: 'rabblings-mod', maps: [...], start}`, each map a
`rabblings-map/1` grid of storeys. A level of rooms carries those maps **exactly as the editor saves them** in
`rooms.maps`, with the editor's `start`; nothing in them is changed or renamed, so Ascension's maps and the editor go on as
they are. A level may have both: rooms (a bunker, a hangar inside) and the land around them.

## Ships, submarines and the sea (later)

A submarine game is planned. Nothing here assumes everything flies or stands on land:
- a level may be mostly sea, its sea bed a grid of negative heights under the water level, with coasts and harbours;
- harbours are places (`kind: "harbour"`), minefields and nets are areas (`kind: "minefield"`, `kind: "net"`);
- objects and points may carry a height or a depth (`z` below the water is a depth);
- every kind is an open word.

## Loading a level

```js
RabLevel.load(url)          // fetched
RabLevel.fromFile(file)     // a file the player chose (an <input type="file">)
RabLevel.parse(text)        // from text
RabLevel.validate(level)    // [] or the problems, each "where: what is wrong"
RabLevel.stringify(level)   // the text to save
```

Rabblings Skies opens a level from **Open file** on its menu, or from the address: `skies/index.html?level=<url>` (a level on its
own is flown as a free flight from its first airfield).

## Making land: `levels/landgen.js`

`RabLandGen.generate({seed, size, cell, water, height, hills, roughness, forest, fields, snow})` makes a level's land
from a seed: the same seed and settings give the same land, bit for bit, everywhere (our own random numbers, no
`Math.random`). Then by hand: `river(land, points, {width, depth, valley})`, `flatten(land, rect, {margin})` (an airfield,
a town's square), `paint(land, shape, type)`, `village(land, {x, y, r, seed, roads, n})` (a village along the roads
through it: the church in the middle, terraces and shops near it, cottages, farms with barns and orchards further out,
lanes off the roads), `houses(land, {x, y, r, seed})` (an older town of radial streets), `trees(land, {...})` (a copse or a
row), and the scatter's `woods(land, rect, {...})` and `hedges(land, rect, {...})`, which give the same trees and pieces
for a seed however the land is asked for, piece by piece. It may become the map maker's Land mode.

The first Skies level, `skies/levels/vale.json`, is made by `node tools/make-skies-level.js`: the generator's land from
seed 4417, then the river, the two airfields (hangars, a tower, Nissen huts, fuel, gun pits), three villages along the
roads, a railway, bridges, a depot, copses and rows of poplars, the woods, hedges and lone trees as scatter, points and
areas set down by hand in that script. `tests/level.js` checks the generator still makes the same land.
