# Our 3D models, and how mods change them

Every 3D model the Rabblings Engine draws (aircraft, cockpits, ships, craft, UFOs, buildings, vehicles, trees) is one of
ours, made by our own Blender scripts, and every one of them is open to modders: they may edit ours or bring new ones,
and a game takes them in through its YAML rules. This page is the standard for both.

Decided by the engine owner, 27 December 2026: "we should assume modders at some point will want to edit our models and
bring new ones back into games via the yaml format".

## The promise to modders

1. **Every model has a name**, its file name without the ending (`sopwith-camel-f1`, `ufo-warden`, `church`). A game's
   rules refer to models only by name.
2. **A mod's model of the same name replaces ours** everywhere that game uses it. A new name is a new model, which the
   mod's own YAML then gives to a new entry (a new plane, ship, UFO or building).
3. **The rules say which model an entry uses** (`model: "sopwith-camel-f1"`), so a mod can also point one of our entries
   at a different model without touching its figures.
4. **Our sources are open:** each model is made by a script in `tools/` (below), so a modder can open our `.glb` in Blender,
   change it and export it again, or change the script's figures and build it afresh.
5. **Models are data, never code.** A model is one `.glb` file. The engine never runs anything from a mod and never fetches
   anything for one.

## The file

- **One binary glTF (`.glb`)** with everything packed inside it: its shapes and its pictures (Blender's glTF export,
  format "glTF Binary"). A model that names any other file, by web address or by path, is not used: the mod's change list
  says so in words, and our own model stands in.
