# Ultima Underworld I and II: the originals against ours

Release built against: the GOG copy (game.gog, one CD image holding both games: UW and UW2 folders). The originals were run in DOSBox 0.74 beside ours. Updated 23 December 2026.

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Start-up | Screen captures of both originals | The same publisher screens, title film and main menu, in the same order |
| Character creation | Screen captures, pixel by pixel | The second game's screens match exactly apart from the dice; the first game's within one pixel |
| Every level's opening views | Screen captures at the same squares, on all 9 levels of the first game and across the second game's worlds | Matched |
| Moving | Read from the running games and measured on screen | Walking and running speeds, the start, carrying limits |
| Light | Measured on screen against DOSBox | Darkness falls off by the games' own light tables |
| Music | Recordings, compared by chroma (not by ear) | 0.92 and 0.94 against DOSBox |
| Talking, doors, stairs, panels | Played side by side | Conversations, door and stair behaviour and the panels match |
| Fights and the second game's speeds | Played side by side | Matched where checked |

## What was not compared

- **A whole playthrough** of either game in the original beside ours. Ours plays the first game from the start to its ending and credits, and the second game through its worlds (its ending film is not called yet, see below); neither original was played through beside ours.
- **Every conversation.** All conversation scripts run, but only some were played in both.
- **Every trap and puzzle.** The one-off puzzle scripts were built from the games' data and tested in ours; not every one was played in the original.
- **Film timing.** The first game's intro runs about 15% quicker than in DOSBox.
- **Timed key presses** (swing timing and the like): not reliable through DOSBox.

## Known differences

- The second game's scheduled events (SCD.ARK) are read and run by `scd.js`: at the end of a conversation, after moving to another level, and after sleeping, as the original does. `scd.js` follows and is ported from UnderworldGodot's handling (MIT licence, copyright (c) 2023 Hank Morgan; its licence notice is in the file). Its licence was checked: MIT allows this as long as the notice is kept with the code, as it is for `special.js` (Underworld Exporter, same author, same licence). Like that project, ours is partial in the same places: "change a quest" rows do nothing, events are not run while Killorn Keep crashes, and an event that cannot move someone does not try again later. A few special traps whose purpose is unknown (second game 2, 11, 31, 34, 62) still do nothing.
- The second game's ending film is in the rules, but nothing in play calls it yet.
- The second game's night-falling and fireworks palette effect is missing.

## Our stand-ins, marked "(ours)"

In `rulesets/underworld/uw1/` and `uw2/`, where a mod can change them: when Garamon's dreams come, how often timers tick, the silver tree, spell strengths, and the other lines marked "(ours)" in `rules.yaml` and `spells.yaml`.
