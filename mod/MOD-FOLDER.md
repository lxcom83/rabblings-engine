# Changing a game with a MOD folder

Put a folder named `MOD` inside your original game folder (next to the game's program). When you choose your game
folder in the Rabblings Engine, everything in `MOD` overrides the game's defaults. Your original files are never changed.

```
Realms of Arkania 2/
  STAR.EXE
  DATA/ ...
  MOD/
    classes.yaml        rules laid over the game's own
    portraits/
      my-hero.png       extra portraits every hero can use
```

## Rules files (`MOD/*.yaml`)
- A list whose entries have an `id` is merged entry by entry: an `id` the game already has changes only the values
  you write; a new `id` adds an entry (for example a new class).
- Anything else you write replaces the default.
- Files are applied in name order, so `20-more.yaml` is applied after `10-base.yaml` and wins.
- Use the names the engine exports (Star Trail: **Save rules as YAML** in the lab) to see what can be changed:
  `classes`, `gods`, `skills`, `spells`, `items`, `monsters`.
- New races and classes are added this way only, never from a button in the game.

Example, a new class for Star Trail (it is built like a Warrior until it has its own numbers):

```yaml
classes:
  - id: 13
    name: "Sword Dancer"
    female_name: "Sword Dancer"
```

## Portraits (`MOD/portraits/`)
PNG, JPG, GIF or WEBP pictures, up to 4 MB each. They are shown as square portraits after the game's own, and any
hero can use them. (You can also import a portrait for one hero from the hero roster.)

## When something is wrong
A file the engine can't read is left out, and the reason (with the line number for YAML) is listed with the rest of
what was read from your files. The rest of the mod still applies.
