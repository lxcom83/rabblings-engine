# Red Baron 3D: the original against ours

Release built against: the GOG release of Red Baron 3D (2.1.0.24: `Baron.exe`, `Data/rb.vol`, `Data/rbshell.vol`, `SQUADRON.DAT`, `PILOTS.DAT`, `RB3D.HLP`).

**This document covers the pilot's career, the menu rooms and the game's single missions.** The flying, the fight, the damage, the look and the sounds have their own notes in `FORMATS.md` and are not compared here yet.

**The original was not run beside ours for the career.** The install has no saved pilot, and no campaign was played in it. Everything below marked "program" was learned by following the game's own program and reading its tables; nothing was checked by playing the original and watching the result. That comparison is still to do.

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
| Any of it, by playing the original | Not done | Nothing compared |

## Known differences

Each of these is marked (ours) or (reading) in `rulesets/redbaron/career.yaml` and in `rbcareer.js`.

| What | The original | Ours | Why, and what was tried |
|---|---|---|---|
| How badly a pilot is hurt | Decided in the flight: the rounds that strike the pilot, how hard he comes down | A throw by how he came down (`injury` in the ruleset): killed, wounded to some degree, or unhurt | Our fight has one strength for the whole plane and no pilot to hit. The routine that sets a pilot's hurt in flight was not found (the after-mission rules only read it). When the flight can say, `outcome.injury` is taken as it is |
| Home | Within a set distance of his own aerodrome, and not crashed | The game's own missions now start on the aerodrome when their first waypoint is a take-off (Single missions, below), but our career's missions still start and end in the air: he is home when the mission says so (done, over his own side, no enemy near). A pilot who leaves a mission in the air is treated as down where he is, as the original treats him (ours, added: a mission left in the air within a short grace window after it starts, unhurt and with no victory, counts as turned back and he is home; the window is `fate.grace_seconds` in the ruleset) | Our missions do not fly from the aerodrome yet |
| The places each side holds | The mission's own ground sites | The front's divisions (`brigadeN.dat`), or the landmarks where there are none | What the table of sites holds was read from how it is used, not from what fills it |
| Who shares a kill | Each of his hits on a plane scores the share of its strength it took; the kill goes to the latest, largest hit | A plane he brought down counts whole to him; planes he only damaged count nothing | Our fight does not keep who did what damage |
| The victim's standing | From the victim pilot's own skills and victories | The quality of the enemy's squadrons on that front; an ace counts as elite | Our missions do not give each enemy pilot skills |
| Damage to his own plane | Taken off the score event by event | Taken off by the share of his plane's strength lost at the end | The same sum when all the damage came from the enemy |
| The flight's leader | By rank and the day's roster; the result counts more for the leader | He always leads: our wingmen follow him | How the original picks a leader was not followed |
| The score modifier | Every realism setting on the options page, each easier one multiplying the score | The same product, over every setting (the shared realism standard's, `flight/realism.js`, by `career.yaml`'s figures): vulnerability, ordnance, fuel (twice), g-force, collisions (not counted with vulnerability off), sun glare, gun jams, torque, the flight model, the instruments and the enemy's skill. A record kept before the options worked is read by the ruleset's `legacy` table (ours) | The program multiplies in one more figure that nothing sets; we take it as one (reading). Balanced instruments are our plain readout, not the game's own (not followed) |
| Conduct: shooting at friends | More than a count of rounds on a friend, with damage, is looked into | Only a friend brought down is seen, and is taken to have had the rounds | Our fight does not count rounds by target |
| Conduct: cleared | Attacking the enemy within a moment of the offence (the unit of the program's count is a reading) | An enemy brought down within some seconds of it (`excuse_seconds`) | Our missions keep the times of kills, not of hits |
| Conduct: bombing | Certain buildings bring a court martial, a friendly one a worse | Not judged. Hitting a church or a town building still takes points away | Our ground targets are not marked by building; which buildings the program means was read as a table of numbers only |
| Conduct: demotion | A finding between reprimand and prison | Never arises: it comes only from offences our flight cannot see (`outcome.offences` takes it when a flight can) | As above |
| The next mission and the plane | Every squadron's missions made for the day; a roster | One mission from his squadron's aerodrome, the kind by our own weights and the offensives; oldest machine for the lowest rank, newest for the highest | Not followed in the program |
| Rating: defence and support | Two more tables | The same tables, now followed (FORMATS.md, "Grading a single mission"): the game's own single missions of those kinds are rated by them; the career's own missions are none of those kinds | |
| Other pilots of the squadron | Score, are promoted, decorated, wounded and killed day by day | Not there | Not followed |
| The ace's challenge to a duel, a pilot's fame, the newspapers | In the program | Not there | Not followed |
| The war's end | Shows "a celebrated Ace" to every pilot under the higher figure: it fetches "an honored veteran" and throws it away | Three outcomes, as the phrases and the two figures plainly mean | A slip in the original. Say if you want the slip copied |
| Squadron gone from the front | HQ sends him to an equal squadron nearer the fighting | The same rule as the Lafayette's move: the best not better than his own | The routine for it was not followed; the words are `sqdisp.dat`'s |
| An older save's offer | No offers: HQ orders | A pilot kept by the release before who was holding an offer can still take or leave it | So nothing kept is lost |
| Screens, films, the dossier | The game's own rooms | The game's own rooms, from its own pictures (see "The menu rooms" below); the career's screens are shown inside the campaign's room, on the rooms' paper | The career's own screens were not drawn by the game this way |
| Medals and ranks shown | The game's own pictures in its rooms | Classic: the names only. Rabblings (Medals): our own drawn medals and rank badges beside the names | Our own art (`redbaron/art/README.md`); see "Our medals for the game's" below |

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
| His nerve during the fight | Falls and recovers | Stays as it began | Not followed |
| The second pair of Enemy AI figures | Scales something in the fight | Not used | Not followed |
| Our wingmen | Crewed from the day's roster | Generic pilots of our squadron's quality | The roster is not followed |

## The menu rooms

`redbaron/rbrooms.js`, with the main menu in `rbshell.js`. Each room is drawn on the Classic side from the player's own
pictures, palettes and plates in `rbshell.vol`, its film from `Data/Video`, at the places the program gives them (see
`FORMATS.md`, "The shell's rooms"). The original was **not run beside ours** for any room: the places were read from the
program and checked against the pictures where the game draws a room with its plates in (`rmcamp2.bmp`); our own
screenshots were looked at, the original's were not taken. That side-by-side comparison is still to do.

| Room | The original | Ours | Why |
|---|---|---|---|
| Main menu | Seven plates in the column, the heading, the film | The same, at the same places. Quit Game leaves the menus for the hangar | A page cannot quit |
| Single mission | Fly, Briefing, Select, New, Edit, Main Menu; the game's missions from `Single` | The same plates. Select lists the game's own missions (their words, type and squadron from the `.DSC`) and the ones made here | |
| Single mission: a game mission | Flown from its `.MIS` and `.DAT` | Flown from its `.MIS` and `.DAT`, read as the program reads them (`rbsingle.js`): every flight with its planes, count, side, squadron and pilots, where it is and how high when the player's flight sets out, its waypoints and target, the day and the hour. What is still ours is under "Single missions" below | |
| Single mission: its brief | The planner's briefing: map, flights, waypoint list | The file's own facts in words: the type, his plane and seat, squadron and aerodrome, the day and hour, the front, every other flight with its plane, squadron and time | The briefing's map and knee board are not drawn |
| Single mission: New and Edit | The mission builder: a map with flights and waypoints (`planmap`, `kneebrd`), saved in the three files | Our builder in a panel: the mission, your plane, the enemy's, how many enemies and wingmen, their skill, the front, the target. Once flown, Game files saves it in the game's own three files, for its `Single` folder | The planner's map was not built. Whether the original takes our files was not tried: they are written by its own layout (`FORMATS.md`, "Single missions") |
| Campaign | Its plates; the pilot's dossier and the rest in the game's books | The plates; the career's screens (`rbcareerui.js`) in the room, on its paper | |
| Campaign: Intelligence | Films, spoken reports and texts (`a_*.txt`, `A1.WAV` ...) | The great offensives on the pilot's front that day and soon, in words | Not followed |
| Preferences | Realism, Graphic, Sound, Fly Now, back | The same plates and back to where you came from, as the program does | |
| Realism | A Low to High slider panel, then Realism Options | The game's own panel over the preferences (`prefreal.pba`, where `Baron.exe` puts its slider and plates); moved and kept, the slider ticks what the program's places tick (`realism.yaml`); Realism Options shows every box working, Vulnerability off taking Collisions off, Torque greyed away from Authentic, the enemy skill slider from Min to Max and the score modifier's own figure | The knob is set down on the five marks (ours: the game's slides freely, and only its place counts). What the program's Balanced instruments draw was not followed: ours adds the plain readout. With Intermediate our flight flies the Authentic figures with a softened stall (ours) |
| Graphic | A slider and the game's graphic options | Detail, and Classic or Rabblings (the slider stays in charge of every improvement) | Our renderer's options are not the game's |
| Sound | Three sliders and mutes | The menus' Sound panel: music, sound, volume, films | |
| Fly Now settings | Both planes, weather, season, AI level, new enemy after minutes, time of day | All kept; both planes, the AI level, the weather, the season and the time are flown (the weather is also every single mission's, as the program has it). The minutes are kept but not flown | Our dogfight sends one flight |
| Fly Now | The settings above | A dogfight with them, one enemy | |
| Squadron ops | Kill board, dossiers, info, transfer, paint shop, all the squadron's pilots | The same plates; the pilots are the player and the game's aces posted there that day (`PILOTS.DAT`), their victories to date. Paint Shop is not here | Our career has no other squadron pilots |
| Personal record | The pilot's book (`statbook.pba`, `pilotlog.pba`) | The plates; his figures on the rooms' paper; the pilot log is the career's record | The books' pages were not read |
| Medals | The case chosen by how many he has, with its film | The open case of his side (`medally.bmp`, `medgerm.bmp`), his medals in it (each its own picture, `medalNN.pba`), a closer look with the citation | The cases' films were not used |
| Object preview | The shape turned in the frame, its list and figures | The same: the game's shapes in a small 3D view in the frame, the list by the game's four pages, the figures from the flight files and the words from `acdescNN.txt`, `vpCCNN.txt` | |
| Ace preview | The top aces' room with its film | The room and film; the aces from `PILOTS.DAT`, a page of twelve at a time, each with his portrait and dossier. The paging plates' places are ours | Their places were not read |

**The Rabblings side.** Each room's backdrop and each medal's picture is a slot of its own (`RabRBRooms.ART`, filled by
whoever has made ours); with a slot empty the game's own is shown on both sides. Since 28 December 2026 the Rabblings
side has our own backdrops (made with Gemini for us, `redbaron/art/README.md`) behind Single Mission (a tent at the
aerodrome), Preferences, Fly Now and Realism Options (a workshop), Ace Preview (a mess room) and the medals (our own open
case, the medals laid on its lid's felt); the game's own films are not run behind them, as they could not be seen. Fly
Now's settings and Realism Options carry their words and boxes on the game's own boards, so those boards are kept over
our workshop until we draw words of our own. The Realism Settings slider has our brass groove and knob over the game's
panel, whose Low and High stay. Classic keeps every one of the game's own. Before the main menu the Rabblings side shows
our four opening paintings (dawn, over the lines, the duel, home) where the game plays its own film (`INTRO.AVI`, which
is not drawn yet); a key, a tap, a click or Skip ends them.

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
| Taking off | A flight whose first waypoint is a take-off starts on its aerodrome ("You can take off now") | The same: every flight whose first waypoint is a take-off, and that has not yet set out, starts on its own aerodrome's field (our place for it on the map, the middle of its field) and takes off: it rolls, lifts off and climbs out to 150 m before turning for its next waypoint (`flight/airfield.js`). A flight that sets out later starts on its field at its time. The player's flight too, unless Start is set to In the air (Rabblings) | Ours: the direction of the take-off (towards the next waypoint), where the planes stand on the field and the seconds between them (`sky.yaml` airfield): the program's own take-off was not followed |
| Landing | A landing waypoint at the end | The same: a flight whose route ends in a landing flies home, comes in to the gate, down the approach, flares, rolls out, stops and leaves the mission. The player lands himself; the mission ends when it is done and he is down | Ours: how the approach is flown (the program's own landing was not followed) |
| Formations | The file's, waypoint by waypoint | The same: each waypoint's formation on the way and its formation there (`briefstr.dat` 500 + number), laid out from the player's own `FORMATNS.DAT` (FORMATS.md, "Formations"); the formation there from 1.5 km out | Reading: which of the two bytes is used when, and the spacing (the program's five; the missions keep none: 1 is used). Ours: a plane with no slot in its formation flies in trail |
| Waypoint actions and their times | Patrol, loiter, rendezvous, escort, attack, each for its time | Patrols and loiters held for the file's time (the time runs on while the flight fights), round the waypoint, then on; the other actions are flown through | Ours: how a hold is flown (a circle of 700 m) |
| Whether it went well | The program's rating tables by type | The same: the game's own table for the type (`mrattack`, `mrpatrol`, `mrescort`, `mrdefens`, `mrsuppor`, read from the player's `rbshell.vol` each time), by what the flight did and lost, in the debrief's own words (`debrfstr.dat` 400 to 403). The career's missions are rated by the same tables, as the program does | Bombing, reconnaissance and artillery spotting: the game does not rate them; ours. Defence: what the program counts as the place defended lost is a reading and our flight has nothing to lose there yet (none) |
| The weather | Not in the files: a single mission is flown in the Fly Now weather setting (preference 0x2d; random in the demo); a career's in the career's | The same: Clear, High Clouds, Partly Cloudy, Cloudy, Storm Pending, from Fly Now's setting; the cloud layers at the program's heights, laid out as it does (a grid of cells, none to three clouds each, the game's own `csheetN` pictures with their alpha), the haze thickened as it does (`sky.yaml`). Clouds are a Classic thing; Rabblings shows our own sky, overcast in cloudy weather | Ours: how much the daylight is dimmed by the weather, and the size of a cloud |
| The season | By the day (three seasons on fixed days) | The same: autumn and winter ground from the game's own season archives (`3dfall.vol`, `3dwinter.vol`) on Classic; on Rabblings our own seasons' ground where we have it and the Promised Land fill-ins (below) for the rest, and a spring of our own from 20 March to 31 May | Our roads, rivers, rails and trench lines are laid where the game's own summer pictures have them, so the map's courses still join from cell to cell |
| The light by the hour | The light by the hour; a night mission is dark | By the hour, from the career's sunrise and sunset by season: dawn, day, dusk, and a dark night (MISSIONE at 02:24), with the moon and stars on the Rabblings sky; tracers and fires stay bright | Ours: how the light goes with the hour (the program's own was not followed) |
| Paint | Three bytes a plane | Each plane's first paint | Not followed |
| The divisions changed by the planner | Read with the pilot file | Read; their unit records are kept as they are and not used | Their units were not followed |

## The flight model

Ours, the shared flight code fed by the player's own flight files (Easy and Real follow the game's own pairing of
files), with damage by part. The game's own flight model is not rebuilt from the program: the engine owner's decision
(27 December 2026) is to leave it until someone asks for it. If experienced players find ours does not feel right, that
is the time to discuss it and improve ours.

## The Promised Land fill-ins (Rabblings side)

The PL All Seasons Superpatch's graphics by Mitch "Kessler" Kent are released under CC BY 3.0 (`redbaron/art/pl/LICENSE.md`).
Compared side by side with the original's and ours (pictures in the private screenshots folder). Each set used is a
**fill-in, to be replaced by our own**; Classic always shows the original game's own.

| Set | Decision | Why |
|---|---|---|
| Autumn, winter and spring ground | Used on Rabblings Ground for what we have no ground of our own for yet: the open land, fields and woods in every season, the aerodromes, the hills, the woods with streams, the autumn and winter villages, and the autumn and spring rails | Far better than the original's (photographic fields, woods and villages). Since 28 December 2026 our own replaces it for the rivers, roads and the front (no man's land, trenches, the wrecked ground) in every season, the villages in spring and the rails in winter (`redbaron/rbground.js`, `redbaron/art/pl/README.md`) |
| Summer ground | Not used | Ours already: the game's pictures with our own ground detail |
| Clouds and sky (`csheet`, `hz-cld`, `sky1`) | Not used | Ours already on the Rabblings side (sky pictures, cloud deck, cumulus); Classic keeps the game's own |
| Smoke, fire, flak, gun flashes | Not used | Ours already (`flight/fx.js`) |
| Rail, station and ground-object textures | Not used yet | The buildings are drawn from the game's own files on both sides; to look at when they get a Rabblings look |
| Plane models, skins, sounds, theme | Never | Not covered by the licence |
