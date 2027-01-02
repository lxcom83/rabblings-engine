# Vanilla MechWarrior 2 rulesets

The numbers *MechWarrior 2: 31st Century Combat* plays by, as YAML. **The game reads these files every time it starts**, so changing them changes the game. Models, missions, words, pictures and sounds come from the player's own copy.

Ruleset version: 1.

| File | What it holds |
|---|---|
| `weapons.yaml` | All 31 weapons: damage, heat, range, speed, recycle time, shots, ammunition, and which effects and sound they use |
| `rules.yaml` | Moving, time of day, jump jets, heat, damage, orders, explosions and what they do to those near, and which sound goes with what |
| `behaviour.yaml` | The other pilots: what they do with each order, how they find a way, aim and fire, by skill |
| `missions.yaml` | The 54 missions, their titles and lists, and the mechs offered in single battles |
| `lab.yaml` | The mech lab: chassis, weights, slots, what may go where |
| `shell.yaml` | The front end: clans, ranks, honour, who fights beside and against you, places of buttons and pictures |

Each number says where it came from: **(game)** was read from the game's program or files or measured on its screen; **(ours)** is our own until the game's way is read. `weapons.yaml` is written by `node tools/mw2_ruleset.js` from a player's `MW2.EXE`; every number in it is (game).

Units: 100 to a metre, 182 ticks to a second. A list of three is easy, normal, hard. Ids never change.

## A mod

One folder per mod in a `MODS` folder, holding only what changes. Load it in Step 2 of the loading screen.

```
MODS/
  cool-lasers~1/
    metadata.yaml     id: cool-lasers
                      name: Cooler lasers
                      version: 1
                      author: you
                      ruleset: 1
    weapons.yaml      weapons:
                        - {id: "mlaser_23", heat: 1.5}
```
