# Aces of the Deep: the original and ours

Built against the DOS floppy release, version 1.0 (its own release notes). The original was run in DOSBox 0.74 on the
player's own copy (a scratch copy, outside the repository), headless under Xvfb, and screenshots were taken there and in
our page at the same screens. The pictures of the original are kept privately, never in the repository.

Same result on every machine: no (the sea runs in floating point, and the time step follows the clock); not offered for
online play.

## What was compared, and how

Round 10 (29 December): a fixed list of points, each taken in the original (floppy 4.27, in DOSBox 0.74 on a scratch copy of
the player's own files) and in ours on Classic from the same files, at the same moment and size (320 by 200), the badge hidden
(`RabMenu.hideBadge`), pressed at the same pixels in both. For each pair a difference picture was made and every difference
named, then fixed or listed below. The pictures are kept privately (never in the repository). Tools: a driver for our page
(Playwright, commands through a pipe), `dbx.sh` for DOSBox (clicks in game pixels, keys, shots), a pairing script (side by side
and the differing pixels).

| # | Comparison point | How to reach it (both) | Result (differing pixels of 64,000; the mouse pointer alone is about 30) |
|---|---|---|---|
| 1 | Main menu | start, Return twice past the intro | the same; ours has the Rabblings button in the pin's place (the standard) |
| 2 | The whole painting | a press off the menu's panel | was missing: now a press off any panel shows the painting alone and the next brings the panel back (as the original) |
| 3 | Single Mission | Main, SINGLE MISSION | the same but for the badge (masked) |
| 4 | Convoy Encounter | Single, CONVOY ENCOUNTER | fixed: the Mission Difficulty (now the shell's own sum, 72% for IXB elite Crescendo as the original), the sunken boxes (two rings), small labels; the animation box now plays the game's own film (CONV.DDA, read in round 10; seen beside the original's, a little paler) |
| 5 | A choice pressed | Convoy, the U-boat Type box | was a step to the next choice: now the shell's own list (GETFROML, "Uboat Type"), Select or Cancel, as the original |
| 6 | Warship Encounter | Single, WARSHIP ENCOUNTER | the same (76%); its film (WARS.DDA) plays |
| 7 | Historic Mission | Single, HISTORIC MISSION | fixed: the list's lit row, the article wrapped to the box with the original's two spaces; its film (HIST.DDA) plays |
| 8 | Realism | Convoy, Realism | was ticks beside labels: now the original's boxes with a blue cross beside their buttons |
| 9 | Briefing | Convoy, Accept | the same (202 pixels, the date and quadrant being the mission's own) |
| 10 | Select a Career | Main, CAREER MENU | fixed: ten places, "N - [empty]" (PS.EXE 0x75AD); the player's own saved careers listed by their titles |
| 11 | New Career | Select a Career, New | fixed: the arrows' greys, the emblem's box, the period's list ("Select start date") |
| 12 | Assignment | New, a name, Select | fixed: no "This is your first command." here (the original keeps it for the first patrol's orders) |
| 13 | Career menu | Assignment, Continue | the same |
| 14 | No Save? | Career menu, WAR PATROL (a career not saved) | was missing: the shell's own question (TWOBUTTO), Yes or No |
| 15 | War Patrol orders | No Save?, Yes | fixed: the first patrol's words ("This is your first command.  Your orders: ... " and the remark last), wrapped to 135 |
| 16 | Hall of Fame | Main, HALL OF FAME | the same but for the badges (masked) |
| 17 | Top Missions, Top Careers | Hall of Fame, each | were empty: now the player's own (TOP_MISS.DAT, TOP_CAR.DAT read) with ours, ten rows, "---" for the empty, the first lit |
| 18 | Top Commanders | Hall of Fame, HISTORIC ACES | fixed: the names in the list, his words wrapped to the box, his own picture (masks on the pictures are ours) |
| 19 | Vehicle preview | Main, VEHICLE PREVIEW | fixed: the shape broadside, bow to the right, to the scale of the 100 m bar, the bar drawn, the pad not drawn over, the first's Previous greyed; left: the shape's colours paler than the original's |
| 20 | View Career | Career menu, VIEW CAREER (a career loaded from the original's own save) | was a page of text: now rank and name, the four boxes, the ships sunk by date, kind and tons, the award's picture |
| 21 | Nightclub | Career menu, NIGHTCLUB | was always "It's quiet": now the rumours of the last weeks from the player's RUMORLOG.DAT, Next to the last |
| 22 | Loading, the start at sea | War Patrol or Convoy, Accept | fixed: a mission starts in the control room with the status line on (as seen); ours shows no "Loading Simulation" box (it loads at once) |
| 23 | Control room (F1) | at sea | fixed: the room is the boat's own (CONTROL0 Type II, CONTROL1 Type VII, CONTROL2 Type IX: the original does not pan), the tube shaded as the original's, each room's dials placed; DUK reads 999 in deep water in both (ours: no shallows near ports yet) |
| 24 | Periscope (F2), both powers | F2 | fixed: the stadia line and scale, the cross and the bearing tape (2 pixels a degree, the bearing off the bow) read pixel by pixel; the horizon at 63 |
| 25 | UZO (F3) | F3 | fixed as the periscope's (its own places), the tape in its framed box; the horizon at 93 |
| 26 | Bridge (F4) | F4 | fixed: the eye two metres over the deck, the horizon at 99, the shapes' shading darker; left: the tower's front is smooth in the original, faceted in ours |
| 27 | Chart (F5) | F5 | fixed: the status line in red (palette 254), the target panel from the ship pointed at, heard contacts as orange bearing lines to their range |
| 28 | Navigation map | the globe on the chart's bar | compared in round 9 |
| 29 | Torpedo room (F6) | F6 | was bars and text: now each torpedo a slot with its type's own picture, the types' big pictures over cards of the game's words |
| 30 | Damage (F7) | F7 | fixed: nothing over the picture while unhurt |
| 31 | Log (F8) | F8 | fixed: "No log entries." where the original has it (the crew's words are not logged) |
| 32 | Notes (F9) | F9 | fixed: the port, BOLDs, the next sunset, "none" |
| 33 | Each station's bar | each station | fixed: every station has the original's own tabs (3 to 7, centred) |
| 34 | Instrument popups, crew report popups | the bar's dials, any report | compared in round 9 (matched) |
| 35 | An aircraft's attack | a late-war convoy (Defeat), air cover, VIIC, surfaced at flank toward the convoy | seen: "Plane spotted!", the time compression dropped to 1x, the crew did not dive on their own, and both runs seen damaged the boat (Bridge Hatch, then Pressure Hull, which sank her); ours now drops the stick across her |
| 36 | Shelled by escorts | the same run, near the convoy | seen: "We are being shelled, sir!", splashes, then "Pressure hull damaged!" (ours: as round 9 read) |
| 37 | A torpedo attack and the counter-attack | round 8's run (convoy encounter, Opening Moves) | compared in round 8; the chart's heard contacts fixed now |
| 38 | Game Over | the boat lost | fixed: the whole screen red, the words in the raised box alone, "Game Over." on its own line |
| 39 | Patrol Summary | after a mission | fixed: the shell's own format (the date, the boat, KILLED IN ACTION!) |
| 40 | Medals, ranks, newspapers, the port | a war patrol out and home (round 12: a career's patrols in DOSBox, the simulator's report given to the shell, below) | filmed and matched: the port going out (new to ours) and home with its crowd, band, smoke and pennants, the paper and its insert, the Knight's Cross ceremony; the rank's ceremony filmed, its parts and glints read and drawn, its film not decoded right in ours (open) |
| 41 | Abort (Ctrl+D) | at sea, Ctrl+D | was an instant end: now the original's ABORT MISSION? YES / NO; YES goes to the main menu, the patrol not counted (seen: the career stays as it was) |
| 42 | Radio messages | a war patrol, F8; the voice tubes' Radio Room | the Radio Room is the F8 page (seen); a message waits while the boat is deeper than 8 m (read); none was seen arriving in DOSBox (open) |
| 43 | War Patrol orders from a loaded save | Select a Career, Load, WAR PATROL | fixed: no No Save? question for a career just loaded (as the original) |

**A convoy encounter in motion** (same choices: Type IXB, elite, small pack, small convoy, heavy escort, day, clear,
the opening moves): the original's chart at the start, after one and after three minutes of fast time, beside ours at
the same moments. Matched since: the start (surfaced, stopped, the convoy about 30 km off), the chart's 20,000 m scale and
its 28 km ring, the whole convoy plotted as short strokes along each ship's heading, the periscope used on the surface,
the status line off. Matched since: the U-boat and target panel (the game's own words in the simulator's own 4x6 font,
the figures in counter cells, placed and coloured from the original's screen), and the control room (the original's F1
is CONTROL2 with the periscope's tube in front, which is in none of the game's pictures: ours draws the tube to match;
CONTROL0 and CONTROL1 are a tap at either edge). Still different: the escorts sweep wider across their stations in the
original; ours now sweeps 1,400 m each way over nine minutes (its size guessed, not measured). The attack and the escorts' response were not reached in
the original (its time compression keys were not found from outside).

Not compared yet: the hall of fame, the vehicle preview, the realism screen against the original running, the port and
award ceremonies (the original has animated port scenes, medal and rank films: not in ours), the radio room, the original
at sea in motion (ships, escorts, aircraft), and the sound.

## What plays the same

- **The menus**: every screen is the game's own layout (.TEM) on its own picture and palette, in its own fonts; buttons
  lead where the layouts say; Enter and Escape press the buttons that carry those keys; the choices cycle through the
  game's own word lists (a right press steps back).
- **The career** (followed in SHELL/PS.EXE): the parts of the war and their dates; a new commander as an Oberleutnant in
  the boat type given out then, with a boat number and a flotilla thrown as the program throws them; the patrol's score
  (merchants' tonnage, escorts four times, warships), times the realism factor and the part of the war's share, less a
  quarter for a lost boat; the days in port; the five medals' rules, one step a patrol; promotion only home with no medal;
  newer boats offered by the program's weights; the crew's green, veteran, elite; flotillas moving with the war and their
  bases; the war's end. The program's own random number throw is used.
- **Realism**: the eight boxes, Combat Level and Sailing Model, each with the program's share of the factor, and its three
  defaults; the factor shown as the original shows it.
- **The boats and ships**: every figure the tables hold (length, beam, speeds by order of the telegraph, test depth, fuel,
  tubes and reloads, torpedoes' speeds, runs and warheads, ships' tonnage, sizes and speeds, escorts' depth charges,
  aircraft's speed, range and load) is read from the player's own tables.
- **The war patrol's map**: the bases, patrol areas (weighted by type and part of the war), grid squares, air bases and
  their aircraft by part of the war, and convoys from the game's own convoy rules and routes.
- The station keys F1 to F9, Ctrl+I the status line, Alt+B blow all tanks, time compression up to 4096 times.
- **The keys** are now the manual's quick reference [M1, M2]: 1 to 6 the telegraph (back, stop, a third, two thirds,
  full, flank), Ctrl+1 to 6 fire a tube, Space select target, arrows and Numpad 4/6 rudder, Numpad 5 level, Numpad 8/2
  and Up/Down depth, Comma and Period turn the view, Z zoom, P periscope depth, Alt+P raise or lower the scope, C crash
  dive, S surface, + - and Enter time, H heading to view, V view to heading, D deck gun, B F O reports, I identify,
  Backspace repeat, Ctrl+P pause, Ctrl+D abort, Ctrl+O menu, Ctrl+R BOLD (the program's decoys, below).
- **Time compression** (seen running the original in DOSBox): keypad + doubles it, and keypad - doubles it too (the
  program's own quirk, kept off ours: our keypad - halves); the main keyboard's - halves it; the clock's tab opens a popup with
  its arrows. The status line (Ctrl+I) reads as the original's: "Course 025 Speed 11 Depth 000 / DUK 999 Comp 0008x", two red
  lines at the chart's top left, one green line in the control room.
- **Dud torpedoes** (game, SIM/SUBSIM.EXE 0x23754 and 0x2AF70, table at 0x793B0): the program's figure for each part
  of the war, out of 1024 (700, 200, 100, 48, then 32); three quarters of it fail on striking, a quarter go off on the
  way; the Combat Level takes off a half (Easy), a quarter (Medium), an eighth (Hard), nothing (Expert); only with the
  Dud Torpedoes box ticked. A torpedo the program marks unarmed is always a dud.
- **Vulnerable Boat off**: the boat takes no harm at all (the manual: invulnerable) [M1].
- **Sinking** (game, SUBSIM.EXE 0x2FD3F, 0x238F1, 0x23AC0): a ship's strength is her tons / 8 less a third, plus a throw
  under half of it; a torpedo takes 800 and a throw under 400 off it (more on the easier Combat Levels); at nothing she
  sinks, and a ship still afloat sinks anyway one time in about seven (Easy one in four, Expert one in ten); a shell takes
  20 to 39. Merchants by the program; escorts and warships by the same rule (ours: theirs not read). Our flooding then
  plays her going down.
- **The deck gun's aim** (game, 0x1311C): the Combat Level's error on the gun's elevation and bearing, and its own damage's;
  over 90 damage it cannot fire. Ours: the elevation's error turned into metres, the crew's spread, the shell's fall.
- **The escorts' ASDIC** (game, SUBSIM.EXE 0x16774, 0x36D2C): a ping each 5 s, a beam 4 degrees each side; 2,500 m on a
  boat beam-on down to about 230 m end-on near the surface (more the steeper she lies below), nothing steeper than 25
  degrees or shallower than 4.5 m, half the pings lost astern, cut by the weather and by water stirred by charges for 4
  minutes within 2,500 m (the program's water stirred is the BOLD decoys', not the charges': read in round 7 as the
  charges', put right). Ours: how far each side of the bow an escort sweeps with no contact (80 degrees) and the chance
  a ping aimed at a held contact finds her (0.9); escorts deaf above 12 to 20 knots.
- **The escorts' hydrophones** (game, 0x16F20): a boat deeper than 7.5 m, heard by the program's own table of reach by
  her speed, less its figure for her depth: a boat at 2 knots, or below about 200 m, is not heard at all. The manual's
  merchants' masking and the listener's own speed stay on top of it (documented; ours).
- **The firing computer's errors** (game, SUBSIM.EXE 0x3AD7C; floppy and CD alike): thrown once when a target is locked:
  her range up to 11% too long, her speed up to 28% too fast, her course up to 23 degrees off, all at 5 km and less nearer
  in proportion, none within 250 m; an elite crew a quarter less, a green one a quarter more; Medium a quarter less,
  Expert a quarter more, Easy none. They do not shrink as she is watched (the manual's "improves with time" is the crew's
  experience over a career): our earlier shrinking is used only by Sea. The program's cap on the speed (9/8 of her top
  speed) is not applied yet.
- **The lookouts** (game, 0xD1E0): the boat sees farther on the easier Combat Levels, Easy a third farther than Expert.
- **The escorts' hunt** (game, SUBSIM.EXE, aotd/aotdhunt.js, sea.yaml tactics; floppy and CD alike): each escort's state moves
  only by the program's own table (0x72C50) on the program's events: a sighting (SURFACE_ATTACK), an ASDIC or hydrophone
  contact (SONAR_SEARCH), a radar contact (CHASE_RADAR_CONTACT), a torpedo's hit sending the near escorts to the point
  (DIRECTED_SEARCH), the run (DEPTH_CHARGE_ATTACK), the box search, back to station. In the sonar search she closes at
  12.5 kn (10 with a partner); the run starts when the point is within 60 degrees of her bow, within 30 s at her top speed,
  her throwers are ready and the fix is under 5 minutes old, led by the boat's own speed and course when it is under a
  minute old; she rolls one charge as she starts it and runs flat out. On arriving she drops the full pattern: four
  throwers' charges thrown out about 50 m at 60 and 90 degrees each side and one rolled, set at 25 m for a shallow boat, from
  25 m to as far past her as she is below 25 m down to 65 m, else within 40 m either way; the throwers then take 10
  minutes to reload (100 charges, six counted a pattern). Her ahead-thrown weapon (from the fifth part of the war, by the
  program's chances) fires sixteen bombs about 400 m ahead when she is 350 to 450 m from the point, or instead of the
  pattern when the boat is 50 m or more above its setting; it reloads in an hour. After her pattern she hands the attack to
  her partner, or begins a box search 10 s later, legs growing by 800 m with a right angle each. Partners: the nearest quiet
  escorts join a hunting one (at most three, and no more than the part of the war), come up at full speed, abreast within
  200 m, then circle the point at 500 m while she attacks, or (a convoy with a support group) creep at 5 kn; a partner
  nearer the contact with her throwers ready takes the attack. She gives up after the program's time by her crew and the
  part of the war (5 minutes for a green crew early in the war to 5 hours for an expert one at the end; the Combat Level
  takes up to 30% off). ASDIC and hydrophones are deaf above 16 kn. Radar by the part of the war (none, then 2.8 km, 5.6
  km, 37 km and 55.6 km sets, half the escorts the better one), its reach cut by the target's height (a surfaced Type VIIC
  13.9 km on the 37 km set, a raised periscope 6.2 km) and the radar horizon. "Depth charges in the water!" (or "Whistle
  bombs") when an escort drops within 250 m of a boat deeper than 30 m with her hydrophones working.
- **Aircraft's attacks** (game, 0x3FFBC, 0x409F0): opened out to 3 km when not lined up, down to 50 m, lined up within 15
  degrees, the run from 2 km at 222 km/h (or slower if she is), the stick from 1 km: up to four charges set at 25 m spaced
  50 m along her track, one bomb a pass, her guns while lined up on a surfaced boat; pass after pass until her load is gone;
  she leaves beyond 185 km.
- **Sighting by eye** (game, 0x36F90, 0xF0BC): every step, by the boat's height above the water (SUB.DAT: surfaced 4 to 6
  m, a raised mast 1 or 2 m) against the day's visibility: 58 km times the season's share, less an eighth for each step of
  weather and the sea's share, times the daylight, and 2 km more; the program's own table (0x76FBC) of the share of that
  for her size; a merchant's lookouts at one and a half times as far (they report to the convoy), a warship's as an
  escort's. An escort sees a surfaced Type IXB about 22 km off on a clear day.
- **Depth charges' harm to the boat** (game, 0x1E010, 0x2410, 0x23B0, 0x2984; only with Vulnerable Boat): from the charge to
  the nearest of three points along her hull (bow, middle, stern); within 60 m she is pushed up or down away from it by 60 m
  less the distance (past the bottom she lies on it, 0.5 m above the sea's depth less 5 m, and no charge pushes her while
  she lies there: 0x12D9C); within 20 m she is destroyed; else 600000 over the distance in cm in points to the compartment
  the charge lies toward (0x23B0 by its bearing), less the compartment's armour (50, the bow compartment 1000), to one of its
  parts by the program's table of chances (0x713C4). No deepest setting was found in the program (the manual's 150 m early
  in the war is kept as a checked hint, marked so in sea.yaml).
- **Ramming** (game, 0x23C38): points by the Combat Level (Easy 20 and a throw under 40, Medium 20/50, Hard 40/60, Expert
  60/40) to one of four parts thrown, the boat pushed 20 m and a fifth of a metre a point deeper.
- **BOLD** (game, 0xBF50, 0x38CD4, 0x79440): the boat carries 12 decoys when a throw under 1024 falls under the part of the
  war's figure (none in the first three parts, then 400, 800, 900, 1000, 1000); released only deeper than 4.5 m (Ctrl+R),
  each stirs the escorts' ASDIC and hydrophones within 2.5 km for 4 minutes; "Sorry sir, we have no BOLD."
- **The box search's turns** (game, 0x15384, 0x16030): a quarter turn to starboard when the escort has a partner and is not
  one; otherwise to the same side all her life, by a bit of where the program keeps her (ours: a bit of her name).
- **A partner's station** (game, 0x15878): 1.6 km off her leader's port beam.
- **The ahead-thrown weapon's bombs** (game, 0x1E2BC): made as depth charges that sink 6.7 m/s (a charge 3 m/s), set to 325 m.
- **The menus' choices** start on the last mission's, as the original's: read from SIMIN.DAT (the shell's mission record,
  PS.EXE 0x64DDA: sub +0x41, crew +0x47, convoy +0x49, warship +0x4B, escort +0x4D, air +0x4F, pack +0x51, time +0x53,
  weather +0x55, the part of the war +0x06).
- **The bar of tabs** (seen in the original): on the chart seven (control room, the crew's voice tubes, telegraph, compass and
  rudder, clock, depth gauges, the globe's navigation map); in the control room three (crew, stopwatch, clock), centred;
  the voice tubes' menu (Chief Engineer, Engine Room, Sound Room, Torpedo Room, Watch Officer, All Stations, Radio Room)
  centred on the screen. Ours opens the same tabs; the telegraph, compass and gauges open as menus, not the original's
  instrument popups.
- **The firing computer's guessed speed** is never more than her top speed and an eighth (0x3AF65).
- **Air cover in a single mission** (game, 0x2E004, 0x1A2B0, 0x36538, 0x77D0; the menus write the choice to the mission's
  byte +0x4F, PS.EXE 0x4D5C): "yes" gives the convoy a carrier group 4.1 to 8.2 km off: an escort carrier in service, one to
  four cruisers and two to five escorts (twice as many one time in two). When the convoy reports a contact (a hit, or a
  merchant, warship or aircraft sighting the boat; at most once in 5 minutes) one of the three escorts nearest the point,
  the first quiet one, is sent to it, and the carrier launches a Wildcat-type aircraft (PLANE.DAT 62), and from the fifth
  part of the war an Avenger-type (63) too, once for each of its last four contacts. With no escort carrier in service in
  that part of the war there is no carrier group. "no": none. (Earlier ours read 0x19944, the crews' quality roll, as air
  cover: put right. The crew roll is used for the escorts and warships, as the program does.)
- **The CD's historic missions** are set from the CD's own saved set-ups (SIM/SAVE/HISTnn.SAV): the boat's type, course and speed, the date
  (the article's, or the night before), the part of the war, the time of day, every merchant by her own row of MERCHANT.DAT
  in her saved place in the convoy, every escort by her ESCORT.DAT row and place, the escort carriers (HMS Audacity with
  HG.76; the Block Island's group of a Bogue class carrier and four escorts, with no convoy), the convoy's speed, and where
  the convoy lies from the boat (within 30 degrees of each article's own bearing but for Kretschmer's, whose article's
  "north" is the other boats', not the convoy).

## What is ours, and why

| Ours | Why | Where |
|---|---|---|
| Read from the simulator since (checked against the floppy's program 4.27 and found again in the CD's 4.30): the escorts' states, events, attacks, patterns, box search, give-up times and radar, the aircraft's runs, the firing computer's errors and its speed cap, the torpedo loads (LOADOUT.DAT), which escorts and warships sail in each part of the war, each merchant's tonnage, a torpedo's first part of the war, the dud chance, ships' strength and sinking, the deck gun's aim, the lookouts' reach by Combat Level (game). Read in round 8: sighting by eye, the convoy's report, air cover, depth charges' harm and ramming, BOLD, the box search's turns, a partner's station, the ahead-thrown bombs' sinking. Read in round 9 (below, "Round 9"): the aircraft's release, the guns (escorts', aircraft's) and a shell's harm, the hedgehog's fuse, what damage does and the water in the boat, contact broken. Read in round 10: the bilge pumped into the tanks below 175 m (0x121A6). Seen in round 10: the aircraft's sticks fall across a surfaced boat (the release as read would drop them short; kept as aim: read). Still ours: the water's weight on the boat, when a merchant's crew say "What gall!" (on her first shot, ours), ships' flooding (their strength and sinking are the program's; how long a ship takes to go down is ours), the battery's and fuel's use at each speed (the program's effects on them are played; the base rates are ours, from the published figures) | the routines for them not read yet | aotd/aotdhunt.js, sea/*.js, rulesets/aotd/sea.yaml |
| Convoy and escort sizes for each choice, the date and quadrant of a single mission (the mission's difficulty is the shell's own since round 10) | the program's numbers not read | aotd/aotdgame.js, aotdrooms.js |
| The draught of each boat, its test depth (85% of the table's deepest) | not in the tables as read | aotd/aotdgame.js |
| Damage: the 36 parts and their names are the game's; where each lies, how strong, how fast mended | the program's damage model not read | rulesets/aotd/damage.yaml, sea/damage.js |
| The instruments' dials' centres and scales, where the telegraph's sectors begin and end, which crew member speaks a report, the navigation map's colours (sampled from its screen) and its panel's boxes, the air bases' reach drawn as its blue rings; the few keys not in the manual (0 the radio room, 9 the torpedo camera, G head home, A anti-aircraft) | placed by eye on the original's screens; every key also has a tab or a press, for touch | aotd/aotdstations.js, aotdmain.js |
| Controller: the buttons of docs/CONTROLLERS.md, a frame on the menus' buttons, an Orders panel, letters on screen for a commander's name; the sea is held while Orders is open | the original had keyboard, mouse and joystick pointer; ours | aotd/aotdpad.js |
| The radio room is key 0, the torpedo camera key 9 (the manual puts the camera on F10); the career saves are also kept in the browser, and one loaded from the player's GAMEnn.SAV is written back as a file to download | F10 opens the Rabblings badge in every game (Master Rules) | aotd/aotdmain.js |
| The F4 view is the world alone (BRIDGE.SCR is not drawn over it) | the original's F4 shows no picture over the sea; where BRIDGE.SCR is used was not found | aotd/aotdstations.js |
| The needles in the control room, the chart's colours and plot, the torpedo room's tube marks | placed by eye on the original's screens | aotd/aotdstations.js |
| Classic sea and sky: SEA.BMP's first picture laid over the flat sea (one 160 pixels to 64 m) and SKY.BMP round the sky; how the original lays them (its perspective, the other sea pictures by the sea state, the bow waves) | not read | aotd/aotdview.js |
| Ships' names | the game gives its ships none that were found | sea/ships.js's made-up names |
| Which sound file plays for what | read from the files' names | aotd/aotdsound.js |
| The status line starts on (seen in round 10: on, in the control room) | matched | aotd/aotdmain.js |

## The two releases

Either copy loads; the release is told from LANGUAGE.TXT's own line and shown to the tests (`aotd.version`).

| | Floppy | CD |
|---|---|---|
| LANGUAGE.TXT | Version 4.27 sim, 4.7 shell | Version 4.30 sim, 4.8 shell |
| Programs' dates | 12 Oct 1994 | 27 Oct 1994 |
| Release notes | README, "Version 1.0" | INSTALL/ENGLISH/READ.ME, "Version 1.0 CD" |
| Historic missions | 10 | 16 (HISTORIC.LST), with SIM/SAVE/HIST00 to HIST15.SAV |
| Opening film | INTRO/*.DDA | INTRO/INTRO.DFL (a FLIC) and INTRO.RAW |
| On-Line Manual | none | OLM (articles, photos, films) |
| File names | SUBTYPE.ST# ... | SUBTYPE.ST_ ... (no # on a CD): read as the floppy's |

The same in both: AOD.DYN, SHELLVOL.DYN, every table (ESCORT, MERCHANT, TORPEDO, SUB ...), the 52 shapes (the CD's
SHAPES.VOL holds them unpacked). The CD's SUBSIM.EXE and PS.EXE were rebuilt: 1,435 of the floppy's 1,865 routines are the
same instruction for instruction; the rest moved or were tidied by the compiler (the CD calls one helper for a throw under
n, which is the floppy's throw % n). Every rule this game takes from the program was checked against the floppy's
(addresses in docs/AOTD-FORMATS.md are the floppy's) and found again, figure for figure, in the CD's (tests/aotd_cd.js):
the dud table, ASDIC, hydrophones, the escorts' states, the lookouts' reach, a torpedo's harm, the career's and realism's
shares. Text changes: the CD's LANGUAGE.TXT adds "out of compressed air" at the end of its DLG list; SHELL.TXT puts the
date as day, month, year and names the lost or decorated commander in its own sentences; TOP_COMM.LST mends a comma.

## Taken from the manual

Sources: [M1] the Aces of the Deep manual (Dynamix 1994), sierrahelp.com, Aces_of_the_Deep_-_Manual.pdf; [M2] the
Command: Aces of the Deep manual (Dynamix 1995), archive.org text. Summarised, not copied. Rules resting on them alone
are marked so in rulesets/aotd/sea.yaml.

| Rule | Status | Where |
|---|---|---|
| Crash dive goes to 150 m [M1] | documented, not yet found in the program | rulesets/aotd/sea.yaml crash_depth |
| Depth charges early in the war set no deeper than about 150 m; deeper later [M1] | 150 documented, not yet found in the program; 250 from period 5 ours | sea.yaml depth_charges |
| Keys as listed above [M1, M2] | documented; the program's key table not followed | aotd/aotdmain.js |
| Vulnerable Boat off makes the boat invulnerable [M1] | documented; the realism bit (0x40) is the program's | aotd/aotdsea.js |
| ASDIC hears an end-on boat less well; a third speed is quieter; merchants' noise masks the boat; hydrophones poor below 200 m; silent running about 2 knots [M1] | the ASDIC and the hydrophones now the program's (above), which bear the manual out; still documented only: the masking and silent running's 2 knots; applied before: 200 m and 2 kn as the manual says, the shares (0.4 end-on, 0.6 at a third, 0.35 masked within 1500 m, 0.5 deep, 0.5 silent) ours | sea.yaml detection, sea/escort.js |
| Combat Level changes visibility, accuracy of the TDC, damage, radar detection and the chart's detail; the TDC gets better with the crew's experience [M1, M2] | documented; found in the program since: the dud cut, the deck gun's aim, the torpedo's and shell's harm and the lookouts' reach (game); the rest applied with our figures (how far the boat is seen, radar's reach, the damage to the boat, the TDC's errors, the chart: Easy and Medium the whole convoy, Hard its merchants, Expert what is seen or heard; green, veteran, elite crews' TDC) | sea.yaml combat_level, crew_tdc |
| Escorts' radar | now the program's (above, 0x37270 and its own tables at 0x793F0, 0x76FBC, 0x76FFC); RADAR.DAT is loaded but no use of it was found; the aircraft's radar is still ours | sea.yaml tactics.radar_*, detection.radar_air_m |
| The deck gun is poorer under time compression (README, the release notes) | documented, not yet found in the program | aotd/aotdsea.js |
| Most merchants sink with two hits [M1] | documented; our flooding gives about that | sea/ships.js |

## Classic and Rabblings

One option, Sea (Original / Rabblings), starting on Rabblings as the engine owner decided for new graphics. Original:
the game's own shapes (SHAPES.VOL) on a flat sea and sky in the weather palette's colours. Rabblings: the shared waves and
sky, our Sea models for freighters, troopships (the freighter), tankers, corvettes and sloops (the Flower corvette),
destroyers and frigates (the destroyer), the patrol boat (the armed trawler) and the Type VIIC and IXC U-boats; the
cruisers, battleships, carriers, aircraft and the Type II are the game's own shapes on both sides until we have models
(listed in the project's art needed for Aces of the Deep). The menus and stations are the original's on both sides.

## Nazi symbols left off

The engine owner's rule: none anywhere, on either side, screenshots included (aotd/aotdmask.js). Found by looking over
every picture of the menus: the cap eagles, Knight's Crosses and Iron Crosses, and the breast eagle on the hall of fame's
painting (BEST.SCR) are filled from the colours round them; the cap's badge on the career screen (CAREER.SCR); the
standing officer's breast eagle on the debriefing painting (BRIEF.SCR); the caps' badges in the nightclub (RUMOR.SCR); the
war badge's eagle cut away (AWARDS.BMP, PINS.BMP, PINS2.BMP); the Knight's Cross's centre filled with the cross's own
colour (AWARDS.BMP); the war ensign (GERMFLAG.BMP, BFLAG.BMP) not drawn at all; the historic aces' portraits (SUBACES.BMP,
caps and neck crosses), the admiral's portrait (DOENITZ.BMP), the collar's cross (RANKPART.BMP 15 to 17), the crew's
caps at the stations (FACES.BMP 4, 5, 14, 15) and the newspaper's photograph of officers (INSERTS.BMP 3, INNERPIC.BMP 3)
are filled flat (crude blocks: better art is wanted). The 3D shapes were checked: none has a flag (no plain red, white
and black faces; only the flare is red). The films (DDA) are masked frame by frame (aotdmask film); the port's ensign (GERMFLAG.BMP) is not drawn in Plain. An
opt-in for historical markings is offered as the Markings option (Plain or Historical) in the Rabblings menu, off by default (RabAotdMask.optIn).

## The Library (the CD's On-Line Manual)

From the player's own CD: the CD's main menu (MAIN_CD) with its ON-LINE MANUAL button opens our Library, laid out as the
manual's own menus (its rooms, read from its scripts' heaps): the contents on the manual's contents screen (the U-boat),
History (the periscope's view; the U-boat war, theatre comparison, the U-boat force, equipment), Game reference (the
officers at chess; the tutorial, ashore, at sea, tactics), Appendix (the control room; support, credits on the manual's own
eight credits screens, bibliography, glossary), Maps (the globe; the main map and the period map), Interviews (the film
strip; the eight commanders' portraits and the newsreel's ship) and the U-boat's two sides, each on the whole screen the
manual's own room uses. Each article is all its screens' words flowed as one (where the manual cut a sentence at a screen's
end it runs on), each screen's photograph beside the words where that screen begins, laid out in columns the size of the
screen and turned a page at a time (two columns on a wide screen, one on a phone). Between The Wars' second part is named by
its own heading, German Naval Grid Chart (the manual titles both parts the same). In the player's language where the CD has
it (English, French, German). Ours: the layout, the menus' labels, the order of the chapters under each menu (by the
menus' buttons' names; Theatre Comparison put under History), short labels with popups, every button tappable. Left out:
Sierra's catalogue of its other games and one of its screens (1111), test pages, drafts and another game's design document;
the films (.RBT, Sierra's Robot: not read yet; each link to one is listed as not shown); the book's own frame (screen 1)
and paper (111) are not drawn behind our pages.

Nazi symbols: every photograph the manual shows (187) and its thirty whole screens were looked over (none of the screens shows one). Filled from the colours round them: caps' eagles,
Knight's and Iron Crosses at the neck and on the chest, breast eagles, flags that may be the war ensign, the war badge's
eagle on the game's own screens (aotd/aotdmask.js, OLM). Left out as mostly such a symbol: the four Knight's Cross
citations under their eagle, the war badge, a pile of books under a swastika title, a photograph of Hitler with officers,
the Hall of Fame painting. A photograph not looked over is not shown.

## Historic missions

Each mission is set from its saved set-up, SIM/SAVE/HIST??.SAV (round 17): the boat's type, place, course and speed, the
date, the part of the war, the time of day, the convoy's ships and escorts. The CD has all sixteen loose (HIST00 to HIST15).
The floppy release has ten (HIST00 to HIST09; its list's titles and articles are the CD's first ten) on its install disk 3,
inside RESOURCE.002; an installed copy may lack them (the owner's does: no SIM/SAVE at all, and the original itself then
opens an empty sea, seen in DOSBox). With the CD's HIST00 to HIST09 put beside the floppy's files, the floppy's simulator
4.27 plays them (seen: the Tutorial). Without a save ours builds the mission from its article in HISTORIC.LST and tells the
player that the set-up file is missing. Still ours with a save: the convoy's course where the article gives none (the save
holds no course that was found: listed for a reading of the simulator).

## Training missions

The shipped original cannot reach them, in either release (round 17). Found: TRAINING.TEM (a screen), TRAIN.ST# (three
titles) and TRAINTXT.ST# (their descriptions). Not found: a button to that screen (no screen layout, loose or in
SHELLVOL.DYN, carries action 2010; the Single Mission menu in DOSBox offers Historic, Convoy, Warship and Return only; PS.EXE
handles 2100, 2200 and 2300 and has no 2010), a set-up (no TRNG file on either copy, none in CHUNK.INF's install list), or
code that would load one (SUBSIM.EXE has the name "SAVE\TRNG??.SAV" in its file-name builder at 0x1FA3C, but loads a set-up
only for mission types 0, historic, and 5, a saved game; type 1, training, places the player's boat and nothing else).
Leftovers in the original.

**Round 18: playable as ours (the owner's wish), Rabblings side only.** Checked again across the floppy, the CD and the
owner's floppy archive: what exists is TRAINING.TEM (2010: "TRAINING MISSION", a roster of TRAIN.ST#'s three titles, Up and
Down, the chosen one's words from TRAINTXT.ST#, an empty film box, Select 2600, Realism Panel 2500, Cancel 2000; the same
shape as the Historic screen), TRAINING.CRN, and the two word lists (on the floppy's install disk 2, RESOURCE.001, too); the
three lessons are Shakedown Cruise, Torpedo Run, and Escorts and Air Cover. No TRNG save anywhere (CHUNK.INF lists none;
neither copy nor the archive has one), and SUBSIM.EXE's mission type 1 has no set-up code of its own (0x2DBBC's table sends
types 0, 1 and 5 past every set-up: they come wholly from a save). So it is case (c): the screen and the words only.
Ours: a Training option (Classic None, Rabblings Ours). With it, Single Mission has a TRAINING button (where Return was,
Return under it) to the original's Training screen, drawn from the player's TEM and word lists; each lesson is ours, set up
in rulesets/aotd/training.yaml from what its words say: the Shakedown (a crash dive, two minutes at periscope depth, surface),
the Torpedo Run (three of MERCHANT.DAT's smallest at anchor: one by torpedo at periscope depth, one by torpedo surfaced, one
by the deck gun), Escorts and Air Cover (a fleet of six with two escorts and aircraft, dummy torpedoes that strike without
exploding, practice charges that harm no one; three dummy hits). A lesson's parts are said as they are done; it goes in no
hall of fame. Classic stays as the original: no button.

## Spoken orders

Command: Aces of the Deep (1995) added voice control; neither of the player's copies (the floppy 1.0 and the CD 1.0) has
it. The CD's On-Line Manual is shown in the Library (above). Ours: an optional Voice setting (off at first; its popup says some browsers, Chrome among them, send the
speech to the browser maker's servers; we store and send no sound), a Mic button to start and stop listening, and the
words in rulesets/aotd/voice.yaml (English and German; ours, the original's word list not being in this copy), each
going to the game's own orders. The shared part is input/voice.js, for any game.

## Round 18 (30 December): the last five read from SUBSIM.EXE and PS.EXE

1. **The depth under the keel, and land** (0x112D0, 0x113B4, 0x34064, MERIPAR.DAT): the simulator copies 35 by 23 squares of
   DEPTHMAP.DAT round the boat's square and weighs the 23 by 23 nearest, 23 - |dx| - |dy| each. On deep water: 600 m less 16 cm
   a weight of the squares not deep, 200 m at least; on the shelf, from the weight s of the land squares: 226 m - 9 s cm
   (over 200 m: 200 m - s), from 2289 on 45 m - s cm, from 4500 on 0; on land -1. Her bottom is that less 5 m; the status
   line's DUK is it less her depth, 999 past 400 m (0x3B024). The square comes by the program's own projection: longitude in
   minutes times 2048 from 100 W, times 2239 over 0x1085FFF; latitude by MERIPAR.DAT's meridional parts (8 minutes a step,
   72 N the 540th), 1400 down to 1 (0x4F70C's sharing, its quotient truncated). Ours now reads both: **off Lorient DUK 181**,
   the original's figure on all three starts (Kiel 75, Brest 194). Our fitted projection lay 6 pixels west of the program's
   (why the close chart's land cells "did not line up" in round 16); with MERIPAR.DAT the program's own is used everywhere.
   Deeper than her bottom she lies on it, stopped (0x2482, 0x12D9C; DLG 60 "We have hit bottom", DLG 47 "We ran aground"
   above 4.5 m), and she cannot sail on into water shallower than she draws (the program stops her every tick). Checked
   headless (tests/aotd.js, aotd_play.js); the 181 is the DOSBox figure of round 16.
2. **The patrol's starting course** (0x427A4, the boat's base constructor): her heading word +0x10 is rand() + 0x8000, and the
   status line prints minus it over 182 (0x39970), so the course is a throw from 000 to 180; the original's 017, 176 and 052
   all lie there. Ours throws the same (ours sailed for the patrol area; the course is now the captain's to set).
3. **The 32x cap** (0x200 at 0x1CC2C): it is held by an **air-dropped homing torpedo** running. PLANE.DAT +0x2A is how many a
   plane carries (planes 67 and 69 one or two and no charges, 68 two and eight charges; 0x8EE0 to +0x198); after its stick
   0x40B03 drops one (0x40880, 0x1CD40 falling, in the water 0x1CDA0 makes a torpedo of kind 4, 0x1CC2C, which looks for a
   target to lock, 0x1CB..). Ours now drops it and holds the clock to 32x while it runs; its speed, run and seeker are ours
   (12 kn, 15 minutes, homing on a submerged boat within 1500 m; a hit bursts as a charge). Planes with homing torpedoes only
   no longer get four charges of ours.
4. **The summary's last line** (PS.EXE 0x8142, the patrol's outcome 0x64E4C): home (3) "Crew quality: ..."; the war over (4,
   set at 0x6EFD when the part of the war passes 7) WAR OVER!; captured (2) CAPTURED!; lost (0), by aircraft (1) or a fatal
   error (5) KILLED IN ACTION! (SHELL.TXT 135 to 137). Ours printed the paper's "has failed to report in" and, at the war's
   end, the crew's line and the surrender's words; now as read. After the war's end (0xCA31) the shell plays the port and
   the WAR OVER! paper only, no ceremony: ours too. Not seen in DOSBox (no career was played to its end or lost this round).
   A support group was read in round 16 and still has not been met in DOSBox.
5. **A historic mission's convoy course**: it is in the save after all. The convoy record holds its route (+0x2B5, up to eleven
   places of latitude and longitude degrees and minutes, +0x30D how many, +0x2A7 the next) and its place (+0x30F); the
   simulator steers it at the next place (0x5E50, 0x31258), turns on within 10 minutes of arc of it (0x30A5C) and past the
   last takes +0x34, which is not the course (HIST00's 222 is the reverse of its route). HIST00 heads 038 for 61 38 N 29 49 W.
   Ours sails every historic convoy so (tests/aotd_cd.js); not yet filmed in DOSBox.
6. **The floppy's install disks**: the archive the owner sent (Aces-of-the-Deep_DOS_EN_Floppy.zip) is the installed copy
   again; it has no RESOURCE.002 and no SIM/SAVE, so ours cannot yet read the HIST saves from the install disks (CHUNK.INF
   says they lie in disk 3's RESOURCE.002, packed LZSSH). A reader waits for the disk itself; the CD's SIM/SAVE folder, or
   a full install's, works now.

## Round 17 (30 December): phones, fingers, saves, mods

- **The screen (ours, the Screen option, Rabblings by default):** at sea the 3D view fills a tall or wide display, with the
  twelve stations and twenty orders as buttons (the shared bronze icons; each station button has a slot for its own
  picture); the periscope, sight, bridge and camera are the 3D view alone, the other stations show the original's screen in
  the middle. Original keeps the 320 by 200 picture at its shape with the touch buttons clear of it. Checked at 390 by 844
  and 844 by 390 by touch (tests/aotd_phone_page.py), not on a real phone.
- **Pointer-only things:** a finger on a plotted ship reads her (and gives no course); the chart, the navigation map and the
  instrument dials take taps; a controller has "Point on screen" (a cross moved by the stick or d-pad, A presses). The menus'
  file lists take taps and the controller's frame.
- **Saves:** careers are kept by lib/saves.js, out and in as .rabsave files (the Rabblings menu's Saves tab); GAMEnn.SAV is
  written as before.
- **Mods:** a mod that cannot be read or applied is said on the screen and in the menu's Mods tab; one that breaks the
  tables' reading is left off.
- **Small points:** the career menu's words lie exactly (words on a button start at x + floor((w-1)/2) - floor(width/2):
  compared with tools/compare, aotd/compare.yaml).
- **Left for a deeper reading of SUBSIM.EXE:** all five read in round 18 (above).

## Status (29 December, round 10)

**Matched** (seen side by side, above): every menu screen of the shell; the choices' lists, the realism screen, the shell's own
questions; the mission's difficulty and a single mission's score (PS.EXE's sums); the hall of fame, the top commanders, the
career's record, the nightclub, from the player's own files; the career saves in the original's own format (read, and written
back: the original loads a career written by ours, checked in DOSBox); every station's screen, its bar, its instruments; the
periscope's and UZO's reticles and tapes; the patrol summary and Game Over; at sea the program's own rules listed in "Round 9"
and above.

**Settled in round 10:**
- *Aircraft's bombs*: seen in DOSBox (a late-war convoy with air cover, the boat surfaced at flank): both attacks seen damaged
  the boat (the bridge hatch; then the pressure hull, which sank her). The release as read (the intercept less 10 s plus up to
  5 s, 0x40460) would drop the stick 100 to 400 m short, so the reading is kept as `aim: read` and ours flies `aim: seen`: the
  stick falls across her, give or take a second (sea.yaml). Where the reading goes wrong was not found (likely a unit in the
  intercept routine 0x32C4C).
- *The crew diving on their own at a plane*: they do not (seen three times: the boat stayed surfaced); ours does not either.
  The original drops the time compression to 1x on each report; ours does too.
- *Bilge to the tanks at 175 m*: read (0x121A6): past the warning, leaking, the pumps running and deeper than 175 m, the bilge is
  pumped into the tanks up to full, then a wait of 17 minutes a tank's worth; played.
- *The three aotd_play checks* that were flaky: passing (87 without files, 133 with).

**Still ours** (decided, not hidden): the water's weight past 9/8 (how fast she sinks), the convoy and escort sizes behind each
choice, a single mission's date and the boat's number, the damage parts' places and strengths, ships' flooding times, the
battery and fuel rates, the nightclub's 45-day window (matched on what the original showed), the vehicle preview's colours,
the masks over the Nazi symbols (crude boxes on some commanders' pictures), the Rabblings button in the main menu.

**Not yet matched (could be, with more work):** the rank film's picture (RANK.DDA's packing, round 12); the radio messages arriving (not seen in DOSBox); the port's quay on a new boat's first patrol; 1-pixel differences in some labels' heights and the big title font's shading; the bridge's tower front
(smooth in the original); the vehicle preview's colours.

### Round 10, second part

- **Ceremonies and newspapers** (PS.EXE 0xCA1A): after a war patrol the shell shows, by what happened, the newspaper (0xDC36: PAPER.SCR,
  its headline in NEWS1.FNT centred over 247 at y 71, the event's small picture INNERPIC.BMP at 76,106, then the insert INSERTS.BMP
  with the event's film in its photograph and the words under it in NEWS2.FNT, 128 wide), and then for a medal its ceremony
  (0xDA98: MEDAL.DDA, the medal's own film CROSS2/CLOVER2/SWORDS2/DIAMOND, its name in MEDAL.FNT at y 10, fades of 64 steps) or for
  a promotion (no medal) the rank's (0xE5AE: RANK.DDA). Lost: "Sunk!" (DPTHCG.DDA), captured: "Captured!" (PRISONR2), by aircraft
  "Sunk!" (STRAFED2). Ours plays them all, each with a Skip button, a tap anywhere, Escape, Enter or Space. **Ours until round 12 (settled there, below)**: which film
  each medal step plays (the Iron Cross the case's film only), the tick taken as 1/60 s, where the insert lies on the screen
  (centred), the rank's sleeve and shoulder pieces (RANKPART.BMP, placed at 136,135 and 46,8 by the program) and its glints not
  drawn. The port (0xCF9A) is played as far as read: the base's quay (NORWAY, PORT or FRANCE.SCR), the boat's three pieces gliding past
  (2 pixels each 5 ticks over 640), her emblem on the tower; not drawn yet: the pennants for the ships sunk (0xD38D), the crowd, band,
  smoke and flag (0xD644; the flag would need its mask), and the way out (ours: the same way as home). The
  films' crosses and the rank film's eagle are masked frame by frame (aotdmask film).
- **Radio messages** (SIM RADIOLOG.DAT, read: 119 messages from 21 August 1939 to January 1943): each comes in when the mission's
  date and hour pass its own, into the radio room's page; one marked important is announced ("Captain:  Important radio message
  coming in!"). Where the original prints them (F8 or the older log) was not seen running: ours puts them on both.
- **The aircraft's release, once more**: 0x40460's time is the intercept solver's (0x32C4C, 0x32838) in simulation frames, made
  ticks by the clock's step per frame (0x996A8 = 0x8000 / (60 × frames a second) × compression), less 0x1555 (10 s) plus up to
  0xAAA; the fixed-point helpers are Q15 (0x28EE4 a×b>>15, 0x28F10 (a<<15)/b), so no unit was found wrong. As read the stick
  still falls short; `aim: seen` (across the boat, as seen twice in DOSBox) stays the default and `aim: read` is kept.


### Round 12 (29 December): the after-patrol films filmed in DOSBox

**How.** A war patrol's own simulator run could not be brought home from outside (the boats leaving Kiel ran aground at 4096x),
so the shell was given the simulator's report by hand, as the program reads it: SUBSIM.EXE in the scratch copy (never the
repository) was replaced by a nine-byte DOS program that waits for a key and leaves with exit code 6 (AOD.EXE's code for "back
to the shell after the simulator"; 0 leaves to DOS, 1 replays the opening film, 2 starts the shell afresh), and SIMOUT.DAT was
written while it waited: the real file of an aborted patrol, with +2 the outcome set to 3 (home), +4 the count and records of
ships sunk (10 bytes: day, kind 6 merchant / 10 escort / 11 warship, class, tons), +0x5BF to +0x5C1 (cut short, ?, the damage)
nought. The shell then played its own ceremonies on a 1942 career: ten patrols, filmed at 10 and 20 pictures a second. The real
SUBSIM.EXE was put back. Pictures: dep2, home4, med1, s1 to s8 (kept privately).

**Seen and now matched in ours:**
- *The port plays going out too*: on Accepting the war patrol's orders the shell plays the port (cf9a(0)): the boat mirrored,
  bow to the left, sliding out to the left. Ours played it only coming home: added (aotdrooms.js: the film, then the sea).
- *The port's parts* (0xCF9A to 0xD9EC read): the crowd's still pieces, its three moving groups and the band (CROWD.BMP), the
  chimney's smoke on PORT.SCR (SMOKE.BMP 0, still), the lines from the mast's head to bow and stern with a pennant for each ship
  sunk (warships blue, escorts red, merchants white, waving), the ensign at the stern (GERMFLAG.BMP). Ours draws them all at the
  program's places; a pair at the same step differs only by the boat's 2-pixel step and the ensign (pairs/r12_port_home.png).
  **Plain**: the ensign is not drawn (its pictures are masked; it shows only with historical markings, RabAotdMask.optIn).
- *The tick*: 1/60 s (the paper's 240 ticks took 4.0 s; the port's 1,600 about 26 s).
- *The newspaper*: fades in over 64 steps of 2 ticks, 240 ticks, its colours 0 to 191 dimmed to 34/64 over 30 steps, 60 ticks;
  the insert grows from the small picture in ten whole steps (so it stops 4 pixels right and 7 lower of the middle, as seen), the
  event's film at 100,46, 120 ticks without one, 240 ticks, faded out from 33/64. Ours had no dimming, the insert centred.
- *The medals*: the first medal step is the **Knight's Cross** (the ceremony's name, the career's award and the save's medal byte
  1); SHELL.TXT's "Iron Cross" names none. Ours was one step off in every name and in the ruleset's ids (now knights-cross,
  oak-leaves, swords, diamonds, past-diamonds). The step's own film (0x46B9C: 1 CROSS2, 2 CLOVER2, 3 SWORDS2, 4 DIAMOND) plays over
  the open case, the name shown throughout (ours had the Knight's Cross with no film of its own and the name late).
- *The rank's ceremony* (0xE5AE read; filmed on the promotion to Kapitanleutnant): no words on it (ours wrote the rank's name:
  removed); the sleeve (RANKPART 6 to 9 to Kapitanleutnant, 10 to 13 to Korvettenkapitan, at 136,135), the shoulder piece (0 to 5,
  at 46,8), the collar's piece (14 to 17 at 150,0, masked) and the glints (18 to 22 at the sleeve, the shoulder, and a third for
  Korvettenkapitan) drawn as the program does. ~~Open~~ closed in round 13: ours decoded RANK.DDA's frames as a one-colour mask
  (the reader took the long codes for skips); the pieces' choice was also one rank off (below).
- *Radio*: the voice tubes' Radio Room opens the F8 page (one page); the radio menu is its headphones tab (Status Report, Request
  Orders, Contact Report, Battle Results, S O S, Request Escort). The simulator (0x35E68, 0x2B362) holds a message due while the
  boat is deeper than 8 m and tries again each hour: played. In DOSBox, a boat in port at St Nazaire's date passed two messages'
  times and the log stayed "No log entries." (~~open~~ closed in round 13: the English copies' radio log holds no messages for the
  simulator, below).
- *The periscope's faint line* (pair f2): SEA.BMP's rows do not meet at its wrap (its top rows lighter than its foot), so each
  64 m repeat drew a faint line; the sea is now laid mirrored at its edges (aotdview.js), the line gone
  (f2_r12.png, kept privately).
- *The port's place*: the shell picks the quay by the port the simulator reports (SIMOUT +0xE: 0, 1 Norway; 2, 3 Germany; else
  France), not her flotilla's base. Ours picked it by the base (~~open~~ closed in round 13: not the yard as first thought, but the
  port the boat lies at, below).

### Round 13 (29 December): round 12's four open items closed

Filmed in DOSBox with the real simulator (a convoy encounter of the Crescendo, then the KretzWeddig career of slot 6 on a war
patrol from 28 August 1942, left surfaced and stopped in port at 900x to 4096x for 18 days of the game's time). Pairs (original
left, ours right, Plain; the original's breast eagle covered on the rank pictures): r13_*.png (kept privately).

- **RANK.DDA** (pairs r13_rank_0, _1, _3; r13_medal_knights_cross): the films' code 0x80 u16 is three codes, not one: top bit
  clear a skip, top bits 10 a copy of the next k & 0x3FFF colours, 11 a run of k & 0x3FFF of the next colour. RANK.DDA's first
  frame is four such runs filling the screen with colour 1, which ours took as skips, so every later frame drew on nothing; the
  medal films use them too (each of their frames differed in some 16,000 pixels: now none). Its seven frames are the uniform
  built up in six (0 to 5) and a seventh that puts the screen back as frame 0 left it (a loop's way back); the program's loop
  (0xE60F, si 1 to 6) shows frames 0 to 5 and never the seventh, and waits for nothing between them (seen: the whole uniform in
  the first picture after black, filmed at 5 a second), so ours plays a frame each 2 ticks, not 20. The screen round a film's box
  is its first frame's colour (the medal's case no longer sits in a black frame). The sleeve and shoulder pieces go by the new
  rank, not the old: to Kapitanleutnant (2) RANKPART 10 to 13 (two and a half stripes, as seen) and shoulder 3 to 5; up to
  Oberleutnant 6 to 9 and 0 to 2; above Kapitanleutnant neither (as 0xE63F). The pairs now differ only where the marks are covered.
  **Plain**: the breast eagle (whole) and the collar cross's middle (in the film and in RANKPART 15 to 17) are filled from the
  colours round them; the Knight's Cross itself is shown, as in the medal films.
- **Radio messages** (pairs r13_f8_radio, r13_f8_empty): the English floppy's and CD's RADIOLOG.DAT begin with a count of 0 (the
  French and German copies' read 455), and the simulator reads that count from the file before unpacking (0x35F74) and takes no
  more messages than it says (0x35F97): **the English original never shows one of the file's dated messages** (none came through
  18 days spanning five of their dates). Ours: Classic does the same; the Rabblings end of the new option "Radio log" plays them
  as each falls due (ours). What the F8 page does show is BdU's radio traffic, every day or two: one entry a page, its date and
  time at the top ("05 SEP 42   19:58"), then its lines ("Grid EC3877" / "Inbound." / "U-377", or a convoy's "Grid ET3477" /
  "Course 270°, speed 7 knots"), "Last Log entry." under the newest; a press on the left page goes back one, on the right page on
  one; a new entry brings the newest back; each comes with the Sound Man's popup (his face and title) bearing the same words,
  and cuts the time compression to 8x. Ours now draws F8 so (SW_SML4 shaded light to dark, as measured; the text's rows match),
  pages it, gives radio popups the Sound Man and cuts the compression to 8x. **Still open**: BdU's traffic itself; ours sends
  none of its own. Read so far: a convoy made (0x2CC6C) may be given a report event (0x1D, scheduled at 0x2CCDF, or an hour and a
  throw later at 0x2CD22, by what 0x6F20 returns); the event (0x2B923, 0x6E58) writes, on an odd throw, "Grid" and the convoy's
  square, "Inbound."/"Outbound." by its heading (0x2000 to 0xA000 against the rest) and "BdU" (0x1AE3C), else its course and
  speed (0x1B04C); the other boats of the patrol report their own contacts the same way with their numbers (0x18451, 0x18554).
  Not read: 0x6F20's choice, the square's four figures (0x3B624, 0x3B648) and which text pointer is which.
- **The quay** (pair r13_port_out_kiel, 92 pixels apart): not the yard, as round 12 thought, but the port the boat lies at. The
  shell sets SIMOUT +0xE to the flotilla's base only when a career begins (PS.EXE 0x7D74, the one place that writes it), writes the
  block back to SIMOUT.DAT before each patrol (0xC2C6), and the simulator starts the boat there and changes it only when she asks
  by radio to put in within 60 of another port (0x35D01, 0x105C4). Seen: the St Nazaire career sailed from Kiel (the scratch
  SIMOUT.DAT's port) past the Germany quay. Ours now keeps the port in the career (set to the base when it begins, never moved by
  a new boat or flotilla), sails from it and comes home to it; a loaded save (which holds no port) takes the player's SIMOUT.DAT's.
- **The voice tubes' Radio Room** goes straight to the F8 page, no menu first.
- *Also seen and matched*: a single mission plays the port coming home too (the convoy encounter's "You have broken contact with
  the enemy. Mission Over.", then the Germany quay, then the summary): ours now does, unless the boat was lost or the mission cut
  short.

### Round 14 (29 December): BdU's radio traffic on a war patrol

Read from SUBSIM.EXE (the whole of it in docs/AOTD-FORMATS.md "BdU's radio traffic"), played in the new aotd/aotdbdu.js
(sea.yaml bdu), and filmed in DOSBox: the Kretz career of slot 4 (in port 15 November 1939) on a war patrol, surfaced at
4096x for 22 days of the game's time (aground off the port, as the original put her: "We ran aground, sir."), F8 open.
The original logged: 24 NOV 39 "Grid CG9476 / Outbound. / BdU", 26 NOV "Grid EE4477 / Inbound. / U-50", 06 DEZ
"Grid AM9324 / Outbound. / BdU", 07 DEZ "Grid AM9194 / Course 195°, speed 6 knots" (the same convoy's U-boat report 20
hours after BdU's, as the program's "both" has it), each with the Sound Man's popup, and nothing else (a lookout's "Ship
sighted" is his popup only; the page stays "No log entries."). Ours on the same career and day, its own throws, logged
"Grid AM6329 / Inbound. / BdU", "Grid AM9324 / Outbound. / BdU" (the original's square: a convoy leaving the same port),
"Grid AM9797 / Inbound. / U-56" and others; an earlier ours run gave "ED9756" and "EC9418", squares seen in round 13.
Pairs (original left, ours right; the entries staged in ours at the original's date and words, so the page and popup can
be laid on each other): r14_f8_{uboat,bdu,course}.png (kept privately) (about 2,450 pixels apart: the
status line, the boat's course and speed differ; the page's own words match), r14_pop_{uboat,bdu,course}.png (about 2,500
to 3,300: the font's shading and the face's frame), r14_f8_empty.png, r14_genuine_uboat.png (ours' own report beside one of
the original's).

- **What decides a report**: each PORTPAIR sends a convoy every 6 to 8 days (and at the start one that sailed up to a week
  ago); when it is made, a throw by the part of the war decides none, BdU's, a U-boat's or both (0x6F20 with 0x791FC,
  0x79174, 0x79228). Its time is 290 nm's sailing shifted left by a throw (the program's own slip: "t1 << (15 +
  range x throw)"), less what it has sailed: some at once at the harbour (both sides show such repeated squares), some in
  days, most after the patrol or never.
- **The square**: GRID.DAT's lettered square and its cut (+5, 17 kinds), then two figures from its own cut and two of 3 x 3
  (0x3B648): ours checked against the program itself under emulation at 454,560 places, none different.
- **Inbound / Outbound**: MISC 18 is Inbound., 19 Outbound.; Inbound when the convoy's course to its next place is within
  45 degrees west of north round to 135 east (the program's word under 0x2000 or over 0xA000), else Outbound.
- **The three forms**: BdU's "Grid" + square / in- or outbound / "BdU"; a U-boat's, on an odd throw, "Grid" + square / in-
  or outbound / "U-" + its number (by the part of the war, (throw & 0xFFF) % 60 ... 3200; 0 sends nothing), else "Grid" +
  square / "Course c°, speed s knots" (ODD_TEXT 25), whose "U-" number the program writes past the line's end, so it never
  shows (as seen).
- **Other boats**: in the parts of the war marked at 0x79278 (Stalemate, Crescendo, Climax), a U-boat's report of a convoy
  within 360 nm and in PATROLS.DAT's areas 3 to 6 sends a boat to shadow it; she reports each hour from 1.5 visibilities
  ahead of it, the "Course" form with her own reckoning (+-11.25 degrees, +-25 %), until daylight takes her in to attack.
  Ours plays this; the convoy's +0x22 that also gates her attack is not read (ours takes it as set).
- **Timing and loss**: the convoys move in steps a throw under 4 hours apart (0x2B1EB), so a report gives the last step's
  place; a message is lost while the boat is deeper than 10 m or her radio more than half damaged (0x35DE0, ours the
  "radio" part); each one cuts the compression to 8x (seen again).
- **Fixed in ours at the same time**: F8 shows the radio's messages only (it showed the crew's sightings and the patrol's
  orders); the patrol's orders are no longer an F8 entry (the original's page starts "No log entries."); F8's dates in the
  simulator's month forms (NOV, DEZ; MAI, OKT); the crew popup takes a message's own lines and grows 10 pixels a line half up
  and half down (three lines: 117 to 174), its title 1 pixel higher, the words from x 86, the face at 15,122, the band's and
  the strip's sides drawn (measured); CONGEN +0x10 is the slow convoy's mark, not a reversal (aotdgame.js convoyOnRoute).
- **Still open**: the convoys ours fights are still ours (made near the boat); the reported convoys are a separate,
  strategic list and do not yet become the ones she meets. Not played: BdU's orders to the boat for a reported convoy
  within 400 nm (0x1AF43) and the replies to her own radio requests (events 0x20, 0x24, 0x39). Seen and not ours'
  matter here: the original's briefing for this career said "This is your first command", ours greets her by date; the
  original's lookout says "Ship sighted, bearing 289°", ours "Smoke on the horizon, bearing ..."; ours' own "Outbound."
  crew line at the start has no original.

### Round 15 (29 December): round 14's six open items closed

Read from SUBSIM.EXE and PS.EXE, played, and seen in DOSBox (the Kretz career of slot 4, November 1939, and the
KretzWeddig career of slot 3, July 1942, sailing from Lorient). Pairs (original left, ours right, Plain markings; kept
privately): r15_brief, r15_sea0, r15_radiomenu, r15_status, r15_orders, r15_reply.

1. **The convoys met at sea are BdU's convoys.** Ours no longer makes convoys near the boat: the convoys of aotdbdu.js
   (PORTPAIR, CONGEN, the routes, speeds and times of round 14) are the only ones. Each is made up as the program makes it
   (0x2CA88, 0x67F4): small, medium or large and its escort's strength by throws against the part of the war's figures
   (0x7644C, 0x7648C), 5 to 14, 20 to 34 or 40 to 59 merchants (eleven kinds, the last two rarer, 0x19F8A), 0, 2, 4 to 5 or
   7 to 9 escorts, an escort carrier (+0x26, two escorts more) and a battleship (+0x27, four more) by their own figures,
   the carrier's times the Combat Level's share. Its smoke is seen as far as the table at 0x76F80 gives for a height made
   from its ships (0x60CC) times the visibility (0x36CA0); its ships are made when the boat comes within four thirds of
   that (0xBC6C, 0x193A8, the convoy's +0x22 set) in the program's slot pattern (0x734F4; the spacing is ours, 900 by 550
   m), the convoy then carried by its ships, and given up when every ship is 60 km from her (0x193F8; the survivors kept
   for a second meeting). Checked headless: a convoy put 30 km off the boat is made at once and its smoke called.
2. **BdU's orders and answers.** A BdU or U-boat report (in- or outbound form) of a convoy within 400 nm of the boat,
   the nearest convoy to her, while BdU's record of her is "patrolling", sends "To: U-n / Intercept convoy / Grid ...
   ./ BdU" (0x1AEE6, 0x1282C; once an hour at most) and her record becomes "intercepting". The radio tab's menu is the
   program's six messages (seen: Status Report, Request Orders, Contact Report, Battle Results, * S O S *, Request
   Escort; ours drew two items before), each logged as sent in the program's own line order (seen: the status report
   ends with the boat's number, Request Orders drops it past its five lines) and answered by BdU's record (0x1A9EC, events
   0x20 to 0x39, 0x1AD28): new patrol orders ("Patrol Grid AN46  -- BdU", the same square within the patrol's first
   hour, a new one after: seen 43 minutes after the request, the same square), go home with no torpedoes, shadow after
   a contact report (twenty minutes on), attack when a shadower goes in, the battle results graded (0xDBC0), an escort
   home within 60 of a port (then taken into that port), a supply boat for low fuel (0x118F4; ours refuels her when she
   reaches its place); an answer waits while she is deeper than 8 m. A sent message has no popup (seen); answers have
   the Sound Man's.
3. **The convoy's +0x22** is "its ships are made" (set at 0x1978E, cleared at 0x19502): a shadower goes in to attack only
   when it is set, in daylight and with torpedoes in her tubes (0x1858A, 0x1BA68); ours now follows it.
4. **The briefing's first part** (PS.EXE 0x6271): by the career's days in port (+0x37 of the save) and her boat's patrols
   (+0x42): none, line 9 ("first command"); a new boat, line 8 with the days; damage at the last patrol's end, line 7;
   else line 11; then line 10 with no second part, the square and one of the part of the war's four remarks
   (0x47748; ours chose from three and added a date and a greeting the original never shows). The square is two letters
   and two figures (seen: AN46, AJ41). Saves' +0x37 and +0x42 read and written back. Pair r15_brief: the words match
   (the square and the remark are each side's own throw).
5. **The lookouts** (0xCE3C, 0x135EC), on the surface only: an aircraft seen, DLG 21; else the nearest ship seen, an
   escort DLG 3, any other DLG 24 ("Ship sighted", as seen in round 14); else a convoy's smoke in reach, DLG 2. Each line
   waits for its own quiet time (4, 10, 20 minutes) and each sighting puts it off again, so a thing is called once as
   it comes into sight. The bearing is from the bow (the bearing less her heading, as the program subtracts them).
6. **No "Outbound." line** at the start of a war patrol (seen: the original says nothing; pair r15_sea0). The invented
   60-day "return to base" message is gone too (BdU sends her home only as its record says).

**The playthrough** (the original: the KretzWeddig career from Lorient, 23 July 1942, out west at 4096x for three days,
then home, 24 days in all, the lookouts, BdU's traffic and the radio filmed; ours: the same career at sea, and the page
test's careers played out to the patrol summary). Pairs kept privately: r15_lookout ("Plane spotted!  Bearing 338!",
the aircraft 20 degrees to port of her bow on the chart: the bearing is from the bow, as read), r15_shipsighted ("Ship
sighted, bearing 147°."), r15_status, r15_orders, r15_reply. Found and fixed: the patrol square took three figures
(AM188; now two letters and two, as the saves and the original: AN46); ours' ships rode the waves even unseen under
time compression (ours' convoys of 40 to 60 ships made a patrol test ten times slower; now left off over 4x). Found and
left open (each named in "Still open"): Request Escort answered "out of range" both 3 days out and off the French coast
(the "60" of 0x105C4 is not yet known in its units, ours takes nautical miles from SUB_PORT's places); aircraft were
called again within a minute as they circled (three calls, bearings 299, 318, 12), where the reading has a four-minute
quiet time per boat (perhaps several aircraft, perhaps the lookouts' call rate: not settled); "Cannot write saved game
file." popped up now and then in the scratch copy (the original's own, not ours); the original holds the compression
down (1x to 512x) while aircraft or ships are on the chart, ours drops to 1x on a new contact and lets it be raised;
the original's boat was not brought into port (aground on the coast, the patrol ended with Ctrl+D), so the original's
patrol summary after a whole patrol was not filmed this round (it was in round 12 with the stand-in simulator).

- **Still open after round 15** (all closed in round 16, below): the units of "within 60" for an escort home (0x105C4); the aircraft lookout's repeat; the
  compression cap near contacts; the patrol's starting hour; the carrier group (+0x2B) and +0x2A of a war patrol's convoys
  thrown but not played; the convoy's course while met kept as made (the program turns it at its route's places).

Also fixed: the radio menu's box as measured (84 by 65 at 122,117, its own greys and two-pixel edges, its words one
pixel higher); F8 wraps by its own font (seen: "AN46  --" fits the first line); the popup keeps double spaces (seen);
fallback words that were the game's own replaced by ours (review); a Markings option (Plain / Historical), off by
default and never moved by the slider (review). Seen and left: the original caps the time compression (32x, 512x) while
a contact is on the chart; ours drops to 1x on a new contact. The patrol's starting hour (the original's 11:45 against
ours' throw) is not yet read.

### Round 16 (29 December): round 15's open items closed

Read from SUBSIM.EXE and PS.EXE, played, and seen in DOSBox: the KretzWeddig career of slot 3 on two war patrols from
Lorient (23 July and 13 August 1942), each ended by asking for an escort at once, so that a real patrol came home to
port and its summary was filmed; and the Kretz career of slot 4 (15 November 1939, Wilhelmshaven). Ours played the same
career from the same saves. Pairs (original left, ours right, Plain markings; kept privately): r16_brief, r16_sea0,
r16_clock, r16_chart0, r16_radiomenu, r16_esc_sent, r16_esc_reply, r16_port_pop, r16_summary, r16_career (the quay film's
pairs of round 12 stand; this round's was taken at different moments of the film).

1. **Request Escort's "within 60"** (0x105C4, 0x10528, 0x30A5C, 0x309D0, 0x4AAC4): 60 whole minutes of arc, measured
   from the port's own place (not the place outside it) as the larger of the two differences plus half the smaller, the
   longitude's minutes not shortened by the latitude; only ports in service in the part of the war (SUB_PORT's bytes +2
   and +3). Off Lorient that is some 40 nm due west, so the boat three days out and "off the French coast" was out of
   range, as the original said. Ours measured nautical miles from the place outside the port; now the program's way.
   Seen: asked at the start of a patrol, both answer "Request received, escort on its way." and half an hour after the
   request (whatever the answer's time: 5 and 29 minutes in the original's two patrols) the patrol ends in port.
2. **The aircraft lookout's repeat**: settled as read. Every lookout pass that sees an aircraft calls 0x135EC for the boat
   (not for the aircraft): the line is said when four minutes of the game's time have passed since the last pass that
   saw one, and the four minutes start again on every pass, said or not. Round 15's three calls came minutes apart in
   real time while the watcher pushed the clock back up to 512x after each call put it to 1x (the frames' own times), so
   four minutes of the game passed between them. Ours was already so; no change.
3. **The time compression's caps** (0x2ECD0, 0x2ED74, 0x2ED48, 0x2EDA8): each aircraft in the air caps the clock at
   512x, 64x on its run at the boat; a convoy whose ships are made at 512x, 256x within the visibility (seen: "0256x,
   0256x" for as long as a convoy was near, round 15's frames), 512x again past twice it; a depth charge in the water at
   64x; with none, 4096x. A new contact no longer puts ours to 1x by itself: an aircraft's call does (seen), a ship's or
   an escort's puts it to 8x (seen), smoke leaves it. The status line shows the compression made and the one asked for;
   raising it past a cap leaves it at the cap, as the original's frame governor does. BdU's reports and answers leave the
   clock as it is (seen: popups at 4096x and an answer at 64x); BdU's order to close a convoy and the patrol area reached
   put it to 8x (0x1AD1C, 0x2B1C0). Round 13's "every message cuts it to 8x" was wrong and is taken out.
4. **The patrol's starting hour** (0x2DCB8, 0x10AA8, 0x108B4): noon by the sun, 12:00 less the equation of time, the
   program's own formula. Seen: 15 Nov 39 11:45 (round 15's "11:45"), 23 Jul 42 12:06, 13 Aug 42 12:04; ours now gives
   11:45, 12:06 and 12:04 (pair r16_clock: the clock's hands lie on each other).
5. **The support groups** (+0x2A, +0x2B; 0x1A24E, 0x1A2B0, 0x1A3BC): when a war patrol's convoy has its ships made and
   either is set, a group is made 4.1 to 8.2 km off it: an escort carrier for +0x2B, one or two battleships for +0x2A,
   one to four cruisers and as many escorts as those together (twice as many one time in two). Ours makes it with the
   convoy, keeps it on station, launches the carrier's aircraft at a contact report (0x6AC4) and keeps the survivors for a
   second meeting. A met convoy now sails on along its route and turns at its places, as the strategic convoy does
   (ours kept the course it was made with). Checked headless; not filmed in DOSBox (no group was met this round).
6. **The patrol summary after a real patrol** (filmed, pair r16_summary: 42 pixels apart, the mouse pointer): the date is the day the patrol ended (23 JUL 42 for a patrol begun and ended that day; ours showed the date
   after the days in port) and the last line is "Crew quality: green" (round 12's three summaries say the same: green,
   veteran, veteran); ours added the days in port, a medal's and a rank's lines, which the original's summary never shows
   (the days in port are the next orders' first part). A patrol's days at sea are now the calendar days, so a patrol
   ended the day it began adds none.
7. **"Patrol 2 ended unfinished (null) after 10 days"** (aotd_play's played-out career): the test's captain, with
   Vulnerable Boat off, lay at 80 m at 1/3 under a convoy's escorts near her home port; they held her by ASDIC within
   100 to 500 m for days, so the test's 12,000 steps ran out before she reached port. Not a fault of the game's rules
   as read (an escort gives up only after her give-up time with no fix, 0x17244); the test's captain now slips away at
   2/3 after three hours hunted, and the patrols end "Home".

Also found and fixed by the pairs: the F8 page's font shaded the wrong way up and a pixel high (the glyph's 1 is the dark,
3 the light under it; r16_esc_sent now 660 pixels apart: the status line's course and depth under the keel, the clock's minute and the pointer); every tab bar one
pixel high (rows 186 to 199); the mission's end words drawn as their own raised box over any crew popup (as seen),
not a band with a face, and waiting for a key (the original's stayed up until Return; ours went on after 4 seconds);
the big titles (Patrol Summary, SINGLE MISSION) a pixel or two low; the status line's font drawn bold (its light third value coloured too) and, over the chart, four pixels high (now rows 10 to 14 and 18 to 22, as the original's); the chart opens at its 20,000 m scale on a war patrol
too (seen on three patrols); a war patrol starts stopped outside the port (seen: Speed 00 on all three; ours sailed at 2/3 at once), her heading towards the patrol area still ours; the Navigator's "patrol area reached" (DLG 55, event 0x35) added.

**The playthrough** (original: the three patrols above, with the clock, the radio, the escort, the end box, the quay and
the summary; ours: the same career on the same saves, and aotd_play's career played out headless) found, still open:
the depth under the keel near a port (the original reads DUK 181 at all three starts; ours 999, no shallows near ports:
0x113B4 builds it from the depth map round the boat, not yet read), and with it the land the original's close chart shows
near a port as grey cells (pair r16_chart0: two cells some 40 km east of the boat off Lorient; the chart's own land cells
lie farther east by our fit, so they are not the same grid: tried and taken out); the boat's starting course (the original's 017, 176,
052; ours a throw, not read); the 0x200 cap (32x, seen once) is held by a thing made at 0x1CC2C that is not yet named, so
ours does not hold it; a support group not yet seen in the original; the boat lost or the war over at a career's summary
not yet seen (ours keeps its old lines there) (round 17: the career menu's words are exact).

### Proposed "cannot be matched" (for the owner to agree by name)

1. **The CD's films**: INTRO.DFL (Dynamix's FLIC picture chunks 20 to 22) and the manual's 35 RBT films (Robot v3) are not read;
   ours shows no opening film and the Library's film boxes are empty. Matchable if the owner wants those decoders written.
   (The floppy's DDA films are all read and played since round 10: the menus' boxes, the newspapers, the medal and rank
   ceremonies.)
2. **Online and the same result on every machine**: the original is single-player DOS; ours runs in floating point.

## Round 9: read from the program

- **The aircraft's release** (0x40249, 0x40460): within 1 km of the intercept point (0x32C4C: the boat carried on by
  her course and speed) the plane is turned onto the intercept heading and the release set for the intercept's time
  less 10 s (0x1555 ticks) plus a throw of up to 5 s (0xAAA). At the release (event 0x14, 0x409F0) up to four depth
  bombs, the first at once and the rest one each 50 m of her flight (event 0x15). A bomb (0x4083C, 0x1E128) leaves her
  with her speed and heading, falls under 9.8 m/s/s (0x1DBAC), stops on the water (0x1E0B2) and sinks 3 m/s
  (-18000 cm a minute) to its 25 m.
- **The guns** (0x1BC14, 0x1BCD4, 0x23DB8): a ship's gun is laid on her target by an aim that starts at 1024 and
  closes by a sixteenth each shot; the share of 1024 a shot is laid true is that closed, times the crew's 1024, times
  500 m over the range (500 m at least). A shot not laid falls 40 m and 8 cm a point beyond her or (three in four)
  short. None past 8 km or more than 135 degrees off the bow, at a boat deeper than 4.5 m. The first shot comes 8
  reloads after the gun has her, then one each reload: escorts 6 s, warships 2 s, armed merchants 12 to 15.75 s (a
  merchant carries 0 to 32 rounds, 0x2FE4E); the warships and merchants fire at a boat on the surface they see.
  Shells fly and strike what they meet (0x23DB8: within half a step and 5 m of the target's points, 0xAF50). A shell
  striking the boat (0x23AC0): "We've been hit!  We're taking on water!", and with Vulnerable Boat 10 and a throw
  under 20 points (Easy 10 less, Medium 5 less, Expert 5 more) to one of four parts (0x2A2C). The aircraft's guns
  (0x40684): a round each 4.17 s along her heading, 500 m/s and 19.6 m/s down; its harm is 1, under the 10 that does
  any (0x23E7C), so it strikes with a spark and does nothing.
- **The ahead-thrown bombs' fuse**: no contact fuse. Their kind (0x73FBC) gives nothing to the striking check (+0x20
  is 0x1E228, which returns none), so they go off at their setting only, as any charge (0x1E094), at 325 m.
- **What damage does** (0x2C14, played under emulation over the program, tools: unicorn): ten effects, each a share of
  1024 = the sum of weight x the part's per cent, over 10 (damage.yaml effects): the diesels' and motors' speed (the
  propellers 70, the shaft 30, the diesels or motors 70), the turn (the rudders 50), the change of depth (the planes 25
  each, the trim valves 40, two pumps 10), the battery (each battery 50: the charge it holds, 0xC09C kind 2), noise,
  the water leak (150 with no damage; each pressure-hull part 100, each hatch 15), the pumps (each 25). The fuel leak
  and the diesels' fuel use read compartment 8's sixth part, which does not exist: never set.
- **The water** (0xC09C kind 4, 0xBB30, 0x120CB): in a minute 32768 over the table at 0x72328 (49152 at the surface,
  falling by 50 m steps to 2048 at 300 m) times (leak/1024) squared of the bilge; the pumps take out a tenth of the
  bilge a minute less their damage, less from 150 m and nothing from 200 m, nothing in silent running or with a flat
  battery (0xBF98); the net is halved for a veteran crew and quartered for an elite one (0xBB5F). Leaking, not rising,
  with the tanks and bilge past 9/8 of the tanks (0x12139): "there is too much water in the boat to maintain current
  depth...", and why (pumps damaged, too deep, the battery dead, silent running, or the pumps cannot keep up).
- **Contact broken** (0x2DBC3, 0x2B155, 0x105F4, 0x13418): for a convoy or warship mission, half an hour in and then
  every quarter of an hour: no ship within 30 km nor within 1.25 times the horizon between her and the boat ends it:
  "You have broken contact with the enemy.  Mission Over." (ODD_TEXT 7). The world's own ends (the convoy got away,
  all sunk) are not this game's and are off.
- **Screens**: the instruments open as the original's popups (SPEEDIND, HEADIND, DEPTHIND at 40,70; CLOCK at 8,20,
  with its afternoon ring), their dials pressed for orders; the crew's reports and the mission's end as the original's
  popup (FACES.BMP's face, the band and the words' box); the globe opens the navigation map (the chart, the original's
  colours, MAPICONS.BMP's panel, SET COURSE); the chart's rings 7/8 as tall as wide; SEA.BMP and SKY.BMP on the Classic
  side; VPBACK.BMP behind the vehicle preview. A crew member's report has his title (LANGUAGE.TXT CREW:) over his words
  in a sunk strip, as seen ("First Watch Officer" over "Plane spotted!  Bearing 89!"); the mission's end a raised box with
  no title. Screenshots of ours beside the original's are kept locally, not shipped.

