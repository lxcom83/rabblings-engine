# World of Aden: Thunderscape: the original against ours

Release built against: the GOG copy (game.gog, a raw image of the CD; `MAIN.EXE` from the installed folder for reading the rules). The original was run in DOSBox 0.74 and in the DOSBox debugger beside ours. Updated 23 December 2026, after the first independent review.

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

## What was not compared

- **A whole playthrough in the original.** Ours plays from the dock to the ending film, but the original was not played to its end beside it.
- **Most maps' scripts.** Each map's scenes, questions and links were built from its own TRIG data, but only the opening (the Gray Mountains, Theros joining) was played side by side.
- **Fights beyond the first.** One fight was laid beside the original; the rest follow the rules read from the program.
- **The automap, journal, Options, save screens, shops and death screens.** They are built from the game's own pictures, with layouts measured from those pictures, but were not laid beside the original running.
- **Lighting.** The game's own light rules were read from its renderer, but not compared screen by screen on every map.
- **Walking speed and timing.** Timed key presses through DOSBox are not reliable.

## Known differences

- There is no copy-protection question.
- Spending skill points after a level-up happens by itself (each lot goes to the character's best skill of that sort) until a screen for it is made.
- The names of the stealth, missile and talk icons are ours.

## Our stand-ins, marked "(ours)"

In the YAML files under `rulesets/thunderscape/`, where a mod can change them:

- spending level-up skill points automatically (`levels.yaml`, `skill_auto`). The game asks the player instead, on two lists (combat skills, then the rest), described in FORMATS.md; that list window is not built yet.

Now the game's own, read from MAIN.EXE (they were stand-ins before):

- how long each spell's condition lasts (its `lasts` in `spells.yaml`, against the game's two clocks), and what Strength, Armor, Magical Barrier, Haste and Slow do in a fight
- the Options screen's three sliders, 0 to 100 (defaults: volume 78, delay 50, difficulty 50)
- shop keepers' faces and voices; a caught thief is never barred
- which picture each spell shows, its frame time in 50ths of a second, and its sound (`spells.yaml` `picture`, `picture_ticks`; sound 2000 + the spell's number). The small twinkle is drawn over the portrait of the one it reaches (all the party for Aid and Magical Barrier).
- a potion's or scroll's power is spent like mana: the spell's level is (power - cost) / cost_more + 1 (at least 1), with no power counting as 20d5; an item's lasting strength is 4 x the spell's bonus_every

In the code (`thunder/tmain.js`), marked "(ours)" where they are:

- how things standing in a square are lit
- which edge of a square a door stands on, and doors opened by a script staying open
