# Making games for the Rabblings Engine

You can make a game in the map editor, by writing a few text files, or both. A game is a folder of plain YAML text files packed into a `.zip`. The editor saves games out in this format and loads them back. The engine will play them the same way.

Start by opening the sample game: in the map editor, press **Files**, then **Sample game**. Every example below comes from it, and its files are in `builder/samples/kilnworks-road/`.

This format is a draft. Files made now will keep loading as it grows.

## What goes in the zip

```
game.yaml              the game's name, where the party starts, and its list of maps
maps/<id>.yaml         one file per map: its look, size, walls, floors and things
events/<id>.yaml       one file per map (optional): what happens on its squares
```

Each map has an **id**: short, with no spaces, such as `old_kiln`. Use the same id in the list in `game.yaml`, in both file names, and on the `id:` line inside the map file. If the `id:` line differs, the file name wins and the checker tells you.

## How YAML is written here

- Each line is `name: value`. Lines inside another entry are indented by two spaces.
- Text goes in double quotes: `name: "The Old Kiln"`. Numbers do not: `x: 5`.
- A list has one entry per line, each starting with `- `.
- A list has its entries indented two spaces under its name, or level with it. Both work.
- Short forms work too: `at: [1, 2]` for a two-number list, `move: {map: "old_kiln", x: 1, y: 1}` for a group. The editor writes the long form when it saves.
- Indent with spaces, never tabs.
- A `#` starts a note for people, on its own line or after a value. The editor ignores notes and does not keep them.

## Squares and directions

A map is a grid of squares, from 1 to 64 squares wide and tall.

- `x` counts from 0 at the west (left) edge.
- `y` counts from 0 at the **south** (bottom) edge, so north is up.
- Facings are `north`, `east`, `south` or `west`.

## game.yaml

```yaml
format: "rabblings-mod"
version: 1
name: "Kilnworks Road"
author: "Rabblings"
start:
  map: "kilnworks_town"
  x: 2
  y: 1
  facing: "north"
maps:
  - "kilnworks_town"
  - "old_kiln"
  - "ash_road"
```

| Field | What it means |
| --- | --- |
| `format` | Always `"rabblings-mod"`. |
| `version` | Always `1` for now. |
| `name`, `author` | Shown to players. |
| `start` | The map, square and facing the party begins on. |
| `maps` | Every map in the game. A map file that is not listed here is not loaded. |

## maps/<id>.yaml

```yaml
id: "old_kiln"
name: "The Old Kiln"
style: "dungeon"
wall_art: 2
size:
  - 16
  - 16
links:
  north: ""
  east: ""
  south: ""
  west: ""
keys:
  - name: "Kiln key"
    x: 1
    y: 8
spawners:
  - type: "gnawling"
    count: 2
    x: 8
    y: 14
teleports:
  - x: 5
    y: 10
    to:
      - 1
      - 1
monsters:
  - type: "kilnborn"
    x: 5
    y: 8
objects:
  - art: "crystals"
    x: 13
    y: 14
grid:
  - "+--+--+--+ ..."
```

| Field | What it means |
| --- | --- |
| `style` | `dungeon` (with a ceiling), `town` (open sky) or `outdoor`. |
| `wall_art` | The wall picture: 0 cracked stone, 1 brick, 2 kiln oven, 3 earth, 4 carved. |
| `size` | Width, then height, in squares. |
| `links` | The map you reach by walking off each edge. `""` means there is no way through. Links are made both ways in the editor. |
| `keys` | Keys lying on the floor. Each key opens one gate. |
| `spawners` | Squares where monsters (`count` 1 to 6 of `type`) appear when a lever or plate works that square. A spawner with nothing linked to it wakes when the party steps on it. |
| `teleports` | Squares that send the party to another square (`to: [x, y]`) on the same map. A lever or plate that works a teleport's square turns it off or on. |
| `monsters` | Creatures standing on the map. |
| `objects` | Pictures standing on the map, such as crystals. |
| `grid` | A picture of the walls and floors in text (see below). |

### Heights, storeys and other extras (`detail`)

The `grid` picture holds walls, doors, gates and floors. Anything it cannot show goes in an optional `detail` block at the end of the map file. The map editor writes it for you, and only when a map needs it. Heights are in steps of 0.25 m.

