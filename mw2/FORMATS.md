# MechWarrior 2: 31st Century Combat, the files

Read from the DOS release, version 1.0 (July 1995), out of a player's own copy. Little endian throughout. 100 units are a metre and there are 182 ticks in a second. Axes: x right, y up, z ahead. Angles are 16.16 degrees.

**How it was worked out.** By looking at the bytes and testing every guess over all 7,073 entries of `MW2.PRJ`; by reading `MW2.EXE` and `MW2SHELL.EXE` in a disassembler to see how the program uses a field; and by running the game in DOSBox and comparing pictures. No code was copied and no one else's notes, rewrite or decompile was used.

## `MW2.PRJ`, the archive

`PROJ`, then from 0x1A a list of 24-byte sections: type (4 letters), index offset and length, symbol offset and length. An index starts `INDX`, holds its capacity (u16) at +16 and pairs of offset and length from +22. Each points at a record starting `DATA`, with its number at +24, its file name at +46, and its contents from +62. The file still holds old copies that no index names, so records are only found through an index.

| Section | Holds | Section | Holds |
|---|---|---|---|
| POLY | 3,798 models | SNDS | 365 sounds |
| BWD | 1,436 world files | SHP | 282 instrument pictures |
| CEL | 747 textures | PAL, LUMA | palettes, shade tables |
| MEK | 96 mech designs | ANIM | 38 walk cycles |
| MGEO | body limits (twist at +20) | FONT, TEXT, MUS | letters, words, CD track numbers |

Names and texts are often kept as 256 minus the letter.

## Models (`.WTB`)

One or more blocks: `WTBO`, checksum, name, point count, face count, type. A name ending `_N` is the distance from which that coarser copy is used. Points are 16 bytes (x, y, z, then u, v in texture pixels). A face is a colour word, a corner count (up to 7) and corners: 12 bytes, or 18 for more than four corners.

Colour words: `0x3xxx` on a triangle is a picture that always faces you, number `(c>>4)&255`, standing on the right-angle corner, as wide as the upright edge is tall. Others are a palette colour, or a texture of the world file or camouflage set.

## Pictures

- **Textures (`.CEL`)**: width, height, pixels. 255 is clear.
- **Palettes**: 256 colours of 6 bits. 0 to 15 are the fixed instrument colours.
- **Shade tables**: 16 rows of 256; a pixel's shade picks the row.
- **Fonts**: `1.`, letters, height, clear colour, an offset for each letter to its width and pixels.
- **Shape tables**: `1.10`, count, pairs of offsets. A shape has its bounds and hot spot, then rows of runs: 0 ends a row, 1 skips, an even byte repeats, an odd one copies.

## Sounds (`SFLX`)

`SFLX`, size, block count, samples in a block (u16, 128), then the blocks, at 11,025 Hz. A block's first byte: the top two bits say half (1) or quarter (2) rate; the low four say how it is packed: 0 silence, 1 the block before again, 2, 3 and 4 steps of 1, 2 or 4 bits looked up in a table that comes first (value x 2 - 128), 5 plain bytes. A few entries are ordinary `.WAV`.

## Mech designs (`.MEK`)

Tons, walking points, jumping points, heat sinks, weapon count, ammunition count, then eight sections of 40 bytes from 0x18 (armour, rear armour, structure, twelve slots, slots used, present), in this order: head, right torso, centre torso, left torso, right arm, left arm, right leg, left leg. Weapons follow as a number whose hundreds are the weapon type, then ammunition with the weapon it feeds.

## Walk cycles

Channel count, key count. Each channel moves (axis 0 to 2) or turns (3 to 5) one joint and holds what every key **adds** to it. Then each key's flags and four gait numbers (0 walk, 1 run, 2 turning on the spot, -1 none).

