# Red Baron 3D: the original against ours

Release built against: the GOG release of Red Baron 3D (2.1.0.24: `Baron.exe`, `Data/rb.vol`, `Data/rbshell.vol`, `SQUADRON.DAT`, `PILOTS.DAT`, `RB3D.HLP`).

**This document covers the pilot's career, the menu rooms and the game's single missions.** The flying, the fight, the damage, the look and the sounds have their own notes in `FORMATS.md` and are not compared here yet.

**The original has now been run beside ours for the menus, the keys, the books and the boards** (28 December 2026: the player's GOG copy under Wine in a headless X server; the rooms, the in-flight menus and the keys compared screen by screen; see "In the air: keys and menus"). **The career was run beside ours on 29 December 2026** (see "Career, side by side"). Before that everything below marked "program" was learned by following the game's own program and reading its tables; nothing was checked by playing the original and watching the result. What the side-by-side did not reach is still to check.

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Promotion points, the low-points warning | Program followed (0x4e6490); the ruleset's figures compared with the player's `Baron.exe` by `tests/rbcareer.js` | The same rule and figures |
| A kill's points, plane classes, ground target points | Program followed (0x539450 and after); the ruleset compared with the player's `acpoints.dat`, `accat.dat`, `gspoints.dat` | The same tables. The row of the kill table is a difference of plane class, not of skill as we had it |
| The mission's result | Program followed (0x46c280); the five rating tables compared with the player's `rbshell.vol` | The same tables and the same way of reading them, for the three kinds our missions fly |
| The score and the score modifier | Program followed (0x46ab60, 0x4b68b0); figures compared with `Baron.exe` | The same sum; every realism setting counts (see below) |
| The realism slider's places and the options page | Program followed (the slider panel's set-up and routine, the options page's set-up and OK); the five places compared with `Baron.exe` instruction by instruction (`tests/rbcareer.js`); pictures compared by eye with the program's own layout | The same places and boxes; see "The menu rooms" |
| Medals | Program followed (0x4e63a0 and its four routines); a sample of the figures compared with `Baron.exe` | The same rules, in the same order |
| Capture, escape, wounds, hospital | Program followed (0x46afd0, 0x50d2d0); figures compared | The same rules, given how badly he is hurt and how far he is from each side |
| Conduct, courts martial, the two postings by record | Program followed (0x46a380); figures compared | The same findings, letters and penalties, for the one offence our flight can see |
| Transfers, ordered and asked for | Program followed (0x50c410, 0x50cb50) | The same rules |
| The days, the clock, the weather | Program followed (0x50d2d0, 0x4a6460, 0x50b8e0); the pace's figures compared | The same |
| The war's end | Program followed (0x4f20bc) | The same, less one slip of the original's (below) |
| Any of it, by playing the original | A career of three missions, 29 December 2026 | See "Career, side by side" |

## Known differences

Each of these is marked (ours) or (reading) in `rulesets/redbaron/career.yaml` and in `rbcareer.js`.

| What | The original | Ours | Why, and what was tried |
|---|---|---|---|
| How badly a pilot is hurt | Decided in the flight: the rounds that strike the pilot, how hard he comes down | The same: a round on the pilot is a wound, kept with the plane that fired it; a hard landing adds its own | The figures of a hard landing are ours |
| Home | Within a set distance of his own aerodrome, and not crashed | The game's own missions now start on the aerodrome when their first waypoint is a take-off (Single missions, below), and so do our career's: he is home when the mission says so (done, over his own side, no enemy near). A pilot who leaves a mission in the air is treated as down where he is, as the original treats him (ours, added: a mission left in the air within a short grace window after it starts, unhurt and with no victory, counts as turned back and he is home; the window is `fate.grace_seconds` in the ruleset) | |
| The places each side holds | The mission's own ground sites | The front's divisions (`brigadeN.dat`), or the landmarks where there are none | What the table of sites holds was read from how it is used, not from what fills it |
| Who shares a kill | Each of his hits on a plane scores the share of its strength it took; the kill goes to the latest, largest hit | A plane he brought down counts whole to him; planes he only damaged count nothing | Our fight does not keep who did what damage |
| The victim's standing | From the victim pilot's own skills and victories | The quality of the enemy's squadrons on that front; an ace counts as elite | Our missions do not give each enemy pilot skills |
| Damage to his own plane | Taken off the score event by event | Taken off by the share of his plane's strength lost at the end | The same sum when all the damage came from the enemy |
| The flight's leader | By rank and the day's roster; the result counts more for the leader | The same: the seats are filled from the squadron's roster by rank, he flies where his rank puts him | |
| The score modifier | Every realism setting on the options page, each easier one multiplying the score | The same product, over every setting (the shared realism standard's, `flight/realism.js`, by `career.yaml`'s figures): vulnerability, ordnance, fuel (twice), g-force, collisions (not counted with vulnerability off), sun glare, gun jams, torque, the flight model, the instruments and the enemy's skill. A record kept before the options worked is read by the ruleset's `legacy` table (ours) | The program multiplies in one more figure that nothing sets; we take it as one (reading). Balanced instruments are our plain readout, not the game's own (not followed) |
| Conduct: shooting at friends | More than a count of rounds on a friend, with damage, is looked into | Only a friend brought down is seen, and is taken to have had the rounds | Our fight does not count rounds by target |
| Conduct: cleared | Attacking the enemy within a moment of the offence (the unit of the program's count is a reading) | An enemy brought down within some seconds of it (`excuse_seconds`) | Our missions keep the times of kills, not of hits |
| Conduct: bombing | Certain buildings bring a court martial, a friendly one a worse | Not judged. Hitting a church or a town building still takes points away | Our ground targets are not marked by building; which buildings the program means was read as a table of numbers only |
| Conduct: demotion | A finding between reprimand and prison | Never arises: it comes only from offences our flight cannot see (`outcome.offences` takes it when a flight can) | As above |
| The next mission and the plane | Every squadron's missions made for the day; a roster | The program's own mission generator for his flight, its escort or counterpart and the enemy's (`rbplan.js`) | The other squadrons' flights that have nothing to do with his are not made. On some days the original has no flight for him ("No assigned flight": plan one, or go on to the next): ours always has one |
| Rating: defence and support | Two more tables | The same tables, now followed (FORMATS.md, "Grading a single mission"): the game's own single missions of those kinds are rated by them; the career's own missions are none of those kinds | |
| Other pilots of the squadron | Score, are promoted, decorated, wounded and killed day by day | The squadron's twelve fly with him, score and are lost, in the air and on the days he does not fly | Their medals and promotions are not kept |
| The ace's challenge to a duel, a pilot's fame | A Challenge room; fame gathers and is lost | Not there | The answer's rule is read, what raises fame is not (FORMATS.md) |
| Newspapers and dispatches | Five kinds of page by date (`camphist.dat`), some with films | The same, each with the films its record names | |
| The war's end | Shows "a celebrated Ace" to every pilot under the higher figure: it fetches "an honored veteran" and throws it away | Three outcomes, as the phrases and the two figures plainly mean | A slip in the original. Say if you want the slip copied |
| Squadron gone from the front | HQ sends him to an equal squadron nearer the fighting | The same rule as the Lafayette's move: the best not better than his own | The routine for it was not followed; the words are `sqdisp.dat`'s |
| An older save's offer | No offers: HQ orders | A pilot kept by the release before who was holding an offer can still take or leave it | So nothing kept is lost |
| Screens, films, the dossier | The game's own rooms | The game's own rooms, from its own pictures (see "The menu rooms" below); the career's screens are shown inside the campaign's room, on the rooms' paper | The career's own screens were not drawn by the game this way |
| Medals and ranks shown | The game's own pictures in its rooms | Classic: the names only. Rabblings (Medals): our own drawn medals and rank badges beside the names | Our own art (`redbaron/art/README.md`); see "Our medals for the game's" below |

## A review of the whole game, 2 January 2027

Read in the program or tried in the original under Wine, and made the same: the full autopilot; the machine guns along the
front (range, arc, time to lay, bursts, rate); wounds and shared kills; the dials; single missions debriefed with rank, score,
the target's distance and the verdict, the flight told on the map in the game's words; the boxes that end a flight, with the
game's words for a mission complete or not; the medal ceremonies, promotions and courts after a mission; the Paint Shop; planes
in their squadron's or ace's paint; each part of a shape in its one right state (the controls moved by the stick, a wing shot
away, a target wrecked: all the states were drawn at once before). `tests/rbauto.js` flies the 28 single missions by
the autopilot: 84 flights, 41 landed, 33 lost (none flown into the ground unhurt), 9 over in the air, one not finished.

**Still not the same**

| Point | The original | Ours |
|---|---|---|
| The flight model | Its own | Ours, by decision (27 December): each plane by its real figures and the game's |
| A day with no flight for him | "No assigned flight": plan one, or go on to the next | There is always a flight |
| The day's other flights | Every squadron's | His flight, those that go with it and the enemy's |
| The mission builder | A waypoint can be dragged | Waypoints are set, not dragged |
| Ground guns against aircraft (the black bursts) | Wherever the guns stand | At the target of an attack |
| Some graphic options | Each changes the picture | Kept and shown; a few change nothing, as our picture has no such thing |
| Duels | A room with no door: nothing in the released program opens it | Not there |

## Our own plane models (2 Jan 2027)

On the Rabblings side (the look's Planes option) 19 types are drawn as our own models (`rbmodels.js`): E.III, Albatros D.II, D.III and D.Va,
Halberstadt D.II, Dr.I, Pfalz D.III, D.VII, Nieuport 11, 17 and 28, SPAD VII and XIII, Pup, Triplane, Camel, S.E.5a, R.E.8 and Bristol.
Classic draws the game's shapes. Only the picture changes: flying, guns and damage are the game's. Only a plane's first paint is replaced;
another paint and a mod's shape or paint stay the game's. Open: the game's first paint is itself a squadron's (the Dr.I's yellow nose, for
one), and every computer-flown plane is drawn in it in both looks, where the original paints each by its squadron. The Object Preview room
still shows the game's shapes.

## The planes' shapes (29 Dec 2026)

Checked plane by plane: every plane's outside from five sides and its three far shapes, Classic and Rabblings (contact
sheets kept privately, as they show the game's art).

| What | The original | Ours before | Ours now |
|---|---|---|---|
| Struts, booms, wires, fittings | Drawn in palette colours (the material lists' kind 1) | Not drawn at all: the D.H.2's and F.E.2b's wings, nacelle and tail floated apart with no booms between them, and every other plane lost its struts and wires | Drawn, in the game's palette colours |
| Colours of their own (kind 2: the far shapes' wings, some fittings) | Red, green, blue at 20 to 22 of the record | Read from the wrong bytes (black) | Read from their place |
| The far shapes' paint colours (palette 1 to 9, which the planes' own palettes leave empty) | Filled from the paint flown | Not drawn (or, once read, the palette's placeholder reds and greens) | The paint's own part (fuselage, upper wing, middle wing, lower wing, fin, wheels), as its average colour; a monoplane's wing from its middle wing's paint |
| Control surfaces kept at eight angles (elevators) | One shown, as the stick sets it | Flapped round with the propeller | The centred one, still (moving them with the stick: not yet) |
| The blurred propeller (Rabblings) | The game's own blur | Laid on whichever part came first (on the D.H.2 its elevator) | On each propeller (both of a twin) |

## In the air, 29 Dec 2026

| What | Before | Now |
|---|---|---|
| Shot down (or the pilot killed) | His plane was held still in the air, readout and all, while the debrief said he was down; the fight stopped round it | His plane goes down and the fight goes on; the debrief says what brought him down (a wing, the tail, fire, the pilot killed) |
| The end of a mission begun from the game's rooms | Our dark box over the flight (career and single) | The game's way: End Flight, then the debrief's map and board, then the career's page in the campaign's room; a mission over by itself says so in the game's message line |
| The Rabblings menu | Held the flight only; the rooms' films, music, timers and the clock went on | Everything held (lib/clock.js, the sound and the rooms' music) until Resume; Apply leaves it still; the stick setup's live readout keeps moving |
| The cockpit on a wide screen | A dashboard whose rim falls steeply at one end (the British) showed the ground under it on that side | Both wings follow the gentler fall, no lower than a third of the panel: solid to both edges |
| The railway in our seasons' ground | The game's band (a fifth of a cell, 60 m and more) laid with our rail surface: a broad straight brown road | The middle of it only, a bed of some 20 to 30 m with soft edges; the rest goes back to the field (yards stay wide) |
| The brown band (closed, 30 Dec) | The railway is a narrow track (map 0 near cell 415, 234, flown under Wine); at the front a broad churned band with craters and two trench lines | We read every block with `sbaron.dml`, so the railway blocks (which name `srails.dml`) drew a 313 m wide straight brown strip of trench pictures through green country, in Classic too. Fixed: each block takes its own list (`rbted.js` `listAt`). Flanders takes its own `scoast.dml` |

## Career, side by side, 29 Dec

*(This is the record of that day. Since then, by 2 January 2027: C1 to C8 and C10 to C15 are as the original, by its own mission generator, its own maps, boards, after-mission screens, rooms, forms and cases; C9, the extra Main Menu plate, is ours and kept.)*

The same new pilot in both (John Marsh, British, 2nd Lieutenant, No. 60 Squadron, 1 April 1917), the original under Wine
(640 by 480 shell) and ours in Classic with Plain markings. The points are in `compare.yaml` (`tools/compare/pairs.py`);
the pictures stay outside the repository. In the original three missions were flown with the full autopilot (the first
to its end, the other two ended after a few minutes); in ours three were started and ended from the End Flight menu, and
one was also flown a while on the autopilot. Not reached: a promotion, a medal, a newspaper, a duel, a transfer granted.

**The same:** the New Pilot Dossier's pages (c02, c05, c07b: under 0.3%), the Pilot Log and Personal Stats pages
(p01, p02), the campaign room, the Next Mission room, the chalk board's look, two days lost after landing away from home.

**Fixed now:** the squadron list sorts as the original's (1, 1 RNAS, 23 ... 60, 8 RNAS); the plates' extra shadow is gone
in Classic; the date box's letters; the dossier shows the first name over the surname; the briefing's chart (it was black)
is laid over the aerodrome, its flight lists the wingmen who fly (it showed one plane and crossed out the rest), its
heading is centred on the slate; the debrief board lists the wingmen, says what became of him (not always "Killed"), and
gives the career's score and verdict; the French and German dashboards have their metric height, speed and climb dials,
and the cockpit opens with the middle set of instruments, as the original's (our own dial faces on the Rabblings side
still open on all of them). The pages' tests now leave a finished flight the way it is left now.

| Point | The original | Ours | Note |
|---|---|---|---|
| C1 The mission (n02) | A flight of 2 or 4 with names and ranks, the player in position 2 or 3; "Flight 2: Takeoff 06:24"; a target and its distance ("bridge at 35 kilometers") | He leads; no take-off time, no target; 2 or 3 planes | The program's mission generator is not followed |
| C2 The kinds, dates and times | Offensive patrol (06:24), combat air patrol (1 May, 10:26), barrage support (3 May, 14:38) | Patrol, barrage patrol, barrage patrol; every one at 10:00 | Ours: kinds by weight; no hour |
| C3 Waypoints (briefing, chart) | 8, each with its time, height and place, from the aerodrome and back; the chart shows them, in kilometres and metres for a French plane | None on the board; 3 waypoints in the air for a patrol; miles and feet | Which setting or plane chooses metric on the boards is not yet known (a single mission in an American plane shows miles) |
| C4 Flying (cockpit) | Starts on the field, engine off; take-off, landing; "Your mission is complete / incomplete / Your Aircraft may be too damaged to fly ..." over the End Flight buttons | Starts in the air at 1200 m, our brief panel first; the buttons with no words | Known; the words are a small next job |
| C5 The cockpit of the Nieuport 17 | The top wing is the game's picture (`wing1500`, with its wires' ends) and rigging wires run to it; struts end at it | The top wing a flat brown band, no wires, the cockpit sits some 20 to 30 lines lower (of 768) | The 2D wing, side and windscreen pictures of `cockpit.dat` are not drawn |
| C6 After the mission: map (d01) | The planned route in blue, the track in yellow, every flight's events (other squadrons' too), only the sites near the route | The track only, our own flight's events, every site | |
| C7 After the mission: board (d04) | Target line; four members with kills, status and aircraft; the verdict with its sentences ("Friendly casualties were excessive ...") | No target; the verdict's first sentence | Wingmen's kills are counted from our fight |
| C8 After the board | A full screen with its own picture: captured, escaped after a month, "landed and made contact with friendly forces" (Replay, Continue, Done) | The career's panel in the campaign room | Known |
| C9 Campaign rooms (p04) | No Main Menu plate in Squadron Ops | Ours added one | Ours, kept |
| C10 Notices on coming back | "There is information about your squadron in the Squadron Ops room" and "... important intelligence ... in the Intel room" (View, Done); Squadron Ops then shows "Pilot deaths: ..." | None | The other pilots' days are not followed |
| C11 Intelligence | A room of its own: Top Aces (a list with kills to the day), Ace Dossiers, Local Squads, Intel Reports (a film with words) | A panel of the offensives | Not followed |
| C12 Kill board (p05) | The squadron's twelve pilots with their kills | The player and the aces | Known |
| C13 Medals (p03) | An open, empty case on a desk with a photograph, glove and pilot's log | The case from `medally.bmp` with "No medals yet" | Which picture the original's is was not found |
| C14 Transfer | A "Transfer Request" form on the blotter, New Squadron: Select, Cancel | Our panel | |
| C15 The score | 27943 (3 kills, captured), 9450 (failed, no kills), 28 (inconclusive) | 0 or -240 for missions ended at once | Our sum follows the program's; the original adds the whole flight's and ground events we do not have, not checked further |

**Since then (30 Dec)**, the same pilot in both, from 1 April 1917 with No. 60 Squadron; ours flown by a script on the full
autopilot (`rb.flyFor`), the original's points as above. Shots outside the repository.

| Point | Now | Still open |
|---|---|---|
| C1 The mission | The program's generator (FORMATS.md, "The career's missions"): his squadron's type by its weights, a place of a kind that has it, a flight as large as the template says (2 to 4 for most, 6 to 9 for an attack on an aerodrome), its pilots by rank with him in his place ("Flight 1 : Takeoff 06:15", four named, he is Position 4) | The briefing's "Flight N" is our reading; the program's other hundred flights of the day are not made, only the counterpart and an escort's charge |
| C2 Kinds and times | By the program's weights and templates; set out up to half an hour after the career's hour, five minutes apart from one field | The places' priorities and the offensives' part in what is chosen |
| C3 Waypoints | Take-off, climb to 1,500 ft over the field, the places on the way kept by the program's rule, the target with its action and hold, home the same way, landing; times by the program's leg rule; kilometres and metres for a French or German machine, as its dials | The heights on the way and at the target are ours (the program's are by the enemy's guns, not followed) |
| C4 Flying | On the field, engine off; the flight rolls in its order, those ahead of him first; the autopilot takes off; End Flight says why in the program's own words (landed, killed, too damaged) when the game's folder was chosen; our brief panel is not shown for a career flown from the rooms | "Your mission is complete/incomplete" was not found in the program's resources |
| C5 Nieuport 17 top wing | Classic, looking ahead: the flat cockpit of `cockpit.dat` and `strt*.bmp` (both wings, struts and wires, windscreen, guns) in its own palette, every plane that has the pictures | A thin wire above the top wing; the D.H.2 has no such pictures and keeps the 3D cockpit |
| C6 Debrief map | The route given in blue, the track in yellow, only the places within 4 miles of the route (ours), every plane brought down | The program's own rule for which places, and its events for every flight |
| C7 Board | Target line ("infantry at 42 kilometers"), every member by rank and surname ("Cap. Witworth", "2Lt. Marsh") with kills, status and aircraft, the verdict's sentences run on | Friendly casualties' words are ours by count (low, moderate, high) |
| C8 After the board | The game's picture with its film and its words: crashed (captured, in hospital), landed and made contact, in hospital, prison, escaped, disabled, killed; Replay, Continue, Done | Court martial, medal and promotion films are not shown here |
| C10 Notices | Back from a mission with news: "There is information about your squadron in the Squadron Ops room." (View, Done); Squadron Ops then shows "Pilot deaths:" and the new pilots | The Intel room's notice |
| C11 Intelligence | The room with Top Aces, Ace Dossiers, Local Squads and Intel Reports (film, words, voices) | The order in which reports are shown is ours |
| C12 Kill board | Twelve: he and his squadron's pilots with their victories | The board's own picture (killpage.bmp) |
| C13, C14 | The medal case by how many medals; the Transfer Request form on the blotter | How many medals call for the larger cases is ours |
| C15 Score | The Mission Score as the program shows it: the sum times the realism page's whole percentage (a failure with heavy losses: -20400) | |
| Squadron pilots | Kept with the pilot (the roster): the aces posted there and pilots named from the game's lists, they fly with him, fall, are replaced, go up in rank | Their days when he does not fly with them are ours (`career.yaml` roster); duels not done |
| The original's pilot files | Brought in and written back (FORMATS.md); the original loads ours (Wine) | |

**The brown band (closed, 30 Dec).** It was two things. (1) A fault of ours: entry 200 of each map says which material
list each block uses, and we used `sbaron.dml` for all; the railway blocks name `srails.dml`, so their tracks were drawn as
straight brown strips of the front's trench pictures. The original at the same place (a test single mission written to
start there) draws a narrow track. (2) The front itself, which in the original is a band of bare churned ground several
kilometres wide with craters and two lines of trenches; ours in Classic is the same pictures.