```yaml
detail:
  ground:
    floor:
      - "0 0 1 2"
      - "0 0 0 0"
    edges:
      - "2 1 north half"
      - "3 0 east secret"
    slopes:
      - "1 1 2 2 0 0"
    diagonals:
      - "0 1 rising"
  storeys:
    - id: "gallery"
      base: 12
```

| Field | What it means |
| --- | --- |
| `ground` | Extras for the ground storey. |
| `floor`, `ceiling` | One number for each square: rows from the north, squares from the west. Missing means floor 0 and ceiling 10. |
| `edges` | Under `ground`: `x y side half` for a low wall, `x y side secret` for a secret door. |
| `slopes` | `x y` and then the heights of the north-west, north-east, south-east and south-west corners. |
| `diagonals` | `x y rising` for a wall from the south-west corner to the north-east, `falling` for the other way. Add `nw`, `ne`, `se` or `sw` to make that corner solid. |
| `stairs` | `x y north`: draw this slope as steps going up that way. |
| `walls` | Walls with a height of their own: `at: "x y side"`, `low` and `high`. People pass under or over them. |
| `things` | Things with no list of their own, such as `ladder` (up to the storey above) and `block`. |
| `storeys` | Storeys above, each with an `id`, its `base` height and its own `floor`, `ceiling`, `surface`, `edges` and `things`. Bases below 0 make cellars. Easiest made in the editor. |

**How storeys join.** People walk onto the highest floor they can step up to (0.65 m) with room to stand. So a slope that reaches the storey above is a staircase, a floor above another is a bridge, and an open edge is a drop. A square with no floor lets you see and fall through when the ceiling of the square below reaches past it. The Stairs, Opening and Ladder tools set all of this for you.

To send the party straight to another storey, a teleport, a `move` step and the game's `start` can each take `storey: 1` (0 is the ground).

### Lights

In the editor, place a **Light** (Thing tool) and press **Light** in the test play to see real light and shadow. In the file it is a thing under `detail`: `kind: lamp`, with `name:` torch, fire, lantern, crystal or glow. The plain game ignores it.

### Names of monsters and pictures

Use the Rabblings art names: `gnawling`, `kilnborn`, `cinderling`, `warden`, `weaveleech`, `tallyman`, `kilnking`, `bloatmaw`, `flenser`, `hollowed`, `wretchmonger` for creatures, and `crystals` for objects. Any creature can also be used as an object picture.

### The grid

The grid is drawn with the north edge at the top. For a map `w` squares wide and `h` squares tall it has `2*h + 1` rows, and every row is `3*w + 1` characters long.

Rows take turns:

- **Edge rows** (the 1st, 3rd, 5th row and so on) hold the walls between squares. They start with `+`, then each square has two characters and a `+`.
- **Square rows** hold one wall character, then the square's floor and a space, then the next wall, and so on.

```
+--+--+==+--+     edge row: walls along the north side of the squares below
|.  .  ~ X. |     square row: walls between squares, and each square's floor
+  +  +XX+  +     edge row
```

| In edge rows | In square rows | Means |
| --- | --- | --- |
| two spaces | a space | open: walk straight through |
| `--` | `\|` | a wall |
| `==` | `:` | a door: open, it can be walked through |
| `XX` | `X` | a gate: shut until a lever, plate or key opens it |

