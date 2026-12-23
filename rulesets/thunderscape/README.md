# Vanilla Thunderscape rulesets

The rules and numbers *World of Aden: Thunderscape* plays by, as YAML. **The game reads these files every time it starts**, so changing them changes the game. Pictures, maps, scripts, music, voices and story still come from the player's own copy.

Ruleset version: 1.

| File | What it holds |
|---|---|
| `characters.yaml` | Races, archetypes, the five attributes, skills, and how quick characters are rolled |
| `party.yaml` | The game's own four (Gonchar, Delias, Fylo, Turoc) and the ten companions who can join |
| `items.yaml` | Every item: kind, weight, cost, damage of each kind, armour, what it needs, its doll picture, which shops sell it |
| `spells.yaml` | Every spell: school, cost, kind, dice, bonus and what it does |
| `combat.yaml` | The Combat Menu's icons and orders, how a blow is rolled, criticals, damage kinds, armour, body parts, initiative, difficulty |
| `levels.yaml` | The experience table, health, mana and skill points per level, and regaining out of a fight |
| `stores.yaml` | The four shops: what they stock, prices against the Merchant skill, and stealing |
| `music.yaml` | Which CD tracks each map plays for exploring and fighting |

Each number is marked where it came from: **(game)** was read from MAIN.EXE or the game's data; **(rule book)** from the THUNDERSCAPE rule book; **(ours)** is our own until the game's way is read.

## A mod

A mod sits in a `MODS` folder, one folder per mod, and holds only what changes. Load it in Step 2 of the game's loading screen.

```
MODS/
  tougher-trolls~1/
    metadata.yaml     id: "tougher-trolls", name: "Tougher trolls", version: 1, author: "you", ruleset: 1
    levels.yaml       the lines below
```

This makes every level need half as much experience again:

```yaml
levels:
  experience: [0, 750, 1500, 2250, 3750, 6000, 9750, 15750, 25500, 41250]
```

Lists whose entries carry an `id` (items, spells, characters) merge entry by entry; `delete: true` on an entry removes it. Anything else you write replaces the default. Keep only the lines you change: these files are still being corrected against the original, and a full copy would undo those fixes.