**The Rabblings Ground's front** (ours, `rbfront.js` with the shared `world/country.js` `frontLine` and `flight/country.js`
`front`): the line is the middle of the game's own band, wandering; no man's land, ragged edges and widths that change;
fire, support and reserve trenches with traverses, communication trenches, chalk spoil, wire, shell holes; trenches cut
into the ground near the plane. Low quality: no 3D cuts, wire or small shell holes. Classic shows the game's own.
Shots of both sides stay outside the repository.

## What needs the missions' help

The career already takes these when a flight gives them (`rbcareer.js`, "outcome"): how badly the pilot is hurt (`injury`); each plane's share of damage by attacker; rounds landed on friends and findings judged in flight (`offences`); ground targets hit, with their class and number (`ground`, given now for layout objects); whether he led (`leader`).

## Our medals for the game's

On the Rabblings side each of the game's medals is shown with one of our own drawings (`redbaron/art/medals-NN.png`,
the `picture` of each medal in `rulesets/redbaron/career.yaml`). Each service's medals go in order of importance: gold
first, then silver, then bronze. No two medals that a pilot of one service can win share a picture. Highest first:

| Service | The game's medals, highest first | Ours |
|---|---|---|
| German | Pour le Merite with Oak Leaves; Red Eagle; Pour le Merite; House Order of Hohenzollern; Iron Cross 1st Class; Iron Cross 2nd Class | 03 gold sunburst; 07 gold ring; 04 gold flower; 01 silver star; 08 silver disc; 05 bronze oval |
| British | Victoria Cross; Distinguished Service Order; Distinguished Flying Cross; Military Cross | 03; 04; 06 silver shield; 08 |
| American | Medal of Honor; Distinguished Service Cross | 03; 01 |
| French | Legion d'Honneur; Medaille Militaire; Croix de Guerre | 07; 01; 02 bronze laurel |

