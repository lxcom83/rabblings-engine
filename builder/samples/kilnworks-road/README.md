# Kilnworks Road: the sample game

A small game made with the Rabblings Engine map builder, for modders to learn from and copy.

- **Kilnworks Town**: a town map with houses, a pond, signs and a doorway down into the Old Kiln. Its east edge opens onto the Ash Road.
- **The Old Kiln**: a dungeon with doors, lava, solid rock and monsters, and a doorway back up. It also shows every trigger: a **lever** that opens a gate, a **key** that opens a second gate, a **pressure plate** that wakes a **spawner** of gnawlings, and a **teleport** back to the ladder.
- **The Ash Road**: an outdoor map, linked back to the town by its west edge.

## How to use it

1. Open the map builder and press **Open the sample game (Kilnworks Road)**.
2. Change anything: walls, floors, signs, monsters, links.
3. Press **Test-play from the start point** to walk it, and **Save out (.zip)** to get your own copy.

## The files

| File | What it holds |
| --- | --- |
| `game.yaml` | The game's name, author, where the party starts, and the list of maps |
| `maps/<id>.yaml` | One map: look, wall picture, size, edge links, keys, spawners, teleports, monsters, objects, and a text picture of its walls, doors, gates and floors |
| `events/<id>.yaml` | The story steps on that map's squares: signs (`say`), doorways (`ask`, `move`), levers and plates (`kind`, `work`) |

Every file in this sample starts with comments that explain its fields. The builder does not keep comments: a game you save out has a one-line header instead.

## Rules the builder follows today

- A map's id must be the same in three places: the list in `game.yaml`, the file names (`maps/<id>.yaml`, `events/<id>.yaml`), and the map's own `id:` line.
- Each event square holds one thing: a sign (one `say`), or a doorway (`ask`, then `if`, then `move`). If a square has both, the doorway wins and the sign is dropped. Only the first `say` on a square is used.
- In a doorway, `if` always means "stop if the answer is No".
- Gates are `XX` (across) and `X` (up and down) in the grid. A gate stays shut until a lever or plate works a square next to it, or the party uses a key. Each key opens one gate.
- A lever (`kind: "lever"`) or plate (`kind: "plate"`, works once) has one `work: [x, y]` step. It opens or shuts every gate on that square's four sides, wakes the spawner on that square, and turns the teleport on that square on or off.
- A spawner with no lever or plate linked to it wakes when the party steps on it.
- Other steps are ignored for now. Links and doorways to maps that are not in the game are cleared when the game is loaded.

The format is still a draft and will grow (shops, quests, your own art), but files saved now will keep loading.

The sample uses the Rabblings art, under the engine's licence (PolyForm Noncommercial 1.0.0): free to use and build on, nothing for profit.