| Flag | Meaning |
|---|---|
| 0x1 | first key of the gait in its first number |
| 0x2 | the place a loop returns to |
| 0x4, 0x8 | loop while the gait is wanted; loop always |
| 0x10, 0x800 | a foot comes down (right, left) |
| 0x40, 0x80 | may change to the second number's gait: when that one is wanted; when any other is |
| 0x100 | may change to the third number's gait to stop |
| 0x200 | arrive here when coming from the fourth number's gait |
| 0x400 | end |

An arriving key holds the same pose as the one just left. Its own movement must **not** be added: play goes on from the key after it. Every loop and every change then sums to nought. (Adding it makes a mech rise off its legs a little at each change.)

## World files (`BWD`)

`BWD`, 12 bytes, then parts: a tag of 4 letters, a length that includes its 8-byte head, and the data. A mission is one file that pulls in others.

| Tag | What it is |
|---|---|
| INCL | pull in another file |
| OBJ | a model placed: number, parent, kind, scale, turn (z, then x, then y), place, flags, draw word, model |
| REPR, ENDR | the copies of a mech from fine to coarse. The last is what its own pilot sees from inside. Records that name parts by number mean that part in every copy |
| BLKX, BLK, ENDB | turn and move everything between them. BLKX also names a scale, which the game does not use (2 in HOFF, 0 in JEEH) |
| GT | a thing that can be destroyed: the whole model first, its ruin second, hits, a mask (2 counts for destroying, 4 for protecting, 8 for inspecting), its name, what inspecting it tells |
| NAVP | a named place: position, heading, reach (hundreds of units), the star it belongs to, whether it is live, flags. The player sees those of his own star that are live and do not hold 1; the name plays no part |
| STAR | the stars: camouflage, enemy or not, formation | 
| FTBL | a formation: five places round the leader |
| GPS | a mech: star, design, chassis, pilot's name. Eight numbers for its pilot: aim (1 best to 5), how far he may leave his post, how near an enemy alerts him, how far he sees (metres), skill (1 best to 5), and three unread. The first is the player |
| MTBL | a star's orders (below) |
| INIT | at 0x10 the clock (seconds of the day), at 0x14 the day of the year |
| VIEW | near and far. A whole object lying wholly beyond the far distance is not drawn |
| PTBL | a path (below) |
| ASND | the engine sound of a craft, or the footstep of a kind of mech: number, name |
| LITE | light place or direction, ambient level, haze distance. A surface gets darker by 4 x depth / haze shades; a haze of 0 means none, and a negative one makes far things lighter |
| PLNT | gravity, temperature; at 0x10 the length of the year, at 0x14 the length of the day in seconds; at 0x2C the highest and at 0x30 the lowest ground, for the colours of the satellite map; 1 at 0x3C is set for the pale worlds (ice, dust), not used by ours |
| HRZM, GNDM, SKYM, PALG, LTBL | horizon bands, plain colours, palettes, shade table |
| BMPJ, BMID, BSEC, BMEN | pictures of a texture and how it runs |
| POFO, EYEO, THNG, OBJL | a gun's mouth, the pilot's eye, the part that twists, which section a part belongs to |
| TSK | a movement (below) |
| BTHG, XPLO | the model of a shot, the pictures of a burst |

**Draw word.** The low byte says what a thing is to the drawing:

| Low byte | What it is |
|---|---|
| 0x10 | a picture that turns to face the viewer, heading and tilt |
| 0x60 | the same, heading only |
| 0x30 | a pattern, copied by other records and not shown |
| 0x70 | a carrier: only a joint for others. Neither is it flung when the thing breaks up |
| 0x40, 0x50, 0x80 | fixed colours 3, 249, 255 on the satellite map; 0x50 is also what a wreck becomes |
| 0x90 | backdrop: stays with the viewer, drawn first |
| 0xA0 | the player's own mech, lit for itself |
| 0xB0, 0xC0 | real things that are there from the start |

**Which owner a building has.** `AFFL` counts within its own file, from -1 on. The number picks a `STAR` record; that record's side is the building's. Nobody's things are neutral. The same number picks the clan's paint (never below 0).

