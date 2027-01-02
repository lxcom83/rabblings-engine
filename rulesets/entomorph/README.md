# Vanilla Entomorph ruleset

The numbers *Entomorph: Plague of the Darkfall* plays by, as YAML. **The game reads these files every time it starts**, so changing them changes
the game. Pictures, maps, scripts, sounds and story come from the player's own copy, never from here.

Ruleset version: 1. All values are **(game)**: read from the player's `PLAGUE.EXE`, version 1.0. Times are steps of the game's clock, 14 ms each.

| File | What it holds |
|---|---|
| `play.yaml` | Where a new game starts, the hero's reach, the camera, strong blows, charging a spell, mana coming back, fades, colours and places in the panels, how long the game stands still after a spoken line. Written by hand |
| `spells.yaml` | Every spell: cost, power per level, speed, life, radius, path, flags, pictures and sounds |
| `items.yaml` | Everything that can be carried, in the backpack's order, and its picture there |
| `motion.yaml` | Which row of pictures each kind of creature uses for walking, standing, striking, dying and so on |
| `looks.yaml` | The window sizes, how near the edge the hero comes before the camera follows, and the colours of unseen things |

`node tools/ento_ruleset.js <the CD's folder>` writes the last four again from a copy of the game.

One switch is ours: `menuKeys` in `play.yaml` (false). True lets Esc, Enter, Y and N work in the lists and question boxes; the original answers only to the mouse there.

## A mod

A folder in `MODS`, holding only what changes. Lists are laid over by `id`:

```
MODS/
  cheap-spells~1/
    metadata.yaml     id: "cheap-spells", name: "Cheap spells", version: 1, author: "you", ruleset: 1
    spells.yaml       format: "rabblings-ruleset"
                      version: 1
                      game: "entomorph"
                      spells:
                        - {id: -5102, cost: 1}
```
