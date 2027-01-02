# MechWarrior 2: the original against ours

Built against a player's DOS copy, version 1.0 (July 1995), without its CD music and films; on 2 January 2027 gone over again with a copy that has its CD ("The first game's CD", below). The original was run in DOSBox beside ours, with its memory read while it ran. Updated 31 December 2026.

**Status: Stage 2, close to its gate.** Everything seen in the first minute of all 54 missions, the instruments, the views, orders, fights, damage and wrecks was compared, by picture, by what the program says, or both. What still differs is listed under "Known differences"; what nobody has looked at stands under "What was not compared". Whole missions were played from start to end in both by one and the same player, a program that has nothing but the keys. No person has done so yet. Whether the gate is met is for the engine's owner to say.

Same result on every machine: **not checked**. The simulation uses fixed steps of at most 6 ticks and its own seeded dice, but also the browser's sine and cosine, which may differ slightly between browsers.

## What was compared, and how

The points stand in `compare.yaml`, for the engine's shared comparison tool (`tools/compare`). The measure is the share of dots in the view between the instruments that differ by more than 40 of 255 levels, both pictures brought to 320 x 200. Half the missions are under 1.1%, nine in ten under 4.4%.

| Comparison point | How to reach it | Result |
|---|---|---|
| Opening view of all 54 missions | Stock Stormcrow, stand still for 30 seconds | Same places, colours, light, haze and viewing distance. What is left is where moving mechs and shots are at that moment, and a dot along edges |
| Highest of those | `falcon_bron`, `wolf_teal`, `wolf_maro` | 13%, 8%, 6%: gunships fly off and a dropship lifts, and an explosion burns, at a slightly different moment in the two pictures |
| The training missions | `tnw1` to `tnw6` | 2% to 5%: the other mech has walked to a different spot, and the hill behind it is a dot off |
| Cockpits | The same pictures | Same frames; hips and eye hang where the program puts them |
| Instruments | The same pictures, and keys pressed one after another in GREE, TAUP, GOLD and WHIT | Same shapes, places, colours and words: radar marks, target frames, target box as lines and solid, pointers, sights, weapon colours by group and while loading, messages in both bars, objectives, systems list, command list |
| The display when the reactor stops and starts | S twice in GREE, a picture every tenth of a second | Radar and box close and open in the same second; the weapons' names come at the same pace at the start |
| Leaning fully down and up, twisting fully left and right | Single battle 1, stock Nova | 30 degrees both ways; 15 degrees on the Nova; the sight, radar lines and compass bar move as in the original |
| Outside view, light amplification, armour bars | Falcon mission GREE | Same camera, movements, colours and places |
| Rear view, view down, zoom | GREE, TAUP | Same camera and lens. A distant hill may be a shade lighter; a strip of one or two dots at the window's edge |
| Satellite map | GREE, TAUP, all its zoom steps | Same height, colours, outlines, marks and steps |
| A mech's death | GREE, an enemy held 45 m ahead and shot, once in the head and once in the middle, a picture every quarter of a second | Same place, size and length of the blast; the wreck stands headless, or the mech flies to pieces. Where the pieces go is by lot in both |
| Harm done by explosions, heat from fires | An enemy held 45 m ahead and shot, a mech set beside a fire, both in GREE, read from memory | Every part loses the same, the head a quarter; heat to within 0.1 over four seconds |
| How the other pilots move and fight | 30 missions followed in the original's memory, positions and states every second | Same behaviour, routes and speeds. Single runs differ: both roll dice, and the original's fights also depend on the speed of its machine |
| Energy dome | Wolf mission GOLD, walked up to it | Same dome, the palace seen inside, and it holds a mech off. What brings it down was read from the files and not seen in the original |
| Single battles | Their opening views | Same, with the bar "Press any key to exit" where the original shows it |
| Hall, roster, title, archives, bay, star | See `compare.yaml` | 0.1% to 1.3% |
| Combat Variables, trials star, mech labs | See `compare.yaml` | 2.9% to 7.6%: other pilots and mechs were on file, the turning mech is at another angle, the sliders on the variables page are ours, and settings that do nothing here are dimmed |
| Weapon numbers, mechs | Read from the program and files | Unchanged |
| Armour, structure, ammunition | Read from memory at all three difficulties, and before and after a salvo | Same |
| Speed, turning, heat, jump fuel, falls, collisions, jolts | Read from the program, and measured in GREE | Its sums, at the game's 182 ticks a second |
| Orders | Read from the program and from every mission | See FORMATS |

## The second look: everything side by side

