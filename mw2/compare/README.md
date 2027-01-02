# Comparing with the original

The points are in `mw2/compare.yaml`, in the form of the engine's shared tool (`tools/compare/README.md`). No picture is kept here: a picture of the original running is the original's art, so the pairs stay in a private folder.

1. Ours: `python3 mw2/compare/take.py GAME_FOLDER OURS_DIR [point ...]`. Badge hidden, Classic, 640 x 480. Needs Playwright, PyYAML and Chrome (`CHROME=/usr/bin/google-chrome`).
2. The original's, as below.
3. `python3 tools/compare/pairs.py mw2/compare.yaml ORIG_DIR OURS_DIR`

**The original.** DOSBox with `cputype=pentium_slow`, `cycles=fixed 40000`, `memsize=32`. A mission starts straight away with `MW2.EXE PINKSCN1 -of=echelonl -oe=echelonl` in place of `MECH2.EXE`; the player's mech is the one in `USERSTAR.BWD`. The stock Stormcrow `STM01STD` with the pilot `DDD` was used. The picture is taken 22 seconds after DOSBox starts, 640 x 480 of its window, and saved as `<point>.png` in the private folder.

**Reading the original while it runs.** `original.py` finds the game inside a running DOSBox and reads its mechs: place, heading, speed, heat, armour. With the same number of cycles the original plays the same game every time. Start missions with `-of=echelonl` alone for this; `-oe` changes the enemies' formation.

**Playing whole missions in both.** `play.py` is one player for both games. It reads places and orders from memory and does everything with the keys, the same ones on both sides.

    GAME=folder UNHURT=1 python3 mw2/compare/play.py orig JILLSCN1 falcon_jill OUT/orig 800
    GAME=folder UNHURT=1 python3 mw2/compare/play.py ours JILLSCN1 falcon_jill OUT/ours 800

The mission's file, its name in ours (`rulesets/mechwarrior2/missions.yaml`), a folder for what comes out, and the seconds allowed. `log.txt` tells when each order opened and closed and ends with a RESULT line; `blows.txt` has who lost what, and there is a picture every ten seconds, after every order and at the end. Keep these private. `LV=0..2` is the difficulty, `FIRST=6,7` the orders to do first. It works on a copy of the game folder, so yours stays as it is. The original side needs Linux, DOSBox, xdotool, ImageMagick and a screen of its own (`Xvfb :9 -screen 0 1024x880x24`, `DISPLAY=:9`). A good player it is not: a run that wins nothing says little until a second one does the same.

`way.js` gives it the mission's facts and the way round hills, `world.js` sets a mission up without a picture, and `pilot.js` is the test pilot that flew all 54 missions inside the simulation: `GAME=folder OPT=unhurt node mw2/compare/pilot.js falcon_jill`.

It takes further words from the environment: `SEED`, `DES` (a design), `PART` (the part it aims at), `FIRST`, `LET` and `NOW` (orders to do first, to leave alone, and until when), `MATES=1` (its star fights too), `BREAK=27` (a thing to shoot down before all else, by its number, with `FROM=` the second to begin), `STAY="x,z"` (go there and stay, only turning and firing: ZACK's deck in space), `VIA="x,z;x,z"` (a way to walk first, in metres), `BACK="n:x,z;x,z"` (another way once order n is open), `SLOW=.15` (how fast on it) and `HURRY=3` (so many times faster on the way back), `EDGE=1`, `WAIT=28`, `STRAIGHT=1` for narrow halls.

**Ghost Bear's Legacy** goes the same way with its own points in `mw2/compare-gbl.yaml`. The original needs its CD: `CD=folder/GBL.CUE` for `play.py`. Mechs in its memory are four bytes longer from the weapons on; `original.py` knows both programs by their looks.

**The options file.** `MW2DIF.CFG` holds one byte each for ammunition without end, no damage, splash damage, collisions, heat, and the difficulty (0 to 2).

Plans that won, besides those above:

| Mission | Words |
|---|---|
| CYAN | `VIA="-2600,700;-2650,450;-3090,450;-3480,560" BREAK=27` |
| SABL | `SEED=31 PART=2 DES=TBR00STD` (703 of 800 seconds) |
| ZACK | `STAY=-450,32 DES=TBR00STD SEED=2` |
| SACH | `VIA="-460,-900;-540,-350;-470,150;-480,900;-499,1900;-523,2207;-535,2447;-559,2700;-555,2880;-403,2939;-331,3119;-283,3323;-235,3527;-151,3611;-67,3611;-43,3467;-67,3239;-103,3023;-115,2867"` |
| ANDY | `SEED=26 DES=STM01STD PART=6 MATES=1` |
| TIM_ | `SEED=12 DES=STM01STD MATES=1 PART=6` |

**Side by side, with sounds.** The original's sound library writes a log of all it does when the variable `AIL_DEBUG` names a file, so what is heard can be compared as a list. Tell the tools where the player's own games are: `MW2_DIR`, `GBL_DIR` (with the CD in `CDImages`), `SND_DIR` (a folder with `DIG.INI`, `MDI.INI` and `SAMPLE.AD` set up for a Sound Blaster), `MORE` (further folders with films).

    DISPLAY=:6 python3 mw2/compare/sidebyside.py orig mw2/compare/scenes/fight.sc mw2 GREESCN1 falcon_gree OUT/o
    python3 mw2/compare/sidebyside.py ours mw2/compare/scenes/fight.sc mw2 GREESCN1 falcon_gree OUT/u
    python3 mw2/compare/soundlists.py OUT/o OUT/u

A scene is a few lines of Python: `until(seconds)`, `tap(key)`, `tele(x, z, heading, y)`, `units()`, `step(name, picture)`. The columns show what sounded after each step, `@` how loud when not full, `<` from which side (64 is the middle). `DESIGN=file:DESIGN` and `STAR=file` (a `USERSTAR.BWD`) choose the mech, `MATES=1` brings two star mates in ours.

The front end goes the same way: `shell.py mw2 STEPS OUT` walks the original's and prints its log, `rooms.py mw2 STEPS OUT` ours. In DOSBox the log is only whole when the game is left by its own menu.

Pictures and recordings of the original stay on the machine they were made on.