The French and British medals a pilot of another service can win keep the same pictures. Our five rank badges go with
the five ranks of each service, in order.

## Pilot skill

Followed in the program (`FORMATS.md`, "Pilot skill"); the original was not run beside ours for it.

| What | The original | Ours | Why |
|---|---|---|---|
| A generic pilot's skills, the five levels, Random, a squadron's quality | The program's rules | The same (`skill.yaml`) | |
| The Enemy AI setting | A slider, raising every computer pilot's skills | Three places on it (Novice, Veteran, Ace), the same rule | The page has one choice, not a slider |
| An ace's skills | From his record, raised by the setting | The same | |
| How hard he pulls, panic, giving up a far enemy | The program's sums | The same sums in our fight | |
| How truly he leads, sees an enemy behind, waits to fire, aims | By his skills, not followed | The mean of four of his skills | Not followed in the program |
| His nerve during the fight | Stays as it began (certain: nothing in the program writes it after a pilot is made; read 2 January 2027) | The same | |
| The second pair of Enemy AI figures | Scales something in the fight | Not used | Not followed |
| Our wingmen | Crewed from the day's roster | In a career the squadron's own pilots by the roster; in a mission of our own making, pilots of the squadron's quality | |

## The menu rooms

`redbaron/rbrooms.js`, with the main menu in `rbshell.js`. Each room is drawn on the Classic side from the player's own
pictures, palettes and plates in `rbshell.vol`, its film from `Data/Video`, at the places the program gives them (see
`FORMATS.md`, "The shell's rooms"). The original was **run beside ours** for the rooms on 28 December 2026 (under Wine; see "In the air: keys and menus"): the places of the Graphic, Sound, Fly Now, Graphic Options, Realism Options and Select Mission panels were found on its own screens. Before that the places were read from the
program and checked against the pictures where the game draws a room with its plates in (`rmcamp2.bmp`); our own
screenshots were looked at. (They have since been laid side by side with the original's, room by room.)

| Room | The original | Ours | Why |
|---|---|---|---|
| Main menu | Seven plates in the column, the heading, the film | The same, at the same places. Quit Game leaves the menus for the hangar | A page cannot quit |
| Single mission | Fly, Briefing, Select, New, Edit, Main Menu; the Selected Mission panel always shown (ACE1 at first); Select Mission's list (Filename, Type, Squadron; Select, Cancel, Delete) | The same plates, panel and list at the game's places, the game's missions and the ones made here | Delete takes a mission made here away; one of the game's is only hidden from the list (the player's files are never changed) |
| Single mission: a game mission | Flown from its `.MIS` and `.DAT` | Flown from its `.MIS` and `.DAT`, read as the program reads them (`rbsingle.js`): every flight with its planes, count, side, squadron and pilots, where it is and how high when the player's flight sets out, its waypoints and target, the day and the hour. What is still ours is under "Single missions" below | |
| Single mission: its brief | The chalk board: the squadron, the date, the mission and target with its distance, the flight's take-off and members; Continue: the kneeboard's navigation chart with the waypoints' times, heights and places, the en route and target formations, the reconnaissance photograph; Replay, Done | The same board and pages from the game's own pictures and chalk font, at the original's places (rbboard.js) | The photograph: the game photographs its own 3D ground; ours is the region's map close to, in greys (ours). The chart's middle and grid are ours to a few dots. In the GOG build View Briefing does not answer at all: the board was opened under Wine through Fly Mission's own path |
| Single mission: New and Edit | The mission builder: the initial conditions board (pilot, region, weather, season, time, Historical mode, date), the region's map with every landmark's mark and its legend, the Create Flight card, the start and target picked on the map, the flight's panel, its waypoints, the board of its pilots and their ordnance, Save with a name and words | New: the same builder from the game's own pictures (rbboard.js), one flight, start and target, its pilots and ordnance, Save into the missions list; Edit: our own builder for a mission of ours; on the Rabblings side the builder's Quick opens ours too | Ours: one flight a mission (the game allows six), no waypoint editing (start and target only), Generate flights, Locate Ace and Locate Squad not built; what is saved is our builder's mission (flown by our mission code), not the game's three files |
| Campaign | Its plates and the date; with no pilot, the pilots' dossiers; the rest in the game's books and rooms | Classic: the plates and the date (rmcampdate.bmp); the Rabblings side adds the career's screens (`rbcareerui.js`) in the room. With no pilot chosen: the dossiers' book | The career's letters after a mission (promotions, medals) are our screens on both sides |
| Campaign: Intelligence | Films, spoken reports and texts (`a_*.txt`, `A1.WAV` ...) | The great offensives on the pilot's front that day and soon, in words | Not followed |
| Preferences | Realism, Graphic, Sound, Fly Now, back | The same plates and back to where you came from, as the program does | |
| Realism | A Low to High slider panel, then Realism Options | The game's own panel over the preferences (`prefreal.pba`, where `Baron.exe` puts its slider and plates); moved and kept, the slider ticks what the program's places tick (`realism.yaml`); Realism Options shows every box working, Vulnerability off taking Collisions off, Torque greyed away from Authentic, the enemy skill slider from Min to Max and the score modifier's own figure | The knob is set down on the five marks (ours: the game's slides freely, and only its place counts). What the program's Balanced instruments draw was not followed: ours adds the plain readout. With Intermediate our flight flies the Authentic figures with a softened stall (ours) |
| Graphic | Its panel (prefgrap.pba): a Low to High slider, OK, Cancel, Graphic Options; the Graphic Options page (rmgraph.bmp) with five sliders and 24 boxes | The same panel and page, every box and slider at the game's own places (found on the original's screen), one store with the in-flight preferences | Ours: which options each of the slider's five places sets. Drawn so: the terrain range (the haze), Clouds (Off takes the Classic cloud layers away), Direct Draw and Glide as the full screen. Kept and shown but not drawn differently, as our renderer has no such setting: the detail and density sliders, shadows, props, combat and max detail, pixel size, terrain and aircraft textures, the resolution. The look (Classic or Rabblings) is the Rabblings badge's |
| Sound | Its panel (prefsond.pba): Shell Music, Shell Sounds, Sim Sounds, each a slider and a Mute | The same panel: the menu's music, the buttons' clicks, every sound in the air | The films' On and Off is ours, under the panel on the Rabblings side |
| Fly Now settings | Both planes from lists (Random first, German then Allied by name, the player's only those he can fly; a name picked turns gold, Select chooses it), weather, season, Enemy AI Level (Novice to Elite, Random), New Enemy Activated (No Enemies, 1 to 10 minutes), Time of Day (00 to 23), OK, Cancel, FLY NOW; a new install has Random, Random, Random, 05:00, 13:00 | The same, at the game's places, with its defaults | The player's planes are read as those with a cockpit of their own (cockpit.dat) |
| Fly Now | The settings above: one enemy in front, a new one every so many minutes | The same: the first ahead, each next one in sight ahead at the minutes; No Enemies flies none | How far ahead a new one comes is ours |
| Squadron ops | Kill board, dossiers, info, transfer, paint shop, all the squadron's pilots | The same plates; Pilot Dossiers and Squadron Info are the game's books over the room (dossquad.pba, sqinfo.pba: the insignia, the index, each pilot's page, each plane's specifications from planespc.dat and its three views in the squadron's paint). The kill board is ours, on the room's paper. The Paint Shop is the game's, plate for plate (`rbpaint.js`) | Our career has no other squadron pilots: the books list the player and the game's aces posted there that day |
| Personal record | Personal Stats: the spiral book (`statbook.pba`): his photograph, date, names, service, ranks and dates, squadrons and aerodromes; medals and dates, victories, the total; Pilot Log: his dossier (`pilotlog.pba`) | The same books, at the original's places | His disciplinary page (statbook 9) is not shown |
| Medals | The case chosen by how many he has, with its film | The open case of his side (`medally.bmp`, `medgerm.bmp`), his medals in it (each its own picture, `medalNN.pba`), a closer look with the citation | The cases' films were not used |
| Object preview | The shape turned in the frame over the page's blueprint, its name on the frame's tab, its list (each page by name) and figures | The same: the game's shapes over its blueprints (`preplane`, `pretank`, `prebldg`), the list by the game's four pages, the figures from the flight files and the words from `acdescNN.txt`, `vpCCNN.txt` | Ours: nothing known; the blueprint is drawn in the room's palette |
| Ace preview | The Historical Aces book: an index by nation (German, French, British, American), each nation's index, each ace's dossier, victories and history; the I, G, F, B, A tabs; Previous, Next Page, Done | The same book (dosace.pba, the aces of `PILOTS.DAT`, `acehstNN.txt`), at the original's places to the dot | Our list of the top aces is still in the page (the room's own), no longer on the main menu |
| Campaign with no pilot | The New Pilot Dossier book (Service, Enlistment Date, Squadrons, Rank; Delete, Previous, Next Page, Done) | The same book: a page a pilot kept, the new dossier last, its tabs and lists, the names typed on the page; Done enlists him (the career's own rules) | The dates start on 1 March 1916 and a new dossier shows 1 April 1916, as the original's |
| Single mission: View Briefing | The chalk board (above) | The chalk board | See "its brief" above |
| Classic and Rabblings | The game's books and boards | Classic: the game's books for Ace Preview and the pilots' dossiers, its boards for the briefing, the builder and the debrief. The Rabblings side keeps our mess room's list of the aces and our career's screens in the campaign room, with the game's book a button away (Book, New Pilot), and Quick on the builder's first board for our own builder | |
| Still not the same (known) | | The builder's ticks are drawn larger than the original's | Small; next pass |
| Campaign: Next Mission | The briefing board, then the Next Mission room: Fly Mission, View Flight Plan, Repeat Briefing, Campaign | The same: the board, then the room (rmnext.bmp, its plates); View Flight Plan shows the navigation chart | The original's View Flight Plan is the builder's map with the flight's panel; ours the kneeboard's chart |
| The debrief | A map replaying the flight's events (Enter for the next, Escape to skip), then the blackboard: the score, the flight's details; Replay, Done | The same: the region's map twice over about each event (its time and words, its mark), the route flown, the scale and "Hit Enter to Continue"; then the blackboard: the squadron, the time and date, the score, the mission, target and result, the flight's members with their kills and state; Fly Now: "Fly Now Mode - Score" and the flight's details; Replay, Done | Ours: the events' words (start, kills, down, end; the game words more), the track is the flight's own (the game shows the planned route); our panel (Again, Hangar) still comes first when a mission ends by itself |

**The Rabblings side.** Each room's backdrop and each medal's picture is a slot of its own (`RabRBRooms.ART`, filled by
whoever has made ours); with a slot empty the game's own is shown on both sides. Since 28 December 2026 the Rabblings
side has our own backdrops (made with Gemini for us, `redbaron/art/README.md`) behind Single Mission (a tent at the
aerodrome), Preferences, Fly Now and Realism Options (a workshop), Ace Preview (a mess room) and the medals (our own open
case, the medals laid on its lid's felt); the game's own films are not run behind them, as they could not be seen. Fly
Now's settings and Realism Options carry their words and boxes on the game's own boards, so those boards are kept over
our workshop until we draw words of our own. The Realism Settings slider has our brass groove and knob over the game's
panel, whose Low and High stay. Classic keeps every one of the game's own. The start (since 29 December 2026): black
from the loading screen's Start until the game's own Sierra film (nothing of ours, neither the hangar nor the menu's
plates, shows between), then one title. Classic: the game's own title (`title.bmp`) alone, as the game goes from its
films to it; its intro film (`INTRO.AVI`) is left out, as it is not drawn yet. Rabblings (the look's Title option,
Painted): our four opening paintings (dawn, over the lines, the duel, home) in the intro's place, then our painted title
in place of the game's, never the game's title as well. A key, a tap, a click or Skip ends each. Moving the Rabblings
slider while a title is up puts the other side's title in its place.

## Single missions

`redbaron/rbsingle.js` reads the three files as `Baron.exe` does (`FORMATS.md`, "Single missions"); `rbmission.js` flies
them. Checked against the files themselves and the game's own tables and maps for all 28 missions of the player's
folder (`tests/rbsingle.js`: the type and squadron agree with the description, every plane is its squadron's side's,
every take-off and landing is at its own side's aerodrome, the ground heights the file keeps are the map's, the aces the
words name are the ones in the air), and in the page for three of them (`tests/rbsingle_page.py`: the planes, how many,
which side and where each flight starts are the file's). **The original was not run beside ours**: no mission was
played in it.

| What | The original | Ours | Why |
|---|---|---|---|
| The flights, planes, counts, sides, squadrons | The file's | The file's. A plane we cannot fly yet is flown by another of its flight, or left out when none of them can be | Some shapes are not drawn yet |
| Who flies each seat | The player, an ace of `PILOTS.DAT`, a generic pilot of the file with his skills, or one of the squadron's own | The same: the aces and the file's generic pilots by their own skills, the squadron's own at its quality (`skill.yaml`) | |
| The day | The file's | The file's | |
| The hour | The file's: each flight sets out at its own time | The same: the mission's clock starts when the player's flight sets out; a flight already on its way is where its waypoints' times put it; one that sets out later comes then; one whose route is over is not there | |
| Heights | The file's, above the sea | The file's, but never less than 60 m over the ground | Our computer pilots fly from point to point and would fly into a hill |
| Headings | Not stored | Each flight faces its next waypoint | |
| What the player's flight is to do | By its type | Our mission of the nearest kind takes the file's target: attack and bombing are our ground attack on the target's own buildings (a landmark's or a division's layout); balloon attack burns the balloons of the target's division; escort takes the file's escorted flight; combat air patrol and the defences are our intercept of the enemy's two-seaters when there are any, else our patrol; the patrols, lone wolf, reconnaissance and support fly the player's own waypoints | |
| Taking off | A flight whose first waypoint is a take-off stands on its aerodrome: each plane on the place of its seat, all facing the field's own direction (`aerolane.dat`, turned with the field). The leader is cleared first, then one more at each look, every two seconds, once the plane ahead is rolling (over 5 mph) or gone; "You can take off now" comes when it is his turn. One flight has the field at a time | The same since 2 January 2027, from the program (0x4ac4f0, 0x4191e0; `FORMATS.md`), with the player's own files. Each mission's own data decides whether it starts on the ground. The field and its buildings are turned as the game turns them (they all stood one way before). The autopilot waits for his turn as well. Checked in the page: six planes on four fields, each in its order (`tests/rbstart_page.py`) | Ours: the climb-out to 150 m before the turn for the next waypoint; the places on a copy without `aerolane.dat`; a later flight appears at its own time wherever the player is (the original makes it a real plane only within 3 miles of him) |
| Taking off in a mission of the builder's | The flight stands on the START aerodrome and takes off at its time | The same since 2 January 2027 (it began in the air): the route from START to TARGET and home by the program's own route rules (`rbplan.js`, fixed), its size, kind and minute as set. Checked in the page for all seven kinds (`tests/rbstart_page.py`), with a career's start and sixty careers' orders | Ours: the other side's flight for the kinds the program pairs with nothing (Barrage Patrol, Lone Wolf). Our own Quick builder and the hangar's own missions still begin in the air; Fly Now does too, as the original |
| Landing | Within four miles of home the flight is sent down one at a time, ten seconds apart, the last seat first, the leader last; he circles at 1300 feet till then. Each has the place of its seat and the field's own landing direction, steers for a point that slides down the line in, slows as it gets lower, and goes round if it is badly placed. "You can land now" comes at his turn. The mission goes on until he lands or ends it | The same since 2 January 2027, with the program's own circles, heights, speeds and limits (0x4ac380, 0x408270; `FORMATS.md`, `rulesets/redbaron/sky.yaml`), in the player's flight too. A mission that ends in a landing no longer ends by itself in the air: it ends when its work is done and he has landed and stopped, or from End Flight. Checked on every aerodrome of the four maps with eleven types of plane (`tests/rbland.js`: 99 in 100 down safely) and in the game's own missions (`tests/rbsingle.js`) | Ours: the last 200 feet, flown down a steady glide with a flare (the program sets the height near the ground itself, which our planes cannot); after two goes round he tries from the other end of the field; his flight is not sent down while an enemy is within 3 km; a plane that has stopped leaves the mission |
| Formations | The file's, waypoint by waypoint | The same: each waypoint's formation on the way and its formation there (`briefstr.dat` 500 + number), laid out from the player's own `FORMATNS.DAT` (FORMATS.md, "Formations"); the formation there from 1.5 km out | Reading: which of the two bytes is used when, and the spacing (the program's five; the missions keep none: 1 is used). Ours: a plane with no slot in its formation flies in trail |
| Waypoint actions and their times | Patrol, loiter, rendezvous, escort, attack, each for its time | Patrols and loiters held for the file's time (the time runs on while the flight fights), round the waypoint, then on; the other actions are flown through | Ours: how a hold is flown (a circle of 700 m) |
| Whether it went well | The program's rating tables by type | The same: the game's own table for the type (`mrattack`, `mrpatrol`, `mrescort`, `mrdefens`, `mrsuppor`, read from the player's `rbshell.vol` each time), by what the flight did and lost, in the debrief's own words (`debrfstr.dat` 400 to 403). The career's missions are rated by the same tables, as the program does | Bombing, reconnaissance and artillery spotting: the game does not rate them; ours. Defence: what the program counts as the place defended lost is a reading and our flight has nothing to lose there yet (none) |
| The weather | Not in the files: a single mission is flown in the Fly Now weather setting (preference 0x2d; random in the demo); a career's in the career's | The same: Clear, High Clouds, Partly Cloudy, Cloudy, Storm Pending, from Fly Now's setting; the cloud layers at the program's heights, laid out as it does (a grid of cells, none to three clouds each, the game's own `csheetN` pictures with their alpha), the haze thickened as it does (`sky.yaml`). Clouds are a Classic thing; Rabblings shows our own sky, overcast in cloudy weather | Ours: how much the daylight is dimmed by the weather, and the size of a cloud |
| The season | By the day (three seasons on fixed days) | The same: autumn and winter ground from the game's own season archives (`3dfall.vol`, `3dwinter.vol`) on Classic; on Rabblings our own seasons' ground for every kind of land (since 28 December 2026: the Promised Land fill-ins are no longer used), and a spring of our own from 20 March to 31 May | Our roads, rivers, rails and trench lines are laid where the game's own summer pictures have them, so the map's courses still join from cell to cell |
| The light by the hour | The light by the hour; a night mission is dark | By the hour, from the career's sunrise and sunset by season: dawn, day, dusk, and a dark night (MISSIONE at 02:24), with the moon and stars on the Rabblings sky; tracers and fires stay bright | Ours: how the light goes with the hour (the program's own was not followed) |
| Paint | An ace's own, else his squadron's | The same (0x4e67e0 in the program) | The three bytes a plane in the file are not used |
| The divisions changed by the planner | Read with the pilot file | Read; their unit records are kept as they are and not used | Their units were not followed |

## The flight model

Ours, the shared flight code fed by the player's own flight files (Easy and Real follow the game's own pairing of
files), with damage by part. The game's own flight model is not rebuilt from the program: the engine owner's decision
(27 December 2026) is to leave it until someone asks for it. If experienced players find ours does not feel right, that
is the time to discuss it and improve ours.

## The Promised Land fill-ins (no longer used)

The PL All Seasons Superpatch's graphics (by Mitch "Kessler" Kent, CC BY 3.0) were used on the Rabblings side as
fill-ins for the autumn, winter and spring ground until our own were made. Since 28 December 2026 our own seasons'
ground (`redbaron/rbground.js`, `redbaron/art/ground/`, made with Gemini for us) covers every kind of land in every
season, so the fill-ins, their reader and their licence files have been taken out of the build. Classic always shows the
original game's own; nothing else of the patch (summer ground, clouds, sky, effects, ground objects) was ever used, and its
plane models, skins, sounds and theme never could be.

## Torque: the twist at full power, hands off

Measured beside the original on 29 December 2026 (the GOG copy under Wine, 640 by 480): Fly Now, Realism Options as the
game had them (Authentic flight, Torque Effects on), clear weather, the flight paused the moment it began, then 0 (full
throttle) and nothing else touched for 10 seconds, the forward cockpit view grabbed every second and the bank read from
the tilt of the horizon's haze band (or the ground's edge where the upper wing hid the band; about 2 degrees either way).
Ours: the same start, full throttle, stick and rudder centred, 10 s in fixed steps (`rb.stepFor`), the bank read from the
plane itself. Degrees of bank after 10 s, + left:

| Plane | The original | Ours before | Ours now | Ours, turn after 10 s (now) |
|---|---|---|---|---|
| Fokker Dr.I (rotary) | 42 left | 39 left | 41 left | 50 left |
| Sopwith Camel (rotary) | 47 left | 19 left | 46 left | 58 left |
| Spad VII (inline) | 5 left | 15 left | 5 left | 5 left |
| Halberstadt D.II (inline) | 16 left | 34 left | 16 left | 23 left |
| D.H.2 (rotary pusher) | 33 right | 21 left | 33 right | 48 right |

What it showed: the original's roll follows field 56 of FMPARAM3 (FORMATS.md: "propeller torque into yaw"), signed, about
8.7 degrees a second for each unit (negative, a left roll; the D.H.2 pusher's positive, a right roll), not field 188 that
ours used before (unsigned: every plane rolled left, and the inline engines far too much). `redbaron/rbfly.js` now sets
each plane's twist from field 56 (TWIST), and the five measured planes from their measured figures (TWIST_SET), within a
degree of the original. With Torque Effects off both fly straight. Not measured: the original's turn (its compass is only
readable straight and level, and the kneeboard map shows no plane to read a heading from), so ours turns as its bank
takes it; nor the other planes, which follow field 56 by the same rule.

## In the air: keys and menus

`redbaron/rbkeys.js`, with hooks in `rbmain.js` and the keypad views in `rbpit.js`. Every key of the game's own help file
(`Data/RB3D.HLP`: "Flight and Weapon Controls", "Cockpit View Controls", "External View Controls", "Targeting and Camera
Focus", "Autopilot, Time Compression, and Other Controls") does what the help file says, on both sides, and each is also a
button on our Keys pad for a touch screen (`tests/rbkeys_page.py` presses or taps every one). The menus were compared with
the original run under Wine (28 December 2026). What is still not the same:

| What | The original | Ours | Why |
|---|---|---|---|
| End Flight (Escape) | End Mission, Abort Mission, Restart Mission, Return To Sim; after a crash without Return To Sim | The same four, in the game's white box at its size and place, and under them one button of ours in the same style: Rabblings, with the letter badge on it. It is there in Classic and in Rabblings, and after a crash | Rabblings opens the one Rabblings menu (`redbaron/rbmenu.js`, `ui/menu.js`; Master Rules, 29 December 2026), which holds everything of ours that was in the Rabblings bar under this box until then: the look's slider and options (with the sky's weather and low clouds behind Sky's Customise), Flying and Enemy, Keys, Stick, View (C), Hide (H), Pause (P), Sound, Volume, Music, Films, Quality and the in-flight preferences. Its own menu button is this box; Leave game goes to Theatres of War |
| In-flight preferences (a right-click) | Sounds..., Terrain..., Object..., Screen..., Cancel, close together in the middle of the screen | The same five, the same places and spacing (compared with the original's own screen, 28 December); the panels' words from `rmpref.dat`. A touch screen: hold the Menu button | What each changes is as Graphic Options (above) |
| On the screen | The cockpit and its dials; the game's messages along the top (`rmsim.dat`), "Paused" in red, "2x" for time; no buttons | The same: no buttons of ours in the air on a desktop, Classic or Rabblings, and no Theatres link, but the Rabblings badge in the top right corner (as in every game), which fades a few seconds after the last input and comes back with the mouse, a touch or a key. The Rabblings side adds one readout at the bottom left. A touch screen (no Escape, no right button, no keyboard) has small Menu and Keys buttons at the top right (left of the badge) beside the touch stick, throttle, Fire and Pause: Menu is End Flight, held it is the in-flight preferences; Keys is every key as a button | |
| Realism in the air | Set only in the rooms, before a flight | The rooms' own Realism panel and Realism Options as the original (Classic), and the Rabblings menu's Realism tab, apart from the Look slider on How it plays: the game's own Low-to-High places, every setting on its own (Damage, Rounds, Fuel, G-force, Collisions, Sun glare, Gun jams, Flight model, Torque, Instruments, Enemy skill), by mouse, touch, keyboard or controller; Apply puts it into the flight at once (Torque, Damage, Rounds, Fuel, G-force, Collisions, glare, jams, the readout, the Easy hand on the stall); the flight model's own figures, Enemy skill from the next flight, and the menu says so | Ours, added (29 December 2026): the owner asked for every realism setting to be directly controllable. The original had no keys for realism in the air, so none were added |
| Our buttons | none | In the Rabblings menu (above), reached by the badge, F10, or the Rabblings button under End Flight; each a word or two, the rest in its hover popup. Nothing of ours along the top but the badge | Was a Menu button at the top right until 28 December, then a Rabblings bar under End Flight until 29 December |
| Cam up (hold) | F10 | Insert (the Keys pad's Cam up button too) | F10 opens the Rabblings menu in every game and cannot be remapped away (Master Rules); Page Up is the cockpit's look up |
| The stick by keyboard | The joystick, or the arrows | The arrows only (W, A, S, D, Q, E are the game's own keys in the air) | Free move keeps its own keys |
| The autopilots | Full (flies, fights, lands), Level (about 70% throttle), Navigation (to each waypoint) | The same three, and A for off; Full fights and flies the waypoints | Ours: how they fly. Full is a whole pilot, as the original's: take-off, route, fight, attack, home and landing |
| Time compression | 2x to 16x; refused with enemies near; off without the autopilot | The same | What counts as near is ours (3 km) |
| Targets E F M N L O | The nearest of each kind, again for the next; the view follows | The same | |
| Targets D and T | The game's AI picks the plane to engage and the greatest threat | The same sums (0x4c57d0) | |
| Views F3 to F8, F9 to F12, Z, X | As the help file | The same; a mouse drag also swings the camera | Ours: the distances, the fly-by's place |
| Enter or button 2 with the stick | Moves the camera or the view | The same: Enter held (or a stick's button 2) and the stick turns the outside camera or the slewable cockpit view; the plane's controls stay where they were | The mouse drag, the right stick and two fingers also do it (ours) |
| The kneeboard map (keypad 0) | The game's kneeboard picture with the flight path in yellow and red | Our own drawing: the landmarks, the path, the plane in yellow, north up; Home and End its pages | The game's kneeboard pictures were not used |
| Tab | The engine on and off; on the field it starts off | The same, with "You can take off now" | |
| J three times | Bailing out, without a parachute | The same: the flight ends as a crash | |
| Rockets (R) | Fired if carried: Le Prieur rockets on the Nieuport 11, 17, the Spad VII and the Nieuport 28 (Acspecs.dat 148: eight); the builder's Rockets box | The same planes carry eight: each R fires one from the struts in turn, it bursts against a plane or balloon within 7 m (the fight's own burst) or on the ground; "No rockets" when there are none; the builder's Rockets box leaves them off | Ours: the rocket's speed, its fall, how much it does (the program's own rule was not followed) |
| Multiplayer keys | Chat, Alt+M | None | No multiplayer here |
| The joystick's hat | The eight fixed views | The same through the Gamepad API: a pad's cross (buttons 12 to 15) looks forward, the four quarters and the four sides; with Ctrl 45 degrees up | A joystick's own hat reaches the page only as a gamepad's cross |
| The films | The intro and the rooms' films | The rooms' films (FLC); the intro (INTRO.AVI, 320 by 240, 67 seconds) is not drawn: the Rabblings side shows our four paintings in its place | Its pictures are Indeo Video Interactive 4 (IV41): a decoder of our own would be about three thousand lines (wavelet bands, Huffman tables, motion), not practical in this pass; its sound (MS ADPCM) is already read by our own lib/avi.js |

### The playthrough after that (30 Dec, later)

Five missions flown in each, by No. 60 Squadron pilots from 1 April 1917, on the full autopilot. The original ran under
Wine (vulnerability on for the first, off for the second and third, on for the last two; it crashed once under Wine and that mission
was flown again). Ours was driven by `rb.flyFor`. No mission in either was flown to a touchdown at home: the original's
were ended from End Flight, ours end over the field.

| What | The original | Ours | Note |
|---|---|---|---|
| Outcomes | Killed; landed among friends; captured; a success (aerodrome attack by nine, no losses, two kills); captured | Failures, wingmen all or mostly lost, the last mission the player brought down and captured | Ours looks harsher on the flight; not measured further |
| Mission Score | -10956 (killed), -1038 and about -1100 (failed, vulnerability off), 12346 (success), -10782 | -12000 for a failure, -20400 with more lost | Ground and flight events we do not have |
| Briefing | "Flight 3 : Takeoff 06:25", "offensive patrol", "railyard at 38 kilometers" | "Flight 1 : Takeoff 06:03", "balloon defense", "infantry at 42 kilometers" | The same shape; the day's other flights are not made |
| Debrief map scale | "kilometers" for the Nieuport | Was "miles"; now as the original | Fixed |
| Newspaper | "London Evening Gazette": Albert Ball lost, over the campaign room, Done | The same page | New |
| Notice of squadron news | An orange box with View and Done that holds the room | Our paper notice | Look only |
| Local Squads index | Next Page, and side tabs G, F, B | Neither on the index | Open |
| Top Aces | The list in a heavier typewriter face | The same names and counts, a plainer face | Look only |
| French dashboard (Nieuport 17) | Left dial temperature, lower dials rev counter and climb | The same | The program lists the instruments in its own order (0x4db608); ours follows it since 2 January |
| Sky at 06:00 | Grey | Orange | Ours takes the hour; the original's weather is not followed here |
