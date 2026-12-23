# World of Aden: Thunderscape: the original against ours

Release built against: the GOG copy (game.gog, a raw image of the CD; `MAIN.EXE` from the installed folder for reading the rules). The original was run in DOSBox 0.74 and in the DOSBox debugger beside ours. Updated 24 December 2026: every stand-in but one replaced with the game's own rules, read from MAIN.EXE.

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Start-up | Screen captures of the original | The same Smacker films and main menu, in the same order; Load Game on the main menu |
| Create Party | Screen captures, both the Quick and the Detailed paths | The original's GEN screens |
| The adventure screen | Screen captures | The frame, compass, portraits, health bars and buttons in the original's places; the 3D window inside the frame with a 90° view |
| Where a new game starts | Screen captures and memory | The dock at square 8,52, facing east |
| Story text and speech | Played in both | Text in the window with gold answer words; spoken lines with no text, as in the original |
| The character sheet | Screen captures | The paper doll with each item's doll picture and the four pouches |
| The Combat Menu | Screen captures and one fight played in both | The same icons, shading and order flow; the same blow messages and damage splats ("...and critically hits for 18"); Gonchar's critical of 18 against a Giant Bee matches |
| Fight rules | Read from MAIN.EXE's code in the DOSBox debugger | The blow contest, criticals, each order's effect, per-hand values, shields, nine damage kinds, armour, body parts, initiative |
| Creatures | Read from MAIN.EXE's memory | Their armour, dice, bonuses, blows, attack, defence, speed and flags |
| Spells | Read from MAIN.EXE | Kind, dice, bonus, power, the resist contest, healing and damage |
| Levels | Read from MAIN.EXE | The experience table, health and mana gains, skill points, regaining out of a fight |
| The party and companions | Read from the game's memory | The four's real starting skills; all ten companions from the program's join routine |
| Shops | Read from MAIN.EXE | Stock by shop, prices by the Merchant skill, stealing as a contest |
| Quick characters | Read from MAIN.EXE | The rolls, each archetype's stat order, skill shares and spells |
| Music | Read from MAIN.EXE | Three CD tracks per map: exploring, exploring again, fighting |
| Rising a level | Forced in the DOSBox debugger and screen-captured | The sheet with the Congratulations box, then the two skill-point lists, laid beside ours pixel for pixel |
| Scripts | Read from MAIN.EXE (0x1e4e46 conditions, 0x1e58bf running, 0x1e5d67 events, 0x1ea2f1 clicks) | All 41 conditions; once-only and come-back triggers; what each click tells a trigger |
| Doors | Read from MAIN.EXE (loading, the door loop, working one, drawing) | Where each panel stands, lifting or sliding, speed, staying open, locks, keys, picking |

## What was not compared

- **A whole playthrough in the original.** Ours plays from the dock to the ending film, but the original was not played to its end beside it.
- **Most maps' scripts.** Each map's scenes, questions and links were built from its own TRIG data, but only the opening (the Gray Mountains, Theros joining) was played side by side.
- **Fights beyond the first.** One fight was laid beside the original; the rest follow the rules read from the program.
- **The automap, journal, Options, save screens, shops and death screens.** They are built from the game's own pictures, with layouts measured from those pictures, but were not laid beside the original running.
- **Lighting.** The game's own light rules were read from its renderer, but not compared screen by screen on every map.
- **Walking speed and timing.** Timed key presses through DOSBox are not reliable.

## Known differences

- There is no copy-protection question.
- Every combat icon's tip is the program's own wording (its list of orders and menus).

## Our stand-ins, marked "(ours)"

One is left, in the code (`thunder/tmain.js`):

- how fast a missile launched by a script (an urn, a trap: script event 71) flies. Everything else about it is the game's.

Now the game's own, read from MAIN.EXE (they were stand-ins before):

- rising a level: only after a won fight, one level a fight; the sheet with the Congratulations box, then two lists of points to spend, the first twelve skills and then the other six
- how long each spell's condition lasts (its `lasts` in `spells.yaml`, against the game's two clocks), and what Strength, Armor, Magical Barrier, Haste and Slow do in a fight
- the Options screen's three sliders, 0 to 100 (defaults: volume 78, delay 50, difficulty 50)
- shop keepers' faces and voices; a caught thief is never barred
- which picture each spell shows, its frame time in 50ths of a second, and its sound (`spells.yaml` `picture`, `picture_ticks`; sound 2000 + the spell's number). The small twinkle is drawn over the portrait of the one it reaches (all the party for Aid and Magical Barrier).
- a potion's or scroll's power is spent like mana: the spell's level is (power - cost) / cost_more + 1 (at least 1), with no power counting as 20d5; an item's lasting strength is 4 x the spell's bonus_every
- light: a thing takes the light of the square it stands in; each face of a door the light of the square on its side; the creature picked as a target in a fight is drawn brighter
- doors: the panel's line and how far into its square it stands, lifting or sliding (and which way), speed, the picture's height, staying open, starting open or shut, locks, keys (used up or not), picking a lock, the opening and shutting sounds, shutting itself after 200 ticks, never shutting during a fight
- learning by doing: a landed blow, a picked lock or a script's skill test can raise the skill
- scripts: the game's 41 conditions, triggers that run once or each time the party comes back, what a click tells the triggers of its square, the held item, the "else" marks, numbers that stand for the party's square, facing, height or a roll
- script events 1 (waits), 6 (blasts), 7, 16, 17 (creatures of a kind), 38 (a wall taken away), 50 (flags from script numbers), 53 (gold), 57 (a spell cast by a script), 71 (missiles), 76 (an item used up)
- the combat icons' tips, in the program's own words

Not done yet: animated wall pictures. Script events 89 and 93 start, stop and add them (the skulls' glowing eyes, Bert's scene, the mirror); ours shows such walls still. Script event 8 (used once) is read but not acted on.
