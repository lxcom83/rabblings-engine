# World of Xeen and Swords of Xeen: the originals against ours

Releases built against: World of Xeen, the CD version in GOG's Might and Magic 4-5 (`WORLD/XEEN.EXE` and `XEEN.DAT`, the archives inside `GAME1.GOG`, the `MUSIC` folder), and GOG's Swords of Xeen. Hashes are in `FORMATS.md`. The originals were run in DOSBox 0.74-3 and DOSBox-X beside ours, from copies of a save changed to stand in the place wanted. "Ours" below is Classic, every setting at its first end. Updated 24 December 2026.

**Neither game has been played from beginning to end, in ours or in the original.** How far play got is under "Long play".

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Start-up | Seen side by side | Company signs, opening film, title picture, menus, ten places, Adventurer or Warrior: the same order. Swords: its logo, title and menu |
| A new game | Screens and saves | The same party, square, facing, purse, food, date and points |
| The window on the world | Dot for dot, from a square, four ways | Vertigo, Rivercity, outdoors, thick forest, mines, towers, castles, clouds, Darkside and Swords maps: at most 0.05% of the dots differ; one Swords map was 0.65% before a fix and was not measured again |
| Monsters in it | Dot for dot at one and two squares; five special kinds by eye | The same apart from which beat of the animation is showing. Tints, ghosts, scattering, dissolving and exchanged colours are the same kind of picture; they are random by nature |
| Heaps of monsters | Read in the CD's program (0da2:1326); seen side by side in Swords' maps 61, 63 and 64, and in the original on Darkside 115 | On every square the first three of the map's list show and fight, and the next steps up when one falls. Outside Classic the same, and as there nobody steps to a square where three already stand. Those shut in solid rock wait for a script. A monster wakes, and a find waits for it, on the twelve squares of the view and not through walls (0da2:1326, 1b98:30e8) |
| How many monsters, and where | Eight places on Clouds and Darkside | The same. Swords' own list was checked on three maps |
| Hero, belongings, spells, quests, map, control panel, signs, people, questions | Dot for dot where noted | The same but for the mouse pointer |
| Town services | Pressed in both: temple, bank, tavern, training, smith, guild | The same screens, words, prices and limits; Swords' four special shops from the program and their rooms by eye |
| Fights | Pressed in both, and counted | Who stands where, who acts when, the screen: the same. Hits and wounds counted in the original: see "Counted" |
| Shooting | Dot for dot, and the monster's record watched in memory | The flight, the struck monster's picture and its half second: the same |
| Doors, locks, bashing, chests, traps | Pressed in both; odds from the program | The same; a chest glitters while it is emptied and then stands open |
| Swimmers, Mountaineers, Pathfinders, Light, night | Tried in both with and without the skill | The same |
| Ways into towns, towers, mines, tombs, pyramids | All 31 tried in both, with and without the key | The same squares and facings |
| Films at places | Seen at eight | The same films, words and voices |
| Enchant Item, Recharge Item, Item to Gold | Pressed in both | The same windows, cost and outcome |
| Songs and AdLib effects | Spectrogram and pitch against recordings | Two songs 0.89 and 0.92, five effects 0.88 to 0.99 (1.00 is identical). Loudness beside the recorded voices set from a recording |
| Map scripts: whom they mean, tests, gifts, prices, harm | The CD's program read whole (210b:0004 and what it calls), Swords' compared with it; two rules tried in the original (Swords 90 at 1,14, Clouds 79 at 8,8) | With nobody named a script means the first hero alone; a trap goes by a word of its own: that hero, everyone, or the first two on their feet. The same now |
| Clairvoyance | Seen in both at Winterkill's gate | The two stone heads nod or shake while a question is up |
| Speech | DOSBox-X's own log: one line of disc one, two of disc two | The same stretch of the same track |
| Endings | Both games stood just before each of the four from a changed save, then the same keys | Clouds, Darkside, the World and Swords: the same scenes in the same order at the same pace to within a second or two a minute, the same words and score. No key cuts one short, in either. The slow pan over the throne room goes by the speed of the computer in the original; ours takes one step a tick |

### Counted

In the original, attacks and wounds were read from the program's memory while it fought; in ours the same fight was run many times.

