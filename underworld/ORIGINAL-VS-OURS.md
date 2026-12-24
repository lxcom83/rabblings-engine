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
- (Talking, and the second game's rune bag, open bag and map, listed here on the second pass, are now compared: see the third pass below.)
- **Creature light**: in the original, creatures two squares away are about one and a half light steps brighter than the walls at the same depth (skeletons on level 4, the gazer on level 9); ours shade them like the walls, so they are darker. Drog (one square, in his cell) looked the other way round, so this was not changed.
- **Light edge**: the original's light-level byte in the save did not change its light, so the edge could only be compared without a light; the front walls of a corridor darken toward the corners in the original and not in ours.
- **Water** floors: the original's water pattern is finer (about half the size) than ours.
- **Wall picture offsets** of a pixel or two: not re-checked in this pass.
- **Ledges with the player's light**: the original's light could not be raised from the save, so not compared.
- Creatures move as soon as the original runs, so most creature pairs differ in place; sizes were measured on ones that stood still.

## Third pass, 24 December 2026 (closing what the second pass left open)

**The clicks in the original's window.** They did reach the game: in both originals a left button in the window only walks (held) and the commands are given with the right button (a right click looks, or does what the lit icon says: talk, get, use; a right drag picks a thing up). With that, conversations, trading, picking up and using were all played in DOSBox. Ours, in Classic, now does the same with the right button in the window (a left click keeps doing what it did); a left click on a bag in the pack opens it, as the original's left click uses.

| Screen or thing | Result |
|---|---|
| First game's conversation (Shak, level 2: greeting, three answers, trading, the end) | Fixed, every place measured: the scroll ends at (42, 48) and (42, 126), the paper (colour 42) from (52, 51), 172 x 81, its sides SCRLEDGE 10 and 16 every 27 rows, turning a step for each line that scrolls off; text from (59, 53) in colour 46, your answers in 38; the names set 5 in from the left of their bars; the strip under the names and the window blacked (colour 1) first. Now pixel for pixel apart from the pointer |
| Trading (first game) | Fixed: the original's own trade places (ours showed its modern panel over the screen): four things a side at (91, 11), (112, 11), (91, 29), (112, 29) from the talker's box at (82, 9), yours at (139, 9); the cross beside a thing turns white (colour 11) when it is in the deal; a thing dragged from the pack onto your side is put out and in the deal at once, a click takes it in or out, it stays out after the bartering until the talk ends. The talker keeps the weapon in his hand back (Shak shows four of his other things, not his axe). Pixel for pixel with the original after putting out a map and asking for boots |
| The message scroll's rolled ends | Fixed: they turn a step for each line scrolled off and two for each new set of answers and at the end of a talk (SCRLEDGE 0-4 and 5-9), as measured over a whole conversation |
| End of a talk | Fixed: no "[MORE]": when the talker had the last word the original waits for a key or click with nothing on the scroll, then fades to black; when your answer ended it, it fades at once |
| Second game's conversation (Julia, Geoffrey in the castle) | Fixed: the talker's name at (71, 70), yours set right to 164 at the top, text a pixel higher (24, 81), the paper (colour 113) laid over the picture's from (17, 79), 206 x 81 with rolling sides, the scroll the whole width during a talk (4 to 316), the picture also under the bottom right and the screen's right edge, the flasks over it, all twelve trade crosses drawn black. Pixel for pixel apart from the pointer and the weight |
| Second game's rune bag, open bag, pack, rune shelf | Fixed (its save takes things once the record count + 1 at 0x37E is set): runes from (241, 11) every 18 and 15 (they were at 237, 10), the shelf from (179, 149) every 14, the pack from (239, 81) every 19 and 18, the open bag's back at (238, 77), its picture (239, 61), the scroll button (294, 66). Pixel for pixel |
| Second game's map | Fixed: a new game's map is the one in the game's files (LEV.ARK 160 + level and the notes in 240 + level): the castle comes mapped and labelled, as in the original; the pin a small orange cross, the notes in colour 78, no door marks. Same plan and words; the original also shows a small blue mark by your bed, not drawn by ours |
| Map dither (both) | Fixed: the original draws its single-pixel dither afresh, at random, each time the map is opened (two openings differ), so no fixed pattern can match; ours now does the same, floors + 2 to 4 and walls + 5 to 7 over the parchment (colours 63 and 65 not used for walls), as measured over a whole level |
| First game's pack | Fixed: one pixel left (241, not 242) |
| A talk left open when starting another game | Fixed (ours): it showed the old talker over the new game |
| Death (first game, killed by the two skeletons of level 4 with no weapon) | The original drains the red flask, shows the skull film in its window with the screen round it, then goes back to its own main menu. Ours in Classic now goes back to that menu too (it showed our own "You have died" box); its skull film still fills the page with only the window's frame round it, and runs longer |
| Light | Changed: the darkness now goes by the distance along the floor, not the depth ahead. Measured on DOSBox with no light, a candle, a torch, a taper and a lantern (saves given a lit light in hand) in two corridors on level 1: the original's steps against ours, over all five: depth ahead 26.7 steps off in all, floor distance 19.4, true distance 30.9, the distance shaded across each polygon 30.9. SHADES.DAT's rows are used as they are (a fit per light gave no single better rule). A taper lights exactly as a torch in the original (its own table says 3, the torch 2); ours keeps the table |

Still differs or not checked:
- **Light**: with the floor distance, the original is still about one step darker than ours close by with a lantern, and about one step brighter than ours two squares away with a torch or a candle. Beyond the light's reach both are black.
- **Creature light**: a skeleton placed where the original's stood (1.4 squares, no light) is a little darker in the original than ours (mean brightness 8.8 against 12.8); at two squares both are at the last step. No rule different from the walls' was found, so creatures still take the walls' light.
- **Water**: compared on level 1 by the lake: the original's water pattern is, if anything, coarser up and down than ours there (not finer); not changed.
- **Wall picture offsets** and the view: in two corridors the best whole-picture alignment is within a pixel, but the far end (a door two squares off) sits 3 pixels left and up in the original, and on a ledge by the water ours sits 4 pixels lower; the eye height (0.62) was tried lower and fitted worse.
- **The trade's refusals**: the original picked "No, I do not like this deal." for a map against boots; ours picks one of the refusals at random.
- "You cannot talk to that!" (with "!", block 7 string 0) is what the second game says when you try to talk to someone walking past; ours says the "." line.
- **Not reached in the original**: the story past the first levels and both games' endings (a full playthrough in DOSBox was not possible in this pass; ours plays the first game to its end). **Not checked**: the second game's trade places' things (no barter was reached: everyone in the castle waits for Lord British's speech), creatures standing still (the game was not frozen: creatures were caught in the first frames after loading instead).