At the owner's request both games were gone through again next to the running originals, sound by sound and key by key. The original's sound library writes a log of all it plays when `AIL_DEBUG` names a file, so what is heard, when, how loud and from which side was compared as lists, not by ear (`mw2/compare/sidebyside.py`, `shell.py`; see the README there).

| What | How | Result |
|---|---|---|
| Sounds in a mission | 40 scenes walked with the same keys in both: start, walking, fighting, falling, jets, ejecting, the end | Same sounds in the same order, loudness and side. The times differ by tenths of a second |
| Every weapon | 28 kinds of the first game and 10 designs of the expansion fired in both | Same sounds, shots, flashes, numbers, columns and order |
| Where things stand | All 85 maps: every placed thing's position read from the original's memory; the opening of 76 missions as pictures | Same, moving things included |
| Every key, all views | One after another in both | Twelve differences, put right |
| Every room of the front end | The same clicks in both, with the log on | Same songs, noises, films and loudness |
| Star mates | All commands in GREE, two of them | Same lists, words, voices and answers |
| Music from the front end | A recording of the original against ours | Same notes and pace; tone and loudness fitted to the recording |

What was wrong, and is right now:

- **Sounds:** the clan halls had no music and the rooms no noises; a click was heard that the original does not have; footsteps, engines, blasts and starts were at a wrong loudness or side in places; star mates' new formations were not spoken.
- **Weapons:** muzzle flashes were missing; some sounds were swapped; the order in the two columns; the sign for a weapon that is not ready; shots into the ground; fire that sticks to what it hit.
- **Places:** things on paths ran ahead of where they should be, things flying several circles flew only one, and a few pieces turned about the wrong point.
- **Views and keys:** the camera outside, turning the head, the zoom, reversing, the next weapon of a group, the objectives.
- **Rooms:** the expansion's short films, the formation list, training (it now begins at once and ends in the training room), and the words in the table of results, which ran into one another.
- **Aircraft** climbed onto a ship's deck in ZACK, flew away over it and lost their target. They keep their height, as in the original.
- **Paint:** a star's own camouflage was missing on some mechs.

## How the missions were tested

**The same player in both games.** A program (`mw2/compare/play.py`) that only presses keys, the same ones in the same way, played whole missions in the original (in DOSBox) and in ours (in the page). It read positions, orders and damage from memory on both sides, and pictures were taken whenever an order was done. Medium difficulty, stock mechs, its own mech unhurt in both.

| Mission | Original | Ours |
|---|---|---|
| Falcon trials JILL, MARY | won at 126 and 92 s | won at 61 to 118 and 114 s (one JILL run of 150 s was not won in time) |
| Falcon trial HEID | won at 250 s | won at 114 s |
| Wolf trial JENN | won at 117 and 175 s | won at 101 and 126 s |
| Wolf mission AMY_ | won at 217 s; an earlier run had not left the start after 800 s | won at 148 s; an earlier run had not left the start after 650 s |
| Training TNW1 (an exercise with no fight) | won at 168 s | won at 90 s |
| Campaign mission YELL, from the drop to the dust-off | won at 734 s | won at 578 s |
| Campaign mission ORAN (pumping station, headquarters, dust-off) | won at 833 s; an earlier run ran out of its 800 s on the way out | won at 532 s |
| Campaign mission AQUA (dropship wreck, dust-off) | won at 372 s; one run lost at 203 s when the order to inspect the wreck failed | won at 488 s |

In each, the orders that decide the mission opened, closed and followed from one another in the same way, and the mission ended with the same words after the same time. The times differ because every fight does: both games roll dice, the original draws fewer pictures when much is burning, which spoils its player's aim, and the player itself gets lost now and then. On AMY_ it stood on its starting hill, in both games, until it was taught to walk on when nothing hits.

**Walking and turning, key for key.** The same keys for the same times on AMY_: straight off the hill, two turns and three straights. Speed 8.1 in the original and 8.2 in ours, the same heights on the way down, and after nine seconds the two mechs stood 4 m apart. Turning on the spot reached 100 degrees after 1.47 s in the original, 1.40 in ours; at full speed both turn about 15 degrees a second.

What these runs brought to light, all put right since:

- The structure behind the armour was multiplied like the armour. It counts once.
- On Easy, enemies had three times the armour they should, and friends a third.
- Missiles were counted as whole salvos, so a rack of 120 was empty after 12 missiles.
- A held key swung the body about twice as fast.
- The end of a mission: its words, the three seconds before a key counts, and leaving by itself after twenty.
- The heat bar and the bar beside it had other colours and grew from one side.
- The target box stayed empty for buildings, and the mark for their height stood at their foot.
- Some messages had other words.

