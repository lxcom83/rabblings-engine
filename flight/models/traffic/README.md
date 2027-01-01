# Traffic models (ours)

Made by `tools/rabblings_traffic.py` (Blender as a Python module), painted from the scenery's sheet (`../scenery/scenery.jpg`).
Each `.glb` holds `<kind>` (near) and `<kind>_lod1` (far). Metres, Y up, the front to -Z, the origin at the middle on the ground.
Used by `flight/traffic.js` for `world/routes.js`'s movers (the mover's kind names its model; a train is a `locomotive` and `wagon`s,
a column is many `marcher`s). Shown in Rabblings Skies on both eras' countryside; `?traffic=off` leaves them out.

| Model | What it is | Triangles (far) |
|---|---|---|
| `lorry` | a three-ton lorry, canvas tilt over the load | 266 (10) |
| `cart` | a two-wheeled farm cart and its horse | 196 (10) |
| `staff-car` | an open staff car, its hood folded | 182 (10) |
| `locomotive` | a tank engine with its coal bunker | 478 (10) |
| `wagon` | a covered goods van | 162 (10) |
| `barge` | a canal barge, tarpaulins over its hold, a cabin aft | 52 (10) |
| `marcher` | one soldier on the march; his legs swing in the shader | 88 (10) |
