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
 "era": "ww2", "chooseEra": true,
 "time": "15:00", "weather": "clear",
 "sides": [{"id": "blue", "name": "Our side"}, {"id": "red", "name": "Their side"}],
 "player": "me",
 "choosePlane": true,
 "units": [
  {"id": "me", "side": "blue", "kind": "plane", "type": {"ww1": "sopwith-camel", "ww2": "spitfire-ix"},
   "start": {"at": "hollin", "x": 1500, "y": 1500, "alt": 1800, "heading": 60, "air": true, "speed": 120}},
  {"id": "raiders", "side": "red", "kind": "plane", "type": "foe", "count": 2, "skill": 0.45,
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
| `era` | optional: the years the mission is flown in, `"ww1"` (1917-18) or `"ww2"` (1943-44); a game may know more. It decides which planes are offered and how the level is dressed (grass fields and canvas hangars in `ww1`: `docs/LEVEL-FORMAT.md`). Left out, it is the era of the player's plane, else the level's `era`, else `ww2` |
| `chooseEra` | optional: the player may pick the era on the menu (Skies: the WW1 and WW2 buttons); `era` is then where it starts |
| `choosePlane` | optional: the player may pick another plane (or vehicle) on the menu, from those of the mission's era |
| `airStart` | optional: `{about, brief}`, the words used in place of `about` and `brief` when the plane chosen cannot use the runway the mission starts on and is put in the air over it instead (Skies: a heavy bomber, which also is not offered at all where the other side has planes in the air). Left out, one plain line is put ahead of the brief |
| `damage` | optional: `"fresh"` (the default: the level as made, with its own `damage` layer if it has one) or `"carry"`: what earlier flights on this level knocked down stays down (the game keeps it; Skies keeps it on the device for each level). Either way the debrief's result holds what was knocked down this time, `result.damage`, in the level's `damage` layout |
| `foo` | optional: how likely **foo fighters** are, in the `ww2` era only (never in `ww1`): `"never"`, `"rare"` (the default), `"often"` or `"always"`. A seeded roll for each sortie decides whether they come and when: some minutes in, for one to three minutes, now and then twice in a long sortie; likeliest in the `evening` and `overcast`, and at night once there is a night sky (the game passes `night`), rare and dim in `clear` daylight. They are harmless lights that pace the plane; nothing targets or hits them; the debrief has one line, such as `Foo fighters sighted: 3, 2 min` (`flight/foo.js`). The player's own choice (Skies: Foo fighters Off, On, Often) is put on top: Off is none, Often raises `rare` to `often` |
| `units` | below |
| `objectives`, `win`, `lose` | below |
| `brief` | lines shown before the start, with a Fly (or Go) button |
| `debrief` | `won`, `lost` and `ended` (finished without winning or losing): lines shown at the end |

### Units

`id`, `side`, `kind`, `type` (the model and figures: for a plane an id in `flight/planes.js`; see below), `count` (a group: a flight of
planes, a convoy of ships, a lance of walkers; the first leads and the rest keep station), `skill` (0 to 1),
`start`, `route` (waypoints), `orders`, `bombs` (how many the player's plane carries: the Bomb button and B drop them).

**A type by era.** A mission that can be flown in more than one era gives a `type` as a table, `{"ww1": "sopwith-camel",
"ww2": "spitfire-ix"}`: the plane for each. The word `"foe"` in place of a type means the planes of the same era from the
other side than the player's own plane (a plane's `side` in `flight/planes.js`), one after another through the group: in
`ww1` a Camel meets a Fokker Dr.I and a D.VII, and a player who picks the D.VII meets a Camel and a SPAD. The game settles
all of this once, before the flight (`RabFlyPlanes.cast(mission, era, pick)`); every plane then flies with its own guns
and strength from the table.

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
| `escort` | keep station on `unit`; `slot: {x, y, z}` the place on it, metres right, up and back (default 60, 40, 60): the later flights of a big formation, stacked up and back |
| `fly` | `passive: true`: keep to the route and never seek a fight |
| `bust` | `units: [...]`: go for those balloons (scouts leave balloons alone unless sent for them) |

A game adds its own: a boat game's `speed` (a speed order: `{do: "speed", knots: 7}`), `zigzag`, `dive`, `convoy`
(a group of ships following a route, `count` of them, escorts with `escort` orders on the leader), `patrol` an area
(`{do: "patrol", area: "..."}`).

### Balloons

A unit of `kind` `"balloon"` is a kite balloon on its winch cable (`type` `"kite-balloon"`, made in code by
`flight/balloon.js`): it starts at its `start` (`alt` metres above the ground), never moves or shoots, and burns when
hit by `rounds` rounds (45 if not said). A `destroy` objective burns it; a `defend` objective keeps it up.

### Generated missions (`levels/missiongen.js`)

The Great War generator writes ordinary missions with a few more fields, which a game may use or leave:

| Field | |
|---|---|
| `campaign` | `{date ('1918-06'), label ('June 1918'), nation, side, role, kind, squadron, squadronName, seed, playerType (a roster id), flyable (the player's type has a model), front: {sides, points, name, from} (the level's line that month, in metres), real: {id, name} (the real Western Front's line that month), groups, reported, target, route}` |
| `campaign.groups` | each group of aircraft: `{id, side, role, type (roster id), name, nation, count, altFt, over: 'ours' | 'theirs' | 'line', units: [the units it is flown as], wanted (if it was thinned to keep the numbers in the air down)}`; `over` is whose side of the line it patrols, from the player's side |
| `campaign.reported` | groups of types that flew that month but have no model yet: told in the brief, never flown |
| a unit's `roster` | the roster type's id (`data/ww1-roster.json`); `type` is the plane's id in `flight/planes.js` when we have a model |

See `docs/WW1-ROSTER.md` for the roster, the front and the tuning.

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
**Foo fighters** on the menu (WW2 only): Off, On or Often, kept in the game's settings. `skies/index.html?foo=always`
brings an encounter about 20 s into any WW2 flight (a test; `?fooseed=n` fixes the roll). `node tests/foo.js` tests them.
`node tests/skies.js` flies both missions headless; `python3 tests/skies_page.py <folder>` flies them in a browser.
In the WW1 era the menu also has a campaign **Date** and **Side**, and **Generate** adds a quick generated mission for that
month to the list (free play only: one flight, no career yet); `node tests/missiongen.js` and
`python3 tests/skies_campaign_page.py <folder>` test them.
