# Vanilla Aces of the Deep ruleset

The rules the Aces of the Deep import plays by, as YAML. **The page reads these files every time it starts**, so changing
them changes the game. The boats', ships', torpedoes' and aircraft's figures, the chart, the ports, the routes, the names
of ranks, medals, flotillas and bases, and every word on screen still come from the player's own copy.

Ruleset version: 1. Worked out from the DOS floppy release (version 1.0): the career and realism from the menus' own
program (SHELL/PS.EXE), the rest from the game's files. `docs/AOTD-FORMATS.md` says where each rule was found;
`aotd/ORIGINAL-VS-OURS.md` lists what is still our own.

| File | What it holds |
|---|---|
| `career.yaml` | The parts of the war and their dates, a new commander, the patrol's score, the days in port, medals, promotion, new boats and their numbers, the crew, flotillas and their bases |
| `realism.yaml` | The realism screen's eight boxes, the Combat Level and the Sailing Model: each one's share of the realism factor, and the three defaults |
| `sea.yaml` | The torpedo and ship class names the tables use, the missions' hours and seas, reloads, duds, the deck gun, time compression, the war patrol's convoys, aircraft and recall, the escorts' and aircraft's attacks, the ships' guns and a shell's harm, and when a mission ends on contact broken (each figure with the program's address) |
| `training.yaml` | The three training lessons (Training option, Rabblings side): each one's boat, ships or fleet, and its parts in turn. All ours: the original ships the screen and the words, no set-ups |
| `voice.yaml` | Spoken orders (Voice option, input/voice.js): the words for each order, by language; add words or a language here (ours) |
| `damage.yaml` | The boat's 36 parts in its eight compartments, where each lies and what it is linked to (sea/damage.js), what each part's damage does (the program's effects) and the water in the boat |

Each figure is marked: **(game)** read from the program or the files; **(reading)** the game's figure, with what it
stands for being our reading; **(ours)** our own until the game's way is found.

## A mod

```
MODS/
  slow-medals~1/
    metadata.yaml     id: "slow-medals", name: "Slow medals", version: 1, author: "you", ruleset: 1
    career.yaml       only what changes
```

```yaml
medals:
  - id: "knights-cross"
    all: [{career_score_over: 40000}]
```

Lists with `id` merge entry by entry (`delete: true` removes one); other values replace the default. Keep only what you change.
