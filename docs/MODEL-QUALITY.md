# How good a model must be, and how good it may be

The quality standard for every 3D model in the Rabblings Engine: aircraft, cockpits, ships, submarines, land vehicles,
soldiers, buildings, terrain and props. It sits beside `docs/MODEL-FORMAT.md` (the file, axes, names and how mods bring
models in). That page says how a model is put together; this one says how much detail it needs and how much it may have.

Written for our own work and for modders. Decided by the engine owner, 28 December 2026: low-quality stand-ins are fine
for now, but long-term models need a minimum quality, and there must be an upper limit too, because a battle with many
vehicles cannot give every one real-world detail without the frame rate collapsing.

## The four levels

Every model is one of these, and its art notes say which:

| Level | What it is | Who may make it |
|---|---|---|
| **Stand-in** | Anything that shows the right size and shape so the game can be played: boxes, our early script models, flat colour. No floor. | Anyone, any time |
| **Minimum** | The floor for a model we keep. A player looking at it at normal game distance sees the right machine, the right variant and the right paint. | Long-term models |
| **Target** | What we aim for in the player's own craft and anything seen close up. | Our finished models |
| **Ceiling** | The hard upper limit. A model over it is not used at that level of detail: the loader drops to its next detail level and the mod menu says why. | Nobody goes over |

A stand-in is always marked as one in the game's art notes, so it is replaced later and never mistaken for finished work.

## Detail levels (LOD)

One model, several copies at falling detail, all with the same origin, axes and named parts (`docs/MODEL-FORMAT.md`):

| File | Used for | Triangles |
|---|---|---|
| `<name>.glb` (LOD0) | close up, and the player's own craft | the table below |
| `<name>_lod1.glb` | middle distance | about a quarter of LOD0 |
| `<name>_lod2.glb` | far away | about a twentieth of LOD0, a few hundred at most; moving parts may be merged into the body |
| beyond that | a dot, a smudge of smoke or a flat card (impostor) | drawn by the engine |

`_lod2` is new on this page. A model without it uses its `_lod1` instead, and a model without either uses LOD0 at every
distance. Long-term models (Minimum and up) must have `_lod1`; the larger kinds (aircraft, ships, tanks, soldiers) must
have `_lod2` too.

**The engine picks a level by how big the thing is on screen, not by its distance in metres.** A plane seen through
binoculars, a periscope or a zoomed gun sight then shows its proper detail. Starting figures: LOD0 above about 150 pixels
tall, `_lod1` above 40, `_lod2` above 8, the dot or card below that.

## Triangle budgets, per model (LOD0)