| Who fought | Attacks | Wounds in the original | Ours against it |
|---|---|---|---|
| Level 12, Warrior, Ogres | 787 | 393 | Within two standard errors |
| Level 25, Warrior, Snow Beasts | 581 | 288 | Within two standard errors |
| Level 12, Adventurer, three Ogres | 479 | 208 | Within 1.6 standard errors |
| Level 20, Warrior, Wizards (fire, all six struck) | 305 | 921 | Within 1.7 standard errors |
| Level 30, Warrior, Cloud Golems (electricity) | 291 | 288 | Within 0.9 standard errors |

Monsters of cold, poison, energy and magic were not counted.

## What was not compared

- **A whole playthrough.** Most quests, dungeons and towers were visited in ours by a tool that acts on every scripted square, not by playing, and not in the original.
- The roads that lead to the endings: each was reached from a save changed to stand before it.
- Views: monsters that bob in the air, more than one hung picture at once, the exact beat of the animation.
- Swords' tavern and temple prices in Sand Town; Darkside water.
- A party that dies of sickness between fights: the rule is from the program, seen in ours only.
- Dreams while resting and being interrupted at night: from the program, seen in ours only.
- What byte 820 of a map does is not known.

## Known differences

- The page asks for the game's files before anything else.
- The browser keeps an automatic save, and offers it on return. Saves can be put in a file and brought back.
- There is no "Please Wait" window: it covers the time a disc took, and there is none.
- Wizard's Help and Quit lead back to our own page.
- Three things in the program's script runner are left out, because no script in the files uses them: gifts of sex, race or class, a price of nothing (it asks how much), and one and the same thing both taken and given (it takes a random part).
- Ellinger the Queen's Wizard (map 56) speaks from track 31 of the second disc, which GOG's `MUSIC` folder does not have. His words are shown.
- A script that names nobody means the first hero alone: seventeen tests of an award do, the World's ending among them. If he joined after it was won they refuse, as in the original, until another hero goes first: Classic has the original's Exchange, and outside Classic the heroes' window has Swap (ours).
- In our own ways to fight (the alt-combat system and the fight menu outside Xeen's frame), monsters that strike the whole party in the original do so on the difficulties Classic and Expert. In real time they also take twice as long between their goes, or they would hurt the party far more than in the original (ours). Taking turns goes by rounds as the original does: a go each (waiting, blocking and a failed escape cost it), shots from three squares at most, and whoever shoots walks up too. On Story and Adventurer they strike one hero. The original's own fight screen always follows the original.
- Everything past Classic is an option: the simple and wide screens, free walking, fights in real time, torchlight, larger pictures, the whole map.

## Our stand-ins, marked "(ours)" where they are

**Always in use, in Classic too:** the automatic save and "Welcome back" (`main.js`); that game, and games put aside, in the empty rows of the Load menu, and its arrows when there are more than ten (`saves.js`, `screens-start.js`); the arrow keys in the save menu (`screens-start.js`); the odds of a thin wall on maps that give none (`doors.js`); when Wizard Eye's sound plays (`effects.js`).

**Outside Classic only:** monsters walking by the clock and waiting for the party's first step (`main.js`); the real-time fights and their pace (`combat.js`), Block and Flee in them by the fight menu's rules; the pages of the panels (`wide.js`, `phone.js`).

**Only when a file is missing:** plain stand-ins for treasure, weapon dice, armour, spells and fight numbers without the ruleset; our own words, in our own arrangement (`ours.js`), and plain window edges without `XEEN.DAT`; the films' words without `XEEN.EXE`.

## Long play

A program that presses only a player's keys played four hours on 24 December. It hunts, dresses the party, casts, rests, shops, trains, brings quest things back, saves and loads. It finished no game.

- **World of Xeen,** from New Game, two hours: Vertigo and the lands around it, the first level of the Dwarf Mine, Castleview by the pyramid, its sewers and two Darkside lands. The best party reached levels 5, 5, 5, 6, 1 and 5, and was then lost with only an old save to go back to. No quest finished.
- **Darkside,** no session of its own; a party put into Castleview played 24 minutes the day before.
- **Swords of Xeen,** two hours: Greyhaven, the land outside, Hart, its tower door and its sewers. One errand done. The party stayed at level 9 and fell often.

Not reached by playing: most towns, dungeons and quests, and every ending. All 87 saves that were left and loaded again came back the same.
