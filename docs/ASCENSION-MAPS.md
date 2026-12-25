# Making a map for Rabblings Ascension in the map editor

A map for Ascension is made of **drawn rooms**: rooms of any shape, made in the editor's Draw tool. This page says what
the game does with them. The show map, **Cinderfall**, uses everything here but the side door. Open it from the editor's Files box
("Large maps to look round") and pick rooms in Draw > Change to see how each was set up.

To start one of your own, open Files and choose **New Ascension map**. You get an empty map with only the tools this
game uses (Select, Move, Draw, Things, Start), the floors it has pictures for, and four first steps in the panel: draw a
room, place the start, place things and a rift, press Play.

To play what you have drawn, press **Play** at the top. It opens the game in a new tab on the map as it stands. Nothing
is saved or sent anywhere.

## Sizes

- One square is 2 metres: 64 of the game's units.
- One step of height is 25 cm: 8 units.
- The player is 56 units tall and climbs 24 units (three steps) at a time. A ceiling needs to be at least 7 steps above its floor.
- Anything can be walked off. Only a climb is refused.

## A room, in the game

Pick a room in Draw > Change. Under "In the game":

| Setting | What it does |
| --- | --- |
| Light | 0 is dark, 255 is full. Spells and braziers light the walls round them, so dark rooms are worth making. |
| Light effect | Flicker, pulse, strobe or blink. |
| Above it | A ceiling, or open sky. |
| Walls | The picture on its walls. |
| Moves | Door, lift or crusher: see below. |
| Secret | Finding it counts on the end screen. |

A floor named Lava burns whoever stands in it.

## Rooms that move by themselves

- **Door.** Draw a thin room as it stands open. The game shuts it at the start. It opens when used (E or Space) and shuts again when nobody stands in it. It can need a ward-stone. Set to open "only when something opens it", it waits for a trigger: a gate, or a closet with something in it.
- **Lift.** Rides between its floor and its lowest floor, waiting a moment at each end. Give it a lowest floor under its own.
- **Crusher.** Its ceiling comes down to the floor and goes back. Being under it costs 25 health, and it lifts off again.

## Sides

A side between two rooms is open unless you say otherwise. A **railing** is seen and shot over but never crossed. A **wall** between two rooms stops everything. A **door** is a door in the game: shut at the start, opened with Use by the player or by a monster on the hunt, and shut again by itself when nobody stands under it. For a gate only a lever opens, a door that needs a ward-stone, or a secret door that looks like the wall, draw a thin room and set it to move as a door.

## What happens

Each thing that happens has a cause and a list of steps. A room's own are listed when you pick it. The rest are listed in Draw > Change with nothing picked.

| Cause | Set off by |
| --- | --- |
| Someone walks into a room | The player entering it |
| Someone uses a thing | E or Space beside a lever |
| Someone takes a thing | Picking up a crystal, ward-stone, mana, health or shrine |
| A group of monsters is beaten | The last of a named group falling |

| Step | What it does |
| --- | --- |
| Open doors, shut doors | A shut door stays shut until a step opens it |
| Move floors, move ceilings | To a height in steps. Stairs that rise, bridges that fall, pillars that sink |
| Bring in a group of monsters | They appear where you placed them |
| Wake a group of monsters | They come for the player |
| Show some words | A line at the top of the screen |
| Set the light | Of the rooms chosen |
| Shake the ground | |
| Stop a lift or crusher | |

Every step can wait a number of seconds. Unless told to happen again, each thing happens once.

## Things

Place them with the Things tool, which lists exactly the things below, and change them in Select. A thing can only be put inside a room.

- **Monsters:** gnawling, hollowed, kilnborn, cinderling, weaveleech, bloatmaw, tallyman, warden, kilnking. Each can have a group, and can start by lying in wait or by coming in later with its group.
- **To take:** crystal (up to five; the rift opens when all are taken), mana, health, shrine, ward-stone red, ward-stone yellow, ward-stone blue.
- **To use:** lever.
- **Others:** brazier (lights the walls round it), rift (the way out).

Give a thing a trigger name if using or taking it should set something off.

## The air

In Draw > Change with nothing picked: a storm (lightning lights every room under the sky) and the colour of the fog.

## What the checker tells you

A map with no start inside a room, no rift, more than five crystals, or a thing the game does not know is reported, in those words. A room nobody can reach is reported. Floors that a step moves and lifts are counted as ways through, so a stair that rises later is not a fault. A step with no rooms chosen is reported, because it would not be saved.

## Where it lives

| File | What |
| --- | --- |
| `editor/drawn.js` | Drawn rooms, what happens, the checker |
| `ascension/frommap.js` | A map from the editor turned into what the game plays |
| `ascension/demo/index.html` | The game |
| `ascension/maps/<name>.json` | A map the game can open as `ascension/demo/index.html?map=<name>` |
| `tools/build_cinderfall.js` | How Cinderfall was made, room by room, through the editor's own calls |
