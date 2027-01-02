# MechWarrior 2: 31st Century Combat, and Ghost Bear's Legacy

A test build, **at Stage 2**: the original game, without extras. Open `mw2/index.html` from the engine's folder on a web server, choose your own copy (its folder, `MW2.PRJ`, or a zip; for the expansion also the image of its CD, `.bin` and `.cue`), and press Start. The same page plays both games and tells them apart by what is in `MW2.PRJ`.

## What works

- The front end: clan halls, pilots and ranks, the campaign in its order, star configuration, mech lab, archives, briefings and debriefings, Trials of Grievance.
- All 54 missions: Clan Wolf, Clan Jade Falcon, the training Trials and single battles. The plain list still starts any of them in any order.
- Moving scenery: dropships, trains, traffic, cranes, drawbridges, blinking lights, with their sounds; time of day, haze.
- The cockpit with the original's instruments, target box, radar, compass, weapon list and damage outline; outside and rear views; light amplification; image enhancement; the satellite map; the systems and command lists.
- Walking, twisting, jump jets, heat, shutdown, armour by section, ammunition, all 31 weapons with the game's own numbers, missiles that follow.
- Auto Eject, damage from falls and collisions.
- Each mission's own orders, time limits, briefing and debriefing. Enemies act on the orders the mission gives them.
- 365 sounds, saving in the browser, mods over the YAML rulesets, controller.

- **Ghost Bear's Legacy**: its 22 missions in their order, its ship with rooms, mission computer and combat simulator, 14 new mechs, the new weapons with the anti-missile system, films, voices and the CD's music.

## What does not

- Music and films of the first game. They are on its CD, and the copy this was built with had none.
- Matches between players.

`ORIGINAL-VS-OURS.md` has the full list.

## Files

| File | What it does |
|---|---|
| `mw2.js` | reads every file format |
| `mwworld.js` | puts a mission together |
| `mwmove.js` | moving and blinking scenery |
| `mwground.js` | ground, walls, floors, what a shot meets |
| `mwobj.js` | orders |
| `mwsim.js` | mechs, weapons, damage, heat, saves |
| `mwpilot.js` | the other pilots |
| `mwarch.js` | the front end's archives |
| `mwtitles.js` | which of the two games it is, and its rules |
| `mwdisc.js` | the player's files, in a folder or in the image of a CD (with the shared `import/iso.js` and `import/cue.js`) |
| `mwrooms.js` | the rooms of Ghost Bear's Legacy |
| `mwcareer.js` | pilots, ranks, campaign, stars, scores |
| `mwbuild.js` | changing a mech design by the lab's rules |
| `mwshell.js` | the front end's screens |
| `mwview.js`, `mwhud.js`, `mwsound.js` | picture, instruments, sounds |
| `mwmain.js`, `index.html` | the page |
| `compare-gbl.yaml` | the same for Ghost Bear's Legacy, 22 missions |
| `compare.yaml`, `compare/` | the 70 points compared with the original, for the engine's `tools/compare`; takes ours at each of them |
| `progress.yaml` | how far the module has come, for the engine's progress page |

Tests: `node tests/mw2.js`. The simulation has no drawing in it and runs in Node.
