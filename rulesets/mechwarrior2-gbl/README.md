# Vanilla Ghost Bear's Legacy rulesets

What the expansion *MechWarrior 2: Ghost Bear's Legacy* does differently from *MechWarrior 2: 31st Century Combat*, as YAML. The module `mw2/` plays both games. When the `MW2.PRJ` a player brings holds the expansion's first mission, these files are laid over `rulesets/mechwarrior2` by id, every time the game starts. What is not here is the same in both.

Ruleset version: 1.

| File | What it holds |
|---|---|
| `weapons.yaml` | The four weapons that are new and the numbers of others that changed |
| `rules.yaml` | The anti-missile system, new blasts, homing torpedoes, buildings that fall at one hit, four champions |
| `missions.yaml` | The 22 missions, their order, the films and voices around them; the first game's own lists are taken out |
| `lab.yaml` | The new mechs and weapons in the mech lab, CASE, and which entry of `DATABASE.MW2` speaks a mech's name |
| `shell.yaml` | Its front end: rooms, mission computer, combat simulator, debriefing, ranks, the line of pilots, honour |

Each number says where it came from: **(game)** was read from the expansion's programs or files or measured on its screen; **(ours)** is our own. `weapons.yaml` is written by `node tools/mw2_ruleset.js "<Ghost Bear's Legacy folder>" rulesets/mechwarrior2/weapons.yaml`.

Units and the way a mod is laid out are those of `rulesets/mechwarrior2/README.md`. A mod whose `metadata.yaml` says `game: mechwarrior2-gbl` is for the expansion alone, `game: mechwarrior2` for the first game alone; one that names no game is for both.