**Pictures with a run.** Several numbers may share one run of pictures, each with a pace of its own. A blast shows its run from its own first picture; some kinds repeat a stretch of it as long as they last (kind 10 its pictures 118 to 125).

**Object kind.** 5 is ground to walk on. The plain lies at height 0, and ground of kind 5 may rise above it or dip below it (the shield works in GOLD lie in a hollow 20 m deep). 6 holds a mech off as a ball round its middle, whatever its faces are, but shots meet its faces. With 1 in its flags it is an energy dome: drawn over the ground, but not over what stands inside. The dome in GOLD hangs on the shield generator and goes with it.

**Scale** belongs to the thing itself. What hangs on it is neither scaled nor moved by it.

**How a face is coloured.** The colour word's top nibble picks one of the 16-step ramps. One shade counts for the whole face: light falls on its first corner, and haze goes by its farthest corner.

`shade = trunc((ambient + floor(dot * 127 * (128 - ambient) / 128)) * strength / 2 / 1088) - floor(4 * depth / haze)`, held between 0 and 15.

The strength is the colour word's low byte, and 255 for a face with a picture. Between two steps the screen alternates dot by dot. When the colour word holds 0x4000 the face is blended: each corner carries its own palette colour in the place of the picture's `u`, and the shade draws it toward the start of its ramp: `ramp + low * (shade + 1) / 16`, for colours from 48 up.

**Faces with one corner** are points of light.

**Moving scenery (`TSK`).** The kind says what the text after it means:

