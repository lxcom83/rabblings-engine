# Quarantine player

Open `index.html` and give it your own copy of Quarantine (Imagexcel / GameTek, 1994) on its loading screen. The Nero image (`.nrg`) is best, because it holds the CD music. An `.iso` of the data track works too, or the CD's files (choose the folder). Step 2 of the loading screen takes mods (see `rulesets/quarantine/README.md`). Nothing is uploaded.

## What plays

- **Start-up, timed against the DOS game in DOSBox.** GameTek, Imagexcel, then the shimmering title (TITLE.FLI). Next come Drake in his cab (four stills) and the cab arriving (INTRO.FLI) with CD track 2 playing. Last, the story scrolls up over the parked cab; it is read from your SKIPIT.EXE. Then it all starts again from the title.
- **The menu.** It is OPTION.IMG with the lit words (OPTIONC.SPR) wiping in, as in the original. Its lines are New Game, Resume, Load Game, Save Game and Quit Game; Resume and Save Game are passed over until a game is going. There is no copy-protection question.
- **The city.**
  - Each district is built in 3D from its MAP and BLK files: floors with their own textures, walls hanging from their height, objects and the turning sky.
  - Far things fade to the district's depth-shade colour (DATA?.DAT).
  - The view uses the game's lens and eye height, matched to DOSBox screens.
  - A new game starts where the DOS game does: Old Kemo, square (135.5, 19.5), facing east. That position was read from the running game's memory.
- **The cockpit** is CAB.IMG with these parts working:
  - the steering wheel, which turns
  - money and the clock
  - armour in green, yellow or red
  - the bullet count and the compass strip
  - the wayfinder, with its lit arrow, label (FOR HIRE, PICK UP, DROP OFF, REPAIR, WEAPON, EXIT) and distance in km
  - the passenger camera
  - the message strip along the bottom

  All of these are drawn at the places matched to the original's screen.
- **People and traffic.** People walk the streets; some wave for a cab ("PASSENGER PICKUP" and a call of "taxi!"). Cars cruise the streets. You can run people over.
- **Fares.**
  - Pull up beside a waving person and stop, and they get in and ask.
  - Press Y or Enter to take the fare, N to turn it down. E throws a passenger out.
  - The meter ticks down. Arrive and stop to be paid what is left.
  - Every word passengers say comes from your FARE.ENC.
- **Jobs.**
  - Each district's jobs come from its own FARE0-4.ENC, offered in order every few fares.
  - There are three kinds: deliver; bomb a place (E throws the bomb, before the timer runs out); destroy targets (for example the five tankers).
  - When a district's jobs are done, its exit garages open.
- **Fighting.**
  - Space fires the hood guns.
  - Enemy vehicles come for the cab, shoot and ram it. Their speed, gun and hit points come from your ENEMY.ENC.
  - Vehicles blow up (EXPLO.SPR) and leave wrecks. Enemies pay their worth.
  - Hits crack the windscreen. At no armour the cab is destroyed.
- **Garages.**
  - The garages and which kind each one is (Weapon King, Repair Master or the way out) come from your BAY?.DAT, as the program reads them.
  - Drive in slowly and the Vendomatic links up. Weapon King sells guns, missiles, mines and ammunition, with the words from your SKIPIT.EXE. Repair Master fixes the cab and sells batteries, armour and nitro.
  - An exit garage shows "restricted access" until the district's jobs are done; after that it leads to the next district.
- **The districts, in the program's order:** Old Kemo, Downtown Core, The Parklands, The Projects, The Wharf, then The Underground. Each district's exit garage opens when its jobs are done and leads to the next. Finding the way out of the Underground plays the ending (END.FLI and the ending pictures); where that way out is, is ours.
- **The map (M).** Arrow keys set the wayfinder on the nearest garage in that direction.
- **Saving.** Save Game and Load Game have five places, kept in this browser by the engine's shared saves. Games saved before are brought in once.
- **Side windows.** F1 looks out of the left window and F3 out of the right (the cab's door from inside, as in the original); F2 looks ahead again. Space there fires the Uzi out of the window.
- **Jumping.** Z jumps the cab.
- **Sound.** The VOC effects play: engine, guns, screams, taxi calls, the car door, money, explosions and garage doors. The CD music is the district's own track while driving (Old Kemo plays track 3, as in the original).

Keys: arrows or WASD drive, Space fires the hood guns (the Uzi in a side window), F1, F2 and F3 look left, ahead and right, Z jumps, Alt picks a special weapon and Ctrl fires it (as the manual has them), Y or N answers a passenger, E ejects, M opens the map, H sounds the horn, Esc opens the menu. A controller works too; its buttons can be changed under Controls.

## Compared with the DOS game

See `ORIGINAL-VS-OURS.md`: what was compared with the original running in DOSBox, what was not, and every stand-in of ours.

## Code

| File | What it does |
| --- | --- |
| `qr.js` | The CD image, IMG (GIF), SPR, MAP and BLK |
| `../lib/fli.js` | FLI animations (shared: Red Baron 3D plays its films with it too) |
| `qexe.js` | Texts from your SKIPIT.EXE |
| `qscreen.js` | The 320x200 screen |
| `qstart.js` | Start-up and menu |
| `qworld.js` | A district in 3D |
| `qcab.js` | The dashboard |
| `qthings.js` | People and traffic |
| `qfares.js` | Fare texts and the message strip |
| `qgame.js` | Fares and jobs |
| `qcombat.js` | Fighting |
| `qshop.js` | Garages and shops |
| `qmap.js` | The map |
| `qsave.js` | Saving |
| `qmain.js` | The game itself: start-up, the city, the cab, side windows, fares, fights, shops and the ending, on the engine's shared pieces |

`index.html` ties them together. The format notes are in `FORMATS.md`. Tests: `node tests/quarantine.js` uses hand-made data only.
