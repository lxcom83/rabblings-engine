# The Rabblings mission format (`rabblings-mission/1`)

A mission is a small file of its own that points at a level (`docs/LEVEL-FORMAT.md`). It says who is there, where they
start, where they go and what they are told to do, what the player must do, and what is said before and after. The
reader, checker and judge is `levels/mission.js` (`RabMission`); it flies nothing. A flight game flies a mission with
`flight/sortie.js` (`RabFlySortie`); a walker game, a tank game or a boat game would bring its own runner and use the same
files and the same judge.

## Why it is like this

- **Apart from the level.** One level serves many missions, and a mission names its level by a path from itself.
- **Places by name.** A start or a waypoint names a place, point or area in the level (`"at": "ashby"`) and may add an
  offset, a height above the ground, a height above sea level or a depth below the water. Moving a town in the level
  moves the missions with it.
- **Open lists.** Unit kinds (`plane`, `ship`, `submarine`, `walker`, `tank`, `truck`, ...), orders and objective kinds are
  open words. A runner does what it knows and leaves the rest; the judge asks the game (`custom`) about a kind it does not
  know.
- **Generic objectives.** Destroy these, defend those, reach a place, land at one, survive so long, destroy the ground
  targets at a place. A walker game's "nav point" is a point, its base a place; "destroy" and "defend" are the same words.

## The file

```json
{
 "format": "rabblings-mission/1",
 "id": "intercept", "name": "Intercept", "about": "Two enemy fighters are heading for Millbrook...",
 "level": "../levels/vale.json",
 "time": "15:00", "weather": "clear",
 "sides": [{"id": "blue", "name": "Our side"}, {"id": "red", "name": "Their side"}],
 "player": "me",
 "choosePlane": false,
 "units": [
  {"id": "me", "side": "blue", "kind": "plane", "type": "spitfire-ix",
   "start": {"at": "hollin", "x": 1500, "y": 1500, "alt": 1800, "heading": 60, "air": true, "speed": 120}},
  {"id": "raiders", "side": "red", "kind": "plane", "type": "bf109g", "count": 2, "skill": 0.45,
   "start": {"at": "east-gate", "alt": 1900, "heading": 300, "air": true},
   "route": [{"at": "millbrook", "alt": 1600}, {"at": "hollin", "alt": 1600}],
   "orders": [{"do": "attack", "place": "millbrook"}, {"do": "intercept", "sight": 4000}]}
 ],
 "objectives": [
  {"id": "down", "kind": "destroy", "units": ["raiders"], "text": "Shoot down both raiders"},
  {"id": "home", "kind": "land", "place": "ashby", "after": ["down"], "optional": true, "text": "Land at Ashby Field"}
 ],
 "win": ["down"],
 "lose": [{"kind": "lost", "unit": "me", "text": "You were shot down."}, {"kind": "time", "seconds": 900}],
 "brief": ["Two fighters of theirs have crossed the east gate...", "..."],
 "debrief": {"won": ["Both raiders are down."], "lost": ["The raid got through."], "ended": ["You broke off the fight."]}
}
```

| Field | What it is |
|---|---|
| `level` | the level's file, relative to this file |
| `time` | the time of day, `"hh:mm"` or hours |
| `weather` | `clear`, `overcast` or `evening` (the Rabblings skies, `flight/art.js` SKIES); a game may know more |
| `sides` | `[{id, name}]`: any number; units on other sides are enemies |
| `player` | the id of the unit the player drives or flies |
| `choosePlane` | optional: the player may pick another plane (or vehicle) on the menu |
| `damage` | optional: `"fresh"` (the default: the level as made, with its own `damage` layer if it has one) or `"carry"`: what earlier flights on this level knocked down stays down (the game keeps it; Skies keeps it on the device for each level). Either way the debrief's result holds what was knocked down this time, `result.damage`, in the level's `damage` layout |
| `units` | below |
| `objectives`, `win`, `lose` | below |
| `brief` | lines shown before the start, with a Fly (or Go) button |
| `debrief` | `won`, `lost` and `ended` (finished without winning or losing): lines shown at the end |