| Kind | Minimum | Target | Ceiling |
|---|---|---|---|
| **Aircraft, WW1** (single and two-seat) | 3,000 | 8,000 to 12,000 | 20,000 |
| **Aircraft, WW2 single-engine** | 5,000 | 12,000 to 18,000 | 25,000 |
| **Aircraft, multi-engine** (bombers, flying boats, airships) | 8,000 | 20,000 to 30,000 | 40,000 |
| **Cockpit** (only one is drawn at a time) | 5,000 | 15,000 to 25,000 | 40,000 |
| **Small boats** (launches, barges, lifeboats) | 500 | 2,000 to 5,000 | 8,000 |
| **Merchant ships** | 2,000 | 6,000 to 12,000 | 20,000 |
| **Escorts and destroyers** | 4,000 | 12,000 to 20,000 | 30,000 |
| **Cruisers and capital ships** | 8,000 | 25,000 to 40,000 | 60,000 |
| **Submarine** (the player's boat; others use their LOD1 when far) | 5,000 | 15,000 to 20,000 | 30,000 |
| **Tanks and armoured cars** | 2,500 | 6,000 to 10,000 | 15,000 |
| **Lorries, cars, carts, guns, limbers** | 800 | 2,000 to 4,000 | 6,000 |
| **Trains** (per engine or wagon) | 800 | 2,000 to 5,000 | 8,000 |
| **Soldiers, crew, horses** (skinned) | 600 | 1,500 to 3,000 | 5,000 |
| **Buildings** | 200 | 1,000 to 3,000 | 6,000 |
| **Landmarks** (cathedrals, forts, large factories, bridges) | 1,000 | 4,000 to 10,000 | 15,000 |
| **Trees and hedges** | 150 | 500 to 1,500 | 3,000 |
| **Small props** (fences, posts, crates, sandbags, wire) | 12 | 50 to 200 | 400 |

These replace the single "Cost" line in `docs/MODEL-FORMAT.md`; that page now points here.

## Pictures (textures)

### What a model carries

| Level | Pictures |
|---|---|
| Stand-in | none, or flat colours |
| Minimum | base colour, plus a **normal map** for everything above small props |
| Target and up | base colour, normal, and one **ORM** picture: occlusion in red, roughness in green, metalness in blue (glTF's own packing, read by the engine's standard material) |

- **Base colour is sRGB; normal and ORM are linear.** Blender's glTF export sets this when the pictures are wired up
  through the Principled BSDF.
- **Normal maps are OpenGL style** (green up), as glTF expects.
- **Light and shadow are not painted into base colour**, except soft ambient occlusion in crevices on Minimum models
  without an ORM. The game lights the model by time of day and weather.
- **Wear and weathering are real:** mud on a tank's lower hull, oil streaks behind an engine, chipped paint on a
  walkway, faded fabric. Clean factory paint is a choice for a new machine, not the default.
- **Pictures are PNG or JPEG packed inside the `.glb`.** Compressed GPU textures come later, as an engine step; until then,
  memory is kept down by the size limits below.
- **Sizes are powers of two** (512, 1024, 2048) and square or 2:1.

### How big

| Kind | Minimum | Target | Ceiling, per picture |
|---|---|---|---|
| Aircraft, cockpits, submarines (the player's own craft may use two sets, such as hull and tower) | 1024 | 2048 | 2048, at most 2 sets |
| Ships (large ships may split into a hull picture and a superstructure picture) | 1024 | 2048 | 2048, at most 3 sets |
| Tanks and armoured cars | 1024 | 2048 | 2048 |
| Lorries, guns, trains | 512 | 1024 | 2048 |
| Soldiers and horses (one picture set per uniform, shared by every man in it) | 512 | 1024 | 1024 |
| Buildings (shared sets: brick, plaster, timber, slate) | 512 | 1024 | 2048 |
| Trees and props (shared sheets) | 256 | 512 to 1024 | 1024 |

`_lod1` and `_lod2` use the same pictures as LOD0 or a half-size copy, never larger ones. `_lod2` uses one material and one picture set, so it is one draw. A damaged copy shares its model's pictures rather than carrying its own.

### Picture memory, per model

Pictures cost far more than triangles: three 2048 maps take about 60 MB on the graphics card once unpacked. So each model also has a memory ceiling, counted for LOD0 with all its sets:

| Model | Ceiling |
|---|---|
| The player's own craft, or a hero model | 128 MB |
| Any other model | 32 MB, and its far copies a quarter of that |

On the Low quality setting the engine loads pictures at half size. Compressed GPU pictures (KTX2) are a later engine step that will cut these figures by about four times.

### Sharpness on the model (texel density)

A big picture spread over a big ship can still be blurry, so each kind has a density goal at LOD0:

| Kind | Pixels per metre |
|---|---|
| Soldiers' faces and hands | 1,024 |
| Soldiers' uniforms and kit | 512 |
| Cockpit panels and dials | 1,024 (dial faces are drawn by the game) |
| Aircraft, tanks, guns, vehicles | 200 to 300 |
| Submarine deck and tower | 150 to 250 |
| Large ships | 60 to 120 on decks, plating and fittings close to the player, from a shared tiling detail picture; the hull's own picture may be as low as 30 |
| Buildings | 128 to 256 (tiling sets) |

## Terrain

The ground is built by the engine (`world/country.js`, `flight/country.js`, `flight/land.js`) from the map's plan. What
artists and modders supply is its **surfaces**, and the models that stand on it.

Since a land game with tanks and soldiers is planned, the ground must look right at a man's eye height (about 1.7 m),
not just from the air.

| | Minimum | Target |
|---|---|---|
| **Each ground surface** (grass, pasture, ploughed, crops, mud, shell-torn, chalk, sand, snow, each kind of road, each kind of water bank) | a tiling set at 1024: base colour and normal | 2048: base colour, normal, ORM, plus a height picture for blending |
| **Seasons** | spring/summer and winter | all four seasons, plus wet and dry |
| **Sharpness, near** | 128 pixels per metre | 256 pixels per metre, with a fine detail picture layered over so it never shows a repeat |
| **Sharpness, from the air** | the map's own colours at 1 to 4 m a pixel | the same, blended with the surfaces |
| **Height grid, near the player on land** | 4 m | 1 to 2 m, with craters, trench walls and banks as cut-in shapes |
| **Height grid, far** | 32 m | 16 m |

Rules for terrain:

- **Surfaces tile without showing the join.** Check every set on a 10 x 10 repeat from above and at eye height.
- **Every surface has the same scale.** One metre of mud is the same size on the picture as one metre of grass, so the
  blends between them line up.
- **True sizes.** Roads, rail gauges, canal widths, trench depth (about 2 to 2.5 m, with a fire step) and the zigzag of
  traverses come from the period, not from what looks good from the air.
- **Things on the ground carry collision** (below), so tanks, troops and vehicles can use the world later without rework.

## What the land game needs, from every model now

So no model is made twice:

- **A collision copy:** a node named `collision`, made of a few boxes or simple closed shapes (at most 200 triangles),
- **Hidden nodes are hidden by name.** Every loader leaves `collision` and `walk` undrawn. They carry no picture of their own.
- **Eye places in the file:** a craft the player sees from inside or on deck carries empty nodes for its views, such as `eye_bridge`, `eye_uzo`, `eye_periscope` or `eye_pilot`, so each model sets its own eye heights instead of the game's code.
  never drawn. Buildings, walls, vehicles, ships and trees all carry one. A building that may later be entered keeps its
  doors and windows as gaps in it.
- **Hit areas for damage by part** follow `docs/DAMAGE-FORMAT.md`: each part that can be shot away is its own node.
- **Land vehicles name their moving parts:** `turret`, `gun` (elevation), `hatch_<name>`, wheels `wheel_l1`, `wheel_l2`
  ... `wheel_r1` ..., tracks `track_l` and `track_r` (their picture scrolls with speed), and empty nodes for crew places
  (`seat_driver`, `seat_commander`, `seat_gunner`) and exits (`exit_1` ...).
- **Soldiers share one skeleton** across every army and uniform, so one set of movements (walk, run, crawl, kneel, fire,
  throw, carry, fall) serves them all. Uniforms, kit and heads are swappable parts on that skeleton.
- **Ships and boats** mark where people stand and climb (`walk` shapes, `ladder_<n>`), for later boarding and crew.

## The battle budget: why not every model can be the best

One plane on a clear sky can be as detailed as we like. A battle with forty planes, a convoy, a moving front and a
thousand soldiers cannot. So the engine holds a **budget for the whole scene** and fits the models into it, rather than
trusting each model to be cheap.

### The budget, by quality setting

| Setting | For | Aim | Visible triangles | Draw calls | Picture memory | Hero slots |
|---|---|---|---|---|---|---|
| **Low** | phones and old laptops | 30 frames a second | 300,000 | 150 | 256 MB | 1 |
| **Medium** | most laptops | 60 frames a second | 800,000 | 400 | 512 MB | 4 |
| **High** | gaming desktops | 60 frames a second | 2,000,000 | 800 | 1 GB | 8 |

These are starting figures, to be measured on real machines and adjusted.

### How the engine keeps to it

1. **Hero slots.** Only a few things get LOD0 at once: the player's own craft always, then the nearest or most important
   (the target, a wingman, the ship being attacked). Everything else starts at `_lod1`, however close.
2. **Screen-size LOD**, as above, so far things fall to `_lod2` and then to dots and cards.
3. **Crowds are instanced.** Soldiers, trees, fences, crates and wrecks of the same kind are drawn in one batch. Instanced
   kinds must share one picture set per kind.
4. **The budget squeezes, it never pops.** When a scene is over budget, the engine lowers the switch-over sizes a little at
   a time (things fall to the next detail level sooner) rather than hiding anything that matters.
5. **What is out of sight is not drawn:** behind the camera, below the horizon, under the sea for a surface view, inside a
   closed hull.

Engine work done: `render/detail.js` (RabDetail) picks every level by size on the screen, with hero slots and the scene
budget above, for the scenery, the traffic, Sea's ships and Skies' planes. It loads `_lod2` where there is one (a scenery
or traffic pack's `<kind>_lod2` mesh; a model folder's `lods.json` lists the files). The scenery and traffic are crowds:
they go by screen size and the budget, not hero slots, and at the normal view switch where they did before. Still to do:
impostor cards (below 8 pixels the lowest copy is drawn, or the game's own dot), `_lod2` files for most models, the land,
which keeps its own chunk detail, a tiling detail layer on the standard material (Three.js r128 has none), compressed
pictures (KTX2), half-size pictures on Low, and reading each model's `eye_` nodes.

## Accuracy: historical machines are modelled from the real thing

These are historical games. A model of a real machine aims to be that machine, at that date, in that unit.

- **Shape and size:** span, length, height, hull lines and turret shapes within about 1% of the real figures, from
  published scale drawings, surviving examples, period photographs and manuals. Outlines matched to the drawings from
  three sides.
- **The right variant:** a Camel F.1 is not a 2F.1; a Type VIIB is not a VIIC; an early Mark IV is not a late one. The
  model's name says which.
- **The right paint for the date and place:** camouflage schemes, colours and weathering match the theatre and the year.
  Where a colour is argued over by historians, note the choice and why.
- **Sources written down:** every model's builder script in `tools/` (ours) or its notes file (a mod's) lists the
  drawings, books, museums and photographs used, and any guess made where the sources are silent.
- **Make your own.** References are for looking at. Never trace another game's model, never copy someone's paintwork into
  a picture, never put a photograph into a texture unless its licence allows it.

The machine must feel right in play too: the shape players know from photographs matters more than a rivet line nobody
will see.

## Offensive symbols: a clean version is always required

Some machines carried symbols that are offensive today, and in some countries illegal to show. Our rule, decided by the
engine owner on 26 and 28 December 2026:

1. **Symbols are never part of a model or its paint.** Every national marking, unit badge, tail marking, flag and ensign is a
   decal laid on by the game (`flight/markings.js` for aircraft; ships and vehicles to follow the same way), never painted
   into the base colour. The model's own paint is always clean.
2. **Every marking set comes in two forms:**
   - **Plain** (the default): complete and convincing without the offensive symbol, with a neutral stand-in such as a
     plain tail band, a unit number or a plain flag of the right colours.
   - **Historical** (the player turns it on): as it really was, every symbol included. Decided by the engine owner,
     28 December 2026: "the player can still choose to turn on historic mode and see them all".
3. **A model must look finished in Plain.** No blank square where a symbol was, no obvious gap.
4. **Screenshots, videos, store pages, menus and website images always use Plain.**
5. **What Plain leaves off:** Nazi symbols only. That is the swastika in any form, SS runes and other SS, party or police
   insignia, the Nazi party and Kriegsmarine flags, and unit badges built round those symbols. Everything else is shown
   as it was in both forms, including the German straight-armed cross and all Japanese markings and flags (decided
   28 December 2026). Any other case is decided by the engine owner and added here.
6. **Historical markings are kept in their own marking files**, separate from the Plain ones, so they can be left out of a
   download where a country's law requires it.
7. **Mods follow the same rule:** a mod that brings historical marking files must also bring the Plain form, and the game
   shows Plain unless the player has switched Historical on.

Laws on these symbols differ by country (Germany's are the best known) and change over time, so the Historical files
are checked for the countries the games are offered in before they go out.

## When a model is finished

A long-term model (Minimum and up) is finished when it has:

1. LOD0 within its kind's ceiling, and `_lod1` (and `_lod2` for aircraft, ships, tanks and soldiers);
2. the pictures for its level, at the sizes above, embedded in the `.glb`;
3. its named moving parts and its `collision` node;
4. its damaged and wreck copies where its game uses them (`docs/MODEL-FORMAT.md`);
5. its marking set in Plain, and its Historical form kept separate where one exists;
6. its sources written down;
7. a check in the game, side by side with photographs of the real thing, at the distance a player sees it and close up;
8. its line in the game's art notes, saying its level (Stand-in, Minimum, Target).
