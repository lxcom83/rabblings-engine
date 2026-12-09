# Guide for AI helpers: writing Rabblings Engine games

You are helping someone make a game for the Rabblings Engine map builder. Write the game as plain YAML files that the person zips and loads with **Load .zip** in the builder. The full reference is `docs/MODDING.md`. This page gives you the hard rules, a template that loads cleanly, and a checklist.

## Hard rules

1. **Files:** exactly `game.yaml`, then one `maps/<id>.yaml` per map, and optionally one `events/<id>.yaml` per map. Put them at the top of the zip.
2. **Map ids:** lower case letters, digits and `_` only. The same id goes in `game.yaml` under `maps:`, in both file names, and on the map's `id:` line.
3. **Quotes:** text always goes in double quotes. Numbers, `true` and `false` never do. Inside quotes, escape `"` as `\"`.
4. **Indentation:** two spaces per level, never tabs. A list entry starts with `- ` at its parent's indent plus two.
5. **Squares:** `x` counts from 0 at the west edge, `y` from 0 at the **south** edge. Every square you name must be inside the map: `0 <= x < width` and `0 <= y < height`.
6. **The grid:** it has exactly `2*height + 1` rows, and each row is exactly `3*width + 1` characters long. The top row is the north edge. Write the grid out row by row and count the characters. This is the most common mistake.
7. **Grid characters:**
   - In edge rows, each square has a pair: `  ` (open), `--` (wall), `==` (door) or `XX` (gate). The pairs are separated by `+`.
   - In square rows, walls are ` ` (open), `|`, `:` (door) or `X` (gate). Floors are `.` `~` `L` `"` `#`, and each floor is followed by a space.
   - Keep the outer edge walled, except where `links:` leads to another map.
8. **Names:** creatures are `gnawling`, `kilnborn`, `cinderling`, `warden`, `weaveleech`, `tallyman`, `kilnking`, `bloatmaw`, `flenser`, `hollowed` and `wretchmonger`. Objects are `crystals` or any creature. Do not invent other names: they will not be drawn.
9. **Event steps:** use only these:
   - `say: "text"`
   - `ask: "question"`, then `if: "no"` with `then: "stop"`
   - `move: {map, x, y}`
   - `work: [x, y]`
   
   Levers and plates need `kind: "lever"` or `kind: "plate"`, and a plate also needs `once: true`.
10. **One entry per square:** each square holds one event entry. Don't put a sign and a doorway on the same square.
11. **Your own work only:** use only the Rabblings art and text you wrote. Never copy maps, text or names from other games.

## Template: a complete two-map game

This game passes the builder's checker with no errors or notes. Copy it, then change it.

**game.yaml**
```yaml
format: "rabblings-mod"
version: 1
name: "The Little Cellar"
author: "Your name"
start:
  map: "yard"
  x: 1
  y: 1
  facing: "north"
maps:
  - "yard"
  - "cellar"
```

**maps/yard.yaml** (4 wide, 3 tall: 7 rows of 13 characters)
```yaml
id: "yard"
name: "The Yard"
style: "town"
wall_art: 1
size:
  - 4
  - 3
links:
  north: ""
  east: ""
  south: ""
  west: ""
keys: []
spawners: []
teleports: []
monsters: []
objects:
  - art: "crystals"
    x: 3
    y: 2
grid:
  - "+--+--+--+--+"
  - "|\"  \"  .  . |"
  - "+  +  +  +  +"
  - "|.  .  .  . |"
  - "+  +  +  +  +"
  - "|.  .  .  . |"
  - "+--+--+--+--+"
```

**events/yard.yaml**
```yaml
- at:
    - 1
    - 2
  steps:
    - say: "A trapdoor leads down to the cellar, to the east."
- at:
    - 3
    - 0
  steps:
    - ask: "Climb down into the cellar?"
    - if: "no"
      then: "stop"
    - move:
        map: "cellar"
        x: 0
        y: 0
```

**maps/cellar.yaml** (4 wide, 2 tall: 5 rows of 13 characters). On the bottom row, a gate between squares 1 and 2 and a wall above squares 2 and 3 shut the crystal in.
```yaml
id: "cellar"
name: "The Cellar"
style: "dungeon"
wall_art: 0
size:
  - 4
  - 2
links:
  north: ""
  east: ""
  south: ""
  west: ""
keys: []
spawners:
  - type: "gnawling"
    count: 2
    x: 3
    y: 1
teleports: []
monsters: []
objects:
  - art: "crystals"
    x: 3
    y: 0
grid:
  - "+--+--+--+--+"
  - "|.  .  .  . |"
  - "+  +  +--+--+"
  - "|.  . X.  . |"
  - "+--+--+--+--+"
```

**events/cellar.yaml**
```yaml
- at:
    - 0
    - 1
  kind: "lever"
  steps:
    - ask: "Pull the lever?"
    - if: "no"
      then: "stop"
    - work:
        - 2
        - 0
- at:
    - 1
    - 1
  kind: "plate"
  once: true
  steps:
    - say: "Click! Something shifts."
    - work:
        - 3
        - 1
```

In the cellar, the lever at 0,1 opens the gate on the west side of square 2,0, where the crystal is shut in. The plate at 1,1 wakes two gnawlings at 3,1.

## Checklist before you hand the files over

- [ ] Every id in `game.yaml` has a `maps/<id>.yaml`, and the `id:` line matches the file name.
- [ ] `start` names a listed map, a square inside it, and a facing.
- [ ] You counted each grid: `2*height + 1` rows, each `3*width + 1` characters.
- [ ] Every `x, y`, `at`, `to`, `work` and `move` square is inside its map.
- [ ] Every `move:` names a map in this game.
- [ ] Each gate (`XX` or `X`) has a lever, plate or key that can reach it.
- [ ] The puzzle can be solved in order from the start square: nothing needed is locked behind itself.
- [ ] No square has two event entries.
- [ ] Only the creature and object names listed above are used.

If the builder still reports problems when the person loads the zip, ask them to paste the list. Each line names the file and line number to fix.
