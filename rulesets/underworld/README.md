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

Write only what changes. This makes the dagger better and the giant rat tougher:

```yaml
format: "rabblings-ruleset"
version: 1
game: "uw1"

weapons:
  - id: "dagger"
    slash: 9

creatures:
  - id: "giant_rat"
    hit_points: 30
```

Give the player this `.yaml` file along with the game files. Entries are matched by `id`; fields you leave out keep their value; a new `id` adds a new entry. `rules.yaml` parts (`movement`, `combat` and so on) are matched field by field.

## Words the engine knows

- An object's `use`: `container`, `rune_bag`, `rune`, `light`, `wand`, `potion`, `eat`, `drink`, `read`, `map`, `key`, `lockpick`, `door`, `switch`, `shrine`, `bedroll`, `bed`, `fountain`, `fishing_pole`, `instrument`, `leeches`, `oil`, `anvil`, `rock_hammer`, `spike`, `pole`, `portal_gem`.
- A spell's `does`: `heal`, `mana`, `restore`, `feed`, `cure_poison`, `create`, `light`, `armour`, `stealth`, `slow_fall`, `levitate`, `fly`, `speed`, `leap`, `water_walk`, `fireproof`, `missile_shield`, `telekinesis`, `luck`, `valor`, `poison_weapon`, `poison_proof`, `regen`, `mana_regen`, `hallucinate`, `freeze_time`, `missile`, `wind`, `poison`, `paralyse`, `charm`, `fear`, `confuse`, `smite_undead`, `study`, `detect`, `open`, `spike_door`, `identify`, `mend`, `enchant`, `remove_trap`, `detect_trap`, `reveal`, `map_area`, `locate`, `gate`, `ward`, `summon`, `curse`, `armageddon`.

Built by `tools/uw_ruleset.js` from the GOG release. The object, weapon, armour, creature, class and joining tables are the games' own; spell runes and circles come from the manuals and published spell lists; spell strengths and the lines marked "(ours)" are written by us.