**A test pilot** flew all 54 missions in ours: a program inside the simulation with a player's controls, that walks its way there, aims, shoots, inspects and jumps. **It won every mission at least once**, again after the last changes. Its mech took no damage, on Medium. So these runs show that every mission can be won by its own orders and within its time, not how hard it is. Some were won only with a plan: GREE by shooting at the legs, WHIT and UMBE by going for the attackers of the convoy and the train first, PUCE with the star mates sent to attack. CYAN needs the way round to the shell's weak spot (see below). SABL (800 seconds) and two single battles against five stars were often late.

The rules themselves have 246 tests with worlds made up for the purpose (`node tests/mw2.js`).

Found while the expansion was brought in, wrong in the base game too, and put right:

- **Things with 0 hits could be broken.** In the original they cannot; it was tried there. In CYAN the rock shell round the last target fell at one hit. Now, as its briefing says, the weak spot must be found: the vent on its south-west side.
- The player's star could take more mates than its mission allows, and enemies in the trials were one step too easy.
- Turrets and other units without a walk moved from their places.
- Mechs lost speed when they walked down a hill or fell; the speed shown left the fall out, and the height shown had no 200 m limit.
- Mechs start at the height their mission gives and drop in; with the reactor off the drop harms the legs.
- Guards stood still instead of walking their round.
- Jump jets filled up while their key was held.
- Units placed inside a hill stood on top of it.
- The mech lab: its pages for changing a mech, the parts of the lower arm and hand, the running speed (one step low), and the spoken name of each mech.
- The table of results after a mission had other lines and places.

## What was not compared

- A whole mission played by a person from start to end in both. A program played nine in both (above).
- The cockpit camera at the player's own death.
- The base game's debriefing, seen running: the original stops with a black screen there in DOSBox with this copy. Ours is drawn from the front end's files and the words in its program. The expansion's was seen, and is the same table (see below).
- The controller, on a real one.

## Known differences

- **The films' rest in the training room.** Its window shows two films in turn. The original waits for a number of turns of its own loop between them; ours waits a minute (`window_rest`, ours).
- **No network matches.** Trials of Grievance are played against the pilots the mission gives.
- **The horizon** lies one line of 200 higher in ours.
- **Keys.** F10 opens the Rabblings menu, so the original's ordnance view (F10) is one of the views F1 goes through. F11 and F12 work where the browser leaves them to the page; the systems list and H do the same. Keys a player changed in `GAMEKEY.MAP` are not read.
- **The pace of fires on a wreck** goes with the drawing speed in the original; ours goes by 20 pictures a second.
- **Flashes** of shots and blasts light the land in the original when its detail setting is high. Ours has it as an option, off at first.
- **How fast a held key swings the body** goes with the drawing speed in the original: each picture adds a step. Ours goes by 20 pictures a second. The bar for heating (dH/dT) counts by the picture too.
- **How often an explosion hurts.** The original does it with every picture it draws, ours 15 times a second. The loss is the same; an open part has more or fewer chances to break something.
- **Two sounds** of the program were not placed (198 and 241), nor the short cockpit sound 205.
- **Timed convoys.** In UMBE the train is lost about 298 to 343 seconds in when nobody helps, in ours at 418 to 429; in WHIT the convoy at about 174, ours 186 to 218; in PUCE the airport at 510 to 532, ours 530 to 541. Ours leaves the player a little more time.

## The first game's CD

With a copy that holds the CD's image (`MECH2_16B.BIN` and `.CUE`) the front end is complete. Which film runs where, at which place and how (round and round, once, or only while pointed at) was read from every call the front end's program makes to its film player, and stands in `rulesets/mechwarrior2/shell.yaml` under `films`. Then both were walked side by side, the original in DOSBox from the same image: title, landing, register, hall, training room, ready room, star table, mech lab.

- **In:** the opening film, each clan's landing and ending, the register's film, the plasma globes and lamps of the halls, the doors, the table, the archive's projector, the training room's window, the lab's frames and spinning buttons, the globes, emblems and launch sign of the trials, and the CD's songs in the missions.
- **From the title one always passes the clan's register**, as in the original. Without the CD it still goes straight to the hall, as before.
- **Put right on the way:** a star's frames are drawn only for the mechs that are there; the lab's empty weapon rows show dashes; pilots' names are in capitals; the enemy of a trial is Jade Falcon at first, not Steel Viper.
- The image may lie inside a zip: it is unpacked as a stream.
- **All missions flown again** on that copy by the test pilot (its mech unhurt, Medium): 53 of the first game's 54 and 21 of the expansion's 22 won. BRON it does not win: it shoots at the marker that order 12 names in place of the staff vehicles. Its orders were carried out one by one instead (look at the vehicles, then destroy them), and each closed as the mission says. BRAN was won later the same day (below).
- **Found by the review of 2 January and put right:** the expansion stopped in its trophy room after the first mission; its pilots forgot their room and their mechs when the page was loaded again; a saved mission outlived its win and was counted for whoever was on the register; a film's sound ran on after one had left it. Films stand still under the F10 menu, and Space, Enter or Esc skips one.
- Without the CD everything stands still as before.

