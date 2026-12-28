# The flight games' shared parts

Red Baron 3D was the first flight game in the engine. More are planned, such as Aces Over Europe, so the parts any of
them can use live here rather than in `redbaron/`. Each game keeps only what is its own, mainly the readers for its files.

| File | What it does | Global |
|---|---|---|
| `plane.js` | One plane in the air and on the ground: thrust from the engine's power, drag, the drag of lift in turns, thin air and a ceiling, the stall and a dropping wing, a rotary engine's gyroscope and twist, rudder and slip, take-off, landing and crashing | `RabFlyPlane` |
| `realism.js` | Realism, the player's own difficulty, the same in every flight game (docs/MASTER-RULES.md, "Realism in the flight games"): damage, rounds, fuel, g-force (blackout and redout), collisions, sun glare, gun jams, the flight model (Authentic, Intermediate, Easy), torque, instruments and the enemy's skill; a Low-to-High slider of five places (a game may give its own); the score factor (our figures in `realism.yaml`, a game's own in its ruleset); the Realism panel for a start screen; the view's darkening, reddening, glare and readout. `fight.js` and `plane.js` put it into effect. `node tests/realism.js` checks each setting | `RabFlyRealism` |
| `fight.js` | A dogfight: guns, bullets, tracers, hits, smoke; AI pilots on any side (pursuit of the nearest enemy, bursts, breaking away, keeping station on a leader, flying a route, rear gunners, a bomber's turrets each with its own gunner and arc, balloons on their cables), won or lost | `RabFlyFight` |
| `mission.js` | A mission's game-neutral parts: ground targets that take damage (boxes, strengths), rounds and bombs on them, flak, fires and smoke, each plane's tally; where a point lies from a plane, in a HUD's words | `RabFlyMission` |
| `missionui.js` | A mission on the page: the brief with its Fly button, the debrief with Again, Hangar and Look, Bomb and End while flying, and any more buttons a game asks for (Aces: Skip) | `RabFlyMissionUI` |
| `fx.js` | Smoke, fire, gun flashes, sparks and ground bursts read from a fight's state (two instanced draws for all of it), a soft shadow under a low plane, a propeller's blur disc | `RabFlyFx` |
| `controls.js` | The stick, rudder, throttle and trigger from keys, a gamepad and touch buttons, and Free move | `RabFlyControls` |
| `ground.js` | The ground from any grid of heights and pictures: one mesh per picture, and the height under any point | `RabFlyGround` |
| `land.js` | A big map's ground in pieces: every picture in one atlas (or several pages, each picture where the game puts it, for a map of many pictures), pieces finer near the plane (a game's finer levels, where it has them) and coarser far off, out-of-sight pieces not drawn, lit or unlit, and the height under any point | `RabFlyLand` |
| `planes.js` | Our own table of aircraft from published historical figures (span, wing, weights, power, speeds, climb, ceiling, guns), each with its era, its guns as `fight.js` reads them and the spec `plane.js` flies by. 1917-18: Sopwith Camel, SPAD XIII, Fokker Dr.I, Fokker D.VII, S.E.5a, Albatros D.III and D.Va, and the two-seaters Bristol F.2b, R.E.8 and DFW C.V, each with its rear gun (`gunner`); 1943-44: Spitfire IX, P-51D, Bf 109G, Fw 190A-8, and a heavy bomber, the Avro Lancaster B.I (`heavy`, `runway`, its tail and mid-upper turrets as `gunners`). `tests/planes.js` flies each against its figures | `RabFlyPlanes` |
| `planemodel.js` | Our own plane models (glTF, `flight/models/`, made by `tools/rabblings_plane.py`) loaded and moved: the propeller and its blur, ailerons, elevator, rudder, flaps and wheels from the controls, a two-seater's gunner's ring and gun turned to where he aims, and a bomber's four propellers, twin rudders and turrets | `RabFlyModel` |
| `world.js` | A Rabblings level (`levels/level.js`) as a world to fly over: the land in pieces with our ground pictures by land type, water, our runways, roads, lanes and railways, bridges (broken when bombed), and its villages, airfields, woods and hedges as our scenery models through `scatter.js`; buildings and bridges as ground targets, wrecks, craters and the damage kept; the ground's height with the roofs on it | `RabFlyWorld` |
| `country.js` | The countryside of `world/country.js` drawn: real fields with their crops by season, hedges painted far off and our 3D pieces near, gates, tracks, farmyards, the front's torn ground and shell holes, snow; the trenches, streams and canal let into the ground round the camera, their lines drawn far off; wire, platforms, bridges and fords by type. `world.js` uses it when given a `country`; `forGround` lays it over an imported game's own ground | `RabFlyCountry` |
| `traffic.js` | The traffic of `world/routes.js` drawn: lorries, carts, staff cars, marching columns, trains with their smoke, barges; WW1's gun flashes and shell bursts near the camera. Our models in `models/traffic/` (`tools/rabblings_traffic.py`) | `RabFlyTraffic` |
| `gfx.js` | The modern look's parts: the film grade, the sun's shadows near the camera, haze that thins with height (`use`, `heightHaze`); Skies has them always (shadows on High), Red Baron 3D as trials (`?gfx=`) | `RabFlyGfx` |
| `scatter.js` | Our scenery models (`models/scenery/`, made by `tools/rabblings_scenery.py`) drawn by the thousand with instancing, piece by piece near the camera, a near and a far copy, thinned on Low; knocked down by id, by area or by rounds (wrecks, burnt stumps), and what is down kept and put back. Not tied to any one game | `RabScatter` |
| `sortie.js` | A Rabblings mission (`levels/mission.js`) flown on its level: the units from their orders, the mission judged, the HUD's line, the brief and debrief for `missionui.js` | `RabFlySortie` |
| `foo.js` | Foo fighters for WW2 flights: glowing orbs that pace the plane, rise from the ground, dart, shy from a chase and go out; seeded and rare, never in the fight (no target, no hits), one additive Points draw with a glow made in code; a debrief line. Skies has them; open to the imports (Aces Over Europe) later | `RabFoo` |
| `markings.js` | **Not loaded by any page.** Kept in the repository with its test (`tests/markings.js`): Skies loads no script for it and has no Markings row, so every plane flies in our plain paint. What it holds, for when it is asked for again: historical national markings as decals on a plane model: the Luftwaffe's 1939-45 tail hakenkreuz, black with a thin white outline, drawn in code and set on the fixed fin from the plane's `marking.fin` data in `planes.js` (Bf 109G, Fw 190A-8); taken off again with no reload | `RabFlyMarkings` |
| `roster.js` | Our own dated roster of the Great War (`data/ww1-roster.json`): what each nation flew at the front each month, 1915-18, its roles, working height and our model if we have one; a few squadrons and their types by date (`docs/WW1-ROSTER.md`) | `RabRoster` |
| `balloon.js` | A kite balloon made in code: envelope, tail lobes, basket and its lines, the winch cable; a still target in the fight that burns when hit with enough rounds | `RabFlyBalloon` |
| `airfield.js` | Computer pilots on the ground: a plane parked on its field, the take-off (roll, lift-off, climb-out) and the landing (gate, approach, flare, roll-out, stop), then leaving the mission. `fight.js` asks it first while a take-off or landing is under way | `RabFlyAirfield` |
| `flightplan.js` | A flight's plan: formations as slots from bearing, elevation and distance (any game's table, or our own few), and waypoints held for a time (a patrol, a loiter) before the flight moves on; `fight.js` uses it for a route with a hold | `RabFlyPlan` |
| `daylight.js` | The hour, weather and season made to show: light by the hour on `render/sky.js` (dawn, day, dusk, a dark night), the weather's dimming and haze, and its cloud layers as flat sheets in a seeded grid round the plane, cheap on Low | `RabFlyDay` |
| `look.js` | The game-neutral parts of the Rabblings look: the ground's noise, the sky's sunlight and haze (with `render/sky.js`), plain land beyond the map's edge, the Quality setting, the Look and Quality buttons and the L key | `RabFlyLook` |

