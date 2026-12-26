# The Rabblings damage format (`rabblings-damage/1`)

Damage by part is the standard every flight game on the engine uses. A plane is a small table of **parts**: each is a
box in the plane's own axes, with a strength, and with **links** to the systems the flight model reads (each wing panel's
lift, the ailerons, the elevators, the rudder, each engine, the wheels). A round hits the part whose box its path
crosses. What that part's damage does to the flying is said by its links, and by a few **rules** (fire, leaks, wounds,
overload) that run each step of the flight.

The reader and the rules are `flight/damage.js` (`RabFlyDamage`). The fight (`flight/fight.js`) sends each round through
the parts, and the flight (`flight/plane.js`) reads what has been hurt. A plane with no table keeps the old simple rule
(it takes so many hits anywhere, then it falls), so a game that gives no table plays as it always did.

## Why it is like this

- **Data, not code.** A table is plain values. `flight/planes.js` builds one for each of our own planes from its
  published size and layout (where the tank, the radiator and the crew sat). An imported game's adapter can turn that
  game's own damage tables into this shape, and a modder can write one in YAML. All three are read the same way.
- **Boxes, not meshes.** A handful of boxes is quick to test a round against and easy to write by hand. A box need not
  match the picture exactly: it is where the part is, not what it looks like.
- **Links in general words.** A part does not say "the Camel's left aileron". It says it is linked to `aileron-left`
  with a share. The flight model knows nothing about parts, and the parts know nothing about the flight model.
- **The rules are a game's to change.** Every figure in the rules can be changed by the table or by the game, one value
  at a time, and the rest stay as they are.

## Axes

Metres, from the plane's middle: **x** to the right, **y** up, **z** back (so the nose is at negative z). These are the
plane's own axes: the fight turns a round's path into them before testing it.

## The table

```yaml
format: rabblings-damage/1
name: Two-bay biplane
hp: 20            # what the plane takes in all; a rifle-calibre round is 1
grace: 0.5        # metres: how far a round may pass the airframe and still count as striking it
limits: {g: 6, vne: 75}   # the g limit the pilot flies to, and the speed not to be dived past (m/s as the airspeed indicator shows it)
rules: {engine: {free: 0.3}}   # optional: changes to the rules, below
parts:
  - {id: pilot, kind: crew, box: [[-0.28, -0.2, 0.2], [0.28, 0.85, 0.85]]}
  - id: wing-left
    kind: wing
    box: [[-4.2, 0.9, -0.7], [-0.3, 1.2, 0.6]]
    strength: 7
    pass: 0.5
    vital: true
    links:
      - {system: wing-left-inner, share: 0.3, gone: 1}
      - {system: aileron-left, share: 0.5, gone: 1}
```

| Field | What it is |
|---|---|
| `format` | always `rabblings-damage/1` |
| `name` | optional: what the table is for, in words |
| `hp` | optional: what the whole plane takes, in rounds of rifle calibre. A game's HUD shows the damage as a share of it |
| `grace` | optional, 0 to 3 m (0 if left out): how far outside a structural part's box (wing, tail, fin, fuselage, wheels) a round may pass and still strike it. It stands for the struts, wires and fittings that no box covers |
| `limits` | optional: `g` (the g limit) and `vne` (m/s). The game may give its own instead. Without a g limit there is no overload; without `vne`, no flutter |
| `rules` | optional: changes to the rules, by group and name (see "The rules") |
| `parts` | the list of parts: at least one, and the pilot among them |

### A part