### Units

`id`, `side`, `kind`, `type` (the model and figures: for a plane an id in `flight/planes.js`), `count` (a group: a flight of
planes, a convoy of ships, a lance of walkers; the first leads and the rest keep station), `skill` (0 to 1),
`start`, `route` (waypoints), `orders`, `bombs` (how many the player's plane carries: the Bomb button and B drop them).

**A place** (a start or a waypoint, `RabMission.place`):

| Field | |
|---|---|
| `at` | an id in the level: a place, point or area (`x` and `y` are then offsets from it) |
| `x`, `y` | metres |
| `alt` | metres above the ground (or the water, where it is lower) |
| `height` | metres above sea level |
| `depth` | metres below the water's top: a submarine, a diver, a mine |
| `heading` | degrees from north, clockwise |
| `runway` | which of a place's runways: the unit starts at its end, facing along it, on the ground |
| `air` | `true`: in the air (with no runway given, a start at an airfield is over it) |
| `speed` | metres a second at the start |

**Orders** (`orders: [{do, ...}]`, an open list; `flight/sortie.js` knows these):

| `do` | |
|---|---|
| `patrol` | fly the route round and round (`loop`) |
| `attack` | go to `place` and circle it |
| `intercept` | fight whatever comes within `sight` metres |
| `escort` | keep station on `unit` |
| `fly` | `passive: true`: keep to the route and never seek a fight |

A game adds its own: a boat game's `speed` (a speed order: `{do: "speed", knots: 7}`), `zigzag`, `dive`, `convoy`
(a group of ships following a route, `count` of them, escorts with `escort` orders on the leader), `patrol` an area
(`{do: "patrol", area: "..."}`).

### Objectives

`id`, `kind`, `text` (what the HUD and the debrief say), `optional` (it counts for nothing in winning), `after`
(only once these are done: land after the fight).

| `kind` | done when |
|---|---|
| `destroy` | `units` (or a whole `side`) are down; `count` for at least so many |
| `defend` | failed when `units` are down (`count`: so many of them), or when the ground targets at `place` are destroyed past `share`; a required defend that has not failed is won with the rest |
| `reach` | `unit` (the player if not said) comes within `r` metres of `point` or `place` |
| `land` | `unit` is on the ground at `place`, slowed to a crawl |
| `survive` | `seconds` have passed |
| `destroy-ground` | the ground targets at `place` are destroyed past `share` (0.5) |
| anything else | the game's own (`facts.custom`): a boat game's `sink-tonnage` (`tons`), `unseen` (reach a point without being seen) |

An objective once done stays done (flying on from a place does not undo having reached it).

`win`: the objectives that must be done (default: every one that is not optional and not a defend). An empty list is a
mission that is never won (a free flight): it ends when the player ends it, or lands where an objective asks.
`lose`: any of `{kind: "lost", unit, count}`, `{kind: "failed", objective}`, `{kind: "time", seconds}`, or a game's own;
default `[{kind: "lost", unit: <player>}]`. Each may have a `text`, said in the debrief.

### Judging

```js
RabMission.judge(mission, facts, previous) -> {state: {id: 'done' | 'failed' | ''}, won, lost, why}
facts: {time, dead(id), count(id), near(id, {x, y, r}), landed(id, place), share(place), sideDown(side), level, custom(o)}
```

The game gives the facts; the judge says how things stand. `flight/sortie.js` judges four times a second.

## Ships, submarines and the sea (later)

A submarine game is planned. Nothing here assumes everything flies or stands on land: a unit's place may carry a height
or a depth, unit kinds and orders are open lists, a group with a route and escorts is a convoy, an area can be patrolled,
and objectives such as sinking a tonnage of shipping or reaching a point unseen are a game's own kinds, judged through
`custom`.

## In Rabblings Skies

The missions are `skies/missions/*.json`, listed in `skies/missions/index.json`. **Open file** on the menu opens a mission
(and its level, chosen together) of your own; `skies/index.html?mission=<url>` flies one from an address.
`node tests/skies.js` flies both missions headless; `python3 tests/skies_page.py <folder>` flies them in a browser.