| Floor | Means |
| --- | --- |
| `.` | floor |
| `~` | water |
| `L` | lava |
| `"` | grass |
| `#` | solid rock (can't be walked into) |

## events/<id>.yaml

Each entry is a square (`at: [x, y]`) and the steps that happen when the party steps onto it. A square can have more than one entry, and they happen in order until one moves the party (a doorway or teleport), but one per square is easiest to follow.

### A sign

```yaml
- at:
    - 1
    - 2
  steps:
    - say: "The air is hot. Something gnaws in the dark."
```

### A doorway to another map

```yaml
- at:
    - 1
    - 0
  steps:
    - ask: "Climb back up to the town?"
    - if: "no"
      then: "stop"
    - move:
        map: "kilnworks_town"
        x: 3
        y: 8
```

`if: "no"` with `then: "stop"` always means "stop here if the player answers No". A doorway shows only its `ask:` question; a sign shows only its first `say:`.

### A lever

```yaml
- at:
    - 12
    - 1
  kind: "lever"
  steps:
    - ask: "Pull the lever?"
    - if: "no"
      then: "stop"
    - work:
        - 14
        - 3
```

### A pressure plate

```yaml
- at:
    - 6
    - 14
  kind: "plate"
  once: true
  steps:
    - say: "Click! Something shifts."
    - work:
        - 8
        - 14
```

`work: [x, y]` does everything at once on that square:

- it opens every shut gate on the square's four sides, or shuts them if they are open;
- it wakes the spawner on that square;
- it turns the teleport on that square off, or back on.

A lever's `ask:` words and a plate's `say:` words are what the player sees. A lever can be pulled again and again. A plate always works only once (`once: true` just says so).

## Building a puzzle: the Old Kiln

The Old Kiln in the sample shows every trigger working together:

1. The party starts at the ladder. The only way north is shut by a gate (`XX`).
2. A lever at 12, 1 works square 14, 3, whose north side is that gate.
3. Past the gate, a key lies at 1, 8. A plate at 6, 14 wakes two gnawlings from the spawner at 8, 14.
4. The key opens the gate (`X`) into the quiet middle room behind the lava.
5. A teleport at 5, 10 there sends the party back to the ladder.

## When something is wrong

When you open a `.zip`, the editor checks every file first. It lists **every** problem it finds, each with its file and line number:

- **Errors** stop the game loading. Examples: a missing map file, a broken line, a grid row of the wrong length, a doorway to a map that isn't in the game.
- **Notes** let the game load, but tell you what the editor will change or ignore. Examples: a monster name the engine doesn't know, a square outside the map, a step it doesn't understand yet.

Fix the errors, zip the folder again (the files `game.yaml`, `maps/` and `events/` at the top of the zip, or inside one folder) and load it once more.

## What isn't in the format yet

Shops, quests, items to carry, fights, sounds, and your own pictures are planned. Steps other than `say`, `ask`, `if`, `move` and `work` are ignored for now, and the checker says so.

## Mods for the older games

The older games the engine plays (Thunderscape, Ultima Underworld I and II, Quarantine and the rest) run on rulesets: plain YAML with each game's numbers, read from the game itself. A mod changes those numbers. It is data only: YAML, plus any art, music or levels of your own that the YAML points at. The engine never runs anything from a mod.

**The layout.** A mod sits in a `MODS` folder, one folder per mod, and is loaded in Step 2 of the game's loading screen (zipped or as a folder):

```
MODS/
  faster-cab~1/
    metadata.yaml     id, name, version, author, and the ruleset version it was built on
    rules.yaml        only the lines you change
```

**Matching.** A YAML file lays over the ruleset file of the same name. In a list whose entries carry an `id`, an entry with an existing `id` changes only what you write, a new `id` adds an entry, and `delete: true` removes one. Anything else you write replaces the default.

**A worked example.** In Quarantine, this `rules.yaml` makes the cab quicker:

```yaml
cab:
  top_speed: 12
```

**Load order.** The last mod loaded wins. Put `~` and a number on the end of a mod's folder name to set its place: `~1` loads before `~2`, and `~10` after both. Mods with no number load first.

**How it should be played.** `metadata.yaml` may hold a `settings:` block with the game's own options, listed in the `OPTIONS.md` beside its ruleset. They hold while the mod is loaded; the player can change any of them, and his own come back when it is gone. `slider: classic` or `slider: rabblings` sets every option first, and `required:` names those the mod depends on. Keys, sound and text belong to the player. World of Xeen honours it today; other games say so when they do.

```yaml
settings:
  slider: classic
  light: "r"
  required: [light]
```

**Keep only what you changed.** The rulesets are still being corrected against the originals; a full copy would undo those fixes.

**The files.** Each game's ruleset can be downloaded from the engine page, file by file or as one zip, with a README naming each file and what it controls.

## Making 3D models

How a model file is laid out, named and brought into a game through YAML is in `docs/MODEL-FORMAT.md`. How much detail it
needs and may have (triangle and picture budgets, detail levels, accuracy, and the rule that every marking comes in a
Plain form) is in `docs/MODEL-QUALITY.md`. Read both before you start.

## Changing how a game is lit

`rulesets/<game>/looks.yaml` says which things give light in the modern looks, and the mood of each kind of place: colours as `"#ff9a40"`, `range` in metres, `power`, `flicker` from 0 to 1. Classic never reads it. See `docs/PARTS.md`.

## Licence

The engine and the Rabblings art are under PolyForm Noncommercial 1.0.0. You may use them and build on them for free, but not for profit.
