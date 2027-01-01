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
