# Star Trail (Realms of Arkania 2): vanilla ruleset

The numbers and rules the game plays by, as YAML. **The player reads these files every time it starts**, so changing them changes the game. Pictures, maps, sound, story and talk always come from the player's own copy.

| File | What it holds |
|---|---|
| `characters.yaml` | Gods, illnesses, the twelve classes with their starting values, skills and what they are tested on, rising a level, the starting kit |
| `spells.yaml` | Every spell: its test, cost, when it can be cast and at whom; what the battle spells do |
| `items.yaml` | Every item: kind, weight, price; the numbers of weapons, armour and bows |
| `monsters.yaml` | Every creature: attributes, life, armour, attacks, damage, experience |
| `combat.yaml` | The original's battle rules (`combat`, used by Classic) and the other rule sets the options offer (`combat_presets`) |
| `places.yaml` | Shops, inns, taverns, healers and smiths with their prices |
| `travel.yaml` | Marches, camps, hunger and thirst |
| `music.yaml` | Which of the game's music files plays in which place |

## A mod

Write only what changes. This makes Orcs tougher, the first shop cheaper and hunger slower:

```yaml
format: "rabblings-ruleset"
version: 1
game: "star-trail"

monsters:
  - id: 2
    life: "3d6+12"

shops:
  - id: 1
    price_change: -40

needs:
  hunger_per_hour: 1
```

Entries are matched by `id`; fields you leave out keep their value. A new item or monster takes the next free number and can start as a copy: `- id: 124`, `like: 2`, then what differs. Shops, inns and the like can be removed with `delete: true`; items and monsters cannot, because the game's maps name them by number.

Dice are written `2d6+1`. Prices are in bits: 10 to a silver, 100 to a ducat.

Until the shared mod loader lands, put the file in a folder named `MOD` inside the game folder.

## Where the numbers come from

Read from the GOG release (CD version, `STAR.EXE` of 1,370,208 bytes) by `roa2/roa2rules.js`, from `STAR.DAT`'s tables and the program itself. Sections marked "(ours)" hold stand-ins for rules that have not been read from the program yet; they are listed in the project's original-vs-ours document.
