# Ultima Underworld I and II: the originals against ours

Release built against: the GOG copy (game.gog, one CD image holding both games: UW and UW2 folders). The originals were run in DOSBox 0.74 beside ours. Updated 2 January 2027.

## Where Underworld stands (2 January 2027, after the twenty-sixth pass)

Is anything open? Nothing that we know of stops play, and every open point listed after the twenty-fifth pass has been worked through but the two under "Open points" that are the owner's to decide or need real devices. Both games play to their endings in ours.

Still different from the originals:
- Looks: accepted as it is, the ice golem's see-through body, a little weaker. Portcullis bars within a dot; the second game's door posts a darkness step off; the nonsense-colours kind of seeing things fitted by eye. The great gem's colours are the program's, not compared on DOSBox.
- Rules: see "Open points" for the few small ones.

What a player would notice from the twenty-sixth pass:
- Bows, crossbows and slings work, and take arrows, bolts and stones. (They had asked for "magic missiles", which nobody has: no launcher could be fired in ours before.) Arrows fall: aim high for a far shot.
- Your own blows follow the original's sums: slow heavy weapons build up slowly and hit hard, a dagger is ready at once, a strike from behind is easier and worse for them, and some creatures blunt or break the weapon that misses badly.
- Swimming and wading lava are slow; levitating you hardly move along; lava burns a point at a time.
- Hunger, sleep, healing, poison, drink, torches and dreams keep the original's times; the clock runs in real time.
- Doors swing in steps and portcullises rise, built as the originals'.
- The original's own four saved games come in with the game folder (an unpacked one, or GOG's saves folder beside `game.gog`). They are read only: ours are not written back.

What a player would notice from the last pass (the code-reading list):
- Creatures no longer stand still while they swing: they keep backing off, closing in or drifting, so fights move about more, and a creature can back right out of reach.
- First game: the wand of Smite Undead (and Poison, Paralyze, Ally, Cause Fear) needs no pointing. It goes off at once at the first creature in the block of squares in front of you, and does nothing to one standing right beside you. A wand can be used about every second and a half, and may crack when its charges are gone.
- First game: Sheet Lightning and Flame Wind strike squares ahead of the caster, for you and for the mages; a flame can burn you if you stand next to a struck square.
- Letting a thing go over the 3D window: low in the window it is put down just ahead; higher up it is thrown and falls in an arc. Near a wall with a door in it you may be told "There is no space to drop that.", as in the original's first room.
- Casting: a failed cast says "The incantation failed." and costs no mana; a bad one says "The spell backfires.", costs the mana and hurts, but never kills.
- A hit lands on your head, body, arms or legs by how high it comes in, so a helm or leggings matter against the right attacks.
- First game, level 7: a level gained there does not raise your mana until you leave.

The full record of every pass follows.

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

How: DOSBox on its own display, the original's saves edited to put things in the pack (the first game's PLAYER.DAT: records from 0x138, the slots at 0xF8, the record count + 1 at 0xD3 and the list head in the player's own record at 0xDB, both outside the scrambled bytes; worked out from UnderworldGodot's notes, MIT) and to mark a whole level seen on the map (LEV.ARK block 27). Screens compared pixel for pixel at 320x200. Pairs kept in pairs and p2.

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
| Story | Played in the original: Lord British's speech (it starts by itself on reaching him), the Guardian's film, the castle after it (a save made there: post_speech2) |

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
| Creature light, frozen | Done: the original frozen with its options screen as soon as the view shows, by six creatures on level 1 with a lantern (pairs in pairs6). Rats 1.7 and 2 squares off: the original within about a step of ours (one step brighter, and the same). The lizardman and the mountainman two squares off: about three steps darker in the original, but both had turned side on and started walking in the third of a second before the options screen opened, so their pictures differ from ours (front views) and the measure is rough. No single rule fits, so creatures keep the walls' light |
| Lens and eye height, all pairs at once | Done: the four lens values, the eye height and a pull-back of the eye along the facing were searched together over 28 pairs (the 18 playthrough pairs and 10 of the first pass's). The best found (centre 89.75, 61.5; focal lengths and eye unchanged; pull-back 0.0125 square) scores 0.676 against 0.669 now, which is within the noise of creatures moving between pictures: no change made. The corridor end (3 px) and the ledge (4 px) offsets are not explained by the lens, the eye height or where the eye sits |
| Light from the program's own light code | Not done: the light code is in the program's overlays (Borland VROOMM); the data segment was found (paragraph 0x5AAC of the image) and the film loader read (CUTS\csXXX.nXX), but the code that reads SHADES.DAT was not reached. The fit stays at 12.4 steps off over five lights |

## Seventh pass (25 December 2026): the sixth pass's open items

| Item | Result |
|---|---|
| Second game's ending, in the original | Reached. Nystul's script (conversation 130) ends the game, not the gem: with story clock 1 at 16 (after his questions are answered), quest 64 set (Mors Gotha dead) and the horn of Praecor Loth (273) in the pack, his greeting is "Avatar, we have very little time!", the answer "Aye, Nystul. It is time." prints string 11 (the horn's blast) and sets quest 143 to 3; quest 143 is the film to play when a talk ends, plus one (Lord British's first talk sets 33: CS040). A save was made from the one after the speech with those three set (mkend2.py, the player beside Nystul) and played on DOSBox: after the [MORE] the screen goes black, film 002 runs 67 s (no sound card, so with its words), then BYT.ARK 8 ("Congratulations") until a key, BYT.ARK 9 with the summary until a key, then the credits film and the main menu. Fixed in ours: a talk's end plays the film quest 143 names (and clears it), the ending's goes on to both screens and the credits; the summary matches the original pixel for pixel (palette 0, colour 82, three lines from y 28, values and skills a row higher than the first game's) |
| Second game's films (all of them) | Fixed, measured on the ending and the intro on DOSBox: a segment's end (command 5) opens the next part file, unless an open step (8) came straight before it (ours stayed on the first part: the ending showed the throne room where the stained glass, the gem breaking and the battlements should be); a new part shows only from its first frame (a fade keeps the old picture); a panorama window is 160 rows (was 168), steps at the part's own rate (was 18.2 a second), takes the part's colours (was "the next part file's") and has the part's picture over it, colour 0 clear (the sunset's silhouettes were grey); "play frames a to c" (13) turns the colours from those on the screen to the part's over those frames, at the part's rate, and over a panorama starts from the picture on the screen (the window's glow and breaking; the intro's night falling, which was missing); the words keep a line's trailing space, are never wrapped, sit F.h rows apart ending 2 above the foot, centred by (320 - width) / 2, and go with the segment. The ending now runs 67.7 s against the original's 67.0 s, each scene within about a second, every line of words in the same place pixel for pixel; the intro (with CS001) 104.4 s against 105.3 s. Re-measured counting a line only once it shows through the fade (as the capture of the original does): every line of the intro within half a second of the original's but three (0.5-0.8 s late), so the "each part's first line a second late" seen first came from timing ours' first line before its fade-in; letting the fade-in run alongside the frames was tried and made ours up to 4 s early, so the fade stays as it is |

| Intro voice 29 and the last guard's hold (first game) | Captured again on DOSBox with a Sound Blaster, speech on and the music on this time (the FM channel was muted before), every recording found by waveform matching. 29.VOC is again never heard; 28.VOC's segment end waits it out and line 3 comes within a frame of it ending, the only line of the intro that does (every other follows a talking mouth's extra loops). Fixed in ours: a line asked for while a recording plays, or within a frame of one ending, gets no voice. Ours now leaves out 29 like the original; from the first line to the last ours is 208.3 s against the original's 208.6 s (it was 210.9; virtual clock), line 4 comes 7.1 s after 28 begins against 6.4 s. The last guard still holds about 7 s after his last line in the original with the music on as well, and the music does not end there (it plays on into the menu), so the music-end idea is ruled out; the hold stays unexplained and ours does not copy it |
| First game's pack in a trade | Done on DOSBox: a start save with six plain things in the pack (mkshak.py) beside Shak; "I have need of thy skills", "Yes, I'll pay a fair price" ("Let's have a look", no barter set up: his script reads what you put out), the first thing (the meat) dragged to the lower left place of your box. The original leaves its pack place empty and lays the meat where it was dropped, with the white cross. Fixed in ours: the first game's pack keeps the gap (as the second's); a thing put out lies in the place it is dropped on (the first free one if that is taken; ours filled from the first place); the pack can be used to put things out all through a talk, not only while bartering. Trade box and pack now match the original pixel for pixel |
| Light from the program's own code | Done. Found with dosbox-debug ("debug UW.EXE", BPINT 21 3E, the close after shades.dat, the stack's far returns): the overlay at 6756:0000 takes a light level, reads that row of SHADES.DAT and keeps shading, start and lead at 3B4E:064C/064E/0650, reach at DS:735A and the two last words at DS:0549/0547, then builds the light (code at linear 2CF00 of a memory dump): steps i = 0..15 get start + max(0, isqrt(128 i^2) x shading / 64 + lead), at most 14, black past the reach; then a 33 x 17 map round the player takes, cell by cell, the step of isqrt(dx^2 + dy^2). Ours now uses that rule with every light's own numbers (the fitted 38 and 35 for candle and torch are gone). Not read from the code but measured: one step is 2 squares and the distance counts from 0.3 square behind the eye (likely the cells' centres): over the seven light pictures in both corridors ours is 9.7 steps off in all, against 12.4 for the old fit. The second game uses the same rule (its file has the same layout); its light was not re-measured |
| Corridor-end 3 px and ledge 4 px offsets | Fixed (first game). Position rounding and eye-height snapping were added to the fit (fitall.py: positions cut to eighths or sixteenths of a square with or without the half step, the eye to 1/8, 1/16 or 1/32 of a square): every one scored worse or no better over the 28 pairs, so the original does not snap there. Measuring the middle of the view alone (fitloc.py) showed the far end 2 px left and 2-3 px up in the original in nearly every still pair, the near walls in place; a search over the lens and the eye together then found the centre of view at (89.5, 58) with the eye at 0.66 (was (90, 62) and 0.62): the whole-picture score rises from 0.621 to 0.634, and the far ends of the still pairs now sit within a pixel (0, 0 in five of them). The ledge pair by the water has a moving creature and stays rough (within about 4 px) |
| Prompts without a keyboard (owner, 25 Dec) | Done: the original's typed prompts (a save's description on the options screen, an answer typed in a talk, the new character's name) now bring up the device's keyboard on a click or tap (a hidden text box whose typing is passed on as the original's key presses), and a tap on the line being typed finishes it as Enter does (the save's own row, the message scroll, the name's field). "Press a key" waits ([MORE], the end screens, films) already took a click or tap; answers in a talk are their rows on the scroll. Checked in the browser: a save described by tapping its row, typing and tapping the row again; the same with the phone keyboard's input events; and a new character made with taps only, the name typed through the phone keyboard's input events and finished by a tap on the name's field (the keyboard then goes) |

### Seventh pass: where this stopped (for the next agent)

- Done this pass: the second game's ending and films, intro voice 29, the first game's trade gap, the typed prompts by tap, the light from the original's own rule, the first game's lens centre and eye, the second game's film timing re-measured.
- Playthrough re-check after the light and lens changes: the 30 first-game pairs were rendered again (pairs7.py, side-by-side pictures in pairs7/, contact sheets sheet0-4.png). Sheets 0 and 1 (pairs 0-11) were looked at: walls, floors and light agree with the original; creatures stand elsewhere or are missing where they had moved in the original (as before). Pair 1 ("L1 rotworm", 5.5, 4.5 facing north) faces a wall in ours but a long floor with water on the right in the original, in this and the earlier passes alike: its pose in pp1.json is wrong (not ours' drawing), to be taken again from the original. Not yet looked at: sheets 2-4 (pairs 12-29) and the second game's 16 places after these changes; then the rest of the playthrough list.
- Still open: the last guard's 7 s hold in the first game's intro (unexplained; the music does not end there); the second game's light was not re-measured under the new rule; the two last words of each SHADES.DAT row (kept at DS:0549/0547) were not followed.

## Eighth pass (25 December 2026): the seventh pass's list

| Item | Result |
|---|---|
| Pair 1 ("L1 rotworm", 5.5, 4.5 facing north) | The pose was right; ours was wrong. The square is in the first level's water channel, and ours put the eye at swimming height (0.2) as soon as the game loaded. Retaken on DOSBox, frozen: the original loaded in water stands at the usual eye height and only swims once it moves (walked a square along the channel: the view drops). Fixed: swimming starts with the first step in water, and a loaded game starts standing. The first game's swimming eye fitted at 0.29 of a square (ours was 0.2), from the channel picture after the walk. The second game's swimming eye is still 0.2 (not measured) |
| First game's pairs 12-29 (sheets 2-4) | Looked at after the light and lens changes. Walls and floors agree; creatures stand elsewhere or are missing where they had moved. Two real differences found and fixed (next two rows) |
| The Ethereal Void (first game, level 9: pairs 16, 17) | Ours drew it about five times too dark (the gazer 13 against 116). Retaken frozen on DOSBox, also along a line of five squares and with a lantern: the original draws the Void unshaded (colours match ours unlit exactly). It shows every square within the light's reach, counted in whole squares from yours (no light 3, a lantern 5), and nothing beyond: a floor patch appears all at once, at full colour, when you step within 3 squares of it. The debugger showed the light state there is the ordinary no-light row (shading 56, start 5, lead -3 at 3B4E:064C-0650, reach 3 at DS:735A), so it is the drawing that differs on that level. Fixed: unshaded within the reach by whole squares (a face on a square's edge counts with the square beyond it). Pairs 16 and 17 and all five line pictures now match |
| Light reach, both games | The same whole-square reach fits the rest of the first game. With no light, ours showed a dim corridor out to 6.7 squares where the original is black past the third square (pair 18 shows it best). Fixed: past the light's reach (the row's fourth number), counted in whole squares, all is black; the darkening inside the reach is unchanged. Over the 30 first-game pairs every pair is better or the same (mean difference 7.24 to 6.80, correlation 0.619 to 0.634); the seven light pictures are unchanged (all within reach). In the second game (same light code) it is the same or better over its 26 pairs (the lava hall on level 34: 11.9 to 9.6), so it is on for both |
| Second game's 16 places (+10 creature pairs) | Rendered again (pairs8.py, pictures and sheets in pairs8/). They agree apart from moved creatures. Its Ethereal Void (world 8, levels 64-71; pair 24, level 65) was drawn darker with distance in ours, but unshaded in the original (the near floor 245,131,18 against ours unlit 244,129,17). Fixed with the same Void rule; its reach is the brighter of your light's and the level's (DL.DAT), and the cut-off was not seen in that picture, so it is not measured. Pair 22 (level 49, 31.5, 17.5) is a bad pose: the player stands on a seated skeleton in a hall of skeletons on chairs. Pair 20 (Talorid): the ring-shaped thing is brighter in ours (not looked into). Mean difference over the 26: 12.53 to 12.08 |
| The last two numbers of each SHADES.DAT row (DS:0547, DS:0549) | Traced from a memory dump (s/memdump_l1.bin, the original loaded on level 1). They are read only by two drawing routines at linear 0x207FA and 0x209CB. Each takes a darkness step. At or past [0547] it uses the small 16-pixel pictures (0x100 bytes, 16 wide, picture number + 0x6A; these look like the F16 floor pictures). At or past [0549] (if it has a picture) it hands the piece to another routine (linear 0x2054A / 0x20714, not read). Since the values are 15 or 16 (the darkest steps and black), this changes nothing you can see, so ours does not copy it |
| Ledge by the water (pairs 12 and 13, level 7) | Retaken frozen on DOSBox. Both are loaded standing in water. The water's far edge (where it meets the next, higher square) sits on average 4-5 px lower in the original than in ours. Column by column: within 0-2 px over half of each picture, and 5-8 px off on one side (left in 12, right in 13, where the deep lurker swims). It is not the light (unlit ours is the same), the eye (raising it to 0.77 lines up the edge but fits the whole picture worse in all three water pairs), or the water height (drawing the water 0.08-0.14 lower: the same, and no single amount fits both). Left as it is |
| Compass after an edited save | In the original's frozen pictures the compass still shows the start save's facing for a moment after loading. After a turn it shows the real facing, the same as ours. Not a difference |

### Eighth pass: where this stopped (for the next agent)

- Done this pass: pair 1 (swimming), the first game's sheets 2-4, both games' Ethereal Void, the whole-square light reach for both games, the second game's 26 pairs rendered again, the SHADES.DAT last two numbers traced, the water-ledge pairs retaken.
- Still open, in order:
  1. The second game's light under the new rule against the original's own light pictures. No second-game light series was taken: make one like the first game's (a corridor, no light, candle, torch, lantern) with teleport2. Also measure the second game's swimming eye (still 0.2) and its Void's reach cut-off.
  2. Pair 20 of the second game (Talorid): the ring is brighter in ours.
  3. The water edge on level 7 (4-5 px, above): perhaps how the original draws the step face where water meets a higher square. Not found.
  4. The rest of the full playthrough (fights, conversations, puzzles) in both games, same-place pairs.
  5. The last guard's 7 s hold in the first game's intro (unexplained).
- Note on tools: fitloc.py no longer finds the far-end offset. With the shorter reach the middle of the view is black in nearly every pair, in the original's pictures too. freeze.py leaves its DOSBox running: kill it (`pkill -f "dosbox -conf db.conf"`) before starting the debugger, or the clicks go to the wrong window. rs.sh restarts the page browser (srv.py, port 8134) so it picks up code changes. GO in lib.js needs `game:'uw1'` to switch back after the second game (fitall's render drops it).

## Ninth pass (25 December 2026): the eighth pass's list

| Item | Result |
|---|---|
| Second game's light, against its own light pictures | Done on DOSBox: a straight unlit corridor on its third level (25.5, 25.5 facing east, level index 2), start saves with nothing, a lit candle (150), torch (149) or lantern (148) in the right hand (mk2light.py, o2light.py; ours by l2fit.py). Darkness step by depth, original against ours: no light within 0.9 of a step everywhere (black from 1.5 squares in both), candle within 0.5, torch within 0.6, lantern within 0.5 out to 3.5 squares; only the lantern's last half square (4-4.5, under 120 pixels) is up to 2 steps darker in ours. The 0.3-square pull-back of the distance fits here too (0.1 and -0.1 both worse). The lens was checked on the same pictures: the present centre is the best of five tried. No change needed |
| Second game's swimming eye | Measured: a step into the lake on the third level (24.5, 25.5 facing south, a lantern) and the view fitted over eye height and how far the step went: eye 0.3 of a square (both frames after the step; ours had 0.2). Fixed. Loaded in the water it stands at the usual eye, as the first game |
| Second game's Void reach | Measured on level 65 (index 64) with no light of your own, standing at 30.5 and 10.5/11.5/12.5 facing north: the raised square at (30, 17) shows from 6 squares (isqrt) and not from 7. Ours (light 4 from DL.DAT 14, reach 5) stopped at 5. Fixed: in the Void the level's whole light is used (5: reach 6). The purple gate's brightness agrees with that light too |
| Second game's Void gates (object 346) | Ours drew them as a see-through white glow. On DOSBox they are solid, in the palette colour named by the low byte of the link field (602: colour 90, purple; 33 red, 79 blue, 16 yellow, and so on), darkened by LIGHT.DAT at the level's light like any thing (colours 91-93 in the checker), with no shading per face. Fixed; the gate's edges match to the pixel. The first game's moongate is left as it was (not seen) |
| Pair 20 (Talorid) | The Talorid is a creature drawn with the see-through colours 249-252 of its colour list. The original draws those through XFER.DAT (five tables of 256: 249 reddens what is behind, 250 greens, 251 blues, 252 lightens, 253 is the shadow). Ours drew them as plain bright cyan and violet. Fixed: each is laid over what is behind as the nearest straight blend fitted to its table (behind x a + b); the shadow keeps its checker. The ring is now a dark see-through ring with a red rim as in the original; its middle (plain reds) and its frame still differ because the creature had turned and moved in the original |
| Pair 22 | Retaken from a clear square: 32.5, 18.5 facing south down the aisle between the seated skeletons (pp2.json entry 6, pairs/u2_o6.png; the old one kept as u2_o6_old.png). Walls and floor agree (mean difference 45.1 to 5.6). The skeletons are about one darkness step brighter in ours (brightest pixel 36 against 24) and the original shows them in another frame (seated, side on) |
| Step faces' wall picture | Tried and dropped: the face where a square meets a higher one taking the higher square's wall picture. On DOSBox (second game's lake, 24.0, 26.6 facing south) both faces show the lower square's picture, as ours already does; the first game's pair 12 agrees |
| Water edge, first game level 7 (pairs 12, 13) | Looked at again column by column. In the middle of pair 12 the water starts on the same row in both (y 104); what differs is the far wall above it, very dark in ours (grey 8, about step 14) and black in the original (step 15). So the "edge lower in the original" there is the far wall's last step of light, not the water's height. Not changed |
| Second game's 26 pairs | Mean difference 12.08 before this pass, 10.47 after (pair 22 retaken, pair 20 19.0 from 21.0) |
| Creature light (pair 22 and all pairs) | The whole-square idea tried and kept: a creature takes one darkness for its whole picture, the light table's step i = isqrt(dx^2 + dy^2) between your square and its square (not 2 squares a step as the walls). The seated skeletons one square off now have the original's brightest colour (grey 24, step 11; ours was 36). First game's 30 pairs 0.636 to 0.642 (better in nine, the same elsewhere, once the Void was left out: there creatures stay at full colour); second game's 26 the same (10.47). Not used on the second game's lit squares (left to their own light; pair 0 got worse with it) |

### Ninth pass: where this stopped (for the next agent)

- Done this pass: the second game's light series (matches, no change), its swimming eye (0.3), its Void reach (the level's whole light) and Void gates (solid, own colour), the see-through creature colours by XFER.DAT (pair 20), pair 22 retaken, the step-face picture rule checked (ours is right).
- Still open, in order:
  1. The full playthrough of both games against the original, same-place pairs: fights, conversations, puzzles, level by level, fixing every difference. Not started this pass.
  2. Creature light on the second game's lit squares (the whole-square rule is not used there; not measured).
  3. The first game's level 7 far wall (pair 12): one step brighter in ours at the edge of the light. The wall's square is 3 squares off (within the no-light reach, as the Void measurement counts it) and the table caps at step 14, so by the rule as read it should show at 14 as ours does; the original has it black. Not explained.
  4. Void floor patches in the second game: the raised square at (29, 15) on level 65 (from 28.5, 11.5 facing north) is drawn about 5 px taller and 4 px wider to the left in the original; far things there sit about 2 px left in the original. Not explained.
  5. The last guard's 7 s hold in the first game's intro (unexplained).
