# Old 2D games on a flat field in the 3D scene (`render/field2d.js`)

For games whose original is a flat 256-colour picture. The game paints its own indexed pictures as it always did; the engine
shows each one as a flat sheet standing in the ordinary 3D scene (`render/view3d.js`). Seen straight on, every dot of the
original lands where it did. Because the sheets are in a real scene, the camera may lean over them (2.5D) and 3D things may
stand among them. There is no separate "2D engine".

**Opt-in.** A game that does not load `field2d.js` is not changed by it, and it changes nothing in `view3d.js`.

## Use

```js
const V = RabView3D.create({parent: holder, box: 4/3});   // the engine's own view
const F = RabField2D.create(V, {w: 640, h: 480});       // the game's own screen, in its dots; for 320 x 200 on a 4:3 screen add box: 4/3
const world = F.layer({name: 'world', rect: [60, 30, 520, 360]});
const glass = F.layer({name: 'glass', rect: [0, 0, 640, 480], order: 1, screen: true});
glass.hole([60, 30, 520, 360]);                         // the world is seen through this window in the frame
F.palette(rgb);                                         // 768 bytes, 0-255
world.write(pixels, 640, 60, 30);                       // colour numbers, dots to a row, where to begin
V.render();
```

| Call | What it does |
|---|---|
| `F.layer({name, rect, order, screen, clear})` | A sheet. `rect` is `[x, y, w, h]` on the game's screen, a higher `order` lies over a lower one, `screen: true` stays flat on the glass however the camera leans (frames, panels, words), `clear` is the see-through colour number |
| `layer.write(px, stride, x, y)` | New dots, copied; shown at the next picture |
| `layer.hole([x, y, w, h])` | A window cut in the sheet; `null` closes it |
| `layer.visible`, `layer.dispose()` | |
| `F.palette(rgb)` | The 256 colours of all sheets at once. Fades and turning colours cost one small upload, not a new picture |
| `F.style('orig')` | How the dots are drawn, for all sheets: `orig`, `smooth`, `scale2x`, `scale4x`, the styles of `render/upscale.js`. Done on the graphics card from the colour numbers, so fades and turning colours cost nothing more. First user: Entomorph |
| `L.move(x, y)`, `L.clear = n` | Puts a sheet elsewhere on the screen; gives it another see-through colour number |
| `F.place(element, [x, y, w, h], {least})` | Keeps a page element over a place on the game's screen, never smaller than `least` |
| `F.stand(object, x, y, up)` | Puts a 3D thing on the field at a dot of the screen |
| `F.rig({lean, turn, zoom, about})` | The camera. Nothing given: straight on. `lean` and `turn` are in degrees |
| `F.at(clientX, clientY)` | Which dot of the screen lies under a place on the page |
| `F.onField(clientX, clientY)` | The same through a leaning camera |
| `F.dispose()` | |

`RabField2D.dot` and `RabField2D.eye` are the sums behind them; `tests/field2d.js` checks them without a screen and `tests/field2d_page.py` in a browser, dot for dot.

## The expansion spec, point by point

GHunt's "Modular 2D/2.5D & Mixed-Media Support" was a list of discussion points. What came of each:

| Point | Here |
|---|---|
| Camera rigs (3D, flat 2D, between the two) | One camera with `F.rig`. Straight on is the flat rig, leaning is 2.5D, and a 3D game keeps its own camera |
| Render layers | `F.layer` with `order` and `screen` |
| 3D things in a 2D game | `F.stand` |
| Indexed colours on the graphics card | `F.palette`, one table shared by all sheets |
| 2D collision (circles and boxes) | Left with the game. Entomorph's own walking maps and boxes have to be the original's to the dot, so a shared one had nothing to do here yet |
| `packs/<game>/pack.json` | Not used. Settings are YAML in `rulesets/<game>/`, as the master rules say |

## Painted ground (`render/ground2d.js`)

For old games whose land is a map of small square tiles. The game says what each dot of its tiles is (grass, water, earth, wood, rock,
road, paved, or "keep": a house or a sign), and the graphics card paints the same land, in the same shapes and places, with the shared
Rabblings ground pictures in `art/land/`. The walking rules are not touched: only the picture changes. Trees and boulders are kept whole
at the edge of a wood, and each has a tint of its own, so a large wood does not look like wallpaper. Kept dots are the original's own,
four times as large with their steps rounded.

```js
const G = RabGround2D.create(F, {rect: [x, y, w, h], onReady: redraw});     // F: a RabField2D field
G.sheet(tiles, colours, (tile, colour, x, y, dots) => RabGround2D.KIND.GRASS);   // once for each tile sheet
G.show((tx, ty) => tileNumber, landX, landY);                                    // whenever the view moves
```

- Figures go on a layer of their own above it (`order: .5`, with a see-through colour).
- Until the pictures have loaded, `G.ready` is false and the game shows its own land.
- `tools/landart.py` makes the files in `art/land/` ready from 1024 x 1024 seamless paintings (made for Rabblings with Gemini, 1 January 2027).
- First user: BattleTech (`battletech/btground.js` tells the kinds apart, for the Amiga and DOS sheets).

## Raised towns (`render/town3d.js`)

Old games drew houses at a slant: the roof moved up and left, the walls below and right of it. From which squares are roof and which are
wall, `RabTown3D.plan` works out each house's shape: a roof is as high as the walls before it are deep, and deep walls become terraces. A
house stands on just the squares it had, so the walking does not change. The game brings one table (`battletech/bttown.js`): for each tile
its part (roof, wall, low), its pictures (names in ATLAS), and what stands on it (a piece of the kit).

- `art/town/town.jpg`: the shared walls and roofs, put together by `tools/townart.py`; `art/town/town-kit.glb`: domes, dishes, cranes, doors,
  fence posts, made in Blender by `tools/rabblings_town.py`.
- `cut(x, y, r)` sees through what stands south of a place, so that nobody is lost behind a house. `glide` moves it with the land between steps.
- `F.daylight(on)` (field2d.js) lights all 3D things on the field alike.

## Standing woods (`render/wild3d.js`)

Trees and boulders as 3D things, one for each that the painted ground draws, in the same place (`art/land/things.json`, written by
`tools/landart.py`), so the painted and the standing look are the same land. `G.bare = true` leaves them off the painting. Trees lean away from
what walks through (`frame(dt, feet)`) and come up again behind it. The models are `art/land/wild.glb` (`tools/rabblings_wild.py`, Blender).

## Whole looks

A game may give its options `looks` (`ui/menu.js`): one choice at the top of the menu in the slider's place, such as Classic, 2D and 3D. Each is a set
of the switches below it, and only changes what is seen: the game's rules never ask which look is on.

Fences in raised towns: a tile with `post` gets an insulator on each side that has a `wire` tile, and `wire` tiles carry two arcs of light, thrown anew several times a second (held still for players who ask for less motion).
