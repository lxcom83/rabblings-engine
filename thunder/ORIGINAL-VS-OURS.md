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

## Scripts: read from the program on 30 Dec (were worked out from the maps)

The rules are in `thunder/triggers.js`, tested by `tests/thunder_triggers.js`.

- All 41 kinds of condition are now the program's (the switch at MAIN.EXE 0x35f19). Before, only 10 were known and a script waiting on any other never ran. The maps use 26 kinds about 4,800 times.
- When triggers run: those on the party's square are tried on every game tick, not only on stepping in. One that has run rests until the party steps off its square, if the map marks it as able to fire again; any other is finished for good. Before, every script ran again each time its square was entered.
- Conditions are tested in order and the first that fails stops the test. A failing condition can name an "else" mark, and the trigger then runs from that mark. The 72 else marks in the maps all point to marks that exist.
- Clicks: the original clicks on what it shows, and each kind of thing clicked sets its own mark. These are a wall on a square's north edge, a wall on its west edge, a floor, a door, a thing, an item on the floor, a person and a block. Conditions 4 to 9 and 23 wait for these marks, and 11 to 17 and 40 wait for the same marks made with an item held on the pointer. Use makes the mark for what is in front of the party.
- An item can be carried out of a character's sheet on the pointer (leave with it in the hand) and used on the world; right-click puts it back.
- Skill tests (condition 19) and tests of St, Dx, In, Wi and Hl (condition 20) are contests against the difficulty, for anyone (128), the active character (129) or one place in the party.
- Learning by doing (0x66d4c): a passed skill test, a blow that lands (its weapon skill, against the foe's defence) and a blow turned aside (the defence used, against the foe's attack) give practice. The practice is 1 to (2 x difficulty - skill). When it passes three times the skill, the skill rises by one.
- Flags 251 to 258 read the world: the party's square, height and facing, the clicked block, the item on the pointer, the active character and the clicked thing. Flag 300 + n gives a random number from 1 to n. Flags are 16-bit and compared signed.
- Facing (conditions 33 and 34) is within 16 of a range. As in the program, a range round facing 0 does not reach across 0.
- Each map keeps what happened on it while the party is away, as the original keeps a LEVEL file for each map in its TEMP folder and copies them into a saved game. That covers finished triggers, doors, moved blocks, walls and floors changed by scripts, and the creatures killed there. Saves keep them too.
- Events now done: 16 (every creature of a kind leaves), 71 (a trap shoots a missile: its picture, heading, dice, bonus and kind of damage), 76 (an item is taken away, from the pointer first), 89 (things showing data picture n switch to n + 1 and back) and 91 (does nothing in the program).

## Fixed on 30 Dec, evening (from play)