## Fourth pass, 24 December 2026 (what the third pass left open)

| Item | Result |
|---|---|
| Barter refusals | Fixed: tried again and again with Shak on DOSBox: with nothing offered he always says the first line ("Are ye joking with me?"), with something offered but not enough always the line before the "yes" line ("No, I do not like this deal."); no weariness after four tries. Ours now chooses the same way (it picked at random) |
| "You cannot talk to that!" | Fixed: block 7's first two strings are the talk refusals. On DOSBox, Nell and Patterson walking to the speech (goal 8) both said "You cannot talk to that!"; ours now says it for anyone of the second game on goal 8, and for anyone without a conversation. After the speech a guard on his rounds did talk, so the rule may be narrower than goal 8 (not settled) |
| Taper | Fixed: lights as a torch (the original, measured; the game's own table says 3) |
| Light | Improved: a candle's and a torch's light fade more slowly than SHADES.DAT says (shading 38 and 35, fitted): over five lights in two corridors ours is now 12.4 steps off in all (19.4 before). Left: a lantern close by is still about 0.9 of a step brighter in ours, and two squares down the second corridor ours is up to 1.5 steps darker with a candle or torch. No single rule found for both |
| Second game's map | Fixed: the pin has a blue-grey needle (colour 250) slanting down and right, the same whichever way you face (it was the "blue mark by the bed"); water in three blues (177-179) |
| The mouse pointer | Fixed: the original draws its own pointer (CURSORS.GR) centred on the mouse: in the 3D window one of nine arrows by column and row (first game: columns at x 109 and 168, rows at y 88 and 110; second: x 85 and 156, y 93 and 120, measured by sweeping the mouse on DOSBox), the cross (0) elsewhere and while talking, the quill (12) on the map, the thing in the hand. Ours now draws the same over the screen and hides the system pointer there |
| Weight number | Matches: the original's 50 (first game) and 63 (second) are its saved characters' strength x 20 / 10 and (300 + strength x 13) / 10 with empty packs, as ours works it; the numbers differed only because the test characters differed |
| Message scroll's rolled ends | Matched by rule (two steps for each new list of answers, one for each line scrolled off); ours now starts straight after loading, as the original |
| Death | Fixed: the death film now plays inside the play screen (the film's window picture, 172 x 124 from (74, 38), drawn at (52, 9); pixel for pixel), and as long as the original's (measured at 20 frames a second: the skulls 3.3 s, the eyes glinting 5.8 s, still 3.25 s, a 0.6 s fade to black, then the main menu). The film's repeat command now repeats the last frames (it restarted the whole film, three times as long) and a wait step is about 1.08 s (it was 0.5 s; the intro and credits use the same waits, so they are now longer too: not re-measured) |
| Talking (both games): the paper | Fixed, measured over Lord British's whole speech in the second game: words ending in the script's \m mark stop with [MORE] (colour 18) on the 13th row until a key, then a blank row; otherwise 13 rows; the sides roll a step for each row gone past the top; the portrait and name stay the speaker's of the words on the paper; the second game's inks: the talker's first words 118, later ones 117, yours 104, a narrator's 1; its wrap width 193. All six screens of the speech now match pixel for pixel apart from the pointer |
| Talking: long answers | Fixed: an answer too long for one row runs on from the scroll's left edge; the second game's answers start at x 8 during a talk (seen with Nell) |
| Story | Played in the original: Lord British's speech (it starts by itself on reaching him), the Guardian's film, the castle after it (a save made there: /home/claude/dos/post_speech2) |

Still differs or not done (and why):
- **Light**: the remaining step or so above (lantern close by, candle and torch two squares down one corridor).
- **Far end of a corridor 3 pixels off, a ledge 4 pixels lower**: measured again by parts of the picture: the near walls and the far end want different corrections (position about 1/16 of a square and the lens's centre together), so it looks like the lens fit of the first pass took up a small error in where the player stands. Refitting the lens and the eye over all the pairs at once was not done.
- **The second game's trade places**: no one in the castle offers to trade, before or after the speech (Nell, a guard tried in the original; every castle talker searched three answers deep in ours), so its things' places in a trade were not seen.
- **Both endings in the original**: not reached (they need the whole game played; no save near either end exists). Ours plays the first game's ending film; the second's is still not called.
- **Creatures frozen**: done by catching the first frames after loading (the options screen also stops play with the window still shown); the creature light was compared that way (third pass).

### Fifth pass (24 December 2026, evening): where this stopped

- **Film wait step re-measured**: the first game's credits change page every 6.0 s in the original (14 pages, waits of 6); the step is now 1.0 s (it was 1.08 from the death film; 0.5 before that). Ours now turns a page every 6.3 s.
- **Intro length**: the original's intro runs 245 s from the click to the menu, ours 206 s, the gap building steadily through the voiced scenes. DOSBox here runs with no sound card (sbtype=none), so the original times each line some other way than by its recording, while ours always waits for the recording. This comparison is not like for like: it needs DOSBox with a Sound Blaster and the game set up for it (UWSOUND). Not done.
- **Not started in this pass** (still open): refitting the lens and eye height over all the pairs at once (the corridor-end and ledge offsets); the light per light source from the program's own light code; a trader in the second game's later worlds (edit a save to another world) to see its trade boxes; both endings in the original (a save edited to the end); creature light with creatures frozen through the options screen.

## Sixth pass (25 December 2026): closing the fifth pass's list

| Item | Result |
|---|---|
| Intro length, fairly | Measured with DOSBox given a Sound Blaster 16 and the game's own config set for speech (DATA/UW.CFG "1 -1 -1 -1 speech"), the sound captured by DOSBox itself (Ctrl-F6) and every recording found in it by waveform matching. From the click to the menu the original takes 223.5 s (245 s was without a sound card). Ours took 203 s. Found: a lip-sync step ("e n,m") keeps the talking mouth going m more loops after the voice ends (after "e 4,2" the next line comes two loops late). Fixed: ours now plays those loops; between the first and the last line ours is now 2.4 s long over 208.5 s (it was 11 s short); line by line within half a second in most places |
| Intro, still differs | The original never plays 29.VOC (line 3, "You try to wake..."): it shows the words and goes on; ours speaks it (why the original skips it was not found). The original waits about 1.9 s after the click before the first line, and holds the last guard about 7 s after his last line with his mouth moving; ours does not. Each change of picture file costs the original about 0.4 to 0.9 s more than ours (likely its loading time on DOSBox) |
| First game's ending, in the original | Reached: a save put a square short of the last trigger on level 9 (the move trigger at (52, 51) that sets off the hack trap of quality 63). The original plays film 001, then WIN1.BYT ("Congratulations") until a key, then WIN2.BYT with a summary of the player until a key, then the main menu; no credits. Fixed in ours: (1) a film's "open" step names the film whose part file it takes (a[0], the octal file name read as a number): the ending's last scenes are the intro's Garamon (CS000.N01-N05), and every one of Garamon's dreams (CS030-CS041, scripts only) uses the intro's pictures: they were missing (black) in ours; (2) WIN1 and the summary follow the film, then the menu, and the credits no longer play. The summary matches the original pixel for pixel (same name, class, values and skills). The film runs 104 s in ours against 105 s in the original; the second scene is 4.5 s shorter in ours, the others within half a second |
| Second game's ending | Not reached in the original: the event that ends the game was not found in the levels' traps (the hack traps whose use is unknown were listed: 2, 11, 31, 34, 62; none could be tied to the end) and ours still does not call the ending film. Where this stopped: Nystul's conversation (130) says, once all the gems are found, "all we need do is strike the shattering blow" (string 158), so the end most likely comes from striking the large blackrock gem (object 360, under the castle: level index 4, square 28, 40) with the right quest flags set; the flags (read by Nystul's script before string 158) and the original's handling of the blow are the next things to find |
| Second game's trade places, in a real trade | Done: a save after the speech edited to put the player beside Rogwump in the sewers (level 4 of the first world), a lit lantern in hand and seven things in the pack (the save's top-level things must be chained by their next links, or the pack shows empty). In the original he barters; three of ours were put out with a right-button drag. Fixed: each thing's picture sits a row lower than ours had it (y 13, 31, 49); a thing in the deal is marked by a shaded red cross (colours 33, 35, 36; ours drew colour 11); things put out leave their pack places empty, the rest keep theirs (ours closed up the gaps). Both sides and the pack now match pixel for pixel, apart from 4 pixels of the talker's left-hand crosses (the original's right arm there is colour 24). The first game's pack still closes up its gaps: its trade was checked only with the last thing in the pack put out (the map), so a gap could not show; to check, make a start save with several plain things (mkinv.py, no bags: containers cannot be bartered), put out the first one with Shak and look at the pack |
| Intro, sixth pass second round | With speech on, the original shows no words under the pictures at all; ours now does the same (words come back with the Rabblings menu's Subtitles row, default off, and whenever there is no sound to hear). The menu fades out over about 0.75 s before the intro (fixed: ours did not); the rest of the 1.9 s before the first line is likely loading. Voice 29 is still spoken by ours and not by the original, and the 7 s hold on the last guard is still unexplained: the guard's 21-frame part plays at 6 frames a second like the others, but in the original his mouth keeps moving for about 7 s after his last line (one guess: the original waits there for the music to end) |
| Talk refusals, second game | Fixed: Rogwump has goal 8 and talks in the original; Nell and Patterson (goal 8 with gtarg 1, walking to the speech) refuse. Ours now refuses only goal 8 with a target (it refused every goal 8, so Rogwump and the sewer folk could not be talked to) |
| Creature light, frozen | Done: the original frozen with its options screen as soon as the view shows, by six creatures on level 1 with a lantern (pairs in /tmp/underworld/pairs6). Rats 1.7 and 2 squares off: the original within about a step of ours (one step brighter, and the same). The lizardman and the mountainman two squares off: about three steps darker in the original, but both had turned side on and started walking in the third of a second before the options screen opened, so their pictures differ from ours (front views) and the measure is rough. No single rule fits, so creatures keep the walls' light |
| Lens and eye height, all pairs at once | Done: the four lens values, the eye height and a pull-back of the eye along the facing were searched together over 28 pairs (the 18 playthrough pairs and 10 of the first pass's). The best found (centre 89.75, 61.5; focal lengths and eye unchanged; pull-back 0.0125 square) scores 0.676 against 0.669 now, which is within the noise of creatures moving between pictures: no change made. The corridor end (3 px) and the ledge (4 px) offsets are not explained by the lens, the eye height or where the eye sits |
| Light from the program's own light code | Not done: the light code is in the program's overlays (Borland VROOMM); the data segment was found (paragraph 0x5AAC of the image) and the film loader read (CUTS\csXXX.nXX), but the code that reads SHADES.DAT was not reached. The fit stays at 12.4 steps off over five lights |

## What was not compared

- **A whole playthrough** of either game in the original beside ours. Ours plays the first game from the start to its ending and credits, and the second game through its worlds (its ending film is not called yet, see below); neither original was played through beside ours.
- **Every conversation.** All conversation scripts run, but only some were played in both.
- **Every trap and puzzle.** The one-off puzzle scripts were built from the games' data and tested in ours; not every one was played in the original.
- **Film timing.** The first game's intro runs about 20 s (9%) shorter than the original's with a Sound Blaster (sixth pass: where the time goes).
- **Timed key presses** (swing timing and the like): not reliable through DOSBox.

## Known differences

- The second game's scheduled events (SCD.ARK) are read and run by `scd.js`: at the end of a conversation, after moving to another level, and after sleeping, as the original does. `scd.js` follows and is ported from UnderworldGodot's handling (MIT licence, copyright (c) 2023 Hank Morgan; its licence notice is in the file). Its licence was checked: MIT allows this as long as the notice is kept with the code, as it is for `special.js` (Underworld Exporter, same author, same licence). Like that project, ours is partial in the same places: "change a quest" rows do nothing, events are not run while Killorn Keep crashes, and an event that cannot move someone does not try again later. A few special traps whose purpose is unknown (second game 2, 11, 31, 34, 62) still do nothing.
- The second game's ending film is in the rules, but nothing in play calls it yet (the event that ends the game was not found).
- The second game's night-falling and fireworks palette effect is missing.

## Our stand-ins, marked "(ours)"

In `rulesets/underworld/uw1/` and `uw2/`, where a mod can change them: when Garamon's dreams come, how often timers tick, the silver tree, spell strengths, and the other lines marked "(ours)" in `rules.yaml` and `spells.yaml`.
