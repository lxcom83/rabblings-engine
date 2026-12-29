# Vanilla Red Baron 3D ruleset

The rules and numbers the Red Baron 3D import plays by, as YAML. **The page reads these files every time it starts**, so changing them changes the game. The planes, maps, squadrons, aces, dates, rank and medal names, and the letters' words still come from the player's own copy.

Ruleset version: 1. Worked out from the GOG release (2.1.0.24), by following the game's own program and reading its tables. `redbaron/FORMATS.md` ("The career") says where each rule was found; `redbaron/ORIGINAL-VS-OURS.md` lists what is still our own.

| File | What it holds |
|---|---|
| `career.yaml` | The pilot's career (and, under `planner`, the mission generator's weights, templates, route, heights and times; under `roster`, his squadron's pilots): the points each rank asks, the medal rules, a mission's score and the score modifier, the tables that rate a mission, a kill's and a ground target's points, conduct and courts martial, transfers, capture, wounds and hospital, the weather and the pace of the days, the war's end |
| `sky.yaml` | The weather a flight is flown in and its cloud layers and haze, the seasons by the day, the hour's twilight, the formations' spacing, and take-off and landing (where a flight stands on its field, the climb-out, the approach) |
| `skill.yaml` | How good the computer's pilots are: the five levels and how a generic pilot's six skills are thrown for each, the Enemy AI setting's bonus, how an ace's record is read, and the fight's rules that use the skills (how hard he pulls, panic, giving up a far enemy) |
| `realism.yaml` | The realism settings as the game has them: what each of the Low-to-High slider's five places ticks on the Realism Options page, where it starts, what it leaves alone, and how the page ties Collisions to Vulnerability and Torque to the Authentic flight model. The settings are the engine's shared ones (`flight/realism.js`); what each is worth to the score is `career.yaml`'s `modifier` |

Each figure is marked where it came from: **(game)** was followed in the program or read from its tables; **(reading)** is the program's figure, with what it stands for being our reading; **(ours)** is our own until the game's way is found or our missions can supply what it asks for.

Ids are for good: an entry keeps its `id`, and one that goes is marked `retired: true` rather than taken out. The rank and medal names in the file are only used when the player's own files are not to hand.

`node tests/rbcareer.js <the game's Data folder>` (the career and realism figures) and `node tests/rbskill.js <the game's Data folder>` check the figures against the player's own `Baron.exe` and `rbshell.vol`.

## A mod

A mod sits in a `MODS` folder, one folder per mod, and holds only what changes. Load it in Step 2 of the loading screen (a zip, or the folder), or keep the `MODS` folder inside the game folder.

```
MODS/
  quick-ranks~1/
    metadata.yaml     id: "quick-ranks", name: "Quick ranks", version: 1, author: "you", ruleset: 1
    career.yaml       the lines below
```

This halves the points the German service asks for each promotion, and gives the Iron Cross, Second Class only from the third victory. The other services, and everything else about those two entries, stay the game's own:

```yaml
services:
  - id: "german"
    promotion: [500, 1250, 3000, 5500]
medal_rules:
  - id: "g-iron-cross-2"
    when: [{least: 3}]
```

Lists whose entries carry an `id` (services, medal rules, planes, targets, the rating tables, the seasons, the findings of a court martial ...) merge entry by entry: an `id` the game has changes only the values written, a new `id` adds an entry, and `delete: true` removes one. A single value in a group (`score: {leader: 3}`) changes alone. Anything else you write replaces the default. Keep only the lines you change: this file is still being corrected against the original, and a full copy would undo those fixes.

A mod that leaves the rules unplayable is left off, and the squadron screen says which mods are changing the rules.

A mod made for Red Baron 3D itself (new planes, paint, sounds: files that replace the game's) is not a ruleset mod. Add it after the game in Step 1, or in Step 2: its files replace the game's either way.
