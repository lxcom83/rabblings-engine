# Vanilla Quarantine ruleset

The rules and numbers Quarantine plays by, as YAML. **The game reads this file every time it starts**, so changing it changes the game. Pictures, sounds, music, maps and every word still come from the player's own CD.

Ruleset version: 2.

| File | What it holds |
|---|---|
| `rules.yaml` | Where a new game starts and with what; the districts in their order of play, with their music and garages; how the cab drives and jumps; the side windows and the Uzi; fares, jobs and their pay; fighting; and the shops (prices and stock are read from the player's GAME.ENC and BSTOCK.ENC) |

Each number is marked where it came from: **(game)** was read from the DOS game (its program, its data files, or its memory while running in DOSBox); **(ours)** is our own until the game's way is read.

## A mod

A mod sits in a `MODS` folder, one folder per mod, and holds only what changes. Load it in Step 2 of the game's loading screen.

```
MODS/
  faster-cab~1/
    metadata.yaml     id: "faster-cab", name: "Faster cab", version: 1, author: "you", ruleset: 2
    rules.yaml        the lines below
```

This makes the cab quicker and the Uzi stronger:

```yaml
cab:
  top_speed: 12
views:
  uzi_damage: 4
```

Lists whose entries carry an `id` merge entry by entry; `delete: true` on an entry removes it. Anything else you write replaces the default. Keep only the lines you change: this file is still being corrected against the original, and a full copy would undo those fixes.
