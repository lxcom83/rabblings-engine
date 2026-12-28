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

## Known differences

- There is no copy-protection question.
- A character short of two levels goes through the level steps twice in a row; the original was not seen doing this.
- The names of the stealth, missile and talk icons are ours.

## Our stand-ins, marked "(ours)"

In the YAML files under `rulesets/thunderscape/`, where a mod can change them:

- how many rounds a spell's condition lasts (`combat.yaml`, `numbers.condition_rounds`), and what Strength, Armor and Magical Barrier add in a fight (`combat.yaml`)
- the Options screen's three difficulty steps as the program's 0-100 setting (`combat.yaml`)
- which picture each spell shows, and how fast (`combat.yaml`, `magic:`); the `magic:` block's old dice and resist values are no longer read, because spells now follow `spells.yaml`
- shop names, keepers' faces, and whether a caught thief may come back (`stores.yaml`)

In the code (`thunder/tmain.js`, `thunder/gen.js`), marked "(ours)" where they are:

- where the scroll knob of the level lists runs to when the list is scrolled (`gen.js`, `pointsList`)

- how a potion's or scroll's power (its record's +0x41, read from the game) becomes the strength of the spell it casts: power / 20 steps. Which spell it casts is the game's own (+0x3f). The Potion of Armor's record names Strength, not Armor; we follow the record. Spell 9 in the items' numbering is not in the program's spell table, and no item uses it.
- how things standing in a square are lit
- which edge of a square a door stands on, and doors opened by a script staying open