- **No Draco compression** (the engine's loader does not read it).
- **At most 32 MB a model**, as the mod loader's limits say (a goal: a bigger one loads with a note).
- **Make your own shapes.** Do not copy another game's models. Historical aircraft, ships and buildings are fine to model
  from the real thing.

## The conventions, for every kind

- **Scale:** metres.
- **Axes:** glTF's own: +Y up, the front (a plane's nose, a ship's bow) towards **-Z**, the right side towards +X. In
  Blender: front along +Y, top along +Z, exported with "+Y Up".
- **Origin:** the middle of the thing: a plane's centre of gravity, a ship's middle at the waterline, a building's middle
  at ground level.
- **Moving parts are their own nodes**, named as below, each turning about its own X axis through its own origin.
- **Detail levels:** copies for further off are second and third files named `<name>_lod1.glb` and `<name>_lod2.glb`
  (fewer triangles, same origin, axes and part names). No `_lod2`: the `_lod1` is used instead; no `_lod1` either: the
  full model at every size. A folder's `lods.json` lists which copies are there (the engine fetches only those).
- **Damaged and wrecked copies:** `<name>_damaged.glb` (a ship or building hit but standing) and `<name>-wreck.glb` (a
  crashed craft or UFO, its origin on the ground it lies on). If a mod brings none, the game shows its own effects on the
  whole model.
- **Cost and quality:** the triangle and picture budgets for every kind (minimum, target and ceiling), the detail levels
  (`_lod1`, `_lod2`), the battle budget, accuracy and the Plain/Historical marking rule are in `docs/MODEL-QUALITY.md`.
- **Materials by name:** a material whose name holds `glow` is a lit panel (the game can pulse or dim it); `burner`
  brightens with the throttle (jet nozzles); `glass` is drawn see-through.
- **No markings painted in the model's picture.** Roundels, crosses, numbers and squadron colours are laid on by the game
  (`flight/markings.js`), so one model serves every side and every era. In the WW2 games no Nazi symbols are drawn at all
  for now.

## The named parts, by kind

### Aircraft (`flight/planemodel.js` moves them; the builder is `tools/rabblings_plane.py`)

| Name | What the game does with it |
|---|---|
| `body` | the airframe |
| `prop` (and `prop2`, `prop3`, `prop4` on more engines) | turned with the throttle, with a blur disc at speed; held still when that engine stops |
| `aileron_l`, `aileron_r` (and `aileron_l2`, `aileron_r2` on a biplane with ailerons on both wings) | moved by the stick |
| `elevator` | moved by the stick |
| `rudder` (and `rudder2` on twin fins) | moved by the rudder |
| `flaps` | lowered 0 to 1 (leave out on a plane without flaps) |
| `gear_l`, `gear_r` | raised and lowered (leave out on a plane whose wheels stay down: they are part of `body`) |
| `canopy`, `cannons` | as named |
| `ring` with `rear_gun` on it | a two-seater's gunner: the ring turns about its X axis (pointing up), the gun about its own (across) |
| `turret_<name>`, carrying `turret_<name>_glass` and `turret_<name>_guns` | a bomber's turrets, turned the same way |

When damage by part (`docs/DAMAGE-FORMAT.md`) shoots away an aileron, the elevator or the rudder, that node is hidden. So a
modder who wants a part to be shot away separately makes it its own node of that name.

### Cockpits (planned with the first cockpits we make)

A cockpit is `<plane>-cockpit.glb`, its origin at the pilot's eye, facing -Z. Its instrument board is a node named
`panel`, a flat face whose picture the game draws the dials on; each dial's place is a small empty node named
`dial_<kind>` (`dial_airspeed`, `dial_altimeter`, `dial_rpm`, `dial_compass`, ...) whose position and size (its X scale,
metres across) say where the face goes. Gun sights are nodes named `sight`. The faces themselves are ours, drawn by
`tools/rabblings_insignia.py`, and a mod may bring its own pictures for them (see each game's art notes).

### Craft and UFOs (Earth Defence; the builder is `tools/rabblings_craft.py`)

See `docs/EDEFENCE-MODDING.md`: `aileron_l`, `aileron_r`, `elevator`, `rudder`, `flaps`, `gear_l`, `gear_r`, `gear_n`,
`hp_1` to `hp_8` (a missile on each hardpoint), `nacelle_l`, `nacelle_r`, `rotor_l`, `rotor_r`, and a UFO's `spin`.

### Ships (Sea; the builders are `tools/rabblings_ship.py` for the stand-ins and `tools/rabblings_ship_hd.py` for the Target models)

`prop` (or `prop_l` and `prop_r` on twin screws), turned with the speed; `rudder` (and `rudder2` where there are twin
rudders, one behind each screw, as on the Type VIIC: each turns about its own stock); a submarine's diving planes
`planes_bow` and `planes_stern`; `radar` and `rangefinder` (turning); deck guns `gun_1`, `gun_2` and so on. A damaged copy
is `<name>_damaged.glb`. The page that moves them is `deep/dpmain.js`.

The nodes that are never drawn (docs/MODEL-QUALITY.md, What the land game needs): `collision` (a few boxes) and `walk`
(the decks people stand on) carry a material that is cut away completely (alpha 0, `alphaMode` MASK), so even a loader
that does not know them draws nothing; `deep/dpmain.js` also hides them by name. `ladder_<n>` is an empty node at the
foot of a ladder, with the ladder's top in its `extras.top` ([x, y, z] in the model's own glTF axes, metres). A model may have
`eye_bridge`, `eye_uzo` and `eye_periscope` (empties) place the views: Sea puts the bridge view and the UZO's at them, and the periscope's head along the boat at `eye_periscope` (its height is the periscope's own); a model without them gets the old figures. A model may have
several picture sets (a hull and an upperworks or tower set, each base colour, normal and ORM) and a tiling deck set
whose UVs repeat every 2 m.

### Scenery, buildings and vehicles (`flight/scatter.js`; the builder is `tools/rabblings_scenery.py`)

One model per kind (ours today: `church`, `barn`, `cottage`, `farmhouse`, `hangar-wood`, `hangar-canvas`, `hangar-steel`,
`nissen`, `windsock`, `gun-pit`, `fuel-tank`, the trees and more, in `flight/models/scenery/`). Inside a scenery pack the
near copy's mesh is named `<kind>`, its far copies `<kind>_lod1` and `<kind>_lod2` (if it has one) and its ruin `<kind>_wreck`. Destructible scenery uses the
ruin when it is destroyed. Trees and hedges (`tree-*`, `hedge`) sway and are never wrecked.

## Bringing models into a game through YAML

A mod is a folder or zip (see `docs/MODDING.md` and `docs/RULESET-FORMAT.md`):

```
my-mod/
  rules/           YAML that lays over the game's published rules, entry by entry
  models/          the mod's .glb files, named by their file names
```

In the YAML, an entry names its model:

```yaml
planes:
  - id: camel
    model: "my-camel"             # replaces the model of our Camel with the mod's models/my-camel.glb
  - id: nieuport-27               # a new plane of the mod's own
    name: "Nieuport 27"
    model: "nieuport-27"
    copy: nieuport-24             # take every figure of ours not given here
```

A mod that brings `models/sopwith-camel-f1.glb` (the same name as ours) needs no YAML at all: it replaces ours wherever it
is used. The game's mod menu lists every model a mod changed or added, and every one it could not use, with the reason.

### Where this works today, and what is still to do

| Game | Models named in YAML rules | A mod's `.glb` used |
|---|---|---|
| Earth Defence | yes (`edefence/rules/`, `model:` and `wreck:`) | yes |
| Underworld | yes (`rulesets/underworld/*/models.yaml`) | yes |
| Air, Aces, Red Baron (our planes on the Rabblings side), Sea | not yet: our models are named in the games' code (`flight/planes.js`, `deep/`) | not yet |

The engine work still to do (on the list, before modders are told): give Air, Aces, Red Baron and Sea a published YAML
roster that names each model, and let the shared mod loader (`mod/mods.js`) take `models/*.glb` for them the way Earth
Defence's loader does now (opening nothing but the file itself). Until then, the names and conventions on this page are
already the ones every new model of ours is made to.

## Water, crossings and trenches (27 Dec 2026; built 29 Dec 2026 in `world/country.js`)

Rivers and trench lines are to be rebuilt as real 3D terrain, and set up now so that land vehicles and troops can use them later without rework. Every stretch of water in a map carries a kind, and every kind says who can cross it:

| Kind | Looks like | Crossing |
| --- | --- | --- |
| `bank` | a river with sloped or steep banks, reeds and mud | not crossed except at a ford or bridge |
| `deep` | wide river, canal with stone sides, lock | boats only; land units need a bridge |
| `ford` | shallow causeway with tracks leading to it | troops and vehicles cross, slowly |
| `bridge` | stone arch, timber trestle, iron girder, rail, pontoon, footbridge | crosses for what it was built for (a footbridge takes troops, a rail bridge trains); a blown bridge crosses nothing |

Trenches carry their line (front, support, reserve, communication), and wire and craters mark ground that troops cross slowly. Flight games only draw these; the crossing rules are there for the land games. A mod sets a stretch's kind in YAML (`water: ford`), and a bridge or ford is a named target a mission can point at.

How it is kept: `RabCountry.plan(level, {era, date, seed})` gives `water` (each line's stretches end to end: `{id, line, kind, from, to}`, metres along it), `crossings` (`{id, kind: bridge | ford | level-crossing, type, x, y, heading, length, width, way, over, takes, name, target}`), `trenches` (`{id, side, line, points}`) and `wire`; `C.save()` writes them as plain JSON (`rabblings-country/1`). A line's own `water:` sets its kind (a stream that is `deep`, say); the rest by `world/country.yaml`'s `rivers` (water wider than `deep_over` is deep, narrower banked) and `crossings` (the bridge or ford each kind of way gets over each kind of water). The level's own bridges keep their ids (`bridge:<id>`) and stay mission targets. The bridges and fords are drawn by type in `flight/country.js`, from our own textures (`flight/art/country/`: stone, timber, gravel, mud bank, water, sandbags, revetment, duckboards, shell-torn ground) until each type has a model of its own made to this page's conventions.

## When we make a model

Each new model of ours (the weekly list: Drive, Rabblings Master Files / Games and engine / 3D models to make) lands with:

1. its `.glb`, and its `_lod1` (and `_damaged` or `-wreck` where the game uses one), to this page's conventions;
2. the script in `tools/` that builds it, with its figures and sources noted, so it can be rebuilt and modded;
3. its entry in the game's rules naming it by `model:`, so a mod can replace it by name or point the entry elsewhere;
4. a line in the game's art notes (what it is, where it is used, which Classic / Rabblings option shows it).