## What a new flight game brings

1. **Readers for its own files**, in its own folder (as `redbaron/rbfiles.js` and `rbted.js` do). They read the player's
   own copy. Nothing of the game goes in the repository.
2. **Its planes as THREE groups**, scaled to metres (Red Baron: `rbmodel.js`). The paint and propeller frames are the game's own.
3. **Each plane's top speed, cruise and climb** (mph and feet a minute) for `RabFlyPlane.plane`: the flight is fitted
   so the plane reaches exactly those. Anything more the game knows makes the plane more its own, and all of it is
   optional: weight, wing area, span, power, stall speed, ceiling, a rotary engine's gyroscope and twist, dihedral, and
   how fast it rolls, pitches and yaws (the list is at the top of `plane.js`; Red Baron fills it in `rbfly.js`
   `flightSpecs`). A game can also give its own plane object instead: anything with `pos`, `quat`, `speed`, `throttle`,
   `vstall`, `crashed` and `step(dt, input, groundAt)` flies and fights the same.
4. **Its map as a grid** for `RabFlyLand.build` (big maps) or `RabFlyGround.build` (small ones): corner heights in metres, and for each square a picture key with the
   UV of its four corners. The game's own reader decides how pictures turn on a square.
5. **Sides**: any names, such as `german` and `allied`; planes on other sides are enemies.