## The expansion: Ghost Bear's Legacy

Played from the player's own copy (DOS, CD with music and films). It is the same module with `rulesets/mechwarrior2-gbl/` laid over `rulesets/mechwarrior2/`; nothing in the base game's rules changes when the expansion is loaded.

| Comparison point | How it was compared | Result |
|---|---|---|
| Opening view of all 22 missions | Both pictures at the same second after the start, by the shared tool | Same places, colours and light. The large differences are the drop itself: which moment of the landing each picture shows |
| Cockpit with 14 weapons | A mech with 14 weapons put in the pilot's file, in both | Same list, places and colours |
| Rooms, mech lab, debriefing | Side by side | The debriefing is the same picture. The lab turns its mech at another angle |
| Damage over time | One and the same player with keys alone, in both, on BASS, FOST, ASAH, CLAI, GUIN, TIM_ | Alike. Single runs end differently, as in the base game |
| Lids and shells one can be caught on | The player set down on one in the running original | He stands on top, stuck, in both |

**The general test pilot won 21 of the 22 missions, and a pilot made for it the last, BRAN** (its mech unhurt, on Medium). FRAN, PETE and ANDY were won in some runs only; SACH needs the canyon's way round to the wreck (`VIA`), ZACK a pilot who stays on his ship's deck (`STAY`) and shoots down what attacks the jumpship.

All 76 missions of both games were flown again after the second look: 75 won. ANDY was won once in 27 tries (`SEED=26 DES=STM01STD PART=6 MATES=1`), ZACK once in six (`SEED=2`); with nobody helping, ZACK's jumpship is lost after 269 s in the original.

**BRAN can be won** (2 January 2027, `mw2/compare/bran.js`, a Summoner that takes no harm, Medium: 559 s, all orders done). The general pilot never found the way, because two things have to be known:

- **The mech needs jump jets.** The way in is a shaft in the ship's belly, some 100 m above the deck. The stock Stormcrow and Timber Wolf have none. The Nova, Summoner, Grizzly, Executioner, Victor and others do.
- **The way.** The airlock is a lift and carries the mech up to the deck. The friendly turrets shoot the plate off the belly after about half a minute. Jump from the flat part of the deck, go forward under the hull and up through the hole in the floor at Nav Alpha, then left round the wall. Five mechs stand in three rooms. Destroy them first and the reactor last: about 45 seconds later it blows up. A clumsy run back to the airlock took 48, and was won.

An enemy who has lost all his weapons blows himself up when one comes within 20 m (the original's rule, read from the program). In there that takes the whole platform along, so keep away from him.

It is a hard mission in the original too: a mech that stands still on the deck is dead after 20 seconds there, and after 15 to 26 in ours, by the four turrets of the other ship. So one must move, or shoot them first.

Known differences, expansion only:

- The dropship in SACH has a reddish ring round its exhaust that ours lacks.
- A sticking fire is drawn a little nearer to the viewer than it is, so that it is not lost inside the mech (ours).
- The simulator's secret pilots are not in.
- The anti-missile system is switched with Shift+V. The original names a command for it, but no key in its key file; the key is ours.

## Traps that are the original's own

- In the two drone lessons (`tnw4`, `tnj4`), leaving the drone's area after you have been there but before the drone is destroyed means the lesson can no longer be won. The message "Leaving Area" warns of it. The program's rule and the mission's orders both say so.
- Several escort and defence missions run against a clock or against enemies who go straight for what you protect. A fast mech from the star configuration helps a great deal.

## Our stand-ins, marked "(ours)" in the rulesets

- How often the other pilots think (40 ticks), and the longest step of the simulation (9 ticks). In the original both go with the drawing speed.
- How far a passing craft's engine is heard.
- Labels for the ten battle grounds of the Trials of Grievance.
- Shift+V for the anti-missile system (expansion).
- On a controller, zoom is one button: pressed to draw out, pressed again to go back.
