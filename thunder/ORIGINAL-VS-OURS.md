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
| Rising a level | Read from MAIN.EXE and played in both (29 Dec) | It happens only at the end of a won fight; the Congratulations box over the sheet matches to the pixel; the combat-points and other-points lists, the hold-to-repeat, the right click that stops at the starting value, Exit with points left (lost), and the one spell to learn (LEARN / KNOW, right click on it undoes) all behave the same |
| Adventure buttons | Clicked in both (29 Dec) | The square at the top right opens Load/Save and the round 0 below it opens Options (ours had them the wrong way round until 29 Dec) |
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

## Read from the program on 29 Dec (were our stand-ins)

- Spells working on someone never run out by time: the end time the program sets is always later than its clock (MAIN.EXE 0x4f11c, 0x4fab5). Sleep ends when struck; the rest last until dispelled or death, in a fight or out of one. Checked in DOSBox: Strength and Haste cast outside a fight were still on six minutes later.
- Strength, Armor, Haste and Slow go on the one chosen and change that one's own numbers: Strength adds to Str, Armor to the armour against impaling, crushing and cutting, Haste adds blows to each hand that strikes (at most 8), Slow takes them away. Haste and Slow undo each other. A second casting replaces the first. Dispel is a contest against each spell's strength.
- Magical Barrier, by a slip in the program, looks up poison instead of itself, so it adds nothing unless the one it is on is poisoned (we keep no poison amount, so it adds nothing here).
- The Options screen's Delay, Volume and Difficulty are sliders from 0 to 100, set by where the line is clicked; the word under each shows the third it is in. Defaults 50, 78 and 50. The delay counts fiftieths of a second.
- Each spell's picture is the program's own (its record's byte 0x37); the small twinkle goes over the portrait of the one it is cast on.
- Shops have no names and all show the same keeper's face. They speak in the talk box with the program's own sentences, selling asks Yes or No, Identify shows an item's details for $50, and a caught thief is put out with nothing barring a return.
- A potion's or scroll's number is the mana put into its spell: its strength is (number - cost) / the cost of each step more, plus one.
- The combat icons' help and the orders' names are the program's own words.

## Still to lay beside the original (in the playthrough)

- how fast a spell's picture plays (the program shows a frame per screen update; ours plays 15 a second)
- whether a healing potion heals what its Identify text says (power to 6 x power) or what the Heal spell heals
- the Identify details window, and its lines for other magic (a ring's skill bonus, books, stat potions), which are not read yet
- the shop's keeper face in each shop

## Known differences

- There is no copy-protection question.
- A character short of two levels goes through the level steps twice in a row; the original was not seen doing this.

## Our stand-ins, marked "(ours)"

In the code (`thunder/tmain.js`, `thunder/gen.js`, `thunder/screens.js`), marked "(ours)" where they are:

- where the scroll knob of the level lists runs to when the list is scrolled (`gen.js`, `pointsList`)
- the Volume slider's 0-100 taken as a straight share of full volume
- the value a potion's spell resists and is resisted with (the item's number)
- the plain panel that shows Identify's details until the original's is seen
- how things standing in a square are lit (to be compared on screen in the playthrough)
- which edge of a square a door stands on, and doors opened by a script staying open
