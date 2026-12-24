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
- (The panels, messages and looking up and down listed here on the first pass are now in the original's form: see the second pass below.)
- **Light**: the far edge of the light, where the last steps checker into black, comes about a fifth of a square nearer than in the original in some places; the light's numbers were not changed.
- **Wall picture offsets**: on some walls the picture sits a pixel or two along from the original's.

## Second pass, 24 December 2026 (the open issues, and the playthrough pass)

How: DOSBox on its own display, the original's saves edited to put things in the pack (the first game's PLAYER.DAT: records from 0x138, the slots at 0xF8, the record count + 1 at 0xD3 and the list head in the player's own record at 0xDB, both outside the scrambled bytes; worked out from UnderworldGodot's notes, MIT) and to mark a whole level seen on the map (LEV.ARK block 27). Screens compared pixel for pixel at 320x200. Pairs kept in /tmp/underworld/pairs and /tmp/underworld/p2.

| Screen or thing | Result |
|---|---|
| Messages (both games) | Fixed: five lines six pixels apart from (15, 169) / (16, 169), the ink colour 46 / 118 measured; the game's colour marks (\\6) kept, as on "Save Game Succeeded." Now pixel for pixel |
| Character panel (both) | Fixed: the original's PANELS.GR 2 with the name, class, level, values and six skills scrolled one at a time by its two buttons (the second game's list starts with the skill points). Pixel for pixel |
| Rune bag and shelf (first game) | Fixed: PANELS.GR 1 with the runes known, picked runes on the shelf under the window; the rune-to-bag picture clears the shelf, the chain closes the panel, a right click looks at a rune. Pixel for pixel |
| An open bag (first game) | Fixed: INV.GR 6 over the pack, the open bag's picture beside the body, BUTTONS.GR 27/28 scroll a row of four past eight things. Pixel for pixel with an 11-thing sack |
| Map (first game) | Fixed: the original's own map (BLNKMAP.BYT, palette 1): squares 3 pixels from (7, 4), floor the parchment 2-4 steps darker, water two blues, walls a line in the solid square beside the floor, diagonals, doors, the pin, the level number. Compared with level 1 wholly marked seen: the same plan; the dither of single pixels is not the original's own |
| Options (both) | Fixed: OPTBTNS screens (save with a typed description, restore, music, sound, detail, quit, return), the headers, one button always lit as the original's keyboard choice, the saves listed in the scroll in the game's words. Pixel for pixel on the main, save, music and detail screens of both games |
| Looking up and down | Fixed: four steps each way (keys 1, 2, 3), the horizon moving 9 pixels a step, 36 at most, and in the original's window the picture slides rather than tilts, as the original (measured: a pure shift) |
| Creature size, first game | Fixed: 50 picture dots to a square (Drog behind his bars and two mountainmen were half again as tall in the original); the second game keeps 80 (its castle guards) |
| Portcullis | Fixed: drawn as the original's grid of five uprights and four cross bars (it was five thin bars and two) |
| Save labels | Fixed (ours): names were lost from saves' labels (lib/saves.js keeps 60 letters); written short now |

Places compared in the playthrough pass (first game): 18 places, two by a creature on each of the 9 levels (pairs u1_*): walls, floors, ledges, water, light match the original apart from the points below.

Still differs or not compared:
- **Talking**: the conversation screens (both games) are drawn from the games' own pictures (CONVERSE.GR; BYT.ARK 2) placed after UnderworldGodot's recreation of the DOS screens (whose options places matched our measurements exactly), but not checked against DOSBox: DOSBox would not pass a left click in the 3D window to either game (only held presses, which move, and right clicks, which look), so a conversation, picking up and using could not be started in the original.
- **The second game's rune bag, open bag and map** are the first game's measured layouts moved to its panel; its saves would not take things put in by hand, so they were not compared.
- **Creature light**: in the original, creatures two squares away are about one and a half light steps brighter than the walls at the same depth (skeletons on level 4, the gazer on level 9); ours shade them like the walls, so they are darker. Drog (one square, in his cell) looked the other way round, so this was not changed.
- **Light edge**: the original's light-level byte in the save did not change its light, so the edge could only be compared without a light; the front walls of a corridor darken toward the corners in the original and not in ours.
- **Water** floors: the original's water pattern is finer (about half the size) than ours.
- **Wall picture offsets** of a pixel or two: not re-checked in this pass.
- **Ledges with the player's light**: the original's light could not be raised from the save, so not compared.
- Creatures move as soon as the original runs, so most creature pairs differ in place; sizes were measured on ones that stood still.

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
