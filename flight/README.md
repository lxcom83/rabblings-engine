# The flight games' shared parts

Red Baron 3D was the first flight game in the engine. More are planned, such as Aces Over Europe, so the parts any of
them can use live here rather than in `redbaron/`. Each game keeps only what is its own, mainly the readers for its files.

| File | What it does | Global |
|---|---|---|
| `plane.js` | One plane in the air: thrust, drag, climb, stall, bank-and-turn, landing or crashing on the ground | `RabFlyPlane` |
| `fight.js` | A dogfight: guns, bullets, tracers, hits, smoke, enemy pilots (pursuit, bursts, breaking away), won or lost | `RabFlyFight` |
| `controls.js` | The stick, rudder, throttle and trigger from keys, a gamepad and touch buttons, and Free move | `RabFlyControls` |
| `ground.js` | The ground from any grid of heights and pictures: one mesh per picture, and the height under any point | `RabFlyGround` |

## What a new flight game brings

1. **Readers for its own files**, in its own folder (as `redbaron/rbfiles.js` and `rbted.js` do). They read the player's
   own copy. Nothing of the game goes in the repository.
2. **Its planes as THREE groups**, scaled to metres (Red Baron: `rbmodel.js`). The paint and propeller frames are the game's own.
3. **Each plane's top speed, cruise and climb** (mph and feet a minute) for `RabFlyPlane.plane`. A game whose own flight
   model has been read can give its own plane object instead: anything with `pos`, `quat`, `speed`, `throttle`, `vstall`,
   `crashed` and `step(dt, input, groundAt)` flies and fights the same.
4. **Its map as a grid** for `RabFlyGround.build`: corner heights in metres, and for each square a picture key with the
   UV of its four corners. The game's own reader decides how pictures turn on a square.
5. **Sides**: any names, such as `german` and `allied`; planes on other sides are enemies.

## Kept in Red Baron for now, to share once a second game needs them

- The loading screen, hangar, flight screen, views (chase, cockpit), HUD, Hide (the controls and Free move are now in
  `controls.js`, used by the Aces page; Red Baron's page still carries its own copy, to be switched over with a page test), and the synthesised engine and gun sounds (`redbaron/rbmain.js`)
- Fitting a map to the globe from its landmarks and aerodromes (`redbaron/rbfly.js` `fitGeo`)

These have Red Baron's names and menus in them. They move here, game-neutral, when a second flight game is added and
shows which parts it really shares.

## Aces Over Europe

Dynamix, 1993, the first 3Space engine (DOS). Its readers are in `aces/` (`aoefiles.js` `RabAces`, `aoemodel.js`
`RabAcesModel`; layouts in `aces/FORMATS.md`). It shares Dynamix's packing with Red Baron 3D (`dynamix/files.js` `RabDyn`)
and none of the file layouts. Its shapes become Three.js groups in metres, its flat ground of coloured polygons becomes
squares of picture for `ground.js`, and the game's own aircraft table gives `plane.js` each aircraft's top speed and climb.
Everything above is shared as is.