| Field | What it is |
|---|---|
| `id` | its name in the table, used once |
| `name` | optional: what the player is told ("Left aileron hit"). Left out, the id with spaces for dashes |
| `kind` | `wing`, `tail`, `fin`, `fuselage`, `engine`, `propeller`, `tank`, `radiator`, `crew`, `gun` or `gear` |
| `box` | two opposite corners, each `[x, y, z]` in metres |
| `strength` | how much damage it takes before it is destroyed, in the same units as `hp`. 0 (or left out) for crew and guns, which are not worn down: a hit on them is a throw of the die |
| `pass` | optional, 0 to under 1: the chance that a light round passes through it without harm (fabric and wood). A heavy round (a cannon shell) never passes |
| `links` | optional: `[{system, share, gone}]`. As the part is hurt from nothing to its strength, the system loses up to `share` (0 to 1); destroyed, it loses `gone` (left out: the same as `share`) |
| `falls` | optional: the ids of parts that go with it when it is destroyed (an inner wing panel takes its outer one) |
| `vital` | optional: `true` (or `wing`, `tail`, `fuselage`): destroyed, the plane is lost |
| `limit` | optional, wings and tail: the share of the g limit this part stands when sound (a weak wing: under 1) |
| `side` | optional: `left`, `right` or empty. Left out, it is worked out from the box |
| `level` | optional: `upper`, `middle` or `lower`, which wing of a biplane or triplane |
| `centre` | optional, true for a biplane's centre section: its damage weakens all the wings |
| `crew` | for `kind: crew`: `pilot` (the one who flies; left out means pilot) or `gunner` |
| `seat` | for a gunner: which gun position he works, counting from 0 in the game's own order |
| `engine` | for engines, propellers and radiators: which engine, counting from 1 |
| `open` | optional: the sides a burst can reach it from (`front`, `rear`, `left`, `right`, `top`, `bottom`). Left out, any side but the far one |

### The systems a link may name

`wing-left-outer`, `wing-left-inner`, `wing-right-inner`, `wing-right-outer` (lift), `aileron-left`, `aileron-right`,
`tailplane-left`, `tailplane-right`, `elevator-left`, `elevator-right`, `fin`, `rudder`, `engine-1` to `engine-4`,
`gear`. Several parts may link to one system: a biplane's upper and lower left outer panels both feed `wing-left-outer`
and `aileron-left`, and their losses add up (to no more than all of it).

### What the flight reads

The flight model reads one small group of figures each step, all 1 (or 0) on a sound plane: each side's lift, each
aileron, the elevator, the rudder and the fin, the engines' power, added drag, a swing from one engine giving more than
another, the wheels, and how quick and how far the pilot's hands move. With them all sound the plane flies exactly as it
does without a table.

## The rules

These are ours (the Rabblings Engine's own figures, chosen for good play from the published record of how such planes took
damage), not any game's. `RabFlyDamage.RULES` holds every one; a table's `rules` or the game's may change any of them.

- **Passing through.** A light round may pass through fabric and wood as often as the part's `pass` says. A round of
  `pass.heavy` damage or more bursts on what it strikes.
- **Wounds.** A round that reaches the crew may be stopped by what is in the way (`wounds.spared`). Otherwise it is a
  light wound, a serious one or death, by the die. A light wound slows the hands for a while; a serious one limits how
  far the stick can be moved for the rest of the flight, and the plane breaks off; a second serious wound kills. The pilot
  killed, the plane is lost. A gunner hurt stops firing.
- **Engines.** An engine gives full power up to `engine.free` of its strength in damage, then loses power in step to
  nothing. A propeller destroyed, the engine gives no thrust.
- **Radiators.** Holed, the engine seizes after `radiator.seize` seconds at full throttle; throttled back to
  `radiator.ease` or under, the clock stops.
- **Fuel.** A destroyed tank leaks and is empty in `leak.empty` seconds. With no fuel, the engines stop. A hit on the
  fuselage may hole a fuel line (`leak.fuselage`, ours 0: our tanks are parts of their own); on a plane whose table has
  no tank, the fuel itself then runs out the same way.
- **Fire.** Each hit on an engine or a tank has a small chance of setting it alight (more if fuel is already leaking,
  more for incendiary rounds). Burning, the engine is eaten away; after `fire.spread` seconds the fuselage and the pilot
  burn; at `fire.lost` seconds the plane is lost. With the throttle shut and a dive faster than `fire.dive` times the
  stalling speed, there is a chance every `fire.every` seconds of putting it out, at the cost of that engine.