- **Holes in the ground and spikes.** A floor layer with picture 0 is not a surface; it only holds a height (the eaves round the dock houses keep the eave's height there, with the ground on the slab layer below). Before, such squares put the party up on the eaves, left the real ground undrawn (a hole) and made the neighbouring ground slope up into spikes. Now floors and ceilings are drawn from both sides, as the original's renderer shows a flat from whichever side the eye is on. The party stands on the highest drawn floor or slab it can reach (not on ceilings). A corner slopes to the same layer next door where that is drawn; where it is there with no picture, to the nearest of it and the neighbour's drawn layers; where it is not there at all, the corner stays level ("(ours)" until the program's rule is read). Where two flats of a square lie within a few units of each other (about 24 squares), they may flicker now that both sides are drawn.
- **A fight starts by turning the party to face its nearest foe,** at the party's turning speed, until within 10 of the 256 steps of a turn (MAIN.EXE 0x6c831).
- **Fight music** also starts in the Rabblings fight view (the classic view already switched to each map's fight track).
- **Bodies go** once their death frames have played (the owner's memory of the original; to confirm in DOSBox).
- **Walls of height 0.** About 12,000 walls in the maps have pictures but a height of 0, mostly cave sides; they were left out, which left holes into the rock. Nearly all stand under a ceiling, so they now reach from their bottom to the higher of the two ceilings beside them, or are their picture's height under open sky ("(ours)": the program builds its walls its own way). Removing a wall (event 12) clears its pictures, as the program does.
- **The 3D window** is the frame's see-through hole (10,6 to 309,165), not the smaller box used before, which left black strips inside the frame; the view keeps the same scale.
- **Pictures with empty columns** (offset 0) are read as empty; before, the header was read as pixels (the dotted line beside the bees). Creatures start at their picture's size (the bees were huge far away until they first moved).
- **The films** draw most scenes as a 160x100 picture in the middle of the frame; such frames are shown doubled to fill the screen, and films are scaled smoothly.
- **Script events 7, 8, 17 and 57:** a kind of creature gains or loses health; the first creature of a kind dies; a kind of creature is put in a state (only "dying", 4, is done); a script casts a spell on the party (its picture shows; its effect is not done yet).

## Read from the program on 31 Dec

- Creature sounds: each creature's map record holds its sound number n at +0x39. SOUND/10000+n plays as it moves and notices the
  party (louder when nearer, 0x2ecf8), 20000+n when it attacks (0x6733f, 0x68458), 30000+n as it dies (0x68b7e, 0x68c40; ours: only within 10 squares). Sound 4
  is the hit on a party member (0x68a3d). How often the moving sound repeats is ours.
- Spell sounds: SOUND/2000+n, n the spell's place in the program's spell table (0x4caba).
- Event 93 copies an object: the first object of kind a0 goes to square a1,a2 at height a3, a4/a5 sixty-fourths into the square
  (0x4763d; at most 41 objects). "Bert" uses it to put Theros (kind 52) on the bridge. The copy is not yet kept when the map is left.
- Event 6 hurts the party by nearness (0x5e87c): who a0 (128 all, 129 the active one, else that place), reach a2, plus a3, square
  a5,a6; d is the larger square distance, and when reach > d each one takes (reach-d) six-sided dice plus a3 (the swamp bounces on
  GRAYMT_1, the troll cave pitfalls). Event 38 changes a wall's flats (0x27bdf): it takes the wall away and puts it back with a new
  setting; what the setting does is not read yet, so (ours) a setting of 1 leaves the wall open (its two uses are "open the wall").
  Every script event kind the 22 maps use now has a handler.
- Testing tab in the Rabblings menu (F10): Debug (map, square, height and facing in the corner, with the last few problems), God
  mode (no lasting harm) and Go to map.
- Subtitles (Rabblings): spoken lines also show their words, and a click or key moves on and stops the voice. Classic keeps the CD
  version's voice with no words.
- Creatures now look at the party from eye height, so a low step or kerb no longer hides it (ours).

- Free look (the mouse looking up and down, the view following the mouse) is only in Debug now: the original turns, it does not look
  around. Outside Debug a click in the view uses what is ahead, as E or Space does (ours: the original's click on a point is still to
  lay beside it). The game's own Options screen has a Rabblings button (Master Rule 1.13) under Difficulty.

- Weapon swings (31 Dec, read from 0x6c579): with Weapons Anim on, each attack shows the weapon swinging over the view from
  SHAPE/ANIM, chosen as the program does (0x6c579 with the item class table at 0x10010): axes and maces with cutting dice 10-17,
  others of that class 18-25; pole arms with cutting or impaling dice 26-33, others 34-41; every other weapon and an empty hand 0-9
  and plays the swing sound (SOUND/2, 0x6846e). A creature hit plays its own cry (30000+n); the gunshot (1001) is only for guns.
- Chests (THUNDER.GLB item kind 14): up to eight things inside (set items, or one of a kind at random, or none) and gold. Opening
  gives them to the active character and shows the chest open (ours: the original's chest panel is still to lay beside it).
- The pointer in the view is the game's own sword, and its grabbing hand over an item or chest within reach (SHAPE/MOUSE 0 and 9);
  a click takes or opens what is under it.
- Messages sit in a box at the bottom left of the view (they were under the compass); a click opens the last 40 (ours).
- Creatures notice the party within their own range, +0x46 of the map record (read at 0x11109 into +0x50, checked at 0x2ebc6):
  10 squares for most, 5 and 6 for two steam golems, 100 for the mantises; distance is the larger of the two square distances.
- Creature sounds come from the creature's THUNDER.GLB entry (+0x2f), not +0x39 as we had: 10000+n, 20000+n, 30000+n.

- Condition 23 is "the creature this script belongs to has died" (0x360a8 tests byte0 0x40, which 0x45b77 sets when a creature
  dies), not a block click as we had. A dying creature drops what it carried where it stood (0x45b0b) and runs its own script:
  the Skryptors' messages in the catacombs, the Mantis Queen's and Anthrax's flags, the Lord of Worms' message.

## Fixed on 2 Jan (the owner's three bugs, and one found with them)
- **Clicks on walls and floors**: whatever the pointer is on is used when its place on the map lies under 128 (two squares) from the party both ways (0x3acd0, 0x3b65f); a north edge sets bit 8 (condition 4), a west edge bit 0x10 (condition 5). Ours had taken only the wall straight ahead within 0.8 of a square, so most of the 396 tests in the 22 maps that wait for such a click were hard or impossible to set off. Seen in DOSBox: the gems in GRAYMT_1's north mine come out of the wall from 62.09,30.48, with the sword pointer, not the hand. Tried on all maps: 337 of 353 wall tests can be met; the other 16 are second faces of a gem corner, walls a script puts up later, or shared scripts on square 63,63.
- **Event 53 gives its gold** (0x37417 adds it to the purse at 0xa6bcc). Ours only said so: 32 events in the maps' own scripts, 35,421 gold; a few more hang on people and things.
- **The first lift's switch**: its own map moves it to the middle of its panel (script "Bank Swarm", event 34 to 2084/64). Our fix added to that and put it in the wall; it now starts at that same place.

## Still to lay beside the original (in the playthrough)

- how fast a spell's picture plays (the program shows a frame per screen update; ours plays 15 a second)
- whether a healing potion heals what its Identify text says (power to 6 x power) or what the Heal spell heals
- the Identify details window, and its lines for other magic (a ring's skill bonus, books, stat potions), which are not read yet
- the shop's keeper face in each shop
- which side of a wall counts as a north-edge or west-edge click (the maps' own walls point that way: condition 4 sits mostly on squares with a north wall, 5 on squares with a west wall)
- a trap missile's speed and sound
- how dark the world is with distance, and its colour (31 Dec, from play in DOSBox: ours is lit too evenly, so it is not as dark and
  frightening; the user asked to leave it for now). Classic follows the program's fade tables (checked 31 Dec: they darken each colour
  almost evenly, keeping a little more red), so a difference there would be the square lights; the blue seen in play was the modern
  look's stock "night", now warm brown for Thunderscape's outdoors
- Finea's shop door (seen in DOSBox, 31 Dec): the door record ("Locked Door", square 14,43, opened and shut by the scripts) has no
  pictures of its own, yet the original draws a plank door there. Ours lends it the pictures of the nearest door on the map that has
  them (ours); which picture the program really uses is still to read. Only picture-less records that scripts open, shut or lock are
  drawn; the many other named records (traps, "Shocker" and so on) are script places
- doors (31 Dec, read from the program): the door chunk is read in order as MAIN.EXE does (0x128a0, 0x10816); records that keep a
  script are longer, and searching for the record head alone had missed most doors (we drew a few dozen of 859) and mistaken the
  script names for picture-less doors. Every door now has its own picture (the gem cave's is wall 31, Finea's wall 107), stands
  where its flags and offset put it (0x10a35), and its script runs when it is clicked. How it opens is read too (0x10a62,
  0x24217, 0x243da): with flags bit 0x80 it slides along its own line toward the higher x or y (the lower when +0x2d is below 0),
  the part gone into the wall unseen; without, it rises (or sinks when +0x2d is below 0)
- objects, items and creatures (31 Dec) are read in order the same way (0x106bf, 0x10be2, 0x1116c), with the scripts kept inside
  them and the items a creature carries. What we had taken for named markers (Theros's place and the like) were those scripts:
  every object now has its own picture (329 of them), and a click on a thing runs its own script, as 0x3adca does. Event 92 takes
  away the first object on its square (0x4749c)
- the gem cave's doorway roof: fixed 31 Dec by keeping a ceiling corner level beside a square that has a ceiling height but no
  ceiling picture (ours: the original's corner rule is still to read)
- the dark wall round the map's edge (picture 186, made for heights of 4000): it repeats every 192 units

## Known differences

- Event 17's states other than dying, and event 57's spell effect, are not read yet.

- There is no copy-protection question.
- A character short of two levels goes through the level steps twice in a row; the original was not seen doing this.

## Our stand-ins, marked "(ours)"

In the code (`thunder/tmain.js`, `thunder/gen.js`, `thunder/screens.js`), marked "(ours)" where they are:

- where the scroll knob of the level lists runs to when the list is scrolled (`gen.js`, `pointsList`)
- the Volume slider's 0-100 taken as a straight share of full volume
- the value a potion's spell resists and is resisted with (the item's number)
- the plain panel that shows Identify's details until the original's is seen
- how things standing in a square are lit (to be compared on screen in the playthrough)
- Use (E) works what is in the middle of the view, and failing that what is one square in front (`tmain.js`, `useHere`); the original has only the click
- J jumps, 56 high in 0.7 seconds, stopped by ceilings: for testing, not in the original
- a trap missile's speed (6 squares a second) and no sound (`tmain.js`, `stepTraps`)
- the numbering of races and sexes for conditions 21 and 22 (no map uses them)
- a thing's trigger taken as the triggers of the square it stands on (the program keeps a link in each thing)
- saving puts the item on the pointer back into its owner's pouches first
- **Map shapes from the program (31 Dec):** flats by picture and the m0 shape type (0 level, 1 slope, 2 and 3 two triangles) with raw neighbour heights; walls from Z-1, T = H+1 or the picture's height, B = A when 0, F1 bit 1 walk-through. Our corner, eave and step-wall guesses are gone.
- **(ours)** Creatures beyond a slab (another storey) do not see the party or join its fight.
- **Right-click** on an item names it above the pointer (program 0x3b183). Free look is a Testing toggle and never comes on from a click on a thing.
- **Script texts are numbered from 1** (event 33): every text had been shown one too far on (the club wall's failure said the door was held by magic; picking up Bert's club asked him to join instead of describing the club; the bridge questions were the wrong ones). Fixed 31 Dec.

## 2 Jan 2027 (the owner's play test)
- Riddles: typed answers work as in the program. Ours adds an OK button and lets Escape give an empty answer; the original only takes Enter.
- Doors: locks, keys, lock picking, doors that stay open, doors that shut themselves, speeds and sounds are the program's. Ours keeps a double door opening outward from both sides; the original's leaves meet in the middle when seen from behind.
- Flags 1 to 199 are kept for each map, as in the original's own map files. Saves made before this put their low flags on the map they were saved on, and doors on maps already visited stay unlocked.
- "Endless golems" (BOWELS2): golems rush out each time those doors are opened until the boilers are shut down. That is the original's script, not a fault; they come in turn as silver, copper and steel.
- Between rounds the party turns to face a creature that is left (ours).
