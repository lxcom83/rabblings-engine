# Aces of the Deep: the original and ours

Built against the DOS floppy release, version 1.0 (its own release notes). The original was run in DOSBox 0.74 on the
player's own copy (a scratch copy, outside the repository), headless under Xvfb, and screenshots were taken there and in
our page at the same screens. The pictures of the original are kept privately, never in the repository.

Same result on every machine: no (the sea runs in floating point, and the time step follows the clock); not offered for
online play.

## What was compared, and how

| Comparison point | How to get there | Result |
|---|---|---|
| Main menu | start, Return past the intro | ours matches the original to the pixel but for the mouse pointer (42 pixels) |
| Single Mission | Main, SINGLE MISSION | the same picture, panel and buttons; the badge at its foot is the war badge with its eagle cut away (below) |
| Convoy Encounter | Single, CONVOY ENCOUNTER | the panel, boxes, labels and choices match; the animation box (CONV.DDA) is empty in ours |
| Historic Mission | Single, HISTORIC MISSION | the list and the article match; the picture box (HIST.DDA) is empty in ours |
| Mission briefing | Convoy, Accept | the same screen and words; the date, quadrant and the convoy's sizes are ours (below) |
| Stations F1 to F9 | a convoy encounter, then each key | the same screens (control room, periscope, UZO, the chart, torpedo room, damage control, log, notes); what is drawn over them is placed by eye |
| The career's screens | Career menu, New, Select, Continue, War Patrol | the same screens and the game's own sentences; compared by eye only |

**A convoy encounter in motion** (same choices: Type IXB, elite, small pack, small convoy, heavy escort, day, clear,
the opening moves): the original's chart at the start, after one and after three minutes of fast time, beside ours at
the same moments. Matched since: the start (surfaced, stopped, the convoy about 30 km off), the chart's 20,000 m scale and
its 28 km ring, the whole convoy plotted as short strokes along each ship's heading, the periscope used on the surface,
the status line off. Still different: the original's convoy and escorts move off differently (the escorts' zig-zags are
wider), its U-boat panel's figures sit in small boxes, and the control room's picture is panned differently (ours shows
CONTROL1 whole; the original seems to pan across all three). The attack and the escorts' response were not reached in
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

## What is ours, and why

| Ours | Why | Where |
|---|---|---|
| Read from the simulator since: the torpedo loads (LOADOUT.DAT), which escorts and warships sail in each part of the war, each merchant's tonnage, air cover over a convoy, a torpedo's first part of the war (game). Still ours: detection by eye, radar and hydrophone, the escorts' search and depth-charge attacks, aircraft, the torpedo's dud chance, the TDC's errors, ships' flooding and sinking, the deck gun's hits, battery and fuel use | SIM/SUBSIM.EXE not yet followed for them; the shared sea parts (sea/) play them by published period figures | sea/*.js, rulesets/aotd/sea.yaml (ours) |
| Convoy and escort sizes for each choice, the mission's difficulty, the date and quadrant of a single mission | the program's numbers not read | aotd/aotdgame.js, aotdrooms.js |
| The draught of each boat, its test depth (85% of the table's deepest) | not in the tables as read | aotd/aotdgame.js |
| Damage: the 36 parts and their names are the game's; where each lies, how strong, how fast mended | the program's damage model not read | rulesets/aotd/damage.yaml, sea/damage.js |
| The bar of tabs and the menus they open; the keys other than the game's (arrows look, Z zoom, L lock, Enter fire, C crash dive, P periscope depth, S surface, + and - time, A and D ten degrees, G deck gun, H head home, 0 to 9 the stations) | the original's own voice-tube menus and keys were not all found; every one also has a tab, for touch | aotd/aotdstations.js, aotdmain.js |
| The radio room is key 0, not F10 | F10 opens the Rabblings badge in every game (Master Rules) | aotd/aotdmain.js |
| The F4 view is the world alone (BRIDGE.SCR is not drawn over it) | the original's F4 shows no picture over the sea; where BRIDGE.SCR is used was not found | aotd/aotdstations.js |
| The needles in the control room, the chart's colours and plot, the torpedo room's tube marks | placed by eye on the original's screens | aotd/aotdstations.js |
| Classic sea and sky: one colour each from the weather's palette | the original's sea bands (SEA.BMP, SKY.BMP) not yet used | aotd/aotdview.js |
| Ships' names | the game gives its ships none that were found | sea/ships.js's made-up names |
| Which sound file plays for what | read from the files' names | aotd/aotdsound.js |
| The status line starts on | the original's default not seen | aotd/aotdmain.js |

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
and black faces; only the flare is red). The films (DDA) are not played, so nothing of them is shown. An
opt-in for historical markings exists only as a switch in the code (RabAotdMask.optIn), off and not offered.

## Open

- The films (intro, port scenes, the award and rank ceremonies, the menus' animation boxes): DDA is read only as far as
  its frame count and sizes; its pictures' packing is not one we know yet, so they are left out rather than guessed.
- The historic and training missions: the menus show the game's own articles; the simulator's own set-up for each was
  not found (ACONVOYS.DAT is named by neither program), so they are ours (a convoy for each article, by its part of the war).
- The music plays in the menus on the shared AdLib player (not yet compared with the original by spectrogram: DOSBox ran
  without sound); the crew's voices answer orders with each station's first phrase (which phrase means what: ours).
- The vehicle preview turns the game's own shape over a plain dark ground (the original's own ground, VPBACK.BMP, is
  not drawn behind it yet).
- Saves: the copy has no career saves to convert from (no SAVE files in it), so a converter could not be checked and was
  not built; careers are kept in the browser.
- SIMIN.DAT / SIMOUT.DAT and the career saves are not converted; careers are kept in the browser (local store).
- The original's convoy battles in motion have not been compared side by side.