- **Controls.** A hit on a wing, the tail or the rear fuselage may cut a control cable (`controls.cut`): an aileron or the
  elevator to half, or the rudder gone. A hit on the guns may put one out for good (`guns.out`).
- **Overload.** A sound airframe stands `overload.ultimate` times its g limit before anything gives, so a hard pull inside
  the limits never breaks a sound wing. A damaged wing stands less (its own damage, and the centre section's). Past what
  it stands, each second brings a chance of losing part of its strength, growing with the square of the excess; near it
  the wings creak, as a warning. Past the speed not to be dived past, the ailerons flutter and the weakest wing may fail.
- **Breaking off.** A plane counts as badly hurt when enough of it is damaged, an engine is weak, it is on fire, the pilot
  is seriously wounded, or a wing or the elevator has lost much of its use. A computer pilot breaks off for home.

A plane is **lost** when its pilot is killed, a vital part goes, or a fire is not put out. With no engine left turning,
it is **disabled**: in the fight a computer pilot's plane is then out of the fight and gliding down, and is counted for
whoever did it.

## What the player is told

Each thing that happens is an event: `{kind, part, text}`. The text is a few words for the player: "Left aileron hit",
"Fuel leak", "Engine on fire", "Pilot wounded", "Fire out". A game shows the ones for the player's own plane as a short
line, and may list the damage in a panel (`D.report()`, the hurt parts worst first) and a debrief (`D.summary()`).

## A worked example

A small monoplane with three parts beside the pilot. Its own rules say an engine loses power from its first hit.

```yaml
format: rabblings-damage/1
name: Test kite
hp: 10
parts:
  - {id: pilot, kind: crew, box: [[-0.3, 0, 0], [0.3, 1, 0.6]]}
  - {id: left-wing, kind: wing, box: [[-5, 0, -0.5], [-0.3, 0.2, 0.5]], strength: 4, vital: true,
     links: [{system: wing-left-outer, share: 0.5}, {system: aileron-left, share: 1}]}
  - {id: right-wing, kind: wing, box: [[0.3, 0, -0.5], [5, 0.2, 0.5]], strength: 4, vital: true,
     links: [{system: wing-right-outer, share: 0.5}, {system: aileron-right, share: 1}]}
  - {id: motor, kind: engine, box: [[-0.4, -0.4, -1.5], [0.4, 0.4, -0.5]], strength: 2,
     links: [{system: engine-1, share: 1}]}
rules: {engine: {free: 0}}
```

- A round flies from 20 m ahead to 20 m behind, 3 m out on the right, at the wing's height. Its path crosses only the
  right wing's box, so the right wing takes 1 of its 4. Its links pass on a quarter of their shares: the right aileron
  loses a quarter (it works at 0.75), and `wing-right-outer` loses 0.125 (a quarter of its share of 0.5).
- A round into the motor: 1 of its 2, so half its strength. With `engine.free` at 0 the power falls at once to half.
- Four more on the left wing: it is destroyed, it is vital, and the plane is lost ("A wing has gone").

`tests/damage.js` flies this table and our own planes' tables through every rule above.

## Another game's tables

An imported game keeps its own damage tables in the player's files and turns them into this shape with a thin adapter in
its own folder; the figures its program applies to every table go in a ruleset of its own, never in the shared code.
Red Baron 3D does so: `redbaron/rbparts.js` reads each plane's table (`redbaron/rbdamage.js`) and
`rulesets/redbaron/damage.yaml` holds the program's rules in this format's words.

## Reading a table

`RabFlyDamage.validate(table)` gives a list of what is wrong, in words (an empty list when it is right).
`RabFlyDamage.read(table)` gives the table checked and filled in, or stops with the first three things wrong. A game
loading a modder's table shows those words to the player and goes on with its own table.
