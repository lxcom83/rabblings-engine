# Kilnworks Road: the sample game

A small game made with the Rabblings Engine map builder, for modders to learn from and copy.

- **Kilnworks Town**: a town map with houses, a pond, signs and a doorway down into the Old Kiln. Its east edge opens onto the Ash Road.
- **The Old Kiln**: a dungeon with doors, lava, solid rock and monsters, and a doorway back up.
- **The Ash Road**: an outdoor map, linked back to the town by its west edge.

## How to use it

1. Open the map builder and press **Open the sample**.
2. Change anything: walls, floors, signs, monsters, links.
3. Press **Test-play** to walk it, and **Save out** to get your own zip.

## The files

| File | What it holds |
| --- | --- |
| `game.yaml` | The game's name, author, where the party starts, and the list of maps |
| `maps/<id>.yaml` | One map: look, wall picture, size, edge links, monsters, objects, and a text picture of its walls and floors |
| `events/<id>.yaml` | The story steps on that map's squares: signs (`say`) and doorways (`ask`, `move`) |

Every file starts with comments that explain its fields. The format is still a draft and will grow (shops, quests, your own art), but files saved now will keep loading.

The sample uses the Rabblings art, under the engine's licence (PolyForm Noncommercial 1.0.0): free to use and build on, nothing for profit.
