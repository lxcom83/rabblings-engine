# Modding Earth Defence

Earth Defence (Theatres of War, `edefence/`) loads mods the player opens from their own computer. A mod is a
folder of YAML rulesets, `.glb` models and pictures. The YAML controls most of the numbers; the models give craft and UFOs
their shapes; the pictures can stand in for any of ours.

The engine never lists, links, fetches or ships any mod. It only reads what the player picks with **Open mod** (a folder)
or **Mod files** (files one by one) on the menu, and nothing in a mod is ever run.

## Opening a mod

1. On the Earth Defence menu, press **Open mod** and choose the mod's folder (or **Mod files** and pick its files).
2. The menu lists what the mod changed: craft and UFO figures changed, entries added and removed, models used.
   Problems are counted underneath (hover for them).
3. Press **New**. The campaign plays by the mod's rules.

The choice is kept in this browser as the player's own setting (`RabOptions`, the game's settings): the mod's rulesets
are kept, so the rules stay on the next visit. Models are not kept: the menu names them, and until the mod is opened
again our own models stand in. **No mod** goes back to our rules.

## What goes in the folder

```
my-mod/
  metadata.yaml        optional: id, name, version (the name shown on the menu)
  rules.yaml           one or more rulesets, any names ending .yaml or .yml, applied in name order
  more-rules.yaml
  models/
    ufo-gleaner.glb    models, anywhere in the folder; named by their file name
  pictures/
    title.jpg          pictures (.jpg, .png, .webp), anywhere in the folder; named by their file name
```

- Rulesets are YAML in the `rabblings-ruleset/1` format, laid over ours: see `docs/RULESET-FORMAT.md` for every field and
  the layering rules (`extends`, `delete`, changing a field).
- A ruleset is at most 1 MB, a model at most 32 MB. Other files are skipped, and said.
- Files apply in the order of their paths, so `10-later.yaml` wins over `05-earlier.yaml`.

## Models

A model is a binary glTF (`.glb`). A ruleset names it without its folder or ending: `model: "ufo-gleaner"` (or
`"models/ufo-gleaner.glb"`, the same). A mod's model of the same name as one of ours replaces ours everywhere.

A model must carry everything inside itself: its shapes and its pictures packed into the one `.glb` (in Blender's glTF
export, the format "glTF Binary"). A model that names a file anywhere else, by a web address or by any path, is not used:
the mod's change list says "Model not used: ..." and our own model stands in. The game never fetches anything for a mod.

The conventions (the same as our own models, made by `tools/rabblings_craft.py`):

- **Scale:** metres.
- **Axes:** the glTF's own: +Y up, the nose towards **-Z**, the right wing towards +X. (In Blender: nose along +Y, top along
  +Z, exported with "+Y Up".)
- **Origin:** the craft's middle (its centre of gravity, or the UFO's centre). A crashed copy's origin is on the ground it
  lies on, with part of it below.
- **Named moving parts**, each its own node, turning about its own X axis through its origin:

| Name | On | What the game does with it |
|---|---|---|
| `aileron_l`, `aileron_r`, `elevator`, `rudder`, `flaps` | craft | moved by the stick, as `flight/planemodel.js` moves them |
| `gear_l`, `gear_r`, `gear_n` | craft | hidden in the air |
| `hp_1` .. `hp_8` | craft | a missile on a hardpoint, hidden once fired (the highest numbers go first) |
| `nacelle_l`, `nacelle_r`, `rotor_l`, `rotor_r` | transport | the tilting engines and their rotors (for the transport's later use) |
| `spin` | UFO | turns slowly about its own X axis (ours point it up) |

- **Materials by name:** any material whose name holds `glow` is a lit panel: the game makes it pulse, faster when the UFO
  attacks, and dims it on a ship forced down. A name holding `burner` brightens with the throttle (jet nozzles).
- **Cost:** keep a UFO under about 15,000 triangles and a craft under about 20,000, with one or two textures at most
  2048 pixels, so it stays quick on phones. No Draco compression (the engine's loader does not read it).
- Make your own shapes. Do not copy the craft or UFOs of other games.

## Pictures

Every picture of ours is listed in `edefence/art/README.md`. A mod's picture of the same name shows in its place: the name
is read without its folder, its ending, the `edefence-` and the `E<number>-` in front, so `edefence-E1-title.jpg`,
`title.jpg` and `pictures/Title.png` all stand in for our title picture. `concept-<id>` gives a craft or UFO of the mod its
sheet in the Files, and `base-<id>` a new base its picture. A picture is at most 8 MB and must really be a JPEG, PNG or
WebP (anything else is refused, and said); scenes are drawn cut to fit their box (about 16:9 suits them), sheets whole,
and the pilots' portraits (`pilot-01` .. `pilot-08`) square. Like models, pictures are not kept between visits: open the
mod again to see them.

## A worked example: the test mod

`tests/fixtures/edefence-mod/` is a whole mod, small enough to read in a minute. It makes the Kestrel faster and tougher,
adds a new UFO (the Gleaner) on our Warden's shape with its own stats and its own model file, adds a mission that sends
it, and removes the Raid mission.

`metadata.yaml`:

```yaml
id: "test-gleaner"
name: "Gleaner test mod"
version: "1"
```

`ruleset.yaml`:

```yaml
format: "rabblings-ruleset/1"
crafts:
  - id: kestrel              # already ours: only these two fields change
    topSpeed: 1600
    hp: 75
ufos:
  - id: gleaner              # new, starting as a copy of the Warden
    extends: warden
    name: "Gleaner"
    about: "A test UFO: the Warden's shape, quicker and tougher."
    model: "models/ufo-gleaner.glb"
    hp: 200
    combatSpeed: 1100
    score: 220
missions:
  - id: gleaning             # new: sends Gleaners about twenty times a month, anywhere
    name: "Gleaning"
    ufo: gleaner
    behaviour: harvester
    perMonth: 20
    regions: ["all"]
  - id: raid                 # ours, taken away
    delete: true
```

`models/ufo-gleaner.glb` is a copy of our `ufo-warden.glb` (a real mod would bring its own shape).

Opened, the menu lists:

```
Mod: Gleaner test mod
Changed: ED-2 Kestrel: topSpeed 1450 → 1600, hp 60 → 75
Added: UFO Gleaner (from warden)
Added: Mission Gleaning
Removed: Mission Raid
Model: ufo-gleaner.glb
```

The Gleaner keeps everything of the Warden's it does not change: its pulse emitter, its size, its harvester's habits and
its wreck model (`ufo-warden-wreck`).

## Checking a mod

`node tests/edefence.js` reads the test mod the way the page does and checks every line above. To check your own, open it
on the menu and read the list and the problems; a mistake in the YAML names its line.
