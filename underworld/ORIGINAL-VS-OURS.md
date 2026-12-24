# Ultima Underworld I and II: the originals against ours

Release built against: the GOG copy (game.gog, one CD image holding both games: UW and UW2 folders). The originals were run in DOSBox 0.74 beside ours. Updated 24 December 2026.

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

## Re-checked on 24 December 2026 (graphics against the original)

Ours was put at the same square, height and facing as the original in DOSBox (the save's position bytes written), in Classic, and both screens were compared at 320x200: 12 places on 7 levels of the first game (npcs, things, long views), 3 facing-a-wall views, 16 places on 13 worlds of the second game, a turn through all sixteen headings in both, and looking up and down on two ledges.

What was found and fixed:
- **The play screen.** Classic showed our own modern panels over a full-page view. It now shows the original's own screen, drawn from the game's files (`classic.js`): the frame, the 3D view in its window, compass, flasks, gargoyle eyes, dragons, the body with its armour and the things worn and carried, the weight left, the parchment with the messages, the command icons (the lit one shows what a click in the view does: talk, get, look, fight or use). The frame matches the original pixel for pixel; the panels' pieces sit where the original puts them. "The dungeon across the whole screen" on the Rabblings side keeps our own panels.
- **The lens.** The view now uses the original's own centre of view (not the middle of the window) and focal lengths, fitted to the screenshots; walls, floors and things now line up with the original to within a pixel or two in most places (they were 2 to 6 pixels off).
- **Light colours.** Darkness now goes through the game's own `LIGHT.DAT` colour steps (as the original: dark floors turn dark red, not dim orange), with the original's checker between steps, and by depth ahead of the eye.
- **Creature size.** Creatures were drawn a fifth too big (64 picture dots to a square instead of 80).
- **Things sunk in the floor.** A thing whose height is a step or two under its square's floor (the levels have many) now stands on that floor, as the original draws it; before, the floor and the step in front of it hid its lower part (seen on the coffer on the seventh level).

What still differs:
- **Panels not yet in the original's form:** the character (stats) panel behind the chain, the rune bag panel, conversations, the map and the options screen still open our own panels; the inventory's original panel shows and moves things (pick up, put on, put in a bag, drop in front of you) but scrolling past eight things in a bag is not drawn yet.
- **The message parchment's** font and line places are our best reading (no screenshot of the original's own message was caught).
- **Looking up and down**: the original turns about a tenth of a radian a key press (measured); ours lets the mouse look further.
- **Light**: the far edge of the light, where the last steps checker into black, comes about a fifth of a square nearer than in the original in some places; the light's numbers were not changed.
- **Wall picture offsets**: on some walls the picture sits a pixel or two along from the original's.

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