## How the plane flies

The plane has a velocity of its own, apart from where its nose points. Thrust is the engine's power through the
propeller (less at speed, less in thin air); drag grows with the square of the speed; making lift costs drag that grows
with the square of the load, so hard turns bleed speed; lift is limited by the wing at this speed and height, and past
that angle the wing stalls. Forces across the path only turn it, so energy comes only from the engine and from height.
Hands off, the plane holds its path, and its height in a banked turn; the stick adds or takes away load. `assist`
(on unless the spec or the plane says otherwise) keeps the pilot from pulling past the stall while the wing still
flies; with it off a hard pull stalls the wing at any speed, as in the hardest setting of the old games.
`node tests/flight.js -v` flies it through its trials and prints the figures.

## Kept in Red Baron for now, to share once a second game needs them

- The cockpit instruments from the game's 2D panels, and looking about in the cockpit (`redbaron/rbpit.js`)
- The loading screen, hangar, flight screen, views (chase, cockpit), HUD, Hide (the controls and Free move are now in
  `controls.js`, used by the Aces page; Red Baron's page still carries its own copy, to be switched over with a page test), and the synthesised engine and gun sounds (`redbaron/rbmain.js`)
- Fitting a map to the globe from its landmarks and aerodromes (`redbaron/rbfly.js` `fitGeo`)

These have Red Baron's names and menus in them. They move here, game-neutral, when a second flight game is added and
shows which parts it really shares.

## Aces Over Europe

Dynamix, 1993, the first 3Space engine (DOS). Its readers are in `aces/` (`aoefiles.js` `RabAces`, `aoemodel.js`
`RabAcesModel`; layouts in `aces/FORMATS.md`). It shares Dynamix's packing with Red Baron 3D (`dynamix/files.js` `RabDyn`)
and none of the file layouts. Its shapes become Three.js groups in metres, its flat ground of coloured polygons becomes
pictures laid side by side on atlas pages for `land.js` (drawn unlit, as the palette has them), and the game's own aircraft table gives `plane.js` each aircraft's top speed and climb.
Everything above is shared as is. Its missions (`aces/aoemission.js` `RabAcesMission`) mirror Red Baron's (`redbaron/rbmission.js`): the same
`start(ctx)` giving `step`, `line`, `over`, `finish`, `result`, `end`, on the same fight, ground targets and panels.
Its look (`aces/aoelook.js` `RabAcesLook`) is Red Baron's (`redbaron/rblook.js`) in kind, on the same `look.js` and `fx.js`: Classic the
game's flat palette, Rabblings a sky and sunlight on the aircraft along their own smooth-shading normals, haze, a sea that
catches the sun, and fire and smoke. The five bombers the game never let the player fly have no cockpit of their own and
are given a twin's panel from the game's pictures (`aces/aoepit.js`).

## Rabblings Skies

Our own flight game (`skies/`), the first that needs no game's files at all: our own level and missions (the Rabblings
formats, `docs/LEVEL-FORMAT.md` and `docs/MISSION-FORMAT.md`), our own plane table from published figures (`planes.js`)
and our own models (`models/`). Everything it flies with is in this folder and `levels/`; deleting `redbaron/`, `aces/` and
`dynamix/` does not touch it. `node tests/skies.js` flies its missions headless, `python3 tests/skies_page.py <folder>` in a browser.
In the WW1 era it follows a campaign date: the roster (`roster.js`), the moving front (`levels/front.js`) and the
mission generator (`levels/missiongen.js`), with the menu's Date, Side and Generate (`skies/skcampaign.js`).
