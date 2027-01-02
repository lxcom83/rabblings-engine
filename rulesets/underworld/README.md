# Vanilla Ultima Underworld rulesets

The rules and numbers the two games play by, as YAML: `uw1/` for The Stygian Abyss, `uw2/` for Labyrinth of Worlds. **The player reads these files every time it starts**, so changing them changes the game. Pictures, maps, conversations and story still come from the player's own files.

| File | What it holds |
|---|---|
| `objects.yaml` | Every kind of object: name, weight, size, value, whether it can be taken, and what using it does |
| `equipment.yaml` | Weapons, bows, armour, lights, containers, and things that join into other things |
| `creatures.yaml` | Every creature: health, armour, blows, speed, poison, race, experience, remains |
| `spells.yaml` | Every spell: runes, circle, effect, strength, how long it lasts |
| `characters.yaml` | Classes, skills and mantras |
| `rules.yaml` | Where you start, walking, jumping, fighting, hunger, light (and in `uw2`, the worlds) |
| `models.yaml` | Which 3D shape each piece of furniture uses, and its colours |

## A mod

A mod sits in a `MODS` folder, one folder per mod, and holds only what changes. Load it in Step 2 of the game's loading screen. Say in `metadata.yaml` which game it is for (`game: uw1` or `game: uw2`); a mod that names no game changes both.

```
MODS/
  sharper-daggers~1/
    metadata.yaml     id: "sharper-daggers", name: "Sharper daggers", version: 1, author: "you", game: "uw1", ruleset: 2
    equipment.yaml    the lines below
```

This makes the dagger better and the giant rat tougher (the creature lines go in `creatures.yaml`):

```yaml
weapons:
  - id: "dagger"
    slash: 9
```

```yaml
creatures:
  - id: "giant_rat"
    hit_points: 30
```

Entries are matched by `id`; fields you leave out keep their value; a new `id` adds a new entry. `rules.yaml` parts (`movement`, `combat` and so on) are matched field by field. Keep only the lines you change: these files are still being corrected against the originals, and a full copy would undo those fixes.

Ruleset version: 2 (2 January 2027: creature reach and turns, eye height, light, healing and mana, measured against the originals).

## Words no longer used

Since 2 January 2027 these follow the original programs, so a mod that names them still loads but changes nothing by them:

| Old words | Now |
|---|---|
| `movement`: `swim` | `movement`: `parts` (`water`, `lava`, `fly`, `levitate`, `slow_fall`, as shares of your speed) |
| `experience` | `level_at`, `skill_point_every`, `advance_roll` |
| `combat`: `roll`, `hit_from`, `crit_from`, `crit_damage`, `draw_base`, `draw_by`, `spare_strength`, `easy_damage`, `creature_pause` | each weapon's own numbers in `equipment.yaml`; the sums are the program's |
| `survival`: all but `hunger_start`, `hunger_max` and `dreams` | the program's times (`underworld/survive.js`) |
| `skill_roll`: `per`, `low`, `high`, `again` | the program's dice |
| `story`: `timer_tick`; `gem`: `open_by_clock`, `pads` | the program's clock; `gem`: `count_by_clock`, `centre` |

A mod made from a full copy of the older `equipment.yaml` also brings back the wrong `ammo` for bows: take `missile_weapons` from the new file.

## Words the engine knows

- An object's `use`: `container`, `rune_bag`, `rune`, `light`, `wand`, `potion`, `eat`, `drink`, `read`, `map`, `key`, `lockpick`, `door`, `switch`, `shrine`, `bedroll`, `bed`, `fountain`, `fishing_pole`, `instrument`, `leeches`, `oil`, `anvil`, `rock_hammer`, `spike`, `pole`, `portal_gem`.
- A spell's `does`: `heal`, `mana`, `restore`, `feed`, `cure_poison`, `create`, `light`, `armour`, `stealth`, `slow_fall`, `levitate`, `fly`, `speed`, `leap`, `water_walk`, `fireproof`, `missile_shield`, `telekinesis`, `luck`, `valor`, `poison_weapon`, `poison_proof`, `regen`, `mana_regen`, `hallucinate`, `freeze_time`, `missile`, `wind`, `poison`, `paralyse`, `charm`, `fear`, `confuse`, `smite_undead`, `study`, `detect`, `open`, `spike_door`, `identify`, `mend`, `enchant`, `remove_trap`, `detect_trap`, `reveal`, `map_area`, `locate`, `gate`, `ward`, `summon`, `curse`, `armageddon`, `bleed`, `smite_foe`, `dispel_rune`, `terror`, `break_line`.

Built by `tools/uw_ruleset.js` from the GOG release. The object, weapon, armour, creature, class and joining tables are the games' own; spell runes and circles come from the manuals and published spell lists; spell strengths and the lines marked "(ours)" are written by us.
