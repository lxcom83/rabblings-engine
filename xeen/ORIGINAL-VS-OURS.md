# World of Xeen and Swords of Xeen: the originals against ours

Releases built against: World of Xeen, the CD version in GOG's Might and Magic 4-5 (`WORLD/XEEN.EXE` and `XEEN.DAT`, the archives inside `GAME1.GOG`, the `MUSIC` folder), and GOG's Swords of Xeen. Hashes are in `FORMATS.md`. The originals were run in DOSBox 0.74-3 and DOSBox-X beside ours, from copies of a save changed to stand in the place wanted. "Ours" below is Classic, every setting at its first end. Updated 2 January 2027.

**Both games have been played from New Game to their endings in ours, on 24 December, in Classic and by a program that presses a player's keys. The original has not been played through, by anyone here.** What that does and does not prove is under "Long play". Everything still open is at the end, worst first.

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Start-up | Seen side by side | Company signs, opening film, title picture, menus, ten places, Adventurer or Warrior: the same order. Swords: its logo, title and menu |
| A new game | Screens and saves | The same party, square, facing, purse, food, date and points |
| The window on the world | Dot for dot, from a square, four ways | Vertigo, Rivercity, outdoors, thick forest, mines, towers, castles, clouds, Darkside and Swords maps: at most 0.05% of the dots differ; one Swords map was 0.65% before a fix |
| 97 more places, in both games and all three worlds | The same square and facing in DOSBox and in ours, by day without monsters and by night with them; the list is under "Comparison points". Our side was taken again on 25 December, after the last change to the drawing | By day 90 of 97 differ in at most 1% of the view's dots and 76 in at most 0.05%; by night 84 and 40. The largest, 17.6%, is lava. No wrong wall, object, monster, facing, night or word was found when all were looked at; of the second taking only those that differ most were looked at again. What differs: the moment of an animation (water, lava, fire, fountains, flags, monsters), the mouse pointer, and what the party itself brings |
| A monster just ahead | 23 squares, and ten of the windows again in each game | The same but for the beat of the animation |
| Monsters in it | Dot for dot at one and two squares; five special kinds by eye | The same apart from which beat of the animation is showing. Tints, ghosts, scattering, dissolving and exchanged colours are the same kind of picture; they are random by nature |
| Heaps of monsters | Read in the CD's program (0da2:1326); seen side by side in Swords' maps 61, 63 and 64, and in the original on Darkside 115 | On every square the first three of the map's list show and fight, and the next steps up when one falls. Outside Classic the same, and as there nobody steps to a square where three already stand. Those shut in solid rock wait for a script. A monster wakes, and a find waits for it, on the twelve squares of the view and not through walls (0da2:1326, 1b98:30e8) |
| How many monsters, and where | Eight places on Clouds and Darkside | The same. Swords' own list was checked on three maps |
| Hero, belongings, spells, quests, map, control panel, signs, people, questions | Dot for dot where noted | The same but for the mouse pointer, and in the control panel the Rabblings button (below) |
| Town services | Pressed in both: temple, bank, tavern, training, smith, guild | The same screens, words, prices and limits; Swords' four special shops from the program and their rooms by eye |
| Fights | Pressed in both, and counted | Who stands where, who acts when, the screen: the same. Hits and wounds counted in the original: see "Counted" |
| The original's saved games | 2 January, in DOSBox. Saves the original made after its party had walked and fought (the World from levels 1, 10 and 76, on both sides; Swords at four points; the floppy version) were loaded in ours. Nine games of ours, from level 1 to after the World's ending, were written out and loaded in the original, and eight of them walked on there and saved again | All 31 saves of the original at hand come out byte for byte. Hero sheets, notes and quick reference of three of them dot for dot. In the eight saved again only what had been done there had changed. Not tried: a whole game carried on in the original after ours. "The original's saved games" in `FORMATS.md` |
| The corner map | Read in the program (0da2:0a47, Swords' 0cb8:0a3f the same), then 2 January, dot for dot: thirteen squares of the World (both halves: towns, a tower, outdoors, past the edge of the world) and four of Swords, all shown (Wizard Eye), one of them as walked, and the saves below | The same. It is asked for with = whatever the party knows; Wizard Eye shows all of it until the party's own is asked for (070d:0d50, 2964:0bdf) |
| How words are measured | Read in the program (3853:5e5c to 620c), then the sheets, belongings, lists, notes, information, quick reference and town windows of five saves and six services | The same to the dot but for what moves. A space counts four dots when a line is measured and three when small letters are written, and one at the end counts when a line is put in the middle |
| Walls | The program's numbers; bashed in DOSBox on Clouds 30 at 6,7 and 28 at 3,3, and walked into on Clouds 51 at 7,12 | Every wall that stops the party can be bashed, plain ones too (126 single ones on the maps), but for 7, 14 and 15 and solid rock. Ours knew only thin walls, doors and grates, and let the party through number 7 |
| Shrunken pictures | The program's row by row (3853:2be2), and 51 monsters and 56 objects at two squares against pictures taken in DOSBox, half of them chosen because the rule moves their rows | 106 as near as before or nearer, 8 of them now the same to the dot, Clouds' object 11 among them; one, whose dots are random, differs by one dot more |
| Spells | 2 January: cast in both, the party's record or the monster's points read before and after. All 36 that harm then compared with their routines in the CD's program by a script (number, kind, whom) | The same but for these, now put right: Divine Intervention cost nothing (200 points and 20 gems), Sparks and Shrapmetal did 1 a level (2), Poison Volley struck once (1813:00a9, 2667:0de2: an arrow from every hero), what strikes all in sight stopped at the first square with monsters, Moon Ray did not heal the party (2964:1d7e) |
| The guild's question and a spell's description | Dot for dot | Ours asked in the small window, which cut the price off; now the large one (1813:124a) |
| Falls | Darkside 89 at 3,1: one step, and the program (070d:02d0) | The party stays where it fell, a mountain or a wall though it be, and walks out. Ours had moved it to an open square |
| Shooting | Dot for dot, and the monster's record watched in memory | The flight, the struck monster's picture and its half second: the same |
| Doors, locks, bashing, chests, traps | Pressed in both; odds from the program | The same; a chest glitters while it is emptied and then stands open |
| Swimmers, Mountaineers, Pathfinders, Light, night | Tried in both with and without the skill | The same |
| Ways into towns, towers, mines, tombs, pyramids | All 31 tried in both, with and without the key | The same squares and facings |
| Films at places | Seen at eight | The same films, words and voices |
| Enchant Item, Recharge Item, Item to Gold | Pressed in both | The same windows, cost and outcome |
| Sickness while walking | 2 January, in DOSBox: one hero poisoned, one diseased, 150 steps in Vertigo, then a rest; the rest of it from the program (1b98:42fe) | No hit points are lost by walking; the sickness doubles at midnight, 8:00 and 16:00. Ours had taken 3 points in 30 steps, a rule of our own, now gone everywhere |
| The large map outdoors | Dot for dot: Clouds 23 and Darkside 3, both at 8,8, hardly walked | Bare parchment where nobody has been. Ours had laid the pattern there that belongs indoors (about 17,000 dots); now the same |
| Water outdoors | Dot for dot in both of its pictures, standing still: Clouds 10 at 7,0, Darkside 3 at 13,12, Swords 1 at 8,8; the beat from the program (146c:0cbf, 09cc:1874) | It is mirrored and back every four pictures. Ours stood still; now the same but for 0 to 21 dots |
| Held monsters | From the program only (1813:34b9, 2667:014a, 09cc:1481), not timed in DOSBox | After every turn of the monsters a held one tries to shake it off, his number against 1 to 50 more. A wound wakes the two kinds of sleeper, and the sleep of dragons ends no other way: ours had let it wear off. Held, he stands still in one picture |
| A rest broken off at night | The program (1813:0d05), and once in both (Vertigo, 28 at 18,4) | No dice: ten moves pass, and who comes are monsters already about. Then no food is gone, nobody is healed and all sleep on until struck. The same; the time of the first blow was not compared |
| Chest traps | The same chest six times in each game, one sprung in each; the odds from the program (1b98:254e), not counted | The same: 20 points from the one who opened. One time in four it goes off before the try, which goes on whatever comes of it; for doors ours had ended it there if he fell |
| Songs and AdLib effects | Spectrogram and pitch against recordings | Two songs 0.89 and 0.92, five effects 0.88 to 0.99 (1.00 is identical). Loudness beside the recorded voices set from a recording |
| Map scripts: whom they mean, tests, gifts, prices, harm | The CD's program read whole (210b:0004 and what it calls), Swords' compared with it; two rules tried in the original (Swords 90 at 1,14, Clouds 79 at 8,8) | With nobody named a script means the first hero alone; a trap goes by a word of its own: that hero, everyone, or the first two on their feet. The same now |
| Clairvoyance | Seen in both at Winterkill's gate | The two stone heads nod or shake while a question is up |
| Speech | DOSBox-X's own log: one line of disc one, two of disc two. Which disc: the program (09cc:000f), and the silences between the lines in GOG's files | The same stretch of the same track. Nineteen maps of the Darkside want disc one in the drive; Ellinger (56) and the people of 73, 75, 86, 87, 126 and 129 speak from it. Ours had looked for them on disc two |
| Endings | Both games stood just before each of the four from a changed save, then the same keys. In ours each was also reached by playing | Clouds, Darkside, the World and Swords: the same scenes in the same order at the same pace to within a second or two a minute, the same words and score. No key cuts one short, in either. The slow pan over the throne room goes by the speed of the computer in the original; ours takes one step a tick |

### Counted

In the original, attacks and wounds were read from the program's memory while it fought; in ours the same fight was run many times.

| Who fought | Attacks | Wounds in the original | Ours against it |
|---|---|---|---|
| Level 12, Warrior, Ogres | 787 | 393 | Within two standard errors |
| Level 25, Warrior, Snow Beasts | 581 | 288 | Within two standard errors |
| Level 12, Adventurer, three Ogres | 479 | 208 | Within 1.6 standard errors |
| Level 20, Warrior, Wizards (fire, all six struck) | 305 | 921 | Within 1.7 standard errors |
| Level 30, Warrior, Cloud Golems (electricity) | 291 | 288 | Within 0.9 standard errors |

On 2 January, level 25, Adventurer, 160 seconds each, the mean wound in the original and in ours: cold 16.92 and 16.85, poison 3.60 and 3.11 (the original counted again: 2.85), energy 11.51 and 10.71, magic 7.21 and 7.63. Eleven special attacks took hold in 740 of 1,755 wounds (42.2%); the program's rule gives 39.4%, and the kinds that stood out came nearer to it when counted again.

## Known differences

- The page asks for the game's files before anything else.
- A new game begins from the maps inside the archives, as the original's does, and no longer from the `.CUR` an installed copy happens to have. Monsters are met again where they were left, as in the original, until 2 January they went back to where they began. Experience on the hero's sheet is all he has ever earned (1813:0b46); ours showed what was left of it after training.
- The browser keeps an automatic save, and offers it on return. Saves can be put in a file and brought back.
- There is no "Please Wait" window: it covers the time a disc took, and there is none.
- Wizard's Help and Quit lead back to our own page.
- **One more button, Rabblings, in the game's own menus** (Master Rules 1.13, in Classic and Rabblings alike): World's and Swords' control panel, the title's Options and Swords' title page. It opens the shared Rabblings menu, by a click, a tap, the letter R or a controller. The original's own buttons and words stay on their dots. Those boxes have no free row, so each grows downwards: the control panel by 16 dots, the Options by 25 (one row, as the original's own "Other Options" grows), the stone on Swords' title by 14. The button is made at run time out of the player's own pictures (`wayin.js`). With `RabMenu.hideBadge(true)` none of this is drawn, and the original's own window is there.
- Three things in the program's script runner are left out, because no script in the files uses them: gifts of sex, race or class, a price of nothing (it asks how much), and one and the same thing both taken and given (it takes a random part).
- A script that names nobody means the first hero alone: seventeen tests of an award do, the World's ending among them. If he joined after it was won they refuse, as in the original, until another hero goes first: Classic has the original's Exchange, and outside Classic the heroes' window has Swap (ours).
- In our own ways to fight (the alt-combat system and the fight menu outside Xeen's frame), monsters that strike the whole party in the original do so on the difficulties Classic and Expert. In real time they also take twice as long between their goes, or they would hurt the party far more than in the original (ours). Taking turns goes by rounds as the original does: a go each (waiting, blocking and a failed escape cost it), shots from three squares at most, and whoever shoots walks up too. On Story and Adventurer they strike one hero. The original's own fight screen always follows the original.
- With one kind of belongings full for the whole party, the original puts a new thing in place of the first hero's ninth. Ours leaves the new thing and says so. One thing is lost either way.
- Everything past Classic is an option: the bronze screens, free walking, fights in real time, torchlight, larger pictures, the whole map.

## Our stand-ins, marked "(ours)" where they are

**Always in use, in Classic too:** the automatic save and "Welcome back" (`main.js`); that game, and games put aside, in the empty rows of the Load menu, and its arrows when there are more than ten (`saves.js`, `screens-start.js`); the arrow keys in the save menu (`screens-start.js`); the Rabblings badge, and the Rabblings button in the game's own menus (`wayin.js`); a button (Go on, Back, OK) beside every window the original leaves by a key alone (`ways.js`); on a phone, and on a tablet held upright, Xeen's frame cut in pieces and set for the hand (`phone.js`).

**Outside Classic only:** monsters walking by the clock and waiting for the party's first step (`main.js`); the real-time fights and their pace (`combat.js`), Block and Flee in them by the fight menu's rules; the pages of the panels (`wide.js`, `phone.js`).

**Only when a file is missing:** plain stand-ins for treasure, weapon dice, armour, spells and fight numbers without the ruleset; our own words, in our own arrangement (`ours.js`), and plain window edges without `XEEN.DAT`; the films' words without `XEEN.EXE`.

## Long play

On 24 December a program played both games in ours from New Game to the end. It pressed only a player's keys: no jumps, no edited saves, and in Swords none of the oracles' cheat words. Classic, Adventurer, the CD version.

| Game | Reached | Party at the end |
|---|---|---|
| Clouds of Xeen | Lord Xeen dead, ending and score | Levels 17 to 19 |
| Darkside of Xeen, the same party going on | Alamar's castle, ending and score | Levels 60 to 71 |
| The World of Xeen, the same party going on | The four Sleepers, the shrine, the joined ending and score | Levels 66 to 90 |
| Swords of Xeen, a game of its own | HAVEC freed, ending | Levels 23 to 26 |

**What it does not prove:**

- It was a program, not a person. It looked at the maps and scripts to choose its way, so it says little about whether a player would find it.
- The page's clock ran twelve times as fast. Nothing else was changed, but timing at a player's speed was not tried this way.
- Faults were found and put right on the way, some of which would have stopped a player: a monster put off the map that stayed in the way, chests that filled again, named things in Swords six numbers off, a script asking for the day of the week. So no single version was played from first to last. The key steps before the endings were played again afterwards on a later version (f004f98) without a difference, but for some: the Gate Masters' fights were not.
- In Swords a first game was given up after 18 minutes, and one tower was taken again from the save at its door once its treasure was put right.
- The party fell often, about 168 times in the World and more than 160 in Swords, and went on from a save each time.
- Warrior was not played through, nor any setting but Classic. In the alt-combat system only Lord Xeen (with Clouds' ending after him), Count Draco and the Clan King were fought, from saves before them.

The optional places were played afterwards, from saves of the same games: the Golem Dungeon by its levers, the Clan King's mine, Myra, Medin, the Barkmen, the Dungeon of Death, the Castle of the Undead, Bec Du Lac's six weapons, Sand Town with Lilith's caverns, and two rounds of the Warzone.

## Comparison points

The 97 places taken in both games: map, then square and facing. By day at 8:00 with the monsters hidden, by night at 22:00 with them, a light burning in both. The original was put there by a changed copy of a save.

- **Clouds (12):** 27: 16,28 N; 28: 14,5 W; 29: 1,14 N; 30: 24,9 E; 32: 8,13 N; 58: 7,12 N; 61: 7,6 S; 71: 9,14 N; 75: 14,2 W; 78: 9,8 S; 79: 23,7 W; 83: 13,4 E
- **Darkside (21):** 4: 13,15 S; 6: 4,8 E; 28: 0,3 W; 29: 25,21 N, 26,24 E; 37: 5,8 E; 48: 1,1 W; 51: 15,8 W; 52: 15,1 W; 81: 7,1 N; 82: 1,8 E; 84: 6,6 E; 86: 6,9 W; 87: 4,8 W; 89: 2,12 W; 113: 7,4 N; 116: 9,8 S; 117: 7,4 N; 125: 7,6 N; 126: 7,3 E; 129: 29,2 N
- **Swords (64):** 1: 2,14 N, 3,7 E; 2: 4,1 E; 3: 13,11 S; 6: 2,12 N; 7: 12,13 E, 9,8 N; 9: 11,12 S; 10: 14,6 S; 12: 7,14 N; 15: 4,2 E; 22: 7,10 W, 7,11 N; 23: 12,8 N; 28: 10,6 W; 29: 6,5 N; 38: 6,14 E; 41: 4,9 E, 4,9 S; 48: 10,13 W; 49: 15,6 E, 15,2 E; 52: 13,1 W, 8,6 S; 53: 13,14 N, 8,3 N; 55: 4,3 S; 57: 3,13 W; 58: 6,11 N; 63: 8,1 N, 7,11 W; 64: 8,10 W; 65: 8,0 N; 66: 14,0 N; 68: 14,2 E; 69: 8,7 E; 70: 14,1 E; 71: 14,14 E; 72: 14,1 E; 73: 8,10 E; 74: 12,11 E; 75: 3,11 S; 76: 13,2 E; 77: 6,9 N; 78: 8,2 N, 8,5 S; 79: 7,8 N; 84: 3,1 N, 3,1 S; 85: 11,1 E, 6,8 E; 86: 4,1 W, 7,3 N; 87: 7,3 N, 4,1 W; 88: 4,1 W, 8,14 N; 91: 6,14 N; 92: 8,1 N, 7,12 W; 93: 6,4 S; 94: 14,1 N; 95: 8,5 S, 1,1 S

Same result on every machine: not checked. The games use the browser's own dice, so two machines do not play the same fight.

## Still open, worst first

What stands between this and "finished" by the Master Rules. None of it is known to stop a player.

**The gate of Stage 2**

1. **The original has not been played through.** Quests, their order and what they pay were read from the program and the files, and played in ours. In the original only single places, windows, fights and endings were seen, all from changed saves.
2. **The version as it stands has not been played through,** by the program or by a person. Faults were put right during the play, and the screens outside Classic, the fights by turns, the loading of files and the game's own menus (one more button) changed after it.
3. **Creatures and objects: all seen in pairs at one distance,** two squares ahead, on 2 January: 334 monsters (the other two, the empty first rows of the Darkside's and Swords' lists, stop the original) and the 229 kinds of object that maps use. At other distances and sides only samples.
4. How long a monster stays held, and the odds of a chest's trap, are the program's; neither was counted in DOSBox.
5. Spells were cast in both on 2 January: healing, cures, protections, moving about and 32 that harm; what differed is put right ("Spells" above). From the program only, not seen in the original: that Poison Volley is an arrow from every hero, each with his own aim, that what strikes all in sight goes on past the first square, and the healing of Moon Ray. Returning to a beacon was not tried there.
6. Hung pictures, lava, a door and flyers were seen in motion and are the same as far as looked at.
7. Every decoded picture was looked at on a contact sheet on 2 January, at a reduced size; the films' own colours were not judged.

**Smaller things seen in ours only, or not at all**

8. Swords: a fight on the open sea. (Prices in Sand Town, Hart and Impery were compared on 2 January: the same.)
9. The harm of a fall from a tower top: the square is the same, but the original asks for the other disc there and could not be followed further.
10. A thing of a kind the list does not have is called "Bogus" by the original, "Thing" by ours. No game gives one; a save of the original's had it.
11. A party that dies of sickness between fights; a fight won in the Warzone (what follows it was compared).
12. The map window's signs on the Darkside: seen only as far as the corner map shows them, which has the same pictures (five squares, the same).
13. Speech: three lines compared. Songs: two. AdLib effects: five. Recorded sounds: one.
14. Never played in ours: the DragonMummy in the Castle of the Undead, and the computer in the Dungeon of Death (124 at 14,30), where twenty tries were lost.

**Known differences and guesses in Classic**

15. Put right on 2 January: a map that gives its walls no strength has strength 0, so they fall at the first blow (2b95:1d39), and Wizard Eye's sound is the spell's own, played as it is cast (2964:0bdf).
16. Byte 820 of a map: answered as far as it goes. It lies between the chests' number and the grates', where a door's own strength would, and has such values; the World's program never reads it, and doors go by 822 like walls.
17. The full packs, the missing "Please Wait" window and the three things left out of the script runner, all under "Known differences". The rest there, and the stand-ins of the page itself, are meant to stay.

**Stages 3 and 4**

18. No real phone or tablet has been used: everything ran in a browser made to behave like one. How smoothly it runs on such a device is not known.
19. The size of the text cannot be chosen: the panels' words go by the size of the window.
20. Speech from a disc image's own sound tracks was tried on hand-made images (.bin with .cue, one .bin a track, .nrg, zips) and on one put together from GOG's files. No image of a real disc was at hand, nor one in CloneCD's or other forms. The World's ending (129 at 13,15) asks disc one's track 30 for 360 to 375 seconds, which GOG's file, 362 long, does not reach.
21. **Seen while comparing saves on 2 January:** in the belongings window the title stands a dot or two to the right, a thing that is both is called "cursed broken" where the original says "Broken cursed", and things the hero's class cannot use lack their sign; among the quest things empty rows show half a mark; Swords' quest windows lack the heading with the game's name; one long quest breaks its line a word later. The corner map is our own small drawing. **All put right later that day,** and seen dot for dot in the saves of `s1`, `s3`, `w3`, `w4` and `w5` (below). Left: in the bank and at the smith's a dot or two of a button's edge.