| Kind | What it does |
|---|---|
| 0 | turns steadily: x, y, z, seconds for one turn |
| 1 | blinking colours: a list of palette numbers. Face i shows entry (step + i); the rate is ticks for a step |
| 2 | flies a circle: radius, seconds, on. Negative goes the other way. A thing with several flies all of them at once; one faster than 327.68 m/s goes that fast backwards (the program's number overflows) |
| 3 | walk cycle: which joint plays which channel |
| 4 | a sound heard from here: metres, name, 1 |
| 5 | follows a path: `loop`, `repeat` or `oneshot`; `rotate` or `norotate`; name |

A path (`PTBL`) has its name at 8 and, from 72, records of 28 bytes: position, three angles in degrees, ticks to the next. A point runs evenly from record to record and has each one's angles at once; the thing follows that point like a spring, what it still lacks shrinking to a third in 0.27 s, so it stays a little behind and cuts corners. `loop` goes on from the last to the first, `repeat` jumps back to the first, `oneshot` stops where it is when the point arrives. `rotate` adds the direction of travel. The places are the world's own, not those of the block the file is set down in.

**Time of day.** The parts of a day begin at 5, 7, 17 and 19 hours, with fades of 15 to 20 seconds. Each takes its own palettes out of the 20 that `PALG` names; number 12 is the picture of light amplification.

**Where a star starts** is the place its own drop-site order names.

### Orders (`MTBL`)

Star number, time limit in seconds, two sound names, then 151 bytes for each order: kind; shown or hidden (`V`); one or all of its needs; up to eight needs (a letter, an order number, a star); its own time limit; mandatory (`M`); two sounds; the world file it is about; a star and an order number for the kinds that act on another order; its words.

A need is met when that order has **S** succeeded, **F** failed, or **C** closed either way. Each star walks its list once a second. The player's star wins when every mandatory order is done and loses when one fails. A result for another star does not end the mission.

| Kind | Order | Kind | Order |
|---|---|---|---|
| 0x1, 0x2 | destroy | 0x1000 | blow yourself up |
| 0x4 | protect | 0x2000 | get away from |
| 0x8, 0x20 | inspect | 0x10000, 0x20000 | win, lose |
| 0x10 | drop site | 0x40000 | show or hide an order |
| 0x100 | go to | 0x80000, 0x100000 | fail, complete an order |
| 0, 0x200, 0x400, 0x800 | wait; hold; stay still | | |

The other stars' behaviour is written the same way: hold here (0x400) until the player reaches a place, then destroy `USERSTAR`. 0x80000 only fails an order that is still open: one already done stays done. 0 and 0x200 wait out their time or stay for good; 0x400 lies still, reactor off, till someone comes near; 0x800 and 0x10 lie still whatever happens. The byte at 0x30 of an order is how many attackers each target gets (0 the whole star); the one at 0x31 how watchful those under it are (0 they start fights, 1 they only answer, 2 not even that).

An order to inspect something that was destroyed first can never be met any more, but it does not fail either.

A mech's `GPS` record holds bits at byte 34 that matter for targeting: 0x400 it is on the player's lists, 0x1000 it can be held at any distance, 0x800 never, 0x100 it is 'Unknown' until it is inspected. The text at 76 is what inspecting it tells. The flags of a `GT` record use the same bits.

## Weapons

A table of 31 entries of 88 bytes at 726,616 in `MW2.EXE`. `tools/mw2_ruleset.js` reads it into `rulesets/mechwarrior2/weapons.yaml`.

## How the game plays

Read from `MW2.EXE`, and from the memory of the running original where the program alone left a doubt. Distances: 100 units are a metre; time: 182 ticks a second. The numbers themselves are in `rulesets/mechwarrior2/rules.yaml` and `behaviour.yaml`, each marked `(game)`; what is marked `(ours)` is not known.

**Falling and jets.** In the air nothing holds a mech back. One whose reactor is off falls through to the floor and takes the whole of it in the legs. Jets do not fill while their key is held. Everyone starts at the height his mission names and drops from there. What has no walk cycle, a turret say, does not walk or turn.

**Walking.** A mech's velocity follows the speed it wants with a lag of its own, turning eases in and out, and a body turned further than the ground lets it slides. Things in the world are solid by their kind: 0 a box one can walk on, 1 a box, 2 and 7 by their faces, 5 land, 6 a ball that keeps mechs off; -1, 3 and 4 are not solid. A reactor needs 6 to 8 seconds to start, at the start of a mission too.

**Where a mech hangs.** Its hips are right over its place, as high as the first word of its `MGEO` record says, whatever the model's own hip says. The word at 24 of `MGEO` is its size: for the frame round a target, the box camera and inspecting (200 m and its size).

**Starting places.** A leader stands exactly where his star's drop-site order says. The others stand at their offsets in the formation, turned by the star's heading, each facing the way his own place says.

**Zoom.** Held, the lens draws out from 1 to 4 times, 4.7 a second, and stays there; Shift goes back, Ctrl sets it to 1. The cockpit is not enlarged.

**Guns.** A gun does not shoot straight ahead but at the point where the sight's line ends. That distance follows what the sight rests on within 0.2 s, never nearer than 20 m, and drifts out to 500 m over 20 s when it rests on nothing. Missiles leave up to a metre to either side.

**The trigger.** One pull fires the weapon at hand, or its whole group; those that load themselves go on while it is held. Letting go brings up the next of the group. The first shot of a salvo too comes only after the pause between two shots. A weapon that cannot fire answers with a sound.

**Being hit and bumping.** A hit nods the head by 5 degrees and pushes it 0.25 m along the shot, both running out through -1/2 to 0 in 0.2, 0.5 and 0.2 s. Two bodies that meet share half their speed towards each other. Coming down on somebody hurts both legs by half, and his head when he is met from above; the blow grows with the ratio of the weights.

**Things without hits.** A thing whose hits are 0 cannot be destroyed, whatever strikes it (read from the program's behaviour in the running original, CYAN's rock shell). The way in is another thing that has hits: there, the vent.

**What breaks.** Half the hits on the middle land on the right side torso, even when that is burnt out and they are wasted. When a side torso is lost, its arm comes off, while it stays where it is, burnt out. An arm, a leg or the head flies off with all that hangs on it. When the middle goes, both arms, both sides and the head are lost too and the whole mech flies to pieces, as it does with its second leg. A mech that dies by its head or whose pilot leaves stays standing as it was until the mission ends; it can still be shot to pieces, and flies to pieces when somebody walks into it or when it lands faster than 5.4 units a tick. It burns for 1820 ticks: at about 20 looks a second, one in five brings something, six in ten of those fire (kind 3), else chips. Pieces lie for 3640 ticks. 128 at most fly at a time.

**Blasts** (`XPLO`). A table in the program gives each kind how long it keeps its place, its sound, and whether it lights the land. The world file holds the places themselves, 2 to 32 of a kind; when all are taken, or three of a kind are within 5 m, the next is neither seen nor heard. 13 is a mech's death, at the height of its hips, 7 a load of ammunition going up, 22 the big one, 11 chips. Three missions (SABL, RUST, GOAT) load a shorter list of pictures; the kinds missing from it are heard and do harm, but nothing is seen.

**What blasts do to those near.** A column of the same table marks the kinds that hurt: 3, 4, 6, 7, 12, 13, 17, 19 to 22. As long as such a blast lasts, every part of every mech within the ball of its picture plus the mech's own size loses 1/256 of a point a tick, the head a quarter of that, a dead mech twice as much; a missile's blast (kind 3) costs each part just under one point. How far away: the longest of the three distances and a quarter of the other two. Buildings and shots in flight go by the same sums, but in whole points a tick, which comes to nothing. The original does this with every picture it draws, and an open part may break something each time.

**Fires.** What has 0x10 in the high half of its draw word burns: every mech within twice its ball plus the mech's own size is heated, at the middle by a quarter of the ball in 65536ths a tick, falling evenly to nothing at the edge. Fires that belong to a ruin count once the thing is one. Measured in GREE beside a fire: from 60 down to 55.8 in 3.5 s at its middle, 50.2 out of its reach; the same in ours.

**Blowing up.** The wave of a mech that blows itself up runs 200 units a tick out to 1410 m within 60 s and takes a sixteenth of a point a tick from every part it covers, a quarter of that from the head; from a dead mech twice as much.

**The end of a mission.** The mission goes on after it is won or lost. After three seconds the lower bar says how to leave, and any key does; after twenty it leaves by itself.

**Ammunition.** A load holds so many salvos, but it is counted missile by missile: 6 salvos of 20 for the LRM20 make 120. Each missile that leaves takes one from the weapon and one from its bin, the first bin until it is empty, then the next. A bin that goes up does as much harm as what is still in it, missile times damage, and an empty one does nothing. Ammunition thrown overboard is gone for the weapon, but its bins can still go up.

**Armour in a fight.** The player's armour, front and back, counts four times what his design says, that of his own side three times and on Hard four times, that of the enemy once on Easy, three times on Medium and four times on Hard. The structure behind it counts once, for all (read from memory at each difficulty).

**The player's own aim.** While a key for turning or leaning the body is held, each picture adds one step to its speed: 6 degrees a second for turning, 8 for leaning the line of fire (4 for the view). So a faster machine swings faster in the original; ours takes twenty pictures a second.

**Aiming.** The other pilots turn the body in steps of 0.176 degrees and tilt it in steps of 0.059, both cut off toward the middle, and steer in whole degrees. They do not lead a moving target. They fire when the body is within 10 degrees, at a chance that depends on their skill, one time in three unless the target is the player; those of skill 4 or better only when nothing stands between.

**Finding a way.** Once a second a pilot looks along four lines, each further round than the last. Each blocked one turns him a little more, away from the middle of what he met first.

**Aircraft and boats** (chassis of kind 2) keep the height their model gives them above the plain; hills and decks below do not lift them (seen over ZACK's ship).

**A fight** is a chain of thirteen moves; tables say which may follow which. At buildings mechs only walk up, stand and shoot; what is not a mech knows one move only: vehicles walk up, aircraft wander round their target (move 12), drop ships circle.

**What a pilot does** (`AIT` entries, `behaviour.yaml`). He is always in one of a few states: idle, chasing, fighting, running, following, on his way, guarding, or lying still. A list of rules says when he goes over to another: a condition (further than, nearer than, gone, sees an enemy), whom it is about, how far, what he does and what comes next. A star's order picks the list for its leader and that for the others; the common list fills what that leaves open. What he was doing can be put by and taken up again.

- Every order for a star starts afresh: the leader stands, the others follow him. Then the leader sends one man after the other to the targets, till each has as many on it as the order says; himself last.
- Whoever sees an enemy tells the leader. A guarding star goes for him as one; any other sends the one free mech whose weight is nearest the enemy's.
- Whoever is fought answers. A star mate who came for that same enemy unordered is let go again.
- A star without an order sees nobody.
- A guard walks to the west of what he guards, from there to its south, and then to and fro between its north and south, 250 m off a thing, 100 m off a mech (watched for 200 s in the original). He goes back to where he left when he gets further from it than his leash.
- On their way mechs swing the body from side to side, 5 degrees at a time up to 45.

**The player's star** starts in formation and only answers. Attack my target, defend my target, join formation and shut down are the same states; engage at will makes one free to be sent by an alarm. Replies come by radio, a voice for who and one for what.

**Targeting** reaches 1750 m. Lists leave out what is hidden and mechs whose reactor is off; the latter can still be picked by eye. A target that goes out of reach is dropped. One thing is chosen at a time, a target or a place; N goes through the places. A place counts as visited when the player comes within its reach while it is chosen, or when an order to go there is met.

**Sounds** are heard to 500 m, `1 - (d / 500)^2` loud, and half as loud from inside the cockpit; the drop at the start is at full loudness for the own side there. A place on the left or right moves the balance between 15 and 111 of 127. Eight sounds play at once: each has a rank, and when all places are taken the newest of a lower rank makes way, or the new one is not heard; some may sound only once, twice or four times together. Sounds that go on at a place are a quarter as loud and waver in pitch from picture to picture.

**A shot that ends below the ground** bursts on the ground above. A blast that sticks to a mech goes with the part it struck.

**Muzzle flashes.** The player's own guns show blast 23 (a star) or 30 (a flame) at the muzzle; 24 and 26 show nothing.

**The kinds of blast** stand in the program, 28 bytes each in the first game and 44 in the expansion: how long, whether it lights the land, its sound and the chance of it, whether it hurts and heats, how its pictures run; in the expansion also a flag for sticking to what it hits.

**Reverse.** The key turns the direction of the throttle; the mech finishes its stride first. **The guns meet** at the distance of what the sight rests on, no nearer than 20 m, and go back to 500 m within 20 s when it is nothing.

**The command computer.** 1 opens the list of the six formations, the next numbers one star mate each, the last all of them. Behind each stands what he does, and to whom. Opening a list from a list has its own sound (`MECMENU1`); choosing another line than the last has `MECGCLX1`, and the line chosen last stays chosen while the list is open. A new formation is spoken: `BET1` and then its own voice; "Command All" then shows "Change Formation".

## The instruments

Shape tables come in sets for 320x200, 640x480 and 640x400 (no letter, `6`, `K`). The game runs with the first, doubled. The compass follows the legs, its numbers grow to the left, and a bar over it shows how far the body is twisted. The scale on the left is the height above the ground's zero in metres; the mark beside it stands at the target's height, for a building its middle. The heat bar fills with gold from both ends until these meet at half; from there red spreads from the middle. The bar beside it shows only heating, counted for each picture: gold over blue up to three quarters of a point, then red over gold.

The weapon list has two columns. The left holds the weapons of the left torso and both left limbs, the right those of the right side, in the order of the design. What does not fit goes over to the other side, and weapons of the head and centre come last, in the shorter column, the right one when equal. A name is cut at the width of its column. Ammunition counts single missiles. A weapon that is ready has the colour of its group (14 green, 254 white, 3 gold), one that is loading is red (11), one that is gone or empty dark (8). The frame round the one at hand has the same colour.

Marks and pointers are shapes of the `SHP` table. The last letters are friend (`F` or `P`), enemy (`E`) and neutral (`N`).

| Where | Shapes |
|---|---|
| Radar | `RGPF`, `RGPE`, `RGPN` units; `RTGTGPF`... the chosen one, `RTGTGTF`... when it is not on the lists, `RTGTOFF`, `RTGTOFE`, `RTGTOFN` on the rim when it is further out; `RNP`, `RRNP` places, not yet and already visited; `RTGTNP`, `RRTGTNP` the chosen one |
| Round the target | `TGTGP1` to `4`, with `E` or `N` behind for the other two sides, at the corners of a square of its size (things: half their ball, at most 80 dots); `TGTNP` on a place; `TGTOFFF`, `TGTOFFE`, `TGTOFFN` at the rim of the screen on the line towards it |
| Compass and height scale | `CRTRGHT`, `CRTLFT`, twice beyond 90 degrees; `CRTUP`, `CRTDOWN` when the aim is more than 3 degrees off; `CMPMKR1` one dot a degree; `CMPMKR2` and `4` dead ahead |
| Sight | `RETICLE`, `RCLTGT` within range and 3 degrees; missiles `RCLNOLK`, `RCLLOCK`; homing ones `NOLK`, `PLOC`, `GLOC`; `RCLINOP` when it cannot fire |

The **target box** shows the target as it stands, level, from three times its size away, through a lens twice as long: as lines in colour 7 with the hidden ones left out, or solid and without pictures (F4). Under it stand its name (friend 14, enemy 10, neutral 6, a place 2, visited 1) and its distance. What inspecting brings to light stands there for two seconds.

The **window at the lower right** (F1 goes through them): the camera of the last shot, straight down, back, the damage picture, the bars. The three views use a lens twice as long, leave out the own mech and draw land and machines without pictures.

**Messages.** There are two bars. A new message takes the free one, the upper first, else it replaces the less important or the older. Most stand for 364 ticks.

When the **reactor stops**, everything but the radar and the target box goes at once; within a second the radar shrinks into its middle and the box closes to a line and to nothing. When it starts they open the same way, with the names of the weapons; the rest comes when it runs. At the start of a mission the weapons' names come one place after another, 30 ticks apart.

The armour bars (F6) hang under the letters H, T, A and L: one dot for every 6 points, with a thinner bar beside each part of the torso for its back.

Keys are in the player's own `GAMEKEY.MAP` and `KEYBOARD.MAP`.

## The views

The cockpit is a second model on the same joints as the mech seen from outside. The pilot's eye is the eye of the outer mech. The outside camera (C) stands behind the mech at three times its size, and the arrows of the head move it round at 72 degrees a second, nearer and further, never closer than 5 m to the ground in front of it. The head turns in the cockpit too (Ctrl with the arrows, 800 degrees a second, 70 to the side and 60 up and down). Zooming (Z, Ctrl+Z) speeds up as it is held; the field is then twice atan(1.235 / zoom).

**Drawing order.** Each world file's things are drawn in ranks, and within a rank by depth; how fine a model is drawn goes by its depth too, not by its distance.

The satellite map (F3) looks from 1000 m through a lens twice as long, north up. Its range halves and doubles (X, Shift+X) from 31 to 500 m, apart from the radar's 0.25 to 2 km. It has no haze, no far limit and no litter. Every face is painted by its height, on its own ramp, between the lowest and the highest ground named in `PLNT` (0 and 6400 when it names none). Units are black with an outline of 14, 10 or 6 for friend, enemy, neutral; things 15, 11 or 245.

## The front end's archives

`DATABASE.MW2`, `ARCHWO.MW2` and `ARCHJF.MW2`: a count, then an offset for each entry, then the entries. Pictures are PCX and packed; shape tables (`1.10`), fonts (`1.`), sounds and music (4-byte length first) are not.

**Entries of `DATABASE.MW2`.** Music comes first, in five sets of eight, one for each kind of sound card, with the same seven songs in each (XMI; the first set is for the card's FM chip, whose voices are in `SAMPLE.AD`). Then the noises, from 73 in the first game and 75 in the expansion, as WAV. The expansion holds the songs and plays none.

**What is heard where** is in `shell.yaml` under `sounds`: for each room its song by clan, a noise that goes on, one that comes once, and those of the hands (variants, formations, the star's button). A click by itself makes no sound, nor does pointing at something. Loudness counts to 127. A page of text ticks while it is written.

**The films of the expansion's rooms.** The title runs its first film and repeats the second. Pointing at the Mission Computer opens it and lets it play on; a click closes it, and then the way to the next room is a film too. A transmission stands at its first picture until "View" is pressed, and only then the voice speaks.

**Training** begins with the click on its name and ends in the training room: no briefing, no table of results.

Archive pages are text with marks. `\aNN` makes the next word a link (number + 0x400 leads to a page, number + 0x300 to a picture, both counting from 1); `\t` a 36-pixel tab; `\c` centred; `\s` parts the situation from the aftermath; `\q` a score line; `\rN` a rank and the pilot's name.

A shape's header begins with its height and then its width.

## The laboratory's own numbers

Read from `MW2SHELL.EXE`. In a design's lists of places 5401 and 5402 are the lower arms, right and left, 5451 and 5452 the hands. The running speed on the page is `floor(3 * walking / 2) + 1`. An engine's maker goes by its rating: 79 names, one for each step of five from 10 up. The table of mechs holds, after the names and the tons, the entry of `DATABASE.MW2` that speaks the mech's name; the lab plays it on the way in and at each change of mech.

## The debriefing

The mission leaves a list of its orders for the front end: order number (state 5 counts as done, everything else as not), rank, when it ended, and its words. The table shows those that ended by the clock, then the others, last one first, with `DNF` for the time. Lines for secondary and tertiary orders, lost friends and a light star stand there only when there are any; the kills in two columns, the player's own and his whole star's, and only the second counts. The difficulty's line holds what it adds or takes away. A run of blanks in an order counts as one. "NO HONOR ACQUIRED" stands there after a mission that was lost, not after one the player broke off.

## How a face is filled

The high half byte of a face's colour word says how it is filled. From 0x5000 up it is a picture. 0x6000 only says that the picture is laid on without perspective; light falls on it as on any other.

## Ghost Bear's Legacy

The expansion is a game of its own with the same kinds of files, and a later build of the same program. What differs:

| What | How |
|---|---|
| Missions | `BWD` files beside `MW2.PRJ`, not in it |
| Weapon table | 35 rows of 104 bytes; four numbers stand before those of the first game, the name is at 96 |
| A mech in memory | 14 places for weapons and 10 for ammunition; what follows them lies 4 bytes further on |
| Pictures of the front end | loose `.SHP` files in `SMK`, and `DATABASE.MW2` |
| Films | `.SMK`, Smacker, in `SMK` on the CD (read by the engine's `thunder/smk.js`) |
| Voices | `DBSOUND.MW2`, the same container as `DATABASE.MW2`: briefings from entry 0, debriefings from 22 |
| Music | tracks 2 and up of the CD; `MUS` entries hold the track's number |

**The anti-missile system** fires by itself at missiles, torpedoes, Arrow IV and beacons of the other side that come on within 500 m. Each round takes one to five of its load. Of a hundred missiles 76 can be stopped before the last 25 m, at a distance drawn by lot; the others only there. The program has a command to switch it, `TOGGLE_AMS`, for which its own file of keys names no key.

**A beacon** (NARC) that has hit makes its target a sure one for homing missiles. **Inferno** missiles leave a fire that goes with whoever they hit and heats him. **Real buildings** fall at the first hit.

**The line of pilots.** Who loses a mission is followed by the next pilot of his line, who carries a number behind the name and begins with the mission that was lost. Who ever lost one is not asked to the last trials.

## Not decoded

- The last three of a pilot's eight numbers in GPS.
- `DISP`, `MENU`, `TABL`, `CPIT` and `XYC` entries.
- Flags in OBJ and NAVP, and values of the draw word, beyond those above.