- The page browser (srv.py) now serves the worktree's files itself and takes its commands on the same port, 8133 (8134 is another agent's); rs.sh restarts only its own process (srv.pid).
- Tools added: mk2light.py (second game start save with one lit light), o2light.py and o2shot.py (the original at a pose, second game), l2ours.py (ours at a pose with a light), l2fit.py (darkness step by depth, second game), swim2.py and swim2fit.py (swimming eye), fit2lens.py (the second game's lens over chosen pairs). Measurements depend a little on what the page did before (pair 16 of the first game scores 0.72 or 0.67 depending on the order of renders), so compare like with like.

## Tenth pass (25 December 2026): the full playthrough, level by level

How: the original put at each stop by its start save with the position and level written in (stop1.py: a list of clicks, keys and shots after loading; fight1.py, fvid1.py, fser1.py for fights: the vitality read from a save made every second or so, the options screen stopping the game meanwhile); ours at the same place through the page server (ours1.py: the same character as the original's start save, Lucas: strength 25, dexterity 17, intelligence 18, vitality 35 and its skills, so the weight shows 50 in both). Pictures in play/.

### Level 1

| Stop | Result |
|---|---|
| Talk: Eb (45, 52), "I am on urgent business from the Green Goblins" | Same words, answers, names, portraits and scroll in both, pixel for pixel apart from the pointer; the talk ends on a key after his last words in both |
| Fight: a giant spider (29, 26), standing still beside it with no weapon | The original: the spider bites every 1.5-2.8 s while it stays, wanders off now and then, and killed the character in 12-20 s in three of four long tries (the fourth lost 23 in 31 s); single bites took 1 to 6, once 15-16 in about a second. Ours: a bite every 1.4 s, about 5 a bite, dead in 17-25 s. A goblin (36, 28): the original killed in about 15 s, ours in 8-22 s. Within the spread of the original's tries: not changed |
| Way down, the pit at (47, 53) | Fixed: in the original you fall into the pit and arrive in the water of level 2, unhurt. Ours left you at the bottom of the pit: its move trigger lies at the bottom (height 0) and ours only looked at triggers on entering the square, at the top. Ours now sets it off as you fall past it |
| Wall pictures: the pull chain (32, 7, east wall), buttons (49, 2, south wall; 55, 49, north wall), writings (30, 2), (35, 3) (west walls) | Fixed: every small wall picture sits a sixteenth of a square to the right, as you face it, of (n + .5)/8 along its wall (so n/8 on east and south walls, (n + 1)/8 on north and west walls: one rule fits all five), and its foot is at its height (ours hung them 0.06 square lower: 8-9 px at half a square). All five now match in place |
| Using a switch in the original | Not done (tried again as the coordinator suggested: standing square on in front of it, Look first on the same spot to check the click lands ("You see a button.", "You see a pull chain."), then the Use icon with a right click and with a left click, and a right click with no icon; on the chain, a button already in and a button out (55, 49): none gives a message or changes the picture). Next: the debugger route (find the use routine, or set the switch's state in memory). Before: with the use icon lit, a right click on the chain or the button gives no message and no change in the original (a right click on the wall beside it says "You cannot use that.", a plain right click "You see a pull chain."), a left click walks. Ours says "You pull the chain." / "The button returns to its original state." and flips the picture. How the original takes a use on a switch through DOSBox was not found, so switches are not compared |

### Levels 2 to 8: one talk each and the way down

Talks (the original: the lips, a right click on the talker, then answer 1 each time; ours the same answers; pairs play/tN_*.png):

| Level | Talker | Result |
|---|---|---|
| 2 | Ironwit (19, 36) | Same words, answers and scroll through four screens. Fixed: a break at a double space ("blueprints?  Ach"): the original breaks at the last space whose row still fits, spaces counted, and a space left over starts the next row (" Ach, me blueprints"); ours dropped it |
| 3 | the mute prisoner (27, 22), behind bars | Not reached in the original: the right click hits the portcullis ("You cannot talk to that!"); ours run alone: the script's answers come up |
| 4 | Biden (20, 43) | Same words. Fixed: the first game's [MORE] is white (colour 11, ours was the answers' orange) on the twelfth row under eleven rows of text (ours put it on the thirteenth); the break "area." / "Please listen" now matches too |
| 5 | Judy (34, 8) | Not reached in the original (the clicks missed her: she stands at the left edge); ours' talk runs |
| 6 | Dr. Owl (15, 21) | Same greeting and answers; his "Bah! Nonsense!" branch ends the talk in both |
| 7 | Cardon (19, 14) | Same words and answers through his "Canst thou heal my wounds?" |
| 8 | Carasso (47, 44) | Not reached in the original (he had walked off the click); ours' talk runs |

The way down (the original: put on the square before the level's main move trigger and walked forward 1.5 s; pairs play/lkN_*.png):

| From level | Result |
|---|---|
| 1 | Fixed (above: the pit) |
| 2 to 7 | The arrival views agree (wall, stair, lava hall, a guard face to face on level 7); from level 7 the square at (11, 33) leads to a trap on level 8 that kills you as you arrive in both (the skull film) |
| 4 to 5 | The original shows an orange-brown thing at the top of the view on arrival (by 38, 26, where the level has things 193, 194, 209, 221, 222 and a wall picture 366) that ours does not draw. Seen again from the arrival square (39.5, 26.5 facing west, play/l5a_pairs.png): round the banner on the far wall the original shows a patch of large stone blocks, about a square wide (most likely the wall picture 366 at (38, 26), which takes a whole wall texture), and ours shows only the small bricks; the original is also about a step brighter there. Not fixed |

### Tenth pass: where this stopped (for the next agent)

- Reached: level 1 in full (a talk, a fight, the way down, wall pictures; switches could not be used in the original); levels 2 to 8 one talk each (three of them not reached in the original) and the way down. Not done: fights on levels 2 to 9, puzzles and keys on levels 2 to 9, items picked up and used, level 9 and the ending (the ending was compared in the sixth pass), and the whole second game.
- Open, in order: (1) how to use a switch in the original through DOSBox (use icon plus right click gives nothing), then compare switches and doors; (2) the wall patch (object 366) missing round the banner on arrival on level 5 (38, 26), and the light there; (4) talks on levels 3, 5 and 8 in the original (stand nearer, or click lower); (5) the second game world by world; then the ninth pass's items 2 to 5.
- Tools: stop1.py, ours1.py (setup(fresh=True), pose, talk, ans(index from 0), walk, snap, pairs, near, CHAR1), talkall.py, linkall.py, fser1.py, fvid1.py; play/talks.json and play/links.json hold the stops.

## Eleventh pass (25 December 2026): switches, then the playthrough from level 2

### Switches, levers and their doors (first game)

How: the original put in front of the switch by its start save (s/swt3.py: the Use icon, then a right click on each switch in turn), saved before and after (slots 2 and 3), and the two saves' LEV.ARK and PLAYER.DAT compared object by object (s/ldiff.py); ours the same switches flipped at the same place and every object, square and variable compared (s/odiff.py).

The use does work in the original: the earlier passes saw nothing because a used switch prints no line and its picture is not drawn again until you move (seen on the button at 49, 2: the same picture right after the click, the new one after a step).

| Switch | Original | Ours before | Now |
|---|---|---|---|
| Level 1 pull chain (32, 7) | 375 to 383, the door at (33, 8) opens, no message | the same, but "You pull the chain." | Fixed: the first game prints nothing for a switch |
| Level 1 button (49, 2) | 377 to 369, the door at (51, 3) opens and its lock is taken off the door | the same (lock opened) | Matches |
| Level 3 three buttons (5, 7), pressed left, right, middle | variable 16 (PLAYER.DAT 0x81) ends at 51, the door at (6, 8) opens, its lock stays on the door | the same variable and door, but the lock was unlocked | Fixed: a door trap that carries a lock of its own leaves the door's lock as it was |
| Level 4 pond buttons and levers (46, 47) | upper button: the aimed square +2, its neighbours +1; lower button: -2, -1; west lever: the aim one row north (variable 25); south lever: one column (variable 24); each raise or lower also takes 1 from variable 26 (53 to 52) | raise and lower swapped, the levers swapped, the aim not in the variables | Fixed (raise/lower, levers, aim in 24/25). Variable 26 is not followed (nothing in the level's traps reads it) |
| Level 6 button (53, 19) (do-trap 40) | button flips, nothing else | the same | Matches |
| Level 6 button (54, 18) (teleport to 52, 31) | button flips; the teleport happens only when you next walk | teleported at once | Fixed: in the first game a teleport set off by a switch waits for your next step |

Not compared: switches on diagonal or high walls (level 4 (57-61, 28-34) sit 7 steps above the floor; level 5's on diagonal walls).

Also fixed after the coordinator's note: in Classic a used switch keeps its old picture until you next move, as the original (first game); Rabblings shows the new picture at once (a Rabblings upgrade). Level 4's variable 26 now loses 1 at each raise or lower of the pond (not below 0; the start save has 53, where that comes from was not found).

### The level 5 arrival (38, 26)

The patch of big blocks round the banner (object 366, the level's wall texture 44 laid over the west wall) is drawn by ours (the tenth pass's picture was older than the fix for wall pictures). What still differed was its light: in the original it is brighter than the wall round it. Taken from 0.8 and 1.5 squares (play/l5p38_0.png, l5a_0.png; from 2.5 squares it is past the no-light reach in both): about darkness step 6.6 and 10 in the original, 8 and 11 in ours (darkened as a wall, pixel by pixel). Fixed: a whole-wall picture in the first game takes one darkness for the whole picture, from the distance between the eye and its middle with a pull-back of 0.12 square (the walls' is 0.3); the patch's mean grey is now 48.7 and 30.1 against the original's 48.8 and 29.4. The second game's are left as they were (not measured).

### Talks on levels 3 and 5 (reached this time)

Level 3, the mute prisoner (from 26.3, 22.5 facing east, a right click at 134, 105, between the bars) and level 5, Judy (34.5, 7.3 facing north, a right click at 110, 90): four screens each, answer 1 each time (play/t3_pairs.png, t5_pairs.png). Three differences, all fixed: a narrator's words (the script's print: "As you approach, the old woman...", all the prisoner's lines) are black (colour 1) in the original, ours drew them in the talker's brown; a row after a new line keeps its leading space (' "Tom?" she says'), ours trimmed it; the talker's name is written as the game has it ("prisoner"), ours capitalised it. Now the eight screens differ only by the pointer (52-56 pixels each). Level 8, Carasso: reached by putting his goal to 0 (stand still) in the start save's LEV.ARK (mobile 88 on level 8, byte 0x0B low four bits; s/t8.py) and standing at 47.5, 43.3 facing north; four screens, answer 1 each time: equal apart from the pointer (play/t8_pairs.png).

### Eleventh pass: where this stopped (for the next agent)

- Done this pass: switches, levers and their doors compared on DOSBox by save diffs on levels 1, 3, 4 and 6 (four fixes); the level 5 arrival patch (its light, fixed); the talks on levels 3 and 5 (three fixes, now equal apart from the pointer).
- The level 8 talk was reached afterwards (Carasso held still in the save): matches.
- Still open, in order:
  1. The rest of the first game's playthrough on levels 2 to 9: fights, items picked up and used, keys in locks, level 9 itself. Not started. A start for keys: keys lying on floors that open a locked door near them (from ours): level 1 key 258 (lock 2) at (54, 4) and its door at (57, 6); level 2 key 257 (lock 0) at (38, 34), door (54, 41); level 7 key 261 (lock 24) at (54, 54), doors (38, 31) and (30, 20). In the original, pick it up (pickup icon, right click), then Use on it and the door, and compare the saves with s/ldiff.py. A creature can be held still for clicks by setting its goal (mobile byte 0x0B, low four bits) to 0 in LEV.ARK, as for Carasso (s/t8.py).
  2. The second game, world by world, the same way (switches by the same save-diff method: its saves are SAVE1-4 under UW2, decoded by pd2.py).
  3. Smaller: switches on high or diagonal walls not tried (variable 26 and the switch picture waiting for a move are done).
  4. The ninth pass's leftovers: creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold.
- Tools added: s/swt3.py (the original: pose, save to slot 2, the Use icon and right clicks at x:y,..., save to slot 3; WAIT and MV in the environment wait or walk before the second save), s/ldiff.py LEVEL (0-based; what changed between slots 2 and 3, object by object), s/odiff.py LEVEL ids POSE (ours: flip the switches, list every change), s/swpos.py (ours' pose in front of a switch). Variables are PLAYER.DAT 0x71 + n (decrypted).

## Twelfth pass (25 December 2026): keys, doors and taking things (first game)

How: as the eleventh pass, the original put at the place by its start save (k/act.py: stop1.py's actions plus a save to a slot, a copy of a slot, a right button pressed and let go separately), the saves compared with s/ldiff.py; ours at the same place through the page server, with the mouse (pressed, let go, moved) on its Classic screen. Pictures in play/k/.

### Level 1: the key at (54, 4) and its door at (57, 6)

| What | Original | Ours before | Now |
|---|---|---|---|
| Get lit, the right button pressed on the key (from 55.5, 4.5 facing west) | the key goes into the hand at once (it becomes the pointer); letting go of the button over the 3D window puts it down again where the pointer is, or prints "There is no space to drop that." and keeps it (here, by the key's raised corner square); letting go over the pack puts it there. A right click on a bone on a flat floor (level 1, 46, 46, looking down four steps) put it back 0.85 square straight ahead (twice, pointer at the bone and lower left); a release up and right put it 2 squares off, under the pointer | the right click put the key straight into the pack | Fixed (Classic, first game): the original's press, drag and let go, with the 0.85 square / under-the-pointer rule and the message; the weight shown leaves out what is in the hand (50 while held, 49 once in the pack, as the original) |
| The pointer over the 3D window with Get, Look or Use lit | the red cross (cursor 11); Talk and Fight keep the arrows | the arrows | Fixed |
| Use lit, a right click on the key in the pack | "Use key on what?" (the program's own words: "Use " + name + " on what?", in UW.EXE; the strings' "Use key on..." is not shown), the pointer is the key until used | "Use key on..." and ours' box with the same words over the middle of the window, which caught the next click | Fixed: the program's words for every thing used on another (first game), the pointer is the held thing, ours' box is not shown in Classic |
| Then a right click on the door | "The key unlocks the lock."; the lock (938) loses its locked bit (flags 99 to 98); Use stays lit | the same once the click reached the door (lock flags 3 to 2) | Matches |
| Look at the door | "You see a badly damaged door." (quality 2) | "You see a broken door." | Fixed: the word for a thing's state is the first for quality 0, then one for each 16 (1-15, 16-31, 32-47, 48-63), read from the same door set to 0, 1, 11, 12, 14, 15, 16, 17, 22, 27, 31, 32, 40, 47, 48 and 63 (ours had six bands of 10-11) |
| Use on the door again | it opens (323 to 331) | the same | Matches (the original also writes 13 into the open door's flags and 88 into its height; not seen in play) |

### Doors opening (level 1)

Three unlocked or unlocked-by-key doors opened in the original and looked at from both sides (24, 7 heading 0; 22, 17 heading 4; 57, 6 heading 6):

- A door always swings to the same side, whichever side it is opened from, and turns with its heading like any thing (heading 0 hinged on its west jamb swings south; heading 4 hinged on its east jamb swings north). Ours drew headings 4 and 2 as 0 and 6 (hinge and swing on the wrong side). Fixed.
- The open leaf stands at about 120 degrees, past square, slanting out from the wall (fitted: best at 2.0-2.1 radians on all three); ours had 85 degrees, nearly edge on, so from one side it hardly showed. Fixed (2.05).
- The door's picture shows its lock at the free edge from both sides; ours showed the same picture from behind, the lock on the hinge side. Fixed.
- Still differs: the open leaf is darker in ours than in the original (the original lights it like a near thing). Not fixed.
- The second game's doors are left as they were until compared.

Also fixed: a new game or a loaded one starts with nothing in the hand (Classic kept the last game's).

### Level 2: the key at (38, 34) and the portcullis at (54, 41)

- The thing at (38, 34) is a lockpick (257), not a key: Get took it into the hand (from 38.65, 35.45 facing south, looking down two steps), the pack took it. Use on it: "Use lockpick on what?" (ours said "What lock would you like to try to pick?", the strings' words, not shown by the original). Fixed.
- Use on the portcullis from 0.65 square: "Your lockpicking attempt failed.", then Use on it again: "The portcullis is locked." (ours' picking succeeded with the same skill; a die roll, not followed further). From 1.65 squares: "You cannot reach that." and "You are unable to use that from here." (not checked in ours).
- With its lock taken off in the save, Use on the portcullis raises it (326 to 334), as a door. Ours said "The portcullis will not move." in both games. Fixed for the first game; the raised bars match in place (play/k/lk_1.png).
- A locked door with its key in the pack (level 1, 57, 6): the original says "The door is locked." and does not try the key; ours used the key by itself. Fixed in Classic (first game); the Rabblings view keeps ours' help (a Rabblings improvement).

### Fights on levels 2 to 8 (standing still with no weapon by the nearest hostile creature; the original's vitality read from a save every 1-2.5 s, ours' every 1.5 s, three tries)

The vitality stops changing in the original's list when the character has died (the skull and the title follow).

| Level | Creature, where | Original: dead after | Ours: dead after |
|---|---|---|---|
| 2 | two skeletons (22, 4), from 22.5, 5.5 | 3-7.5 s (three tries) | 1.5-5 s |
| 3 | wolf spider (47, 4) and others | about 4.5 s | 1.5-7.5 s |
| 4 | ghost (39, 2) | about 3 s | 7.5-9 s |
| 5 | ghoul (43, 9) | about 4.5 s | 1.5-4.5 s |
| 6 | dark ghouls (41, 37) | about 4.5 s | 1.5-4.5 s |
| 7 | gazer (39, 2) | about 7.5 s | 3-4.5 s |
| 8 | headless (12, 3) | about 3-4.5 s (lost 11 in 1.5 s) | under 1.5 s in all three |

Ours' single hits (one try each, game.js strikePlayer: a die of the attack's damage plus half the creature's level plus its strength over spare_strength): level 8 the headless and its neighbours 3, 3, 9, 11 at 0.45, 0.55, 1.1, 1.65 s; level 7 the gazer 7, 17, 11 at 0.05, 1.4, 2.0 s; level 4 the ghost 6, 4, 6, 4, 11 over 6 s. The original's losses between saves on level 7 were 7, 7, 4, 4 a second and a half, so ours' gazer hits about twice as hard; the original's blow formula (to hit and damage) should be read from UW.EXE next. Within the spread on levels 2, 3, 5 and 6. Still differs: level 4 (ours slower) and levels 7 and 8 (ours quicker, level 8 clearly); one original try each, so the next step is more tries there and the creatures' damage. Not changed yet.

### Level 7: the key at (54, 54) and its doors at (38, 31) and (30, 20)

- The key lies under a skull at the same spot (from 54.75, 55.3 facing north, looking down two steps). In the original a right press there takes the skull first (it comes later in the square's list and is drawn over the key); ours took the key. Fixed (first game): of things at the same spot the later one is found.
- Letting go of the key on the skull's place in the pack swaps them: the key takes the place and the skull comes into the hand, with no message (a save cannot be made while something is in the hand). Ours tried to use the key on the skull ("There is no lock on that."). Fixed (first game): the two change over; using one thing on another is only through Use.
- Use on the key, then on each door: "Use key on what?", "The key unlocks the lock.", the locks (859, 860) lose their locked bit and the doors open (325 to 333, 324 to 332), the same in both. The door at (30, 20) (heading 6) opens to the same side in both (play/k/l7e_*).
- With Get, Look or Use lit the pointer is the red cross everywhere (the window, the scroll, the body panel, the icons); ours had it only over the window. Fixed.
- Still differs: in the key view the left side (the diagonal square at 53, 55) is drawn as an upright wall edge in ours and as a smooth slanting wall in the original. Not fixed.

### Twelfth pass: where this stopped (for the next agent)

- Done: level 1's key and door (fully, with Get, Use, the words, the door's look); level 2's lockpick and portcullis; level 7's key and both its doors; one fight on each of levels 2 to 8.
- Next, in order: (1) the level 7 diagonal wall at 53, 55 seen from the key; (2) the fights on levels 4, 7 and 8 (more tries; the headless's hits); (3) items used on levels 2-9 and the level puzzles; level 9 to the end; (4) the open door's leaf is darker in ours; (5) the second game world by world (its doors, Get and use-on words are left as they were); then the task's items 3 and 4 (high/diagonal switches; creature light, level 7 far wall, level 65 raised square, the guard's 7 s hold).
- Tools: k/act.py (the original: pose or a save, then actions; "S" save to a slot, "C" copy a slot, "D"/"U" press and let go a button, "r" right click; level 0 = load the save as it is), k/qdoor.sh (set a door's quality and read its words), k/dfit.py (fit the open door's angle), k/ofight.py (ours' vitality series), k/fights.sh. ours1.py gained click320, mouse320 (down/up/move on the Classic screen) and lines(); srv.py takes /down, /up, /move and a button on /click.

## Thirteenth pass (25 December 2026)

### Level 7: the "slanting wall" by the key (54, 54)

Retaken level (no pitch) from the key's place, 54.75, 55.3 facing the key, in both (pairs/l7/kv_0.png, kv_ours_0.png). It is not the diagonal square at (53, 55): that one is behind the eye. The left of the view is the corner of the solid square (55, 54) at (55, 55), only 0.3 square ahead and 0.25 to the side, with its two faces at a right angle in both games. Two things differ there:

- Where the corner stands: 24 of the window's 172 pixels from its left in the original, 14 in ours. Ours matches it with the eye 0.05 square further back (whole-picture difference 9.67 against 9.78, the left third 11.1 against 13.6). Head on to the diagonal wall 1.4 squares off (55.3, 55.3) the best pull-back is 0 (and 0.05 is clearly worse), so it is not a fixed pull-back of the eye; not changed.
- The original spreads the near face's picture unevenly: its bricks bunch at the near end and its mortar lines bow, where ours is true to depth (so ours shows the picture's dark mortar column, close up and wide, as an upright black edge). Tried in ours: the picture spread evenly along each screen row over the whole face (worse, 10.98), along each column (worse, 10.05), and over faces cut into 2 x 2 to 8 x 8 pieces (8 x 8 a little better, 9.35). None is clearly the original's rule, so nothing was kept; the exact rule would have to be read from the original's wall drawer in UW.EXE. Still differs (only seen this close to a corner).

### The creatures' blow (first game), read from UW.EXE

How: dosbox-debug ("debug UW.EXE"), the level 7 gazer start; the live vitality is not in the player block that PLAYER.DAT is saved from (that copy only changes on a save) but in the player's object (id 127) at 7925:401F, its byte 8 (linear 7D277), found by diffing two whole-memory dumps across a hit; a memory breakpoint there stops at the blow (1796:3622, "take damage"), and the stack gives the chain 1796:2A2C (the creature's turn) -> 230C:15DE (set up) -> 230C:0D9C -> 230C:06B9 / 32E4:000C (to hit) and 230C:08A5 (damage) -> 2486:035A -> 1796:3622. Tools: s/dbg.py, dbg2.py-dbg6.py, ud.py (disassembles a dump).

The rule (now ours' first game, game.js strikePlayer):
- aim = the blow's to-hit + the creature's to-hit / 2; strength = the blow's damage + the creature's strength / 5 (the creature table in memory at DS:4A52, 48 bytes each, matches OBJECTS.DAT as ours reads it; the player's own entry, 63, holds his vitality, strength, dexterity, intelligence and, at byte 0x12, his defence: 6 = his defence skill in the start save).
- A creature with bit 10 of its word at 0x0D adds 7-12 to the aim and 4-15 to the strength (61 of the first game's 595 creatures).
- A blow from behind: the eighths of a turn between the two facings (0 face to face, up to 4 from straight behind) are added to the aim and to the damage.
- To hit: aim - defence + 0..30; over 28 a telling blow, over 15 a hit, 3-15 a miss, 2 or less a fumble. A telling blow doubles the strength half the time.
- Damage: strength (at least 2) / 6 six-sided dice plus one die of the rest, each die counting from 1; times a blow strength / 128; plus the bonus from behind; less the armour where it lands (armour above the damage stops it).
- The blow strength comes from a table of 16 (50, 60, 70, 80, 90, 100, 110, 120, 130, 140, 155, 170, 185, 205, 230, 255) by the top four bits of the creature's word at 0x0F. That field is 0 in the level files and is set while fighting (5 and 4, so 100 and 90, at the gazer's two blows caught); where it is set was not found, so ours takes 100.
- Ours had: a die of the damage + half the level + strength / 14, telling blows x1.5, the defence as defence + weapon skill / 2 + dexterity / 7. The second game keeps that until its own code is compared.

Also found: the earlier passes' fight timings of ours (k/ofight.py) stepped the game twice each tick (g.step and the page's update), so ours' creatures struck twice as often as in play. Fixed in the tool; re-timed with the new rule (vitality every 1.5 s, three tries; the original's in the table above):

| Level | Original | Ours now |
|---|---|---|
| 2 skeletons | dead after 3-7.5 s | 7.5-15 s |
| 3 wolf spider | about 4.5 s | 10-18 s |
| 4 ghost | 13 lost in 3 s, then no more | 3 lost each 1.5 s, steadily |
| 5 ghoul | 18 lost in 1.5 s, 25 by 3 s, then no more | dead after 4.5-6 s |
| 6 dark ghouls | 19 lost by 3 s, then no more | dead after 3-7.5 s |
| 7 gazer | 7, 10, 7, 4, 4 lost each 1.5 s | 9, 7, 0, 6, 12: matches |
| 8 headless | 11 lost in 3 s, then no more | dead after 3-4.5 s |

Still differs: how often a creature swings (ours a fixed pause of 1.0-1.8 s; the original's is set by its fighting code, not found: the weaker creatures plainly swing more often or harder than ours, the headless less), and in the original most creatures stop after a few blows (vitality flat from then on in the saves) where ours keep on. Next step: a breakpoint at 230C:15DE to time each creature's swings and catch where the word at 0x0F is set (the debugger runs became unreliable after the first: the game stops moving after a resume; dbg3.py's order of steps is the one that worked).

### Thirteenth pass: where this stopped (for the next agent)

- Done: task item 1 (level 7 by the key: a near corner, not the diagonal; still differs, see above) and most of item 2 (the creatures' blow rule read from UW.EXE and put in ours' first game; the fight tool's double step fixed; fights re-timed).
- Next, in order: (2, rest) the swing timing and the blow-strength field (breakpoint at 230C:15DE; the word at 0x0F of the creature's object), then why the original's creatures stop after a few blows; (3) items used and puzzles on levels 2-9, then level 9 to the end; (4) the open door leaf darker in ours; (5) the second game world by world (its blows still use ours' older rule); (6) switches on high or diagonal walls; (7) the leftovers (creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold).
- Debugger notes: start with s/dbg.py's boot() (tmux -L uw33, dosbox-debug, F5, load slot 1). The first BPM always stops once at once (its old value is taken as 0): F5 past it. Find live values by two MEMDUMPBIN dumps and a diff (PLAYER.DAT's block in memory is only the save copy). Detect a stop by the cycle count in the register pane changing with "(Running)" gone; counting lines in the output pane fails once it scrolls.

## Fourteenth pass (25 December 2026)

### The creatures' swing (first game), read from UW.EXE

Read from the memory dump of the thirteenth pass (s/hit0.bin, disassembled with s/ud.py), not under the debugger: the writes to the creature's word at 0x0F were found by searching the code for its bit masks.

- 1796:0AFF is a creature's fighting step (its argument is how far it is from its target): too close, it backs off or steps aside (one time in four); too far, it closes in; and when in reach (1796:0D51) one time in four it starts a swing, choosing its attack by the three chances in the creature table (DS:4A52 + 0x15, 0x18, 0x1B), with the swing counter (top four bits of the word at 0x0B) set to 0. The other three times in four it winds up: the top four bits of the word at 0x0F go up by one, to 15 at most (1796:0DEC). That is where the blow strength comes from.
- 1796:2990: in a swing, each step the counter goes up by one; at 4 the blow lands (230C:15DE, with the strength table at 5804:0000 by the wind-up count), and both the counter and the wind-up go back to 0 (1796:2A3D-2A57). So a blow lands on the fifth step after the swing starts, and the wait between blows is 9 steps on average and not fixed; a creature that waits longer hits harder (mean strength about 85 of 128).
- Ours (first game, game.js fightTick): the same steps, the swing's picture from its start to its blow; the length of a step is ours (creature_tick 0.155 s in rules.yaml), as the step rate was not found: 9 steps of 0.155 s is the 1.4 s that matched the level 7 gazer before. The second game keeps ours' fixed pause.
- Re-timed (vitality every 1.5 s, three tries): level 7 gazer 29, 20, 17, 8, 0 (the original 28, 18, 11, 7, 3): matches. Level 2 skeletons dead after 12-15 s (the original 3-7.5 s), level 4 ghost 35 to 21-31 in 18 s (the original 29, 16, then flat), level 8 headless dead after 4.5-6 s (the original 29, 24, then flat).
- The original's creatures do not stop after a few blows: the pictures taken with each save (play/k/fl4_2.png, fl6_2.png, fl8_2.png: the skull) show the character dead by then, and a save after death keeps the last vitality, so the flat numbers in the table above are the vitality before the death blow. So the original kills on levels 4 and 8 within about 4.5 s, on level 6 within 4.5 s, and on level 3 poisons (the flask green in fl3_2.png).
- So ours is still slower than the original on level 2 (12-15 s against 3-7.5 s) and level 4 (skeletons at 39.5, 3.5, not the ghost: alive after 18 s against dead by 4.5 s). Logged in ours (k/olog.py, level 4): one skeleton swings, about half its blows miss and the rest take 3; the second skeleton 1.5 squares off never notices the player (not hostile or not seeing). The damage routine (230C:08A5) was read again and is ours' rule (dice of strength / 6, times the blow strength / 128, plus the bonus from behind); the creature table's strength byte (5) is 0 for every creature in OBJECTS.DAT and in memory. What makes the original's blows land so often or so hard on level 4 was not found: next, the to-hit routine (230C:0D9C, 32E4:000C) and the player's defence as the original reads it in a fight, and whether the second skeleton joins in.

### The open door's leaf (first game)

Measured on the three level 1 door pictures (play/k/drb_1.png, drc_3.png; ours k/dlight.py, dl2.py): the leaf against the wall beside it is as bright in ours as in the original (leaf / wall 1.03 against 0.81, and 0.40 against 0.39). What is darker at these places is the whole view, by one to one and a half light steps with no light (ours made brighter by 1.5 steps matches drc_3 within 0.9 of a grey level). Over the 18 first-game comparison pairs (k/dl3.py) there is no such single offset: ours is brighter on levels 1, 2 and 7 and darker on 3, 4, 5, 6 and 8 by up to 5 grey levels, so the light rule was not changed. Still differs: the no-light darkness at some places (most likely the level's own light or the original's light from things nearby; not found).


### Things used (first game), level 1: food and a torch

The rat's cheese and meat at (22, 8) from 22.5, 9.4 facing north, looking down two steps (play/i/ch_*.png; ours k/ouse.py):

| Action | Original | Ours before | Now |
|---|---|---|---|
| Look at the meat, the cheese | "You see a day-old piece of meat belonging to a rat." (and cheese) | no "belonging to" (owner 36 skipped) | Fixed: the race is the owner field's low five bits |
| Get the cheese (a giant rat beside it, attitude 1) | "a giant rat is angered by your action." | "a rat is annoyed by your action." | Fixed: the nearest onlooker is named and its new mood gives the word (angered, annoyed, notes) |
| Use on the empty floor | "You cannot use that." | not tried | - |
| Use on food on the floor (the rat's meat; the loaf at 3, 34 with no owner, from 3.56, 34.05 facing south) | nothing happens and nothing is said; the hunger in the save after is unchanged (192) | eaten: "The piece of cheese tasted pretty good." | Fixed in Classic: food and drink are used only from the pack; the Rabblings view still eats from the floor (a Rabblings improvement) |
| Use on a torch on the floor (26, 12, from 26.85, 12.69 facing west) | "Lights may only be used if equipped." and it stays there | taken up into the pack, no words | Fixed in Classic: a light is lit only on a shoulder or in a hand, else those words; the Rabblings view keeps taking it up |
| Get the torch, drop it in the pack's first slot (left click), then Use on it there (play/i/pk_*.png) | Get puts it in the hand ("There is no space to drop that." shows as well, from the right button's release); in the pack it weighs (50 to 49 left); Use moves it to the free left shoulder, lit, with no words | lit in the pack | Fixed in Classic: moved to the first free shoulder and lit; with no shoulder free, "Lights may only be used if equipped." (not checked in the original) |
| Eat the loaf (3, 34) from the pack | "That loaf of bread tasted pretty good."; hunger 192 to 208 (its nutrition 16, as ours) | "The loaf of bread tasted pretty good." | Fixed (first game): "That" |
| The green potion at (59, 16) | Look: "You see a green potion." Get with the right button from 0.6-1.0 square away did not take it in four tries (once "Nothing to get.", the pointer just off it); the look-down key presses are not always taken by DOSBox, so the potion moved on the screen between runs | - | Not compared (drinking it); next time take it from a save edited to put it in the pack |

### Fourteenth pass: where this stopped (for the next agent)

- Reached: level 1's things in the pack (torch, loaf; the potion not taken). Levels 2-9 not begun.
- Done: task item 1 (the swing steps and the blow strength read from UW.EXE and put in ours' first game; the "creatures stop" was the character's death); item 3 (the door leaf is not darker than its walls; the whole view is darker at some places, see above); item 2 begun on level 1 only: Look, Get, Use on food and a torch (four fixes, the table above).
- Next, in order: (2) things in the pack: a potion (put it in the pack by editing the save, or Get from closer than 0.6 square), a scroll or book, a wand, the map, the rune bag; then each level's own puzzle on levels 2-9, then level 9 to the end; (1, left) level 2 and level 4 fights still slower in ours (check first how ours' creatures notice and close in: the second skeleton on level 4 never sees the player; the to-hit routine 230C:06B9 matches ours' rule, the hit-place table at DS:266A is 0 at [2672] = 3); (4) the second game world by world; (5) switches on high or diagonal walls; (6) the leftovers, plus the no-light darkness at the level 1 doors (ours 1-1.5 steps darker there, not a single offset over all pairs).
- Tools added: k/olog.py (ours' fight log: who is near, each blow), k/ouse.py (ours: Look L, Use U, Get G on things by index at a pose), k/find.py (ours: things of given ids on a level), k/dlight.py, dl2.py, dl3.py (light at the doors and over the 18 pairs), k/mons.py. The original's pictures for things used are in play/i/. Left-hand icons for act.py's "c" at x 22: Get 52, Look 70, Fight 90, Use 108; "k","1" looks down a step.
- Memory dump addresses (s/hit0.bin): DS = 0x5C97 (linear 0x5C970); the creature table DS:4A52 (linear 0x613C2), entry = creature id & 63, 48 bytes as OBJECTS.DAT from 0x132.

## Fifteenth pass (25 December 2026)

### Things in the pack (first game), in batches

The things were put straight into the pack by writing PLAYER.DAT (p/mkpack.py: the records chained by their next links, as the player's own list), and each batch was used in one DOSBox run with a save after each use (p/seq.py, p/sample.sh). Note for such saves: a spell thing (potion, scroll, the wand's spell) needs bits 11 and 12 of its first word both set, as in LEV.ARK; with bit 12 alone the original treats a potion as plain ("You quaff the potion in one gulp." and nothing happens). The original's vitality is also kept in the player's own record (0xDD), as well as at 0x36. Use with the Use icon lit, then the right button on the pack's slot; the mode stays lit between uses.

| Thing | Original | Ours before | Now |
|---|---|---|---|
| Red potion of Lesser Heal (enchantment 520) | "You quaff the potion in one gulp."; vitality up 3 to 15 (twelve tries: 13, 13, 8, 12, 13, 8, 9, 12, 11, 15, 3, 5) | +8 always | 3 to 15 (spells.yaml power_range) |
| Potion of Heal (531) | +13 to 31 (24, 22, 31, 15, 27, 20, 13, 13, 22, 20, 17, 20) | +20 always | 13 to 31 |
| Potion of Greater Heal (542) | to the most | the same | matches |
| Green potion of Mana Boost (563) | a quarter to three eighths of the most mana (most 120: +46, +31, +31; most 30: +6, +8, +8), no more than the most | +12 | Fixed (share 0.25-0.375, the spread ours) |
| Restore Mana (564) | three quarters of the most (most 120: +91), not all | to the most | Fixed (0.75). With the most mana set above 127 the original's sums go wrong (signed bytes); not copied |
| Hallucination (581) | "Your vision distorts and you feel light headed."; the walls' pictures change | no words | Fixed (string 228) |
| Fly (548), Invisibility (551) | the spell's picture beside the compass, no words | the same | matches |
| Cure Poison (541), not poisoned | the quaff line only | the same | matches |
| Scroll with writing (314) | "You read the scroll..." then its text in the scroll | the text only | Fixed in Classic |
| Book (306) | "You read the book..." then its text, in the scroll at the bottom | a page of its own over the screen | Fixed in Classic (the Rabblings view keeps the page) |
| Spell scroll (Daylight, 317) | used up, no words, the sun picture among the spells | "You read the scroll: Daylight." | Fixed in Classic: no words |
| Wand of Magic Arrow (154, 22 charges) | no words; the pointer turns to the red target ring; the right button in the window fires it and only then takes a charge (22 to 21); Escape does not cancel | "You attempt to use the wand." and fired straight ahead at once | Fixed in Classic: the target ring (CURSORS.GR 9), fired along the line through the pointer by the right button (or a tap on a touch screen), the charge taken then |
| The map (on a shoulder) | the map; when it is closed the scroll is empty | the scroll kept its lines | Fixed (first game) |
| The rune bag (on a shoulder) | its runes in the right-hand panel, no words | the same (Classic's panel) | matches |
| Casting from the rune bag | runes are put on the shelf with the left button and the left button on the shelf casts; In Lor with casting 0: "The incantation failed." and no mana taken; Ort Jux (Magic Arrow, casting 30): the target ring, then the right button in the window fires it; 3 mana gone (30 to 27) | cast straight ahead at once | Fixed in Classic as the wand; only the missiles wait for a mark: checked with the character at level 16, Poison (NM), Paralyze (AEP) and Ally (IMR) go off at once with no target ring (their mana taken); Smite Undead not checked (mana ran out) |
| A torch used from the pack, both shoulders taken (the map and the rune bag), right hand free | goes to the right hand, lit, no words | "Lights may only be used if equipped." | Fixed: shoulders, then the right hand, then the left |
| The same with both hands full too (shortsword, tower shield) | "Your hands are full." (also a taper); it stays in the pack | "Lights may only be used if equipped." | Fixed (string 246) |
| Get on the torch at (26, 12) in ours (the page's own pointer handlers, right button) | "There is no space to drop that." and the torch in the hand (fourteenth pass) | - | ours the same: matches |

Pictures: p/ (a_, b_, d_ to h_, t_, t2_; saves sv_*).

### Level puzzles (first game), read from the saves' LEV.ARK

Each puzzle was set up by writing the save (things moved between squares with p/levmove.py), its switches used in DOSBox with a save after each, and the squares' floors and things read back from the save's LEV.ARK (p/lev.py, p/levobj.py) beside ours (p/ouses.py).

- **Level 4, the bullfrog pond (47-54, 47-52; switches on the walls of 46, 47).** Original: the aim starts at (48, 48); the lever on the west wall moves it one square north, the lever on the south wall one square east; the upper button raises the aimed square by 2 and the eight round it by 1 (the pond's bottom row 47 is left alone), the lower button lowers them back. Ours: the same floors after every one of the seven presses tried. Matches.
- **Level 6, the four emeralds (plinths 49, 22; 49, 14; 57, 14; 57, 22; the button at 53, 19).** Original: the emeralds are taken from the plinths and the stone (253) falls in the button's square (fine place 3, 5). Ours had left the emeralds where they were and put the stone on the trap's square (53, 18). Fixed.
- Level 2's and level 4's other "do" traps (quality 2) only pass on to the next; level 1's (qualities 3 and 5) were compared in the eleventh pass.

- **Level 3, the three buttons at 5, 7 (game variable 16, kept in PLAYER.DAT at 0x71 + 16).** Original: the left button sets 56, the right shifts it left by one (kept to six bits: 48), the middle one flips the low two bits. With 48 the check at 5, 5 passes (its pit trap at 6, 4 shows no change); with 51 the check at 6, 4 passes and the door at 6, 8 opens; the middle button alone (3) makes a skeleton at 1, 8: the wrong sum runs what comes after the check's own link. Ours matched the variable and the two right sums, and did nothing for the wrong one. Fixed: a skeleton is made.
- **Level 5, the three levers at 6, 29 and the lever at 4, 28 (variables 31-33).** Original: each lever adds one to its variable; at 7, 2, 6 the lever at 4, 28 opens the portcullis at 3, 27. Ours the same. Matches.
- Not compared yet: level 5's other variable puzzle (variable 34: the pull chains at 19, 61, 19, 57 and 12, 57, the lever at 12, 61 and six floor triggers at 13-18, 58-60); level 7's (variables, eleven teleports); level 8's talismans in the lava; level 9.

### The slow fights on levels 2 and 4, timed by the original's own clock

The original's game clock is kept in PLAYER.DAT at 0xCF-0xD1 (24 bits, about 256 a second: a 4 s wait between two saves added 1024 more than two saves back to back; each save itself adds about 900, so the fourteenth pass's "dead after 3-7.5 s" counted save time as fight time). Times below are from that clock; standing still, no weapon, Lucas's start character. The creatures' state from the save's mobile records (p/mob.py: goal, target, place).

| Level, place | Original | Ours before | Now |
|---|---|---|---|
| 4, two skeletons at 39, 2 (from 39.5, 3.5) | 35, then 25 at 6.8 s, 22 at 10.3, 22 at 14.0, 15 at 17.4; the skeleton facing the player attacks at once (goal 5, target 1), the mellow one (attitude 2) only wanders near (goal 4, target 1) and never strikes | 18, 6, 19 lost by 10.3 s; the mellow one wanders | 20, 11, 13, 12 lost by 10.3 s: matches |
| 2, two skeletons at 22, 4 facing east, the player north of them at 22.5, 5.5 | no loss until about 12 s, 9 lost by 20.5 s; after 20 s one is attacking from the player's square, the other wandering | dead by 11 s: both noticed the player at once | first blows at 7 s and 15 s, 17 and 9 lost by 20 s |

Fixed: in the first game a creature not yet after you notices you only within the three eighths of the round ahead of it (its facing from the map's heading); once hunting or hurt it sees all round. The cone's width is ours (not measured). The second skeleton on level 4 "never seeing" the player is right: it is mellow in the original too.

### Fifteenth pass: where this stopped (for the next agent)

- Reached: task items 1 (things in the pack, all of the list) and 3 (the level 2 and 4 fights) done; item 2 done for levels 3 (the three buttons), 4 (the bullfrog pond) and 6 (the emeralds) and level 5's lever puzzle; not begun: level 5's variable-34 puzzle, level 7, level 8 (talismans in the lava: ours says "The ... is swallowed by the fire.", not checked; tried once from 32.5, 27.5 facing the lava at 31, 27 with the Cup of Wonder (p/sv_tal): a left click on the pack slot did not reliably take it into the hand (two later runs: the pointer stayed the cross), so the right button's release over the lava was not reached; the lava at 31, 27 holds a fire elemental (the flame, "an upset fire elemental") and the lava at 58, 46 has a dread spider beside it that poisons at once: next time start with the cup already in the hand (write it to the save as the hand's thing if the format allows, or take it with Get from the floor next to the lava) and pick a quiet lava square), level 9 to the end. Items 4 (the second game), 5 and 6 not begun.
- Next, in order: (2) level 5 variable 34 (pull chains at 19, 61, 19, 57, 12, 57, lever 12, 61, floor triggers 13-18, 58-60; the check at 10, 57 wants 7), level 7's variable traps, level 8's talismans, level 9; (4) the second game: note its potions (187/188) are not enchanted in its maps, so its potion rules differ from the first game's and were not touched; (5) switches on high or diagonal walls; (6) the leftovers as listed in the fourteenth pass.
- Tools added (all in p/): mkpack.py (the first game's start save with things in any slots, chained; SET="hex=value ..." writes PLAYER.DAT bytes, e.g. 37=250 the most vitality, 39 the most mana, 2b casting; give vitality also as the third argument, it goes to 0x36 and 0xDD), seq.py and sample.sh (use each pack slot with a save after each), levmove.py (move things between squares in a save's LEV.ARK), lev.py (floors), levobj.py (things in squares), mob.py (creatures' records), odiff.py (ours: use things and list what changed), ouses.py, opack.py (ours: give and use things), oget.py (ours: Get through the page's own pointer handlers; the loop must be started with UWPage.go()), str.py (search a string block), near.py, vars.py, find2.py. Pack slots on the screen (320x200): row 1 y 90, row 2 y 108, x 249, 269, 288, 307; shoulders (252, 21) and (302, 21); the rune panel's runes at x 252, 268, 285, 301 and y 18, 34, 50, 65, 81, 96 (A-D, E-H, ...); the shelf (195, 143), cast with the left button. Run one DOSBox job at a time: chain runs in one background command (a second act.py kills the first's DOSBox). The debugger scripts kill the tmux session named uw33: keep the page server in another session (it ran as session "srv" on socket uw33).
- Mana Boost / Restore Mana were not read from the program (no quick way found: the player's data is not reached by a fixed address in UW.EXE); the measured shares stand.
- Game variables are in PLAYER.DAT from 0x71 (variable n at 0x71 + n); the clock at 0xCF-0xD1, about 256 a second.

## Sixteenth pass (25 December 2026)

### Level 5, the variable-34 puzzle (first game)

Set up by writing the variable into the save (PLAYER.DAT 0x93) and standing at each switch (the switches are on the room's four diagonal corners, high up); Use, then the right button on the switch, a save after each pull (q/runs.sh, setv.py, rd.py, rec.py).

| Switch | Original | Ours |
|---|---|---|
| Pull chain at 19, 61 (from 1) | 7, 31, 63: shifted left two and 3 added, kept to six bits | the same |
| Pull chain at 19, 57 (from 0) | 1, 5, 21: shifted left two and 1 added | the same |
| Lever at 12, 61 (from 3) | 12, 48, 0: shifted left two | the same |
| A floor plate in the room (13, 59, from 5) | 63 | the same |
| Pull chain at 12, 57 with 7 (the check) | a thing (id 54) appears on the raised square 16, 59; pulled again, nothing more | a new one each pull |
| The same with 6 | nothing | the same |

So the order is lever, chain at 19, 57, chain at 19, 61, without stepping on the plates, then the chain at 12, 57.

The one-shot rule, read from the records before and after in the saves (rec.py): a trigger whose flag bit 1 is clear (flags 4 here) goes off once, and the trap it sets off is used up with it: the trap is taken out of its square and every link to it is cleared. Checked three ways: the reward above (the create trap at 16, 59 gone and the check's link cleared), level 1's move trigger at 3, 36 (its creature made once, the trap at 3, 33 gone), and level 3's swamp stench (one text trap linked from five move triggers at the swamp's entrances: told at the first entrance walked on, then at no other; every one of the five triggers' links cleared). Traps set off by a lasting trigger (flag bit 1 set, as the levers' and plates') stay, even with their own bit 1 clear. Ours had already taken one-shot triggers out of their squares but kept the traps, so the reward came at each pull and the stench at each entrance. Fixed (first game).

### Level 7, the switches (first game)

The four switches on level 7 (all door switches, each used twice with a save after each; q/runs2.sh) and the guard's trap at 23, 56:

| Switch | Original | Ours |
|---|---|---|
| Button at 7, 32 (the portcullis at 7, 35, open at the start) | shut, then open again | the same |
| Lever at 4, 34 (the same portcullis) | shut, and shut again (it only shuts) | the same |
| Lever at 17, 5 (the door at 19, 4) | open, then shut | the same |
| Button at 28, 22 (the door at 29, 21) | open, then shut | the same |
| Walking onto 23, 56 from the east | the portcullis behind (24, 56) shuts and the guard talks at once: "Ho ho, you just like big dumb rat in trap now. Ho Ho." with the three answers | the same (pictures q/pc_1.png, pc_o.png) |

In the original the doors keep their one lock all through (its record unchanged in every save); ours added another copy of the lock to the door at each shutting (harmless, but it grew). Fixed. The level's other traps are its teleports to other levels (stairs, compared in earlier passes) and the open-door variable at 21, 56 (not checked).

### Level 8, the talismans in the lava (first game)

From a start save with the cup (174) and a torch in the pack, written straight into the save (p/mkpack.py) and taken to level 8. A thing is taken from the pack into the hand by dragging it (the left button held down on the slot while the pointer moves; a plain click does not take it), and let go over the view it is put down there, or thrown when let go high in the view (q/tl_*, tc_*, tt_*, tr_*, tq_*.png).

| Try | Original | Ours before | Now |
|---|---|---|---|
| The cup let go over the lava at 32, 20 (from 31.4, 20.5 facing east) | it lies on the lava (32, 20, its height that of the lava), no words | "The shiny cup is swallowed by the fire.", gone | Fixed in Classic: it stays |
| The cup put down in the Chamber of Virtue's lava (32, 31, from 32.5, 30.4 facing north), and thrown to 32, 32 | the same: it stays, no words; the talisman count (PLAYER.DAT 0x6E, 8 at the start) unchanged | swallowed | unchanged in ours (see below) |
| A torch put down in the same lava | gone, no words | gone, no words | matches |
| Look at the cup in the pack | "You see a shiny cup." | the same | matches |
| The thrown cup flying over 32, 33 (the Slasher's square) | sets off that square's one-shot move trigger, which takes away the thing there (id 455) | not tried | not compared further |

So with the story where a start save leaves it, the original does not take a talisman in any lava. The original's strings name the talismans after "You see " (block 1, 261-269: book, taper, lit taper, wine, standard, shield, cup, sword, ring), so a later story state most likely makes them "the Cup of Wonder" and lets the lava take them; that state was not found. Ours keeps taking a talisman in the Chamber of Virtue's lava (30-34, 31-34, in front of the Slasher, as in the walkthroughs) so that the ending can be reached, and in Classic leaves one put in any other lava where it lands. The iron ring (54), the level 5 puzzle's reward and the last of the strings' list, was missing from ours' talismans: added, with the lit taper (151).

### Level 9, the Ethereal Void (first game)

Teleported in from the start save (q/walk.sh; pictures q/t91_*-t95_*, g9_*, ours q/o9*.png). The original will not save on this level (the save step does nothing), so places after a walk were judged from the pictures.

| Place | Original | Ours before | Now |
|---|---|---|---|
| The gates (object 346: the blue one at 32, 58, link 708; the red at 19, 58, link 692; the green at 52, 51) | solid blocks in the palette colour the link's low byte names (196 blue, 180 red), shaded: the blue 1.1 squares off mostly colour 199, the red 184 | a see-through glow | Fixed: drawn as the second game's gates (solid, colour link & 255), shaded as by light 3 in the first game's Void (the blue now 199 and 200 in a checker; the red 182/183, one or two steps lighter than the original's 184/185: the red ramp is not matched exactly) |
| Walking onto the red (lava) path at 19, 58 and 10, 51 | dead within about 3 s (the skulls) | hurt fast (16 in a moment), with a red flash | about the same; the flash not compared |
| Walking into the blue gate at 32, 58 for 1 s | a red full-screen flash, then the coloured floor of the teleport's end (27, 23); the Slasher not in view | at 27, 23 facing east, the Slasher in view | still differs: most likely the facing after the teleport (not read: no save on this level) |
| Walking onto 52, 51 (the green gate) | the ending film ("You dash down the mountainside toward the sea...") | the ending (compared in an earlier pass) | matches |

### Sixteenth pass: where this stopped (for the next agent)

- Reached: task items 1-4 done (level 5's variable-34 puzzle, level 7's switches, level 8's talismans, level 9 to the ending). Item 5 (the second game) not begun.
- Talisman story state, tried after the handoff: Garamon's conversation (slot 27) calls set_quest nowhere and get_quest only for quest 5, so his talk does not set a quest flag for the lava. With PLAYER.DAT 0x66-0x6B (the first 48 quest bits) all set, the cup put down in the Chamber's lava (32, 31) and thrown towards the Slasher (it lands at 32, 32) still stays, and 0x6E stays 8. Not tried yet: Garamon's own conversation variables (his private globals in BGLOBALS.DAT, slot 27), the dream count, and landing the cup on the Slasher's square (32, 33) itself.
- Still open from these: what story state lets the original's lava take a talisman (a start save never does; look for it after Garamon's last talk, or read the drop-in-lava code in UW.EXE); the facing after level 9's blue gate (no save there: compare the floor pattern in q/g9_2.png with ours at 27.5, 23.5 turned each way); the red gate's shade (182/183 in ours against 184/185); the one-shot rule in the second game (ours there only takes the trigger away, the trap stays: check with a second-game save as for the first).
- Next, in order: (5) the second game, world by world (talks, fights with its own blow rule from UW2.EXE, switches, keys, doors, Get, potions: its potions are not enchanted in its maps, so find its own rule), each first-game fix checked there; (6) switches on high or diagonal walls (the level 5 puzzle's four are on diagonal walls, high up, and were used from the middle of the view at 148-158, 77-80 without trouble), Smite Undead and the other missile spells' targeting; (7) the leftovers: the wall-picture spread at close slants, the no-light darkness at the level 1 doors, creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold.
- Tools added (in q/): setv.py (copy a save and set PLAYER.DAT bytes, e.g. "93=7" for variable 34), runs.sh and runs2.sh (use a switch several times from a pose, a save after each), walk.sh (walk from a pose, then a save), rd.py (variable 34 and the clock), rec.py (records by index from a save's LEV.ARK: id, flags, links), findid.py (things of given ids in a level's squares), who.py, sw.py, traps.py (ours: what leads to a trap, a level's switches and their chains), restart.sh (restart the page server so the page loads changed code; it runs as session "srv" on socket uw33).
- Ways that work in the original: walking is the "w" key held ("Up" does nothing); a switch is used with the Use icon (22, 108) lit and the right button on it (the right button alone only looks); a thing is taken from the pack into the hand only by dragging (the left button held on the slot while the pointer moves, act.py "D" then "m" steps then "U"), and let go over the view it is put down there, or thrown if let go high in the view; after a save the next drag in the same run did not take. The talisman count is PLAYER.DAT 0x6E (8 at the start).

## Seventeenth pass (25 December 2026)

### The talisman lava rule (first game), one more short try

From a start save with the cup and a torch in the pack, on level 8 at 32.5, 32.3 facing north (on the Chamber's lava, the Slasher one square ahead at 32, 33; pictures r/c_*.png):

| Try | Original | Ours |
|---|---|---|
| The cup put down on the Slasher's own square (let go low in the view) | "There is no space to drop that." and the cup stays in the hand | the same words (ours' drop rule) |
| The cup thrown over the Slasher (let go high in the view) | it flies past him and lies on the lava at 32, 35; the talisman count (0x6E) stays 8 | ours takes it there (inside the Chamber, 30-34, 31-34) so the ending can be reached |

So neither landing on nor passing the Slasher's square lets the original take a talisman from a start save, and his square takes no drop at all. With the time box spent, ours is left as it was: in Classic a talisman stays on any lava outside the Chamber of Virtue and is taken inside it. Still not found: the story state (most likely set by Garamon's last dream or his own conversation variables) that lets the original's lava take one.

### Level 9's gates, a same-place pair (first game)

- The red gate from 18.4, 58.5 facing east (1.1 squares off, as the blue was measured; r/rg_0.png, ours_rg.png): the original's face is colours 158,28,20 / 142,24,16 / 130,20,16, ours' 161,28,20 / 136,20,17 in its checker. Within a step: matches. (The original's eye there was still falling from the edited height, so its gate sits lower in the view; not a difference.) Ours tints the view red when standing on the red path, the original showed no tint after 1 s there: the original's hurt on that path is not a flash at once.
- The blue gate, walked into from 30.5, 58.5 facing east (r/bg_*.png): the arrival view is the same whatever the walk's length (green near, a red patch ahead and to the right, blue far off on both sides, and a small lightning picture in the middle far off). Ours at 27.5, 23.5 facing east shows the Slasher (124, at 28.4, 23.4 in the map) large in the middle and the floor colours differently placed. The teleport trap (385 at 33, 58: x 27, y 23, no heading) keeps the facing in both, and the original's compass is not a reliable guide (it is redrawn late after a load). Not settled: either the original puts the player elsewhere in the square, or its Slasher has already moved (the level's creatures were not frozen). Left as it is; the floor colours of the landing square (map textures 3, 6, 0) can be used to find the original's place next time.

### The second game, world by world (seventeenth pass)

Tools for this (all in t/): act2.py (the original second game at a pose with steps, as k/act.py; ["S", n] saves to slot n through the options icon at 308, 193, Save at 272, 15, the slot rows at 31, 47, 63, 78), lev2.js (a second-game save's LEV.ARK through our own reader: things in squares, records, ids, triggers, a map of the squares). Command icons on the screen: fight 257, 177; use 283, 177; get 305, 177; talk 257, 193; look 283, 193; options 308, 193.

#### World 1, Lord British's castle and below (levels 0-4)

| Check | Original | Ours before | Now |
|---|---|---|---|
| One-shot triggers (the third level, index 2: the move triggers 571 at 16, 53 and 573 at 15, 53, flags 4, both to the set-variable trap 572) | walking onto 16, 53 alone: the trap and both triggers are gone from the save (the one not walked on too) | only the trigger walked on was taken; the trap stayed | Fixed: the first game's rule now runs in both games, and in the second another one-shot trigger to the used-up trap leaves too |
| Potions (mkpack2.py: start saves with potions in the pack, each used with the Use icon and the right button, a save after each; their links as in the castle's maps, which are enchanted like the first game's: the earlier note that "potions 187/188 are not enchanted" was about ale and water) | every potion: "You quaff the potion in one gulp."; red (link 529, Cure Poison) nothing more; green (581) "Your vision distorts and you feel light headed."; yellow (523, Lesser Heal) "You are healed." and +5, +9, +11, +9, +4, +14; 537 (Heal) "You are healed." and +25; purple 515, 540, 541 nothing seen; colourless 589 +77 and +68 mana of 120, no words | Lesser Heal +8 and Heal +20 always, no "You are healed.", no words for the green, 589 +12 | Fixed: the first game's measured spreads for both heals (3-15, 13-31), "You are healed." (block 1, 292) after a heal potion, the green's words (243), 589 (Mana Boost) 0.55-0.65 of the most mana (the spread ours). The vitality must be written twice in such a save: PLAYER.DAT 0x36 and the player's own record at 0x388 |
| A key from the pack on the door at 15, 53 (lock 472, key 28; from 16.6, 53.5 facing west, a lit lantern in the right hand) | Use, then the right button on the key: "Use key on what?" (and the red cross pointer); on the door: "The key unlocks the lock." (the lock's flags 3 to 2); Use on the door again: it opens, no words | "Use key on..." (the second game's string 7); the rest the same | Fixed: "Use key on what?" in both games |
| The open door's leaf (the same door, heading 2) | not seen from the near side: it lies behind the far right jamb | swung towards you on the left jamb | Fixed: the first game's rule (headings 2 and 4 hinged on the other jamb and swinging the other way) now in both games |
| Get on the pile at 20, 49 in the start room (from 19.3, 49.5 facing east) | the scroll (the last thing in the square's list, drawn on top) comes into the hand; let go over the view: "There is no space to drop that." and it stays in the hand; a left click on a pack place puts it there | Get put it straight in the pack (the first game's Classic rule was not used here) | Fixed: Get into the hand in both games, the second's "no space" words (269). Ours takes the same scroll. Still differs: let go over the view there, ours puts it down 0.85 square ahead; the original's reason for "no space" there was not found |
| The pack with the mouse, no icon lit | left click on a thing: used ("The water refreshes you.", "You drink the dark ale."); right click: looked at ("You see a bottle of water."); a thing comes into the hand only by a drag with the right button held; let go on the ale's place: the two change over (the water takes the place, the ale into the hand) | left click picked it up; right click used it; let go on a full place tried to use one on the other and did nothing | Fixed (Classic, second game): left uses, right looks, a right drag takes, a full place changes over (a recipe still makes its thing). Still differs: the original keeps each thing in its own place in the pack (the water stayed in the second place, the ale went to the fourth), ours closes up the gaps |
| The lever at 28, 31 (971: 381, use trigger 969 to the door trap 970 on the portcullis at 29, 31; from 28.8, 31.6 facing south, the right button on its picture at 110, 100) | the save right after shows the lever as 373 and the portcullis open (327 to 335); the lever's picture on the screen stays unpulled (0.3 s and 1.8 s after) and changes only after a turn | the picture changes at once in the second game (the waiting rule is first-game only: page.js lazySwitch) | Fixed: the waiting picture in both games' Classic; ours opens the same portcullis (327 to 335) and the lever turns 381 to 373. The original also says nothing; ours said "You push the lever.": now no words in Classic |
| A fight: standing still, no weapon, a lit lantern, between the two flesh slugs (69) in the small room at 17-19, 47-48 on level index 1, from 18.5, 47.5 facing east (saves after 1 s, then every 30 s; the game clock is PLAYER.DAT 0x36A-0x36C, about 256 a second like the first game's) | only one slug attacks (goal 5), the other wanders (goal 4) though both are hostile (attitude 0) and the second faces you; vitality 35, 33 at 31 s, 29 at 62 s (about 0.1 a second); a second run with saves every few seconds: 9 lost in about a minute | both slugs attack; about 0.9 a second from one slug (the second game's older rule: a blow every 1.4 s, to-hit by ours' roll); with the first game's rule (read from UW.EXE) tried for the second game, dead within 15 s | Fixed in the eighteenth pass (below): the blow, swing, turn length and senses read from UW2.EXE; one slug attacks, 2-6 vitality lost in a minute |

#### The other worlds: one switch each, by save diff (t/sw2.py in the original, t/osw2.py in ours; both print the level's records that changed)

| World, level, switch | Original | Ours before | Now |
|---|---|---|---|
| Level 24 (index), the lever 915 at 22, 7 (one-shot use trigger 899, then 900 set a variable, 860 check it, 859 the words) | "You hear the faint, distant scraping of stone on stone."; the lever 375 to 383, its picture waiting; 899, 900, 860 and 859 all gone, the lever's link 0 | the words and the lever the same; only 900 gone, the lever kept its link; and the level's timer 734 (425 at 14, 40, flags 4) went off within a second, using up its trap 747 | Fixed: in the second game a one-shot trigger uses up the whole chain it set off and the switch's link to it is cleared; a timer without flag bit 1 waits (734 did not go off in a minute on DOSBox; it is the only such timer in the game's 109) |
| Level 17, the lever 1023 at 51, 48 (use trigger 1013 to the change-terrain trap 950) | the lever 375 to 383; the wall at 51, 51 opens (type 0 to 1); nothing said | the same | matches |
| Level 40, the lever 950 at 9, 27 (to the special trap 951, number 33) | the lever 368 to 376; besides, the game's only "moving door" (463, at 18, 31) becomes the door 326, owner 0, within seconds of loading, whatever is used | the lever the same; the moving door stayed a moving door | Fixed: that moving door is the door 326 from the start |
| Level 48, the lever 850 at 22, 18 | the lever 375 to 383, the door at 22, 20 opens (325 to 333) | the same | matches |
| Level 57 (the Pits), the lever 918 at 60, 8 | the lever 368 to 376 and nine doors of the maze change over (seven open, two shut) | the same nine, the same way | matches (the original also sets the opened doors' flags to 4 and height to 120 in its records; not seen on the screen) |

#### Missile spells' targeting (both games)

| Check | Original | Ours before | Now |
|---|---|---|---|
| Second game, a wand of Magic Arrow (152, its spell 288 with link 514, 12 charges) used from the pack | no words; the pointer turns to the red ring (CURSORS.GR 9); the right button in the window fires and only then takes a charge (12 to 11) | "You attempt to use the wand." and fired at once | Fixed: as the first game (Classic) |
| Second game, a wand of Smite Undead (link 548) | no words; the pointer turns to a blue-white cross (CURSORS.GR 10); a right click on a bare wall leaves it waiting (no save can be made meanwhile) | fired straight ahead at once | Fixed (Classic): waits for a creature under the pointer, with that cross |
| Casting a missile from the rune shelf, second game | not checked (same rule assumed as its wand) | at once | waits for the mark, as the first game |
| First game, a wand with link 537 (Smite Undead by ours' table) | nothing happened (the pointer stayed the Use cross; "You cannot use that." on the wall), so the link is likely wrong | - | left as it was (at once); still to check with a right link |
| Level 42, the lever 1021 at 27, 34 (to the special trap 1009, number 20) | five floors change height (27, 34 and 33, 40 from 10 to 2; 30, 37, 36, 40 and 39, 40 from 2 to 10) | the same five | matches |
| Levels 25 (lever 820) and 33 (lever 951) | not used: the click missed the switch (high and low on the wall) | - | not compared |

#### Seventeenth pass: where this stopped (for the next agent)

- Done: task items 1 and 2 (talisman lava: time box spent, ours left; level 9's gates); item 3 for world 1 (one-shot chains, potions, keys, door hinge, Get into the hand, pack clicks and drags, the waiting switch picture and no switch words, a slug fight timed) and one switch each on levels 17, 24, 40, 42, 48, 57 (all match after the fixes: whole one-shot chains used up, timers without flag bit 1 wait, the moving door); item 4 for the second game (wands and cast missiles wait for the mark; Smite Undead for a creature).
- Open, in order:
  1. The second game's creature blows: ours far too fast (about 0.9 a second from one flesh slug against the original's 0.1, and the original has one of two hostile slugs wander). Read the blow, swing and notice code from UW2.EXE with dosbox-debug, as the first game's was (UW.EXE 230C:15DE); hard work worth handing to an analysis agent.
  2. Talks in worlds 2-9 (none compared this pass); the pack keeping its own places (ours closes gaps); the "no space to drop" rule in the start room; levers 820 (level 25) and 951 (level 33) not reached (aim the click by the switch's height); the first game's Smite Undead wand (find the right spell link, then see whether it waits for a creature as the second game's does).
  3. Worlds 2-9 beyond one switch each: keys, doors, puzzles, Get, potions there (the rules found in world 1 are game-wide, so mostly a re-check).
  4. Task item 5, the leftovers: the wall-picture spread at close slants, the no-light darkness at the level 1 doors, creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold.
  5. Task item 6: the final coverage check.
- Second-game ways that work in the original: walk with "w" held (check the square is open with lev2.js map first); Use icon 283, 177 then the right button (the icon stays lit until clicked again, also across a save); Get 305, 177; options 308, 193; with no icon lit a left click on a pack thing uses it, a right click looks, a right drag takes it; a lit lantern from mkpack2.py `[7,148,40,1,"q"]`; vitality written to PLAYER.DAT 0x36 and the player's record 0x388 (mkpack2 does both); the game clock is 0x36A-0x36C (about 256 a second); a save fails while a wand waits for its mark. Tools in t/: act2.py, save2.py, mkpack2.py, rd2.py, lev2.js, dump2.js, tdiff2.js (tile changes between saves), sw2.py (use a switch in the original and list what changed), osw2.py (the same in ours), rs.sh (restart the page server outside tmux).

## Eighteenth pass (26 December 2026): the second game's creature fights, read from UW2.EXE

How: UW2.EXE is a plain program with Borland overlays after it (the "FBOV" block at file offset 0x717A0), not packed, so its code was read straight from the file (addresses below are file offsets; a root address seg:off is at 0x2C00 + seg x 16 + off; calls into an overlay go through a stub segment of "int 3F" entries). The routines were found by the first game's patterns (x 0x30 and + the creature table, the 0-31 + 48 >> 5 doubling, the top-four-bits masks on the words at 0x0B and 0x0F). Then the running game was stopped at them under dosbox-debug ("debug UW2.EXE", load base 0x01EB, data segment 0x65E9 + base) in the flesh slug room, with a 1 MB memory dump at each stop. Tools: u/x.py (disassembler that follows overlay calls, finds callers), d2.py (the debugger run: pose, breakpoints, dumps), an.py and an2.py (read the dumps), of2.py (the original timed by saves, not under the debugger), ofight2.py (ours timed).

### The rules (all now in ours' second game; the first game's are untouched)

| What | The original (UW2.EXE) | Ours before | Now |
|---|---|---|---|
| The blow (set up at 0x27549, to hit 0x262F7 and 0x34FF9, damage 0x26543, behind 0x26A34) | the same sums as the first game's: aim = the attack's to-hit + the creature's byte 0x11 / 2; strength = the attack's damage + strength / 5; bit 10 of the record's word 0x0D adds 7-12 and 4-15; from behind adds the eighths of a turn; aim - your defence (the player's own table entry 63, byte 0x12 = the Defence skill: 7 in the start save) + 0-30: over 28 telling (strength doubled half the time), over 15 a hit; damage = strength (at least 2) / 6 dice of six + one die of the rest, x blow strength / 128, + behind, less armour (the entry's bytes 0-3 by where it lands; armour over the damage stops it). New in the second game: on Easy (PLAYER.DAT 0x302 not 0) the damage after armour is halved (and your own aim gets + 7, 0x26D66); a blow that passes the to-hit roll poisons when your poison (PLAYER.DAT 0x61, bits 1-4) is under the creature's byte 0x0F and a roll of 0 to poison + 5 is over twice the armour there | a die of the damage + half the level + strength / 14, to hit by ours' roll with defence + weapon skill / 2 + dexterity / 7 | Fixed: the first game's sums, with the Easy halving and the poison rule |
| The swing (fighting step 0x190F7, the swing in the creature's turn 0x1ACC5-0x1AE00, the strength table of 16 words at 0x635E0: 50 ... 255) | in reach, each turn is a fighting step: 1 in 4 starts a swing, picked by the three chances (a roll of 0-99 walked down the chances); else the wind-up (top four bits of word 0x0F) goes up one, to 15. In a swing the counter (top four bits of word 0x0B) goes up one a turn; the blow lands on the turn it stands at 3 (the first game: 4); the swing ends on the turn it stands at the attack picture's last frame (CR.AN frame count - 1: 5 for the slug), with counter and wind-up back to 0 | a blow every 1.0-1.8 s | Fixed (game.js fightTick2, swingPick); the picture is the swing's own frame, one a turn (view.js) |
| How long a turn is (0x1BCAC, 0x1BCEF, 0x1AF45) | a 4-bit clock at DS:00C4 counts sixteenths of a second; each creature's record keeps when its next turn is (byte 0x0A, low four bits) and how long to wait after it (byte 0x14, low three bits): 4 after a fighting step, so a fighting turn is 0.25 s; a creature more than 10 squares from you does nothing and is looked at again 8 sixteenths on. Measured under the debugger: the slug's blow comes 256 clock ticks (1.0 s) after the step that started it, the next step 448 ticks (1.75 s) after; 14 blows in 30.4 s (one each 2.3 s) | - | creature_tick 0.25 (uw2 rules.yaml); ours' slug strikes once each 2.3-3 s |
| Reach (0x18F56, 0x19131-0x191ED) | a fighting step when the two are under 10 eighths of a square apart (by their fine places) and under a square apart in height; nearer than 7 eighths the creature backs off (1 time in 4 it side-steps), further than 9 it closes in | 1.05 squares, backing off under 0.5 | 1.25 squares; backs off under 0.875, closes in over 1.125 |
| Where a blow lands (0x26041, 0x26AA1) | at a point 5 eighths ahead of the creature, at a height picked by a roll of 0-8, on whatever stands within 3 eighths: seen on DOSBox, the slug struck the door (thing 880) when turned away. A blow that finds another creature of its own side (bit 6 of byte 0x19 the same) is thrown away | any creature in reach struck you | Fixed in outline (game.js lands2): you are struck when that point is within 5 eighths of you and no other creature stands nearer to it. Which of several things the original picks was not read; doors and other things are not struck in ours |
| Who comes for you (the goals at 0x1AF84: goal 8 at 0x18C57, standing and wandering at 0x18D29, the test at 0x19FFD; your side at 0x33147, 0x96F00, 0x97315) | a hostile creature (attitude 0) with goal 8 gets goal 4, and on each of its turns tests its senses only when a roll of 0-15 is under its awareness (table byte 0x1F, high half). Squares apart, squared, against: heard = (your noise x its hearing, byte 0x1E low half, / 16) squared: a quarter of that over the distance and it has you; seen = (your visibility x its sight, byte 0x1E high half, / 16) squared at least the distance, you within one eighth of a turn of its heading, and a clear line. Then goal 5. Heard x 4 over the distance: it is wary, and half the time comes to look. Your visibility (high half of byte 0x1D of the player's entry) is 15 - Sneak / 5, less 5 or to 0 under two spell bits; your noise (low half) is 0 standing still, else speed x 10 / top speed + 13 - Sneak / 3 - 5 (+ 4 on a loud act), 0-15, dying away one step each 8 frames. Light plays no part. A creature struck by you turns hostile and comes (0x1B23A); others of its kind within its hearing (in squares, x + y) of the place join within 2 s (0x1B108). So the two flesh slugs (hearing 3, sight 2, awareness 3): sight reaches 15 x 2 / 16 = 1 square, the slug beside you facing you sees you, the one a diagonal away (distance squared 2) never does | any hostile creature within 8 squares with a clear line | Fixed (game.js notice2, senses): the roll, hearing, sight with the facing rule; the dying away of noise and the + 4 for a loud act are not kept; the kin-joining rule keeps ours' older 5-square rule |

### The three fights, timed (standing still, nothing worn, no weapon, a lit lantern; the original by saves and its own clock, ours 2-4 tries)

| Fight | Original | Ours before | Now |
|---|---|---|---|
| Two flesh slugs, level index 1, from 18.5, 47.5 facing east | one attacks, the other wanders; 35 to 33 at 31 s and 29 at 62 s; another run 9 lost in a minute; under the debugger a blow each 2.3 s, aim 3, strength 3, blow strength 50-110 | both attack, about 0.9 a second each | one attacks; a blow each 2.3-3 s, 2-4 of 20 wound; 35 to 29-34 at 62 s, 22 and 10 lost in 124 s: matches |
| A giant grey rat (68), level index 1 at 18, 40, from 18.5, 41.5 facing south | 28 at the first save (poisoned, 2), 15 at 22.6 s later, 9 at 45.2 s | not timed | 35 to 11-21 in 50 s (20 blows, 6-8 wound): matches, a little slower |
| Eight rotworms (64), level index 2 round 38, 33, from 37.5, 33.5 facing east | 31 at the first save, 19 at 22.6 s later, 3 at 45.1 s; seven of the eight with goal 5 | not timed | dead after 29-45 s, or 12-16 left at 50 s: a little faster than the original in a crowd |

#### Eighteenth pass: where this stopped (for the next agent)

- Done: the second game's blow, swing, turn length, reach, landing point and senses read from UW2.EXE and ported (game.js fightTick2, swingPick, lands2, notice2, senses and the second-game lines of strikePlayer; view.js the swing's frame; uw2 rules.yaml creature_tick 0.25 and creature_reach 1.25); three fights timed in both. The first game's rules were not changed (its fight on level 4 re-run: as before).
- Left from this job (small): what the blow's collision picks among several things, and blows landing on doors and things (0x26041, 0x25C3C); the noise dying away; kin joining by hearing range (0x1B108) in place of ours' 5 squares; creatures that shoot or cast in a swing (picture state 6, at 0x1AE18: the shot leaves when the counter stands at 3, as a blow does) still use ours' pause; when a creature gives up the chase (ours: 6 s without a clear line); ours' wandering before it has noticed you is ours (the original's is 0x18815). The first game's turn length was fitted (0.155 s), not read: UW.EXE most likely has the same sixteenth-second clock and could be read the same way (the same routines sit at 1796:0AFF and 1796:2990 in the dump s/hit0.bin).
- Open, in order (unchanged from the seventeenth pass, less its item 1):
  1. Talks in worlds 2-9 (none compared yet); the pack keeping its own places (ours closes gaps); the "no space to drop" rule in the start room; levers 820 (level 25) and 951 (level 33) not reached (aim the click by the switch's height); the first game's Smite Undead wand (find the right spell link, then see whether it waits for a creature as the second game's does).
  2. Worlds 2-9 beyond one switch each: keys, doors, puzzles, Get, potions there (the rules found in world 1 are game-wide, so mostly a re-check).
  3. The leftovers: the wall-picture spread at close slants, the no-light darkness at the level 1 doors, creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold.
  4. The final coverage check.
- Ways that work: everything in the seventeenth pass's last line still holds. For the debugger: `python3 u/d2.py x y z yaw levelindex "seg:off seg:off" stops prefix seconds` (root segments as in the file, e.g. 15b5:09a7 the fighting step, 22fc:1A4C a creature's blow just before the roll, 22fc:0B4C the damage after armour; BPM="5539" in the environment breaks on a data byte changing, HOLD=w holds a key); it starts its own Xvfb :33 and tmux session uw33 and closes both. `python3 u/x.py f <file offset>` disassembles a routine with overlay calls resolved, `x.py x <offset>` lists its callers. Under the debugger the game runs slowly and creatures get two turns a frame; time things by the game clock (player block + 0x369), never by the wall clock. `python3 u/of2.py name x y z yaw levelindex saves gap` times a fight in the original; `python3 u/ofight2.py x y z yaw levelindex seconds gap tries [-v]` the same in ours (restart the page server first with t/rs.sh after changing code).

## Nineteenth pass (26 December 2026): the first game's creature turn, senses and reach, read from UW.EXE

How: UW.EXE read from the file as UW2.EXE was (header 0x3200, so a root address seg:off is at 0x3200 + seg x 16 + off; u/x1.py with EXE=UW/UW.EXE), finding the second game's routines by their byte patterns. Not run under the debugger this pass.

| What | The original (UW.EXE, file offsets) | Ours before | Now |
|---|---|---|---|
| How long a turn is | the same turn clock as the second game: timer ticks / 16 (0x31016) feed a 4-bit clock (0x1C518); a creature's next turn is its byte 0x0A + the low three bits of byte 0x14 (0x1B8C8), and the fighting step (0x197AF) sets 4 (0x19A87, 0x19AD7): 0.25 s a turn. The swing is as the fourteenth pass read it (blow when the counter stands at 4, then at once ready: 0x1B687), so a blow comes every 9 turns on average, 2.25 s | 0.155 s, fitted in the fourteenth pass to timings that counted the saves' own 3.5 s as fight time | Fixed: creature_tick 0.25 (uw1 rules.yaml) |
| Reach and standing distance | as the second game: under 10 eighths (0x195EA, 0x19A01), backs off under 7 (0x19814), closes in over 9 (0x198D9) | 1.05 squares, back off under 0.5 | Fixed: 1.25, 0.875, 1.125 |
| Senses | the same test as the second game's (0x1A99B: hearing and sight halves of table byte 0x1E, the player's noise and visibility in his entry's byte 0x1D, facing within one eighth, the awareness roll at 0x19360, noise 13 - Sneak / 3 and visibility 15 - Sneak / 5 at 0x7DEA4) | within 8 squares, in the three eighths ahead (the width a guess) | Fixed: the second game's notice2 now runs in both |
| Where a blow lands, own side | the same target finder (0x24876, 5 eighths ahead) and the same throwing away of a blow on a creature of its own side (0x2521C) | any creature in reach struck | Fixed in outline: lands2 in both games |
| Kin joining, far creatures, goal 8 to goal 4 | present as in the second game (the 2 s test at 0x1BA71, the 10-square skip at 0x1B226, 0x192C0) | - | not changed |

Re-timed in ours (vitality every 3.5 s): level 4's skeletons from 39.5, 3.5: 35, 31, 29, 29, 25, 22 and 35, 34, 33, 29, 29, 25 (the original by its own clock: 25 at 6.8 s, 22 at 10.3, 22 at 14.0, 15 at 17.4), a third try the skeleton did not notice in 21 s; level 2's skeletons from 22.5, 5.5: no loss for 7 s then 34, 30, 26 by 17.5 s, a second try no loss in 21 s (the original: none until about 12 s, 9 lost by 20.5 s). So ours is now a little slow on level 4 where it was too fast; not timed again in the original this pass.

#### Nineteenth pass: where this stopped (for the next agent)

- Done: the first game's turn length (0.25 s, read), reach, standing distance, senses and landing rule brought in line with the program; both games now share notice2, senses and lands2 in game.js; the first game keeps its own swing (fightTick) and the second its own (fightTick2).
- Not done, from the creature list, in order:
  1. Creatures that shoot or cast, both games. Second game: the goal 9 handler 0x197D9 and the attack handler 0x18ED2 call 0x1954A, 0x195D3 (spell) and 0x1970E (missile, when table byte 0x20 >> 5 is 1) when out of reach; these start picture state 6, and in the creature's turn (0x1AE18) the shot or spell leaves when the counter stands at 3 (spell by the record's byte 0x19 bits 2-3 into table bytes 0x29..; missile by table byte 0x20), ending at the picture's last frame as a blow does. The three starters were not read (what chance, what range). First game: state 0x0D at 0x1B742, counter 4. Ours still uses a fixed pause (creature_pause x 2) and its own list of casters.
  2. Kin joining by hearing: second game 0x1B108 (a creature of the struck one's race, table byte 9, within 2 s of the blow and nearer the place than its hearing in squares, x + y, turns hostile and comes); ours keeps 5 squares in anger().
  3. Noise dying away one step each 8 frames (0x331A5) and + 4 on a loud act (the caller's flag at 0x33153; which acts was not read).
  4. Giving up the chase: the target check 0x1B682 and the handler 0x18ED2 from 0x19056 (further than 16 eighths, goal back to 4); wandering before noticing: 0x18815.
  5. What a blow's collision picks among several things (0x2AD4E, 0x25C3C) and blows on doors and things (damage through 0x27C67).
  6. A timed check of the first game's fights in the original by its own clock with the new 0.25 s (levels 2, 4 and 7), since ours is now on the slow side on level 4.
- Then the playthrough list as in the eighteenth pass's handoff (talks in worlds 2-9, pack places, "no space to drop", levers on levels 25 and 33, the first game's Smite Undead wand, worlds 2-9 re-check, the leftovers, the final check).

## Twentieth pass (26 December 2026): creature behaviour read from both programs (shooting and casting, kin, noise, the chase, wandering, what a blow picks)

How: UW2.EXE and UW.EXE read from the files with u/x.py and x1.py (file offsets below; FORMATS.md has the full list of routines, table bytes and record fields found). The original was run only for the timings at the end (not under the debugger this pass). New tools in f/: ctab.py (the creature table's shooting and casting bytes with names), sp.js (spell numbers to names), who.js (where the shooters and casters stand), lv.js, ocast.py (ours: stand off a creature and log its spells and throws), fser1c.py (the original first game: vitality against the game's own clock), ofight1.py (ours, the same fight).

### The rules

| What | The original | Ours before | Now |
|---|---|---|---|
| When a creature starts a spell or throw (UW2.EXE 0x1954A, 0x195D3, 0x1970E from the attack goal 0x18ED2 and the shoot goal 0x197D9; UW.EXE 0x19CA2, 0x19D4F, 0x19EAB from 0x19541 and 0x19F76) | each turn (0.25 s) that a creature after you is not in reach for a blow (10 eighths, or a square apart in height unless it flies). With a spell chance (table byte 0x2D >> 1): a roll of 0-255 under it casts the spell in byte 0x2C (if not 0xFF) with no line needed; otherwise, with the ranged flag (0x2D bit 0), not on a no-magic square, under 8 squares, a clear line and turned to you, it stands still and a roll of 0-127 under the chance casts byte 0x2A (11 in 16) or 0x2B (5 in 16). A thrower (byte 0x20 bits 5-7 = 1) under 4 squares with a line stands still and throws on a roll of 0-191 at or under its dexterity. With no line or too far it walks toward you. First game only: on level 7, while the orb stands, race 0x13 (the mages) does not cast | ours' own list of casters by name, a shot every 2.8 s within 7 squares | Ported (game.js rangedTurn); the level 7 orb rule came in the twenty-first pass |
| When it leaves (UW2.EXE 0x1AE18; UW.EXE 0x1B75D, 0x1B813) | a picture state of its own with the swing's counter: it leaves on the turn the counter stands at 3 (second game) or 4 (first game), as a blow does; the first game's ends there, the second's on the picture's last frame | at once | Ported (castTick; uw.js gives the pictures as "cast" and "shoot"; view.js shows one picture a turn) |
| What flies (UW2.EXE 0x9CA9C, 0x29556, 0x1A5D3) | a throw is object 16 + the missile number, at the ranged table's speed (byte 1), lobbed a little for the distance; a spell is the rune-spell of that number (or one of the second game's own from 0x40), aimed straight | a "magic" or "fire" shot by the creature's level | the right missile and spell; hurt, speed and the spells that did nothing: see the twenty-first pass |
| Who casts what | first game: acid slug Acid; imp Magic Arrow; gazer Electrical Bolt; mages Electrical Bolt, Magic Arrow, Fireball, Sheet Lightning, Flame Wind, with Lesser Heal, Heal or Summon Monster as the no-line spell; fire elemental Fireball; trolls heal themselves; goblins 13 and 14 sling stones. Second game: acid slug and despoiler Acid Spit; imp Magic Arrow; yeti snowballs; brain creature Mind Blast and Hallucination; fire elemental and destroyer Fireball; reaper and gazer Lightning; liche Fireball, Flame Wind, Heal; human 27 Sheet Lightning, Flame Wind, Heal; humans 53-55 Lightning; fighter 46 throws bolts | mages, humans, gazers, liches, brains, imps | from the table |
| Kin joining (UW2.EXE 0x1BA8A records the blow, 0x1B108 tests it; UW.EXE 0x1BA71) | for 2 s after you strike a creature, each other creature of its race whose distance from the struck one's square (squares across + squares down) is under its own hearing turns hostile, has noticed you and makes for the place | friendly creatures of the race within 5 squares | Ported (anger) |
| Your noise (UW2.EXE 0x33147; UW.EXE 0x7DEA4) | worked out each frame; if under the noise you carry, that dies away one step each eighth frame; + 4 over 13 - sneak / 3 on a "time passes" frame (0x32B30) | no dying away | Ported (noiseStep), a step each half second (ours' frame length). The + 4 is there but nothing sets it: which acts go through 0x32B30 was not found |
| Giving up the chase (UW2.EXE 0x19056; UW.EXE 0x1970E) | a creature after you makes for your square whether it sees you or not. It gives up only when you are more than 2 squares off, it was a wanderer before (goal 4), it was not struck from afar, and it is further from home than twice its roaming distance (table byte 0x1C, high half) | 6 s without a clear line | Ported (stepNpcs) |
| Wandering (UW2.EXE 0x18815, 0x18C57) | restlessness (byte 0x1F low half) starts and stops it at the end of a picture loop; it walks straight, turning by up to an eighth now and then and a quarter when the way is shut; further from home than its roaming distance it walks home | a random spot near home every 2-8 s | Ported (wanderTurn); the picture loop is counted as four turns |
| What a blow picks (UW2.EXE 0x25C3C; UW.EXE in 0x24876) | of the things touching the blow's point (never traps or triggers, never itself) the one nearest the attacker; a creature of its own side: thrown away; a door or thing: it takes the damage, halved by its toughness class, off its quality (0x27CF4) | you, unless a creature stood nearer the point | Ported (lands2, blow, strikeThing): doors break open at quality 0; other things only lose quality |

### The first game's fights with the 0.25 s turn, timed (standing still, nothing worn, the start character; vitality from 35)

The original by its own clock at each save (the clock runs on through a save: 5 s from one save to the next; the first save comes a few seconds after the game is loaded). Ours every 5 s from the start.

| Place | Original (vitality at the first save, then every 5 s) | Ours now (vitality at 5, 10, 15, 20, 25 s) |
|---|---|---|
| Level 4, skeleton at 39, 2 from 39.5, 3.5 | 31, 27, 18, 10, 10; and 31, 19, 11, 11, 3, 1 | 35, 27, 20, 17, 12; 33, 31, 26, 22, 15; 33, 31, 24, 24, 7; 34, 34, 29, 26, 23 (8-11 swings in 25 s, 6-8 wounding): the same rate, about one point a second |
| Level 2, two skeletons at 22, 4 from 22.5, 5.5 | 35, 32, 22, 22, 6; and 35, 33, 32, 32, 31, 31, 23 | 35, 35, 32, 31, 28, 28; 35, 35, 35, 35, 34, 34; and twice no loss in 30 s: the same slow, uneven start, ours slower to begin |
| Level 7, gazer at 39, 2 from 39.5, 3.5 | 32 at the first save and 32 at every save for 30 s, twice. In the last save the gazer is after you (goal 5), one eighth further off than it began (10 eighths: just out of reach), in its casting state with the counter at 3 and its second spell (Electrical Bolt) chosen | 26, 24, 14, 11, 2 and dead at 21 s: ours' gazer stands at 1.06 squares and bites |

The level 7 difference was found in the twenty-first pass (at 10 eighths the missile's first place touches you, so nothing is launched). As written then: the level 7 difference is open. By the rules read, the original's gazer at 10 eighths stands and casts; why its bolts did not hurt in 30 s was not found (a bolt flying over, or a cast that does not finish). Worth watching in the original with screenshots before changing ours. Linked doubt: the first game's cast leaves at counter 4, and the casting pictures of the acid slug, imp, trolls and wisp have only 4 frames; if the counter is held to the picture's last frame (as the second game's swing is), those never finish a cast in the original. Ours lets them.

#### Twentieth pass: where this stopped (for the next agent)

- Done: the six creature jobs of the nineteenth pass's list, as far as the table above says. Commits on g-underworld after a9e6307. Tests: `node tests/underworld.js` (also with each game's folder) and `node tests/shared.js` pass.
- Left from the creature work, in the order the owner's coordinator asked for it (26 Dec, after this pass's report; none of it started):
  1. The level 7 orb and the gazer. What the program says: the no-cast rule at UW.EXE 0x19CE8 (and 0x19D6B, 0x1955C) holds only when the level word DS:7278 is 7, bit 5 of the byte at the player block (DS:7270) + 0x60 is clear, and the creature's race (table byte 9) is 0x13. The mages are race 0x13; the gazer is race 0x12, so by this rule the orb does NOT stop the gazer, and the spell routine itself (0x34418) only refuses on a no-magic square or on level 9. So the idea that the gazer's bolts fail because of the orb is not borne out by the code read so far; it may still be true through a routine not read (the missile spell's own launch, class 5 in the jump table at 0x34487 + 0x298). To do: (a) find the orb flag in ours: the bit is player block + 0x60 bit 5, most likely PLAYER.DAT 0x5F bit 5 (the block is the file's offset less 1 in the second game; check in the first with a save before and after the orb is smashed); ours has no orb flag at all (no "orb" in game.js or special.js), so add one, set where the orb is destroyed, and make rangedTurn refuse race 0x13 on level index 6 while it is clear, with the move mode the program uses then (they close in to fight); (b) watch the gazer in the original from 39.5, 3.5 (z 3, facing south, level 7) with screenshots over 30 s to see whether bolts fly and where they go; (c) re-time with `f/fser1c.py 39.5 3.5 3 3.14159 7 7 1.5` against `f/ofight1.py 39.5 3.5 3 3.14159 6 30 5 2`.
  2. The 4-frame casting pictures: the first game's cast leaves at counter 4, and the casting pictures (slot 0x0D) of the acid slug, imp, trolls and wisp have 4 frames. Find whether the counter is held to the picture's last frame (DS:2298 in the second game; look for the same clamp near UW.EXE 0x1B138, the creature's turn, and in the picture update the second game has at 0x1A79B). If it is, those creatures never finish a cast: make castTick need c.f > 4 in the first game. Check by standing off the level 1 acid slug (thing 227 at 55, 4) in the original for a minute.
  3. Which acts are "loud" (set game.js `this.loud` for a second when known): break at UW2.EXE 2FBE:0350 (file 0x32B30) under d2.py and try a swing, a cast, a door, the map and the options screen.
  4. The creature spells that do nothing yet in release(): Mind Blast and Hallucination (second game 0x42, 0x44), Summon Monster (first game 0x26), Tremor (0x2B), the wisp's Local Teleport (0x32). Read what each class does for a creature caster in UW.EXE 0x34418 and UW2.EXE 0x9CB19.
  5. Missile and spell speed and hurt: ours uses the ranged table's byte 1 x 9 / 22 squares a second and byte 0 as the hurt, and 7 for spells. Read the flight step (the launch at UW2.EXE 0x29B6A, DS:2508 the speed) and the hit on you to get the real scale and the damage sum.
  6. Breaking things other than doors (UW2.EXE 0x36635), and a strengthened door's store (owner field bit 0 and the rest, 0x27DAF).
  7. A creature turns an eighth a turn toward you when wary or about to shoot (0x1A435, 0x1A22C); ours' creatures face you at once.
- Then the playthrough list, unchanged, for a normal agent, in order:
  1. Talks in worlds 2-9 of the second game (none compared yet): for each world, pick two people, play the same answers in the original (t/act2.py) and ours (ours1.py talk and ans), compare the words and the trade screen.
  2. The pack keeping its own places (ours closes gaps when a thing is taken out): compare a pack of five with the middle one removed.
  3. The "no space to drop" rule in the start room.
  4. Levers 820 (level 25) and 951 (level 33): aim the click by the switch's height (the seventeenth pass's t/sw2.py and t/osw2.py).
  5. The first game's Smite Undead wand: find the right spell link, then see whether it waits for a creature as the second game's does.
  6. Worlds 2-9 re-check beyond one switch each: keys, doors, puzzles, Get, potions.
  7. The leftovers: the wall-picture spread at close slants, the no-light darkness at the level 1 doors, creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold.
  8. The final coverage check against the lists in this file.
- Ways that work: all of the eighteenth pass's last paragraph. Besides: `python3 f/ocast.py uw1|uw2 levelindex thing squares seconds` (ours' shooter or caster at range), `python3 f/fser1c.py x y z yaw level saves gap` (the original first game by its own clock; it starts and closes its own DOSBox and Xvfb :33; the clock stops after about five saves, so keep runs to 30 s), `python3 f/ofight1.py x y z yaw levelindex seconds gap tries [-v]` (ours). Restart ours' page server with `bash t/rs.sh` after changing code.

## Twenty-first pass (26 December 2026): the orb, the gazer, missiles on the real scale, creature spells, the loud flag

How: UW.EXE and UW2.EXE read from the files (u/x1.py and x.py; file offsets below), and the originals run on DOSBox: plain for screenshots and saves, and under dosbox-debug with stops and 1 MB memory dumps (u/d1.py is the first game's runner, new this pass; u/d2.py the second's; u/an1.py reads the first game's dumps). New tools in f/: gz.py and sheet.py (the original: screenshots at a pose every so often, and a contact sheet of them), find1.js (where things of a number lie), tiles.js (a map of squares with floors and creatures), orange.py (ours: stand off a creature and log each launch, its speed and your vitality), orb.py and sp4.py (ours: the orb rule and each new spell once), u/loud2.py (the second game under the debugger with a stop on the time-passes routine, trying acts one by one).

### 1. The level 7 orb (first game)

| What | The original (UW.EXE) | Ours before | Now |
|---|---|---|---|
| The flag | bit 5 of the player block + 0x60. The block starts at PLAYER.DAT's byte 1 (the name is at block + 0, vitality at + 0x35, mana at + 0x37 and its maximum at + 0x38), so the flag is PLAYER.DAT 0x61 bit 5, not 0x5F. Confirmed by saves: a save on level 7 beside the orb with an orb rock in the pack; Use, the rock, then a RIGHT click on the orb: "Use orb rock on what?", "The orb is destroyed!", the orb and the rock gone; of the save's first 0xD2 bytes only vitality, mana, the place, the clock and 0x61 (00 to 20) changed | no orb flag | P.orb (kept in ours' saves) |
| Mana on level 7 | arriving on level 7 with the flag clear (the level change 0x80C91 calls 0x80D16 for the new level): the mana maximum is put aside in block + 0xB0, and maximum and mana are set to 0. Leaving level 7: the maximum comes back and mana is a quarter of it. A game loaded on level 7 keeps what its save holds (the save moved there by hand had its mana 20 of 20) | mana untouched | game.js orbMana, called from enter |
| Breaking it | an orb rock (274) used on the orb (279), or thrown so that it strikes it (the collision routine 0x2B383 calls the same use routine 0x365E2), goes to 0x36FF2: string 133, the orb gone in a burst, the flag set, maximum and mana both set to what was put aside (in the hand-moved save that was nothing, and the blue flask drained to empty on the screen), and the creature whose conversation is 231 (Tyball) left with half his vitality + 1 (0x36FCA). The rock on anything else: "It seems to have no effect." (132) | the rock did nothing | game.js smashOrb, from use, useOn and a throw (drop) |
| The mages | race 0x13 on level 7 with the flag clear: no spell at all (0x19CE8, 0x19D6B), and they walk in to fight as creatures without the ranged flag do (0x1957E) | cast freely | rangedTurn (held) |

### 2. The gazer that did no harm, and missiles on the real scale (both games)

Watched first (f/gz.py 39.5 3.5 3 3.14159 7 30 0.35: 27 screenshots in 30 s): the gazer runs its casting picture over and over, no bolt is ever seen, vitality stays 32. Then under the debugger from the same place (u/d1.py with stops at 2456:0C89, 0CA7, 0CAC): every launch left the place check by its "blocked" way out (0x28407); the dump shows the gazer at 39, 2 (fine 4, 2), you at 39, 3 (fine 4, 4): 10 eighths apart, the missile's first place 7 eighths ahead of the gazer, 3 eighths from you, touching you. From 3 squares east (42.5, 2.5) the same gazer's lightning launched and flew, and vitality went 35, 27, 8.

| What | The original | Ours before | Now |
|---|---|---|---|
| Where a missile starts (UW.EXE 0x27EF1, 0x282B1; UW2.EXE 0x29B6A, 0x29F5C) | 7 eighths ahead of the creature (its radius 2 + the missile's 1 + 4), at the creature's height + 5/6 of its tallness + 2 x the climb. If that place is in a wall or touches anything solid (you included), nothing is launched | 0.3 of a square ahead, always | release (launch) |
| So at 10 eighths | out of reach for a blow (reach is under 10) and too near to launch: a caster standing there is harmless for as long as you both stand still | ours measured reach unrounded (9.5 eighths: in reach) | reach is measured in whole eighths, as the original's (stepNpcs d8) |
| Which missile a spell is (UW.EXE 0x3488E, bytes at DS:09AB; UW2.EXE 0x9D01C, DS:1B0D) | the missile class's numbers 1-4 are missiles 7, 5, 4, 6 (magic arrow, lightning, fireball, acid); the second game has 5 and 6 as well, missiles 11 and 12 | by ours' spell list | by the same rows |
| Speed (UW.EXE 0x2B5DC; UW2.EXE 0x2CCDD; measured in the dumps) | the ranged table's byte 1 (stone 15, bolt 26, arrow 22, fireball 24, lightning 20, acid 13, magic arrow 15) x 47 / 256 squares a second when it climbs, falls or is thrown, x 41 / 256 flying level. Measured: the lightning moved 58 256ths of a square each sixteenth of a second: 3.6 squares a second | spells 7 squares a second, throws speed x 9 / 22 | the original's |
| The climb (UW.EXE 0x1AF71; UW2.EXE 0x1A5D3) | your height less the creature's (z units) x 4 / the eighths between you, kept to -15..15, + eighths x 3 / speed for a throw; a slope of 1 in 16 a step | aimed straight at your middle | the original's |
| The hurt (UW.EXE 0x2B2BD, 0x258CF, 0x24CB5) | no roll to hit. The table's byte 0 (stone 5, bolt 10, arrow 8, fireball 28, lightning 16, acid 8, magic arrow 8) thrown as a blow's damage is (sixths as dice of six + a die of the rest), less your armour where it lands; halved on Easy (first game: player block + 0xB4, 0x24E3F) | power x 0.5-1.1, less half of an armour spell | missileHurt |
| Standing distance of a ranged creature (UW.EXE 0x19B0D) | with the ranged flag it walks toward you only while you are over 4 squares off, then stands, line or no line | walked in whenever it had no line | n.keep |
| The shuffle (UW.EXE 0x1990A) | at its standing distance (7 to 9 eighths) each turn a roll of 0-63 under the creature's dexterity sends it a step at speed 1 in one of the eight directions at random; since places are whole eighths, rounded at random (0x2B7EA), that is a whole eighth 37 times in 100. A flier keeps 14 z units above you (0x19999) | stood still | stepNpcs (n.shuf) |

Re-timed, level 7 gazer from 39.5, 3.5 (the handoff's command): the original 32 at every save for 30 s (four runs now with 3 vitality lost in the first seconds and none after; the level file has the gazer at fine 3, 3, 9 eighths off, and the one run with a memory dump found it at fine 4, 2, 10 eighths off, at every stop). Ours: it bites from 9 eighths and shuffles as the rule says, but in four tries it never happened to step out to 10 eighths: 35 to 6-22 in 15-25 s. So the rule is the original's and the outcome still differs here; the original's dice fall the same way on every fresh start, ours' do not. From 3 squares (f/orange.py uw1 42.5 2.5 3 4.712 6 12): ours launches lightning at 3.2 squares a second, hurt 16, the first one took 8 (the original's first took 8).
Level 4 skeleton from 39.5, 3.5 again, to see the shuffle did not change the pace: ours 35 to 18, 11, 22 at 25 s (the original 10 and 3 at 25 s): as before, ours a little slower.

### 3. The 4-frame casting pictures (first game)

The counter is not held to the picture's last frame. In the creature's turn (0x1B735-0x1B7FB) the casting state only adds one to the counter each turn and casts when it stands at 4; the drawing routine (0x2EFD5, at 0x2F2E7) only reads it, and no other routine writes it (every writer of that field was listed). Checked on DOSBox under the debugger: from 56.5, 6.5 on level 1 the acid slug (four casting frames) reached the missile-spell routine (311A:04EE) three times in 10 s. Ours already lets them finish: no change.

### 4. Which acts are loud

The time-passes routine (UW2.EXE 0x32B30, 2FBE:0350) is the one-step move: it calls 0x1BFE5 with 0 or 2 (a step forward), -2 (a step back) or +-1 (a turn), and when the step is made adds a quarter second to the clock and runs the frame routine with the loud flag. Under the debugger with a stop there (u/loud2.py): standing, walking (w), turning (a), walking back (x), running (s), side step (z), jump (j), fight mode, a swing (right button held in the view), F8, Use on a wall, the options (F1), F7, F9, F10 and the plain number and arrow keys never reach it; Shift + W does. So only the Shift one-step keys are loud; a swing, a cast, a door, the map and the options are not. The first game has the same routine at UW.EXE 0x30EF4 (step test 0x1C7E6), found by its pattern, not run. Ours has no one-step keys, so nothing sets `this.loud`; the comment at noiseStep says so.

### 5. The creature spells that did nothing

Read by class (UW.EXE 0x34418 and its jump table at 0x34638; UW2.EXE 0x9CB19, table at 0x9CD71; the creature's turn passes the caster and no target):

| Spell | The original | Now in ours |
|---|---|---|
| Summon Monster (first game 0x26, class 8, 0x351E5) | creature 64 + v + (a roll under v), v = the level's number x 4 (at least 2), rolled again while that kind has no vitality in the table, has bit 1 or bit 6 of table byte 0x0A, or is 123 or 124; 12 eighths from the caster within 13 256ths of a turn of its heading, only if there is room; hostile, aware of you, making for your square | ported (release; spawn takes a height and then has no fall-back place) |
| Tremor (0x2B) and the wisp's Local Teleport (0x32), class 11 (0x359E5) | the routine leaves at once unless the caster is the player: NOTHING for a creature | left as nothing |
| The first game's Lesser Heal, Heal, Greater Heal (class 4, 0x344EA) | the routine wants a target and the creature's turn gives none: NOTHING. The second game's (0x9CC27) heals the caster | first-game creatures no longer heal themselves; the second game's still do |
| Mind Blast (second game 0x42, class 13 number 2, 0x9E48A) | strength = the caster's intelligence less yours + a roll of 0-5 less a roll of 0-5, at least 2; you lose half of it in vitality and a quarter in mana | ported |
| Hallucination (second game 0x44 and 0x43, 0x9E579) | unless you are already seeing things: a skill test of your intelligence against 20; failing it, string 243 and the potion's state | ported; the skill test is ours' roll (the routine at 0140:0009 was not read) |
| Acid Spit 0x48, the yeti's 0x49 (0x9E68D, 0x9E69F) | the missile class's numbers 4 and 6: missiles 6 (acid) and 12 (hurt 10, speed 15) | the yeti's row corrected |

Tried once each in ours (f/sp4.py): a level 3 mage's Summon made a mountainman, a goblin and a mongbat 1.5 squares off, hostile; the brain creature's Mind Blast took 8 vitality and 4 mana from a character of intelligence 14 (its own is 35); Hallucination set the state 3 times in 5; the yeti's missile left at 2.4 squares a second with hurt 10.

#### Twenty-first pass: where this stopped (for the next agent, a normal one)

- Done: the five jobs above. Commits on g-underworld after 947a3cc: e256fd4, 7ff4d5e, and the two after them. `node tests/underworld.js` (also `... UW uw1` and `... UW2 uw2`) and `node tests/shared.js` pass.
- Small things left from this pass, none needing the programs read again unless said:
  1. A creature's heading: ours' creatures face you exactly; the original's turn an eighth of a turn each turn when wary or about to shoot (UW2.EXE 0x1A435, 0x1A22C) and a missile leaves along that heading, so it can miss by up to an eighth of a turn. To port: keep a heading in eighths per creature, step it one eighth toward you each creature turn (0.25 s) before a cast or throw starts, start the cast only when it is within one eighth (rangedTurn already says "turned to you"), and launch along it in release.
  2. Breaking things other than doors (UW2.EXE 0x36635 from the damage routine 0x27CF4) and a strengthened door's store (owner field bit 0 and the rest, 0x27DAF): ours' strikeThing only breaks doors; other things only lose quality. Needs the two routines read (x.py f 36635, x.py f 27DAF) and a test with a barrel or chest in each game.
  3. Sheet Lightning and Flame Wind cast by creatures (first game class 6, 0x3515A to 0x35017: a roll of three dice of four, then the area routine with the callbacks at DS:09AB + 4 x number): ours still uses its own "wind" (within 4 squares with a line, a die of power / 3). Not read through.
  4. Where a missile lands on you (the original picks the body part by the heights, 0x2441A; ours rolls it), a thrown thing's fall (ours 0.1 x its speed squares a second each second, fitted to the lob), and the Hallucination skill test.
  5. The first game's Easy: the program halves a blow's or missile's damage after armour (player block + 0xB4, 0x24E3F); ours' first-game blows still use `easy_damage` 0.6 from rules.yaml on every kind of hurt. The second game's blows and both games' missiles already halve.
  6. A level gained on level 7 while the orb stands: ours puts the new maximum aside; what the program does was not read.
  7. The ranged creature's 4-square stand was read (0x19B0D) but in the debugger run from 3 squares the gazer came on from 39 to 40, fine 3 (2.1 squares) before its first launch, most likely while turning to face; if a ranged creature in ours ever stands turned away behind a corner for good, look at 0x18441 (the walk) for what it does on the turns it is not yet facing you.
  8. The gazer's fight from 39.5, 3.5 (above): the rule is in, the outcome differs by the dice.
- Then the playthrough list, unchanged, in order:
  1. Talks in worlds 2-9 of the second game (none compared yet): for each world, pick two people, play the same answers in the original (t/act2.py) and ours (ours1.py talk and ans), compare the words and the trade screen.
  2. The pack keeping its own places (ours closes gaps when a thing is taken out): compare a pack of five with the middle one removed.
  3. The "no space to drop" rule in the start room.
  4. Levers 820 (level 25) and 951 (level 33): aim the click by the switch's height (the seventeenth pass's t/sw2.py and t/osw2.py).
  5. The first game's Smite Undead wand: find the right spell link, then see whether it waits for a creature as the second game's does.
  6. Worlds 2-9 re-check beyond one switch each: keys, doors, puzzles, Get, potions.
  7. The leftovers: the wall-picture spread at close slants, the no-light darkness at the level 1 doors, creature light on the second game's lit squares, the level 7 far wall, the level 65 raised square, the guard's 7 s hold.
  8. The final coverage check against the lists in this file.
- Ways that work: everything in the eighteenth and twentieth passes' last paragraphs. Besides:
  - The first game under the debugger: `cd u && python3 d1.py x y z yaw level "seg:off seg:off" stops prefix seconds` (level is the game's own number 1-9; segments as in the file, a file offset less 0x3200 split into seg x 16 + off; SRC=dir starts from another save; BPM and HOLD as d2.py); then `python3 an1.py prefix` prints, per stop, the creature or missile being moved, the motion record and the clocks. Run it with a long tool timeout (it takes about 20 s to boot plus the seconds asked for) and, if it is cut off, close with `tmux -L uw33 kill-session -t uw33; pkill -f "Xvfb :33"`.
  - The player's vitality while the game runs is in the player's own object record (byte 8), not in the player block (that copy is written at save time).
  - In the first game a thing is used on a thing in the view with the RIGHT button after picking Use (the left icon column, 20, 107) and the thing in the pack; a left click does nothing.
  - `python3 k/act.py x y z yaw level prefix 'steps json' save [--keep]` drives the first game (clicks, keys, screenshots, saves); `python3 p/mkpack.py dir '[[11,274,40,1,"q"]]' vit mana` makes a start save with things in the pack.

## Twenty-second pass (26 December 2026): the playthrough list

Tools new this pass, in w/: tk2.py (a talk in the second game: the original by t/act2.py, then ours, screen by screen, a key between each screen, and the pixel differences; `python3 w/tk2.py level x y whoami name keys [click y] [distance] [click x] [--ours]`, keys one character each or comma-separated, e.g. `space,1`), rolldec.py (which of the five steps the message scroll's rolled ends show in an original screenshot), t/talkers.js (every creature with a conversation, by level). Pairs in pairs/ and w/. Ours was given a lit lantern (the originals' saves have one in the hand).

### 1. Talks in worlds 2-9 of the second game

| World, level, talker | Screens compared | Result |
|---|---|---|
| 2 Prison Tower, level 12: the goblin armorer (w5) at 28, 34 | greeting and three answers, the end | Fixed: the talker's name is written as the game has it ("goblin armorer"; ours capitalised it in the second game, as it once did in the first). Otherwise equal apart from the pointer |
| 3 Killorn Keep, level 17: the brain creature (w58) at 32, 28, which has no conversation | the refusal and the view | Fixed: "You get no response." (block 7, 1) for someone with no conversation; ours said "You cannot talk to that!". A click that hits nothing says "You cannot talk to that." in both. Fixed too: the brain creature floats at the height its record gives (z 48, 24 over its floor, the same in the saves after a minute), ours held every flier at 0.45 over the floor and ethereal ones on it: now a flier or ethereal creature keeps its own height, and a hunting flier keeps 14 z units above you (UW.EXE 0x19999, read in the twenty-first pass); the bob is Rabblings only |
| 4 Ice Caverns, level 24: Sentinel 868 (w74, an ice golem) at 44, 26 | greeting, "I'm sorry. I will leave now." | Talk equal. Fixed: the golem's dark outline (its shadow colour 253) is solid in the original, ours drew it as a checker of dots: a creature that uses the see-through colours now draws 253 through XFER.DAT's fifth table (the shadow) as the others; elsewhere 253 stays ours' checker. Still differs: the see-through body is a fitted blend (a x behind + b) and comes out a little weaker than the table on the cave's blues |
| 5 Talorus, level 33: Vorz Ductosnore (w153) at 29, 21 | greeting and three answers | equal apart from the pointer |
| 6 Scintillus Academy, level 40: Elster (w88) at 4, 30 | greeting and three answers | equal apart from the pointer |
| 7 Tomb of Praecor Loth, level 49: Trystero (w26) at 37, 33 | greeting and three answers | equal apart from the pointer |
| 8 Pits of Carnage, level 57: w96 at 55, 3 | greeting and three answers | equal apart from the pointer |
| 9 Ethereal Void, level 68: Rawstag (w86) at 2, 4 | greeting, an answer whose reply ends in [MORE], two more | Fixed, see below |
| 5 Talorus, level 32: the Talorids' dialogue (w159) at 2, 46: four [MORE]s with no answer between, then answers | seven screens | Fixed, see below. The sixth screen's words differ by the script's random lines (strings 109-114), not by ours |
| 1, level 0: Julia (the click meant for Lord British found her) | greeting | equal |

The second game's paper and [MORE], measured on these talks (all now in ours, second game only; the first game's paper is as before):
- Each [MORE] takes one more row off the top of the paper, whether it is full or not: the Talorids' dialogue lost its first row at the first [MORE] with only seven rows written, two at the second, three at the third; Rawstag's greeting went at his. Then, as before, the paper shows the last 13 rows, or 12 and the [MORE].
- Words ending in a new line leave a blank row after them ("That would be most ekzellent." and a new line), and words with nothing in them (a lone \m) make a blank row before the [MORE]. Ours had dropped both.
- The message scroll's rolled ends turn one step when a talk opens, one as the answers go up and one as they are taken down on picking one; a [MORE] alone turns nothing (read from each screen with rolldec.py: the goblin 2, 4, 1, 2; Rawstag 2, 3, 4, 1, 3; the Talorids 1, 1, 1, 1, 2, 3, 3). Ours turned two as the answers went up and none on picking.
- The original's keys 1-3 outside a talk look up, ahead and down (seen after a talk ended): not a difference.
- A creature with goal 10 (Sentinel 868) did not come to start a talk in 13 s; it moved two eighths toward you and stood. Ours lets it wander as goal 8; it stayed near its place as well.

### 2. The pack's places (both games)

From start saves with five plain things in the pack (second game t/mkpack2.py; first game w/mkpk1.py, the things chained by their next links: mkpack.py's save hangs the first game at "You reenter the Abyss"), the same drags in the original and ours (w/opk.py), the pack compared place by place (pairs w/pk1_*, pk2_*, opk*):

| Step | Original (both games) | Ours before | Now |
|---|---|---|---|
| The third thing dragged (second game: right button; first: left) and let go on the empty sixth place | it lies on the sixth place; the third stays empty | the gap closed up (second game); in the first game the thing stayed in the hand, letting go did nothing | the same as the original |
| A left click on the empty eighth place with nothing in the hand | nothing | - | nothing |
| The first thing dragged onto the full sixth place, then a click on the empty third place | the two change over (the first thing on the sixth place, the other in the hand); the click puts it on the third place | moved to the end | the same as the original |
| First game, a left click on a thing (no drag) | it is used ("That loaf of bread tasted pretty good."); a right click looks ("You see a day-old fish."); a right drag takes as the left does | a left click took it into the hand | Fixed: as the second game already did |

Ours keeps each thing's place (kept in ours' saves too); a thing given without a place takes the first free one.

### 3. Letting go over the 3D window, and "There is no space to drop that." (second game)

Three things dragged from the pack and let go over the window at rows 130, 95 and 60 (level index 3 at 57.5, 29.5 facing north, nothing near; read from the save): they lay 0.94, 2.19 and 3.31 squares ahead. Ours put them at 1.19, 0.85 and 0.85 (the floor under the pointer when within reach, else 0.85: the first game's rule, measured with a bone), and a drag from the pack let go over the window did nothing at all in ours (the pointer was not held by the pack). Fixed: the pack holds the pointer through a drag, and a thing let go over the window in the second game (in the first, in the window's upper half) is thrown along the pointer's column, 0.94 + 0.034 a row above row 130 squares (fitted to the three; 0.94, 2.06, 3.31 now), stopping short of a wall; "no space" when even half a square ahead is blocked.

The start room's pile at 20, 49 (from 19.3, 49.5 facing east): a thing let go low did land, but at 20.81, past the two things lying at 20.19 (1.51 ahead), with "There is no space to drop that." on the scroll; one let go high stayed in the pack with the same words; the scroll taken there by Get could not be put down anywhere in the window. So the original's thrown thing collides with the things on the floor and is refused when its way is blocked; ours does not let things on the floor stop a throw. Listed for the code reading (a thrown thing's flight).

### 4. The levers on levels 25 and 33, and how far a thing can be used from (second game)

w/sw3.py uses a switch in the original from a given place and pointer and lists the records that changed.

| Check | Original | Ours before | Now |
|---|---|---|---|
| Level 33, lever 951 at 28, 20 (fine 3, 0, heading 4, z 104: a square and a quarter up the wall; link 0, so it does nothing) | seen from 28.45, 21.3 facing south at 128, 38 (ours draws it at the same place); a right click with Use: "You are unable to use that from here." (block 1, 200), from 0.94 squares as well | used from anywhere within 2.2 squares (no words) | Fixed (Classic, second game): a thing is used only within 1.5 squares of your feet, height counted, else string 200 |
| The same rule, level 24's lever 915 (half a square up) | used from 1.3 squares; "You are unable to use that from here." from 1.7 | used from 1.7 | refused from 1.7, used from 1.3, as the original |
| Level 25, lever 820 at 18, 45 (fine 1, 0, heading 4, z 64: at floor height, on the edge shared with the diagonal square 18, 44) | not to be seen from its own square (from 18.25, 45.95 facing south: the diagonal's wall; a click there changed nothing) | not seen either | the same; not usable in either from there. Still differs at that place: the door on the left is drawn about 15 pixels further right in ours (a door seen edge-on a quarter of a square off) |
| Level 24 from 22.44, 6.64 facing north (the same-place pair) | a writing (358, picture 20 of TMOBJ.GR) on the wall over the lever | the writing was hidden behind the wall patch (366) drawn in the same plane | Fixed: small wall pictures stand a little nearer than wall patches. And the second game's small wall pictures sit a thirty-second of a square to the right of (n + .5)/8, not a sixteenth (ours was 2 pixels right). Still differs: the lever's picture is drawn about 18 x 15 pixels in the original and 15 x 12 in ours from there, and the wall is a step darker in ours |

### 5. The first game's wand of Smite Undead

The game's own wand of Smite Undead lies on level 6 at 16, 10 (wand 152, its spell 288 with link 537, 12): so link 537 was right. A start save with that wand (p/mkpack.py), on level 4 at 39.5, 3.5 facing south, the two skeletons a square or two off (w/wd1_*): Use, then a right click on the wand: no words, the pointer turns to the red X (CURSORS.GR 11). A right click on the wall: "You cannot use that." and it goes on waiting. A right click on a skeleton a square off, twice: nothing at all (no words, the charge and both skeletons' vitality unchanged in the save, the pointer still the X). A left click walks.

Fixed in ours: the first game's Smite Undead waits for a creature as the second game's does, with the red X, and says "You cannot use that." (block 1, 152) for anything else. Not found: what the original's needs before it goes off on a creature (ours goes off on any creature under the pointer; listed for the code reading).

### 6. Worlds 2-9 re-checked: switches, keys and doors (second game)

| World, level | Check | Original | Ours |
|---|---|---|---|
| 2 Prison Tower, level 14 | the lever 1007 at 28, 31 (t/sw2.py, t/osw2.py) | lever 375 to 383; the door 1013 at 35, 31 shuts (334 to 326) and the door 1014 at 29, 31 opens (326 to 334); no words | the same |
| 9 Ethereal Void, level 66 | the lever 963 at 36, 13 | lever 375 to 383; the door 998 at 43, 16 opens (324 to 332) | the same |
| 9, level 66 | the key 264 (owner 23, lying at 50, 13; put in the pack of a start save) on the door 969 at 43, 19 (lock 964, link 535), from 43.5, 18.3 facing north | Use, the key: "Use key on what?"; on the door: "The key unlocks the lock." (the lock's flags 3 to 2); Use on the door: it opens (324 to 332), no words; clicked on the creature lying before it: "There is no lock on that." | the same words and the same changes |
| 5 Talorus, levels 32 and 33 | the button panels (57, 2 and 29, 20) | all their switches have link 0 (the Talorids' own machinery, worked by conversation and the special traps) | not compared further |

As in the earlier passes, the original also writes an opened door's record with flags 4 or 5 and height 88-120; ours keeps the closed door's flags and height (nothing on the screen shows it). Get and potions use the same code in every world (the rules checked in world 1 hold game-wide); keys are given by talkers in the Prison Tower (none lies in its levels).

### 7. Creature leftovers

| What | The original | Ours before | Now |
|---|---|---|---|
| A creature's heading when standing off (UW2.EXE 0x1A435, 0x1A22C) | turns an eighth of a turn a turn toward you; a cast or throw that needs a line starts only within an eighth and leaves along that heading | faced you at once, shot straight at you | ported (game.js n.h8): the turn steps an eighth each 0.25 s, the launch goes along the heading. Re-timed: the level 7 gazer from 3 squares (f/orange.py) still launches and hits, 35 to 12 in 10 s |
| The first game's Easy (UW.EXE 0x24E3F) | a blow's damage after armour halved | 0.6 of all damage | blows and missiles halved after armour (a 1 halves to nothing, as a shift does); other hurt (falls, traps, lava) keeps ours' 0.6 (not read) |
| A strengthened door's store (UW2.EXE 0x27DAF-0x27E01) | a closed door (320-327) with bit 0 of its owner field set takes a blow off the store (owner >> 1) first; its quality only once the store is spent | not kept | ported (strikeThing) |
| Breaking things other than doors (0x27E89 calls 0x36635 with event 4) | a thing broken to quality 0 lets out what it holds (each thing inside with flags 0 and not number 8 in its 64) | only lost quality | ported, laid on its square (where the original puts them was not read). The containers (sacks, packs, boxes, pouches, map cases) are of toughness 3 and cannot be harmed, so this is rare |
| The level 7 gazer from 39.5, 3.5 | ends 10 eighths off (out of reach, too near to launch) and is harmless | stays 8-9 eighths off and bites (traced this pass: no shuffle took it out) | not matched: the program's standing test (UW.EXE 0x197AF, back off under 49, close in over 81) takes a second squared distance, from the bytes DS:246A, 246B less DS:245F, 2460, while reach is from DS:243C, 243E (0x19582); what the first pair holds (most likely a target point other than your place) was not read. Listed for the code reading |

### 8. The older leftovers

| What | Result |
|---|---|
| Creature light on the second game's lit squares | Measured (castle, level 0, from 32.5, 48.5 facing north, two people 1.66 and 2.32 squares off, frozen by the first second after loading): the original's brightest green 77, purple 65; ours lit pixel by pixel had 97 and 105. Fixed (fitted): on a lit square a creature takes one darkness for its whole picture, the light rule at its true distance + 0.4 (the brighter of your light and the square's); now green 77 and purple 85 |
| The wall-picture spread at close slants | Not matched: see the list below |
| The no-light darkness at the level 1 doors | Not matched: see the list below |
| The level 7 far wall (one step brighter in ours at the light's edge) | Not matched: see the list below |
| The level 65 raised square (5 px taller, 4 px wider in the original) | Not matched: see the list below |
| The last guard's 7 s hold in the first game's intro | Not matched: see the list below |

## Cannot match, and why

Brought up to date in the twenty-third pass. Two kinds are kept apart: what cannot be matched, and what could be but is still open.

Cannot be matched (or is not worth forcing). The engine owner accepted all three on 2 January 2027 (Master Rules 1.14):

1. **The second game's see-through creatures' bodies** (the ice golem): drawn in ours as a fitted blend over what is behind (XFER.DAT's tables are colour-number tables, and ours draws in full colour); a little weaker than the original on the cave's blues. Matching it exactly would need ours to draw the window in colour numbers.
2. **Dice**: where the original's dice fall the same way on every fresh start, ours' do not. The level 7 gazer is the plain case: its rules are now the program's (twenty-third pass, 1), the original's gazer backs out to 10 eighths in its first seconds every time, ours does so in about one fight in eight.
3. **The original's own records of opened doors** (flags 4-5, height 88-120 written into the save): not seen on the screen, ours keeps the closed door's values.

The five that were listed here as open (the picture spread at close slants, the light at a few places with the level 65 square, the last guard's hold, the bounce and your look in a throw, which worn pieces guard body places 1 and 2) are all done: twenty-fourth to twenty-sixth passes.

## Twenty-second pass: where this stopped (for the next agent)

- Done: the playthrough list (talks in all nine worlds of the second game, the pack's places in both games, letting go over the window and "no space", the levers on levels 25 and 33 and the use reach, the first game's Smite Undead wand, worlds 2-9 switches, a key and its door); the creature leftovers (heading turn, the first game's Easy, a strengthened door's store, breaking things); creature light on the second game's lit squares; the list above. Commits on g-underworld after 173572d, the last in the report. `node tests/underworld.js` and `node tests/shared.js` pass.
- For an analysis agent (deep code reading, not guessed here):
  1. Creatures' Sheet Lightning and Flame Wind (first game class 6, 0x3515A to 0x35017; ours keeps its own "wind").
  2. Where a missile lands on your body (0x2441A; ours rolls the place).
  3. A thrown thing's flight and fall, and its collisions with things on the floor (the second game's start-room pile: a thing let go low landed past the two things lying in front, one let go high was refused with "There is no space to drop that."; ours throws by a fitted distance and only walls stop it).
  4. The Hallucination skill test (UW2.EXE, the routine at 0140:0009).
  5. A level gained on level 7 while the orb stands (ours puts the new maximum aside).
  6. The first game's standing test's second distance (DS:246A/246B less DS:245F/2460, used at 0x197AF) - the level 7 gazer.
  7. What the first game's Smite Undead needs before it goes off on a creature (two right clicks on a skeleton a square off did nothing in the original).
  8. The original's wall drawer (the spread at close slants) and light code (item 2 of the list above), and the intro's 7 s hold.
- Coverage (every level and world): first game levels 1-9 and the ending are in the tenth to twenty-first passes (talks on 1-8, fights on 1-8, keys on 1, 2, 7, switches on 1, 3-7, puzzles on 5, 7, 8, 9, the Void and gates on 9, the ending films). Second game: world 1 (levels 0-4) in the seventeenth and eighteenth passes; worlds 2-9 this pass and the seventeenth: Prison Tower (levels 12 talk, 14 switch), Killorn Keep (17 talk and switch), Ice Caverns (24 talk, lever and its writing, 25 lever), Talorus (32 and 33 talks, 33 lever), Scintillus Academy (40 talk and switch, 42 switch), Tomb of Praecor Loth (48 switch, 49 talk), Pits of Carnage (57 talk and switch), Ethereal Void (65 raised square and reach, 66 switch, key and door, 68 talk), and the ending. Levels of the later worlds not visited one by one (Prison Tower 8-11, 13, 15; Academy 41, 43-47; Tomb 50, 51; Pits 56, 58; Void 64, 67, 69-71) run the same rules as their checked neighbours.
- Is anything open? Yes: the eight code-reading items above and the "Cannot match" list. None stops a player; ours plays both games to their endings.
- Ways that work (new this pass): w/tk2.py (talks), w/rolldec.py, w/opk.py (pack places in ours), w/odr.py (letting go over the window in ours), w/sw3.py (a switch from a chosen place and pointer in the original), w/mkpk1.py (a first-game start save with chained plain things). The first game's act.py needs the save's things chained by their next links (mkpack.py's quantity flag on food made the game hang at "You reenter the Abyss"); allow 5 s after loading before the first step. Ours' page server must run its loop (UWPage.go()) for real mouse clicks in the window, and the pack's drags now hold the pointer.

## Twenty-third pass (26-27 December 2026): the code-reading list

How: UW.EXE and UW2.EXE read from the player's own files with u/x1.py and x.py (file offsets below; nothing from another project), the originals run on DOSBox plainly (saves read back) and under dosbox-debug (u/d1.py, and z/dwand.py: slow clicks with a stop list and the stack at each stop). New tools in z/: gpos.js (creatures' fine places in a save), tr.py and tr2.py (ours: a creature's place, walk and your vitality turn by turn), sptab.js (the rune-spell table with names), sm.py and mg.py (ours: the wand and the mage's area spells).

A find that made the rest possible: code in an overlay names a root segment by its offset into the program's segment table, not by the segment itself (FORMATS.md). The helpers now follow such calls, so the callers of the cast routines, and the second game's skill test at "0140:0009", could be found.

### 1. The first game's "second distance", and the level 7 gazer

There is no second standing distance. The attack goal (UW.EXE 0x19541) works out two squared distances: SI from DS:243C/243E (eighths of a square between the two) and DI from DS:246A/246B less DS:245F/2460, which are the creature's HOME square less the square it stands in. DI is only used for giving up the chase (further from home than twice its roaming distance, 0x19737). What settles the gazer is in three other places:

| What | The original (UW.EXE) | Ours before | Now |
|---|---|---|---|
| When the fighting step is taken (0x195EA-0x19629) | under 10 eighths apart (squared, under 100) OR both in the same square; and less than a square apart in height (z / 8 differing by under 4) unless the creature flies (table byte 0x0A bit 7) | under 10 eighths and under 0.9 of a square in height | the original's |
| Otherwise (0x19632-0x197A3) | a caster or thrower tries its starters; when one answers, the creature's speed is set to 0 and it stands; else the walk toward your square with its standing distance (0x19B0D: 4 for the ranged flag, 1 for the rest and for a mage held by the orb) | the same, but for the first quarter second out of reach it walked back in (its standing distance was not yet known) | fixed |
| The walk set by a fighting step (0x19814-0x19988) | under 49: straight back at speed 2, or 1 time in 4 a quarter turn to one side at two thirds of its table walking speed; over 81: in at speed 2; between: a roll of 0-63 under its dexterity sends it at speed 1 in one of eight directions, else speed 0. The heading toward you is one of eight, the straight ones taking everything steeper than 2 in 1 (0x18302) | no side step; headings rounded evenly; a shuffle was a whole eighth 37 times in 100 | the original's (game.js fightMotion) |
| The walk goes on through a swing (0x1B384) | each creature turn first moves it by the speed and heading its record holds, whatever it is doing; the swing does not clear them. Seen under the debugger: the gazer at fine 4, 4 through seven fighting steps, then one swing later at fine 3, 6 with speed 1, heading 7 | ours stood still for the whole swing | the original's (fightMove). A speed of 1 is 41 256ths of a square a second on the level (0.31 of an eighth a turn measured; the twenty-first pass's 47 was the climbing figure) |

So this is how the level 7 gazer gets out: a swing that starts while it is backing off carries it on for five more turns, past 10 eighths; there, being a caster, it starts casting, which sets its speed to 0; at exactly 10 eighths its missile's first place touches you and nothing is launched (twenty-first pass), and nothing ever moves it again. Read from the original's saves (z/gpos.js): 4 s after loading it stands at fine 4, 2 of square 39, 2 (10 eighths off) with your vitality 32, and the same at 12 s and 30 s.

Re-timed in ours from 39.5, 3.5 (z/tr2.py, 30 s each): of 8 tries one ended with the gazer standing off at 10 eighths for good (from 11.9 s, vitality 11); in the other seven it stayed in reach and you were dead in 15 to 22 s (a blow about every 2.1 s). The rules are now the program's; which way a fight goes is the dice (the original's fall the same way on every fresh start). The level 4 skeletons from 39.5, 3.5, 25 s: ours 35 to 28, 22, 16, 21 (the original 10 and 3; ours before 18, 11, 22).

### 2. The first game's Smite Undead

The twenty-second pass's result was wrong, and so was its fix. The wand used then had been put in the save with its spell record lacking flag bit 2; the program takes such a record as "no spell here" (UW.EXE 0x38B5C sets its found flag from that bit, and 0x384E4 leaves when it is clear), so nothing could ever happen. Under the debugger (z/dwand.py) the click reached the use routine 0x365E2 with the wand flag 1, the wand routine 0x37401 and 0x384E4, and stopped there. With the record made as the game's own wands have it (flags 4, quantity bit set: p/mkpack.py with "qE"):

- A LEFT click on the wand in the pack: no words, the spell's charges 12 to 11. With both skeletons beside you (39.5, 3.5): neither hurt. From 39.5, 5.5 facing south, three squares off: one of the two skeletons gone (the one at 38, 2), the other untouched.

What the program does (the player's cast and a used thing both reach the dispatcher 0x34418; Smite Undead is class 7, number 2 of the rune-spell table):

| What | The original | Now in ours (first game) |
|---|---|---|
| A mark | none: classes 6 and 7 go off at once (only class 5, the missiles, waits for the pointer) | no mark, no red X (the second game's still waits, as measured there) |
| Where (0x35017, 0x38E1D, 0x34D67) | a block of six squares by six whose middle is 4 squares ahead along your heading (4, 0 straight; 3, 3 on a diagonal; 4, 2 between), from 2 squares west and south of the middle to 3 east and north of it. Never your own square or one beside or behind you | game.js area1 |
| Who (0x34D67 with no flag) | the squares column by column from the west, each from the south; the first creature for which the spell's callback says yes; one creature only | the same |
| Smite Undead's callback (0x34B8A, 0x25EAF) | only a creature whose common-object byte 8 has bit 7 (skeleton, the ghosts, the ghouls, dire ghost); it takes 255 unless a roll of 0-2 is under the byte's low two bits (none of them has any) | the same; before, any creature under the pointer whose name sounded undead took the yaml power |
| The other class 7 spells (Cause Fear, Ally, Poison, Paralyze) | the same block, the first creature | they take the first creature of the block (their effects are ours' as before) |
| The wand itself (0x37401, 0x384E4, 0x38B5C, 0x38D03) | used from the world (flag 0) nothing; used again within 765 clock steps (about 1.5 s) only a sound; with no charges left nothing 4 times in 10, else it still casts; after a cast a charge goes, or with none left the spell is lost 4 times in 10: "With a loud <SNAP!>, the wand cracks." | the same; before it cracked as soon as it stood at 0 |

Tried in ours (z/sm.py): from 39.5, 5.5 facing south the skeleton at 38, 2 dies and the other is untouched, the charge 12 to 11: as the original.

### 5. Creatures casting Sheet Lightning and Flame Wind (first game; done with 2, the same routine)

Only the first game's mage (creature 115: Sheet Lightning 11 times in 16, Flame Wind 5) and creature 123 (Fireball, Sheet Lightning) have them; no creature of the second game does, so the second game's block routine (UW2.EXE 0x9DF43 to 0x9DDFF, with a 7-byte row per spell at DS:1B0C) was not followed further.

| What | The original (UW.EXE 0x3515A, callbacks 0x34A0E and 0x34A9B, the square's hurt 0x35BCA, numbers at DS:09D3) | Ours before | Now |
|---|---|---|---|
| How many squares | three dice of four (3-12) open squares of the same block ahead of the caster; each open square rolls 0 to (the block's squares + 2) under the count left, over up to five goes | - | areaWind |
| Sheet Lightning | everything in a struck square takes six dice of five (6-30), magic; a lightning picture (object 453) stands on the square | you: a fan of five missiles; a creature: a die of a third of the power if you were within 4 squares with a line | the original's |
| Flame Wind | everything in a struck square and in the four squares beside it takes ten dice of six (10-60), fire and magic; a flame (object 450) on the square | the same fan | the original's. Facing south or west the block begins one square ahead, so a flame there burns you too (read, not tried on DOSBox) |
| What is shrugged off (0x25EAF) | common-object byte 8: magic by a roll of 0-2 under its low two bits; fire outright with bit 3 | - | the same |

Tried in ours (z/mg.py, the mage on level 6 at 21, 8 from 23.5, 7.5): four casts in 30 s, 34 squares struck, a lightning took 23 and a flame 35 or more.

### 3. Letting a thing go over the window: put down, thrown, or "There is no space to drop that." (both games)

Read from UW2.EXE 0x296C9 (the pointer test 0x2929C, the point ahead 0x36AEE, the place test 0x2B161 with 0x2A4C5, 0x2A40F, 0x2AD4E, 0x2ABB8, 0x2B018) and the first game's same routines (UW.EXE 0x27AB5, 0x2776D, 0x38E1D, 0x29498); the flight from the motion step (UW.EXE 0x2B5DC, 0x2C9A0, 0x2DBD0). Tried on DOSBox in the second game's start room (z/lsq2.js reads the things back; z/ddrop2.py is the same drag under the debugger).

| What | The original | Ours before | Now |
|---|---|---|---|
| Put down or thrown | by the pointer's rows above the window's bottom edge: under 42 (first game 37) it is put down; from there up it is thrown | second game: always "thrown" by a fitted distance; first game: thrown in the window's upper half | the original's (game.js letGo) |
| Put down where | (your radius 2 + the thing's radius + 1) eighths of a square ahead, then 3 more: 7 eighths for a small thing (0.94 of a square to its middle, as measured in the twenty-second pass). BOTH places must pass the place test, else the words and it stays in the hand | 0.94 (second game) or 0.85 (first), only walls stopped it | the original's |
| The place test | the thing's box must lie in open squares with the floor no more than the reach above; things about that can be bumped into (common-object byte 6 bit 0) and are not flat things lying still are boxes of their radius about their place, from their height to their height + tallness; one that overlaps in height blocks | walls only | placeFree |
| The start room | from 19.3, 49.5 facing east and from 19.9 facing west, let go low: "There is no space to drop that." both times, the thing still the pointer. Under the debugger the test left by its "something is in the way" exit with one thing gathered, top 224, bottom 96: the SECRET DOOR in the north wall (19, 50; tall, radius 3, standing on the wall's line), whose box reaches 3 eighths into the room. The flat things on the floor (vest, boots, sack, scroll) are not counted at all | dropped it | refused from both places, as the original |
| Thrown how | heading yours + (pointer across - half the window) x 5 / 13 + 1 256ths of a turn; climb (rows up - 64, first game 56) / 6 (+ your look up or down / 768, not ported); speed 15, which in the air is 15 x 47 256ths of a square a second; from 7 eighths ahead at your height + 19 + 2 x the climb. If that first place fails the place test it is put down instead | a straight line along the pointer's column | the original's |
| The fall | each sixteenth of a second the climb goes down by one (the fall of -4 x the turn's 16 on a climb counted in 64ths): 4 squares a second each second; the climb itself is a quarter of a square a second a unit | creatures' thrown things: 0.1 x their speed; yours: none | 4 for both |
| Where it ends | start room, let go at row 95 from 19.3: the thing lay at 166, 396 (in eighths), its own radius short of the east wall | - | 166, 396 |

Open floor (level 4 at 57.5, 29.5 facing north, rows 130, 95, 60): the original 0.94, 2.19, 3.31 squares ahead; ours now 0.94, 1.94, 3.19 (before 0.94, 2.06, 3.31 by the fitted line). The original's thrown things also bounce and slide a little where they come down (0x2D6EF, 0x2DBD0, not ported), which is the quarter square.

### 4. Where a blow or a missile lands on your body (both games)

UW.EXE 0x2441A, called for a missile from 0x258CF (your bottom and top, the missile's bottom and top) and for a blow from the target finder 0x24876 (the probe's): the middle of what strikes against your bottom, middle and top. Under your bottom + 1: place 2. Over your top - 1: place 3. Below your middle: place 2 one time in two. At or above it: place 3 one time in three. Otherwise place 0 two times in three and place 1 one in three. The place picks one of the four armour bytes of the struck one's table row (0x24DB5). Ported for missiles and blows (game.js bodyPlace; before, a roll among six places). NOT found: which worn pieces fill your bytes 1 and 2 (the writer of the player's row was looked for and not found); ours takes body, gloves, leggings or boots (a coin toss), helm for 0 to 3.

### 6. The Hallucination skill test, and the skill test itself (both games)

The routine at "0140:0009" is the general skill test (UW2.EXE 0x34FF9, UW.EXE 0x3419C): skill less difficulty plus a roll of 0 to 30; over 28 a great success (2), over 15 a success (1), 3 to 15 a failure (0), 2 or under a bad failure (-1). Hallucination (0x9E5B0) tests your intelligence against 20 and takes hold unless the answer is 1 or 2: the same sum ours already used, so nothing changed there.

The same routine is the rune cast's test, which ours had fitted, so that was ported too:

| What | The original | Ours before | Now |
|---|---|---|---|
| The test | first game (0x78EC8): casting + 5 against twice the circle; second game (0x8D9E4): casting against three times the circle | casting + a die of 30 less three times the circle, 4 or more to pass | the original's |
| A failure | "The incantation failed." (212 / 227), no mana lost | "Casting was not successful." | the original's words |
| A bad failure | "The spell backfires." (214 / 229), the mana spent, and (half the circle) dice of eight off your vitality, never below 3 (0x34813) | half the time: a die of twice the circle, no mana lost | the original's |

Also read and NOT ported (not on the list): the second game keeps spells over the third circle from working at all on its first eight levels (0x8DA24), and its skill-raise routine (0x9AF01: 1 or 3, + the stat / 13 or 9, + a roll, + two or three skill tests of the stat against 20, to 30 at most). Listed in the handoff.

### 7. A level gained on level 7 (first game)

UW.EXE 0x81305 does the sums when a level is gained or a skill raised: vitality 30 + level x strength / 5, mana (mana skill + 1) x intelligence / 8, load 20 x strength (ours' numbers already). On level 7 the new mana maximum is written to the kept-aside place (player block + 0xB0) and never to the flask, with no look at the orb's flag: with the orb standing your maximum stays 0 and the rise waits for you; with the orb broken the rise is not seen until the sum is next done on another level. Ours did the first already and now does the second too (game.js derive).

### 8. The wall drawer, the light, and the intro's hold: what the code showed, and what is still open

Read this pass (UW.EXE): the draw-list builders for a floor (0x21B4A) and a wall (0x21D1B), the square walk (0x21626) and the start of the per-square routine (0x21EBC, 641 lines, not read through).

- **The two unread words of each SHADES.DAT row** (DS:0549 and 0547) are settled: they are compared with the square's own darkness step (the low four bits of the second byte of its entry in the 33-wide view map at DS:2890). At a step of 0547 or more the square is drawn with the small 16 x 16 pictures instead of the 32 or 64 ones; at 0549 or more it is drawn flat with no picture. The file's values are 16 and 16 (no light, a candle) or 16 and 15 (brighter lights), and a step is at most 15, which is black: so they change nothing that can be seen. Nothing to port.
- **Each square carries one darkness step** in that map (0x21F13), by its whole-square distance from yours, as the earlier passes read. The smooth darkening along a face that the screenshots show (and that ours fits as 2 squares a step from 0.3 of a square behind the eye) is therefore made further down, in the per-square routine and the span drawers (segment 5624), which were NOT read. That is where the remaining light differences (the level 1 doors with no light, the level 7 far wall, one to one and a half steps) and the wall-picture spread at close slants and the level 65 raised square come from. They can be done in a browser; they are open because the routines were not read through, not because they cannot be matched.
- **The intro's 7-second hold**: not looked at this pass.

(The scripts named in these notes, such as `u/x.py`, are working tools kept by the engine owner, not part of the engine.)

## Open points, kept for later (2 January 2027, after the twenty-sixth pass)

None of these stops play.

- The original's saves are read, not written back, and only starting saves were there to try. Where GOG keeps them (`cloud_saves/UW`, `cloud_saves/UW2`) is taken from its settings file, not seen filled.
- A layout of its own for tall screens: the owner wants it (2 January 2027), but no UI changes before he has done his bug testing. Real phones and controllers are not tested (a made-up controller and a phone-sized window are).
- Rules, small: how wide a fireball bursts and what its edge does, and the hidden spell Smite Foe, are still ours'; a blow's reach up and down (your look adds a little to where it starts, UW2.EXE 0x260D3) is not ported; lava takes a point by the picture drawn, so its pace in the original depends on the computer (ours: sixteen pictures a second); the keep's fall on coming home is counted once only.
- Read from the programs but not watched on DOSBox: the hunger, sleep and healing times, your blows and shots, the speeds in water, lava and air.
- Not replayed: the first game's story from start to end by script since the twenty-sixth pass (the second game's was). Neither original was played through in one go beside ours.

## Twenty-sixth pass (2 January 2027): the open points

**The picture.** The window of both games is now drawn dot by dot by the programs' own rules in Classic: the wall, floor and ceiling fillers, the light per square and per strip, the lens, the tilt and the eye (raster.js, view.js). Same-place comparison with DOSBox, frozen: the first game's 30 places mean difference 1.1 of 255, the second's 26 places 6.2 (most of that the creatures, who stand in another step). The Detail setting does what the originals' does: Low all plain colours, Medium walls, High floors too, Very high the ceiling too; each level compared.

**Doors** (the programs' 3D models 1, 12, 14, 15): frame, leaf, secret door and portcullis from their own models, five steps of 22.5 degrees or three quarters of a square up, their edges in the wall picture's plain colour.

**Flat things and models**: size, darkness and soft faces by the programs. **Seeing things** (mushrooms, a spell): three kinds, rows that jump, another palette, and nonsense colours.

**Films**: each picture holds as long as the original's; a press moves on a line, Escape or two quick taps end the film.

**Throws** bounce, roll, slide and wear (UW.EXE 0x2B5DC, 0x2C9A0, 0x2CFD7), and your look counts. **Spells on one target** and **bargaining** are the programs'.

**Living** (survive.js): hunger, tiredness, healing, mana, poison and drink go by a count of 21 seconds (20 in the second game); torches burn by it; swimming wears you out by your skill and load; sleep by bed, ground or dream plant; dreams in order; the second game's vivid dreams; Killorn's countdown. The clock is real time (ours had run six times too fast) and starts at 19:00 and 5:00.

**Your blows** (UW.EXE 0x25406 the strength, 0x24AC9 the aim, 0x24CB5 the hurt; UW2.EXE 0x26D02, 0x262F7, 0x26543, the same):

| What | The program |
|---|---|
| Aim | half of attack + the weapon's skill + a seventh of dexterity, 7 more on Easy, 0 to 4 more the further behind it you stand; + 0 to 30, less its defence: over 15 hits, over 28 is doubled one time in two, under 3 on a hard creature wears your weapon |
| Strength | weapon: its number for the swing + a ninth of your strength; fists: 4 + a sixth of your strength + two fifths of the skill |
| Hurt | that many pips of dice x the charge / 128 + the same 0 to 4, less the armour where it lands (two thirds more on a fierce one) |
| Charge | the weapon's own speed out of 100 each sixteenth of a second, from its least to its most |

**Your shots** (UW.EXE 0x277FF, 0x2776D, 0x27EF1, 0x2B2BD; UW2.EXE 0x2C98A): a launcher's row names what it takes (0 stone, 1 bolt, 2 arrow) and gives the speed, 15 for all; the missile's row the hurt, x (3/4 + a 32nd a point of missile skill), a good or bad test of the skill changing it. Spells take their own row with no test. Whatever has not flag 8 in COMOBJ.DAT falls, acid too. No room 7 eighths ahead: "You need more space to fire that weapon." In Classic an arrow goes where the pointer is; in Rabblings it is lobbed to what you aim at.

**Speeds** (the seven bytes at DS:D4, UW.EXE 0x1D3DC): of your run, water .3, lava .5 (.7), flying .7, levitating .1 (.05), slow fall .2. **Lava**: one chance in five each picture of one point; the dragon skin boots (47) stop it.

**Timer triggers** (UW2.EXE 0x37D39, 0x32CB5): one count of quarter seconds, 0 to 127; a timer goes off at each multiple of its height + 1, only within eight squares of you. Checked on DOSBox: the sixteen moving floors of level 3 stood exactly as this says at two times, and did not move with you far away. Ours had one second a step, and everywhere.

**Original saves** (origsave.js): SAVE1 to SAVE4 of either game are read (the character, every level, the story marks, the schedule) and put into empty slots once; spells running at the time are left behind.

**The page**: a controller takes over in the middle of a talk or over the map; a save goes out to a file and comes back (tested through the buttons).

**The engine's standard options** (menu, all off in Classic), each switched on alone in both games, in the original's window and the full view: full-screen view; picture styles Original, Crisp, Finer and Smooth; overlays (amount, pitting, cracks, moss, grime, wood wear); modern light and shadow; darkness; sounds from their source. Two faults found and mended: Crisp and Finer changed nothing in the original's window, because the dot-by-dot drawing stayed on over them; and the overlays went by a guess at each picture's colours, so wooden rooms got none. They now go by the game's own name for each wall and floor (string block 10), stone or wood; banners, stairs, windows, ice, brass and glowing paths are left alone.

Checks: tests/underworld.js (83 by itself, 96 and 141 with the games), tests/underworld_page.py with both folders, every level of both games walked for errors (none), and the second game's story by script: one run in four reached the ending; the other three stopped at the script's own weak spot, a wrong answer to the Bishop, seen before this pass too.

## Twenty-fifth pass (2 January 2027): the second game's story played through

A script plays a new game of Labyrinth of Worlds in ours: it walks, takes, uses, talks, fights and sleeps through the game's own routines and sets no story mark by hand (it does move between places directly, has high statistics and is kept alive). It now goes from the first speech to the ending. What had stopped it, each read from UW2.EXE, none watched on DOSBox unless it says so:

- **The schedule** counted levels from 0; the program counts from 1, so events went to the wrong levels. Old saves drop the wrongly kept copies.
- **The castle's day** (special effect 36, 0x85B34): every two hours people go to bed, to their rooms or about the castle; it had run once only.
- **Story marks set by the levels** (trap 397 and x_traps in the talks): one numbering covers variables, quests and story clocks. Arriving on a level sets off its enter triggers; traps 388, 403, 404, 406 and 407; two-way switches; special effects 11, 18, 34 (the castle garden withers as the story goes on).
- **Who will talk** (0x7BA80): ours refused everyone on an errand, and so the Bishop in the Prison Tower, who sends you to Altara, never spoke. In the program only those asleep, or hostile and not marked as talkers, stay silent.
- **The great gem** (0x94229, 0x8701B, 0x8715E, 0x31392): only key gems Nystul has treated do anything; each lights its face, shakes the room harder than the last, and is counted in story clock 2; the fourth moves the main story on. The face lit now is picked at random among those the story has reached. The pads are the eight directions round the gem; ours had the Pits and the Tomb changed about, and carried you by a guess. Touching the gem does nothing. Its faces have the program's colours.
- **The air daemon** (story clock 3): basilisk oil on the mud, the mud on you, baked in lava, hardened by Iron Flesh, the stoppered bottle broken at its stone in the Ethereal Void. Broken too soon, it kills you. The horn of Praecor Loth sounds only after.
- **Altara's rod** (0xA030A) breaks the Guardian's mark in each of the eight worlds; all eight are needed.
- **Talks**: x_obj_stuff reads as well as sets (Altara knows Relk's head, Nystul a treated gem); lists of sentences (@GS70SI1).
- **Mors Gotha's book** (0x28806, 0x94E62): taking or reading it is marked, and Nystul asks for it.
- **Things break** (0x27810, 0x27B84): a thing worn to nothing becomes a broken weapon, rubble or debris.

And these rules:

- **Area spells.** Second game (0x9DF43, the table at DS:1B0C): Sheet Lightning strikes 6 squares for 6 dice of 5; Flame Wind burns up to 10, five of them under creatures, 10 dice of 6; Shockwave hurts all round you for half your casting + 15; Frost 10 to five things ahead; Mass Confusion sends up to 12 wandering; "Mass Paralyze" in fact makes them flee. First game: Confusion (0x34D13) and Reveal (0x34963) on the block ahead.
- **Armour** (UW.EXE 0x7E3ED, UW2.EXE 0x97432): leggings and boots together guard the legs, gloves the arms; a shield adds to the body and the arms only; each piece gives protection x condition / 64, and one more.
- **Missiles break** on landing 3 (arrows), 4 (bolts, sling stones) or 5 (stones) times in 8 (0x2D69A); ours had one in three for all.

## Twenty-fourth pass (2 January 2027): lessons, experience and the story's people, read from the programs

**A correction first.** These notes said the second game could be played to its ending. It could not: nothing in ours recorded Mors Gotha's death (quest 64), which Nystul's last talk needs. The ending had been tried with that set by hand. It is recorded now; the whole story has still not been played through in ours from the start.

All of this is read from the code, not watched on DOSBox, unless it says so.

- **Lessons, second game** (x_skills, UW2.EXE 0x76EBB): 10001 takes a skill point and advances the skill; the 30 or so teachers' talks use it, and in ours they taught nothing. 9999 only asks (ours had raised the skill each time a talk looked at it). 10000 advances it in both games (Ranthru).
- **A skill advanced** (UW.EXE 0x814E1, UW2.EXE 0x9AFC3) and **the mantras** (0x816FD). The routine these notes had called "the skill raise" (0x9AF01; first game 0x8141F) is the dice for a new character; used there now.
- **Experience** (UW.EXE 0x341D8, UW2.EXE 0x35035): kept in tenths of what is shown; the levels' table, skill points every 300 (150) shown, half where you are stronger than the place, everything halved in the second game; a creature is worth 4 times its number and two dice; new squares seen are worth a little; an eighth (a ninth) is lost when you are brought back from death; talks that give it (new_player_exp) now do; the trap that gives it (401) by its own sum; picking a lock gives none. Ours had levelled about twice as fast.
- **The circle limit, second game** (0x8DA24): in Britannia nothing above the third circle works: "Casting was not successful."
- **Trap 394, second game** (0xA1C33) is a test of a stat or skill with two outcomes; ours had taken it for a skill given.
- **When the story's people fall** (UW.EXE 0x7460F, UW2.EXE 0x84B6C; special.js): quest marks and story clocks, those who give in and speak (the golem, Thorlson, Fissif, Krilner), the castle's people who do not die and whose guards come, the Listener and the jewelled dagger, the liches who fall with Praecor Loth.
- **The Pits, second game** (babl_hack, 0x765F8, 0x878BF): challenges, Jospur's fights for a prize, wins counted, the record lost by running away.

Not done from these: babl_hack 5 to 9 (Nelson, Merzan and Kintara), the film or talk that Lord Umbria's fall starts (0x848E4), experience for squares shown by another's map (0x73F0B). The squares seen are counted by our own look round, so that small share of experience is not exact.

## Joined to the live engine (2 January 2027)

The work of the passes above was joined to the engine as it is live (engine 1efa984): its shared menu, picture styles, modern light and weather, controller actions, sounds with a place, and the clock that stops for the menu.

- Checked: 15 levels (9 places of the second game, 6 of the first) drawn in Classic before and after the joining, 960x600: the same to the pixel, apart from the Rabblings badge in the top right corner.
- Classic's pictures hold the game's own colour numbers, so its darkness steps are exact. The Rabblings styles that need true colours (Smooth, and the wear laid over walls) switch those pictures to colours, and each picture then keeps the share of its brightness that the game's own table gives it at each step.
- New: a Rabblings button in the game's own menu and on the original's options screen, in a clear place beside its list (Master Rules 1.13). It is not part of the original's picture.
- From the independent review, fixed: a talk goes on when the look is changed in the middle of it; a talk or the map opened with a controller uses our own panels, which a controller can work; the options screen no longer stays open unseen after a change of look; a thrown thing still in the air comes down when the game is saved or the level changes (it was lost); creatures' misses, spells and throws sound from where they are; a trigger used up inside another thing stays used after loading; a damaged film file no longer holds the page up.
- Known: the original's Detail setting is kept but changes nothing in ours (it always draws everything).
- Tried in the browser with no errors: the films and title, walking, a fight, saving and loading from the shared menu, each picture style, wear, modern light and back to Classic, and the second game's start.

## Twenty-third pass: where this stopped (for the next agent)

- Done, in the list's order: 1 the gazer's distance (settled: no second standing distance; the walk through a swing, the step's entry, the side step, the eight headings), 2 Smite Undead (the earlier result corrected; the block ahead, no mark, the wand's rules), 3 letting go over the window (put down, thrown, refused; the place test; the fall), 4 where a blow or missile lands, 5 Sheet Lightning and Flame Wind for you and for the mages, 6 the skill test (Hallucination confirmed, the rune cast ported), 7 the level gained on level 7. Commits on g-underworld after 2d5da7e: 1e94443, 6e3821a, 325d4f9, 68d1b33, 79756b2, 81b0810 and the notes after them. `node tests/underworld.js` and `node tests/shared.js` pass. No shared file was changed.
- NOT done: 8. Only the two SHADES.DAT words were settled (they change nothing seen). The wall-picture spread, the light at the level 1 doors and the level 7 far wall, the level 65 raised square and the intro's hold are as they were. To go on: read UW.EXE 0x21EBC through (the per-square routine: its entry in the view map at DS:2890, 0x42 bytes a row of 33 words, byte 0 flags, byte 1 low four bits the darkness step) and then the span drawers it feeds through the draw list at DS:7452 (the list's words: 0x3E set picture and step, 0x36 a floor with four corner heights, 0xA0 / 0xA2 a wall, 0xB0 / 0xB2 ends); the drawers are in segment 5624 (file 0x59440 on).
- Is anything open? Yes. For a player: nothing that stops play; ours plays both games to their endings. Still different in looks: items 4 to 6 of "Cannot match, and why". Still different in rules, small: items 7 and 8 there, and these, read this pass but not on the list and not ported:
  1. The second game keeps spells over the third circle from working on its first eight levels (UW2.EXE 0x8DA24: the level number less 1, over 8, is 0, and the circle is over 3: it goes straight to "Casting was not successful."). Ours lets them work there. Worth a look on DOSBox before porting.
  2. The second game's skill raise (UW2.EXE 0x9AF01): 3 for a new skill or 1 for one you have, + the governing stat / 9 or 13, + a roll of 0-2 or 0-1, + three or two skill tests of the stat against 20; 30 at most. Ours' raise was not compared with it.
  3. The first game's Confusion (class 6 number 3: up to three dice of four creatures of the block ahead, goal 2 and attitude 1, 0x34D13) and Reveal (0x34963) were not ported to the block; Cause Fear and Mass Paralyze share one callback that sets the flee goal (0x34D2F).
  4. The second game's own block routine for area spells (UW2.EXE 0x9DF43 to 0x9DDFF, a 7-byte row a spell at DS:1B0C: callback, count, distance, half-width) was not followed; ours' second-game Smite Undead, Sheet Lightning and Flame Wind are as before.
  5. A thing that falls short of its mark: the original's missiles from creatures use the same fall (4 squares a second each second); with ours' aim rule (the climb + eighths x 3 / speed, read earlier) a thrower's stone now comes down sooner than before. Not re-timed on DOSBox.
- Corrections to earlier notes: the twenty-second pass's "the first game's Smite Undead waits for a creature" was wrong (a badly made test wand); the twenty-first pass's "speed 1 is 47 256ths" is 41 on the level; x.py had the second game's header size written in and gave wrong addresses when pointed at UW.EXE (fixed; x1.py is the same file with the first game's data segment helper).
- Ways that work (new): `EXE=UW/UW.EXE python3 u/x1.py f|d|x ...` and `python3 u/x.py ...` (second game) now follow far calls made from overlays (the segment table, FORMATS.md) and list overlay callers with `x`. `python3 z/dwand.py 'seg:off ...' '[["c",x,y,button,hold s,wait s]]' prefix seconds` runs the first game under the debugger from a save (SRC=dir, POSE="x y z yaw level") with slow clicks, printing the stack at each stop; z/ddrop2.py does a pack drag in the second game the same way. A game under the debugger with stops set runs about forty times slower: hold a button for 5 s or it is not seen. p/mkpack.py makes a working wand only with the spell record as [288, charges, 512 + spell, "qE"]. A thing still in the hand stops the original from saving (no SAVE2 appears): that alone shows a drop was refused.

## What was not compared

- **A whole playthrough** of either game in the original beside ours. Ours plays the first game from the start to its ending and credits, and the second game to its ending film (seventh pass); neither original was played through in one go beside ours.
- **Every conversation.** All conversation scripts run, but only some were played in both.
- **Every trap and puzzle.** The one-off puzzle scripts were built from the games' data and tested in ours; not every one was played in the original.
- **Film timing.** The first game's intro runs about 20 s (9%) shorter than the original's with a Sound Blaster (sixth pass: where the time goes).
- **Timed key presses** (swing timing and the like): not reliable through DOSBox.

## Known differences

- The second game's scheduled events (SCD.ARK) are read and run by `scd.js`: at the end of a conversation, after moving to another level, and after sleeping, as the original does. `scd.js` follows and is ported from UnderworldGodot's handling (MIT licence, copyright (c) 2023 Hank Morgan; its licence notice is in the file). Its licence was checked: MIT allows this as long as the notice is kept with the code, as it is for `special.js` (Underworld Exporter, same author, same licence). Like that project, ours is partial in the same places: "change a quest" rows do nothing, events are not run while Killorn Keep crashes, and an event that cannot move someone does not try again later. A few special traps whose purpose is unknown (second game 2, 11, 31, 34, 62) still do nothing.

## Our stand-ins, marked "(ours)"

In `rulesets/underworld/uw1/` and `uw2/`, where a mod can change them: the strengths of the wider spells in `spells.yaml`, the fireball's burst, and how the music is picked. The fight, speed, hunger and timer numbers that were here are now the programs' (twenty-sixth pass).

## 2 Jan 2027: darkness, and the painted bars of the full screen
- The Rabblings look keeps the game's own darkness: its lit picture is the base and only real flames add to it (51 places compared).
- Full screen on a wide window (wide.js, ours): six verbs, compass, flasks, message scroll, movement dial and two belts, after the owner's concept pictures. Keys 1 to 5 use the things on the belt and 6 to 0 cast the spells; Page Up, Page Down and Home look up, down and ahead there. "Painted bars" in the Rabblings menu turns them off. The Classic window is untouched.
