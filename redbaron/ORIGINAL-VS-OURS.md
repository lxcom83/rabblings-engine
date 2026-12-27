# Red Baron 3D: the original against ours

Release built against: the GOG release of Red Baron 3D (2.1.0.24: `Baron.exe`, `Data/rb.vol`, `Data/rbshell.vol`, `SQUADRON.DAT`, `PILOTS.DAT`, `RB3D.HLP`).

**This document covers the pilot's career only.** The flying, the fight, the damage, the look and the sounds have their own notes in `FORMATS.md` and are not compared here yet.

**The original was not run beside ours for the career.** The install has no saved pilot, and no campaign was played in it. Everything below marked "program" was learned by following the game's own program and reading its tables; nothing was checked by playing the original and watching the result. That comparison is still to do.

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Promotion points, the low-points warning | Program followed (0x4e6490); the ruleset's figures compared with the player's `Baron.exe` by `tests/rbcareer.js` | The same rule and figures |
| A kill's points, plane classes, ground target points | Program followed (0x539450 and after); the ruleset compared with the player's `acpoints.dat`, `accat.dat`, `gspoints.dat` | The same tables. The row of the kill table is a difference of plane class, not of skill as we had it |
| The mission's result | Program followed (0x46c280); the five rating tables compared with the player's `rbshell.vol` | The same tables and the same way of reading them, for the three kinds our missions fly |
| The score and the score modifier | Program followed (0x46ab60, 0x4b68b0); figures compared with `Baron.exe` | The same sum; see below for what our flight cannot yet tell it |
| Medals | Program followed (0x4e63a0 and its four routines); a sample of the figures compared with `Baron.exe` | The same rules, in the same order |
| Capture, escape, wounds, hospital | Program followed (0x46afd0, 0x50d2d0); figures compared | The same rules, given how badly he is hurt and how far he is from each side |
| Conduct, courts martial, the two postings by record | Program followed (0x46a380); figures compared | The same findings, letters and penalties, for the one offence our flight can see |
| Transfers, ordered and asked for | Program followed (0x50c410, 0x50cb50) | The same rules |
| The days, the clock, the weather | Program followed (0x50d2d0, 0x4a6460, 0x50b8e0); the pace's figures compared | The same |
| The war's end | Program followed (0x4f20bc) | The same, less one slip of the original's (below) |
| Any of it, by playing the original | Not done | Nothing compared |

## Known differences

Each of these is marked (ours) or (reading) in `rulesets/redbaron/career.yaml` and in `rbcareer.js`.

| What | The original | Ours | Why, and what was tried |
|---|---|---|---|
| How badly a pilot is hurt | Decided in the flight: the rounds that strike the pilot, how hard he comes down | A throw by how he came down (`injury` in the ruleset): killed, wounded to some degree, or unhurt | Our fight has one strength for the whole plane and no pilot to hit. The routine that sets a pilot's hurt in flight was not found (the after-mission rules only read it). When the flight can say, `outcome.injury` is taken as it is |
| Home | Within a set distance of his own aerodrome, and not crashed | Our missions start and end in the air: he is home when the mission says so (done, over his own side, no enemy near). A pilot who leaves a mission in the air is treated as down where he is, as the original treats him (ours, added: a mission left in the air within a short grace window after it starts, unhurt and with no victory, counts as turned back and he is home; the window is `fate.grace_seconds` in the ruleset) | Our missions do not fly from the aerodrome yet |
| The places each side holds | The mission's own ground sites | The front's divisions (`brigadeN.dat`), or the landmarks where there are none | What the table of sites holds was read from how it is used, not from what fills it |
| Who shares a kill | Each of his hits on a plane scores the share of its strength it took; the kill goes to the latest, largest hit | A plane he brought down counts whole to him; planes he only damaged count nothing | Our fight does not keep who did what damage |
| The victim's standing | From the victim pilot's own skills and victories | The quality of the enemy's squadrons on that front; an ace counts as elite | Our missions do not give each enemy pilot skills |
| Damage to his own plane | Taken off the score event by event | Taken off by the share of his plane's strength lost at the end | The same sum when all the damage came from the enemy |
| The flight's leader | By rank and the day's roster; the result counts more for the leader | He always leads: our wingmen follow him | How the original picks a leader was not followed |
| The score modifier | Eleven realism settings | Only the two the page has: Easy flight counts as the game's Stalls off; the enemy's skill is the slider. Everything else counts as on | Our flight has no setting for ammunition, fuel, blackouts, collisions, glare or jams. Which of the game's two easier flight models our Easy is, was not settled. One two-way setting that adds a little was not identified and is never applied |
| Conduct: shooting at friends | More than a count of rounds on a friend, with damage, is looked into | Only a friend brought down is seen, and is taken to have had the rounds | Our fight does not count rounds by target |
| Conduct: cleared | Attacking the enemy within a moment of the offence (the unit of the program's count is a reading) | An enemy brought down within some seconds of it (`excuse_seconds`) | Our missions keep the times of kills, not of hits |
| Conduct: bombing | Certain buildings bring a court martial, a friendly one a worse | Not judged. Hitting a church or a town building still takes points away | Our ground targets are not marked by building; which buildings the program means was read as a table of numbers only |
| Conduct: demotion | A finding between reprimand and prison | Never arises: it comes only from offences our flight cannot see (`outcome.offences` takes it when a flight can) | As above |
| The next mission and the plane | Every squadron's missions made for the day; a roster | One mission from his squadron's aerodrome, the kind by our own weights and the offensives; oldest machine for the lowest rank, newest for the highest | Not followed in the program |
| Rating: defence and support | Two more tables | In the ruleset, not used: we fly neither kind | What their rows count was not followed |
| Other pilots of the squadron | Score, are promoted, decorated, wounded and killed day by day | Not there | Not followed |
| The ace's challenge to a duel, a pilot's fame, the newspapers | In the program | Not there | Not followed |
| The war's end | Shows "a celebrated Ace" to every pilot under the higher figure: it fetches "an honored veteran" and throws it away | Three outcomes, as the phrases and the two figures plainly mean | A slip in the original. Say if you want the slip copied |
| Squadron gone from the front | HQ sends him to an equal squadron nearer the fighting | The same rule as the Lafayette's move: the best not better than his own | The routine for it was not followed; the words are `sqdisp.dat`'s |
| An older save's offer | No offers: HQ orders | A pilot kept by the release before who was holding an offer can still take or leave it | So nothing kept is lost |
| Screens, films, the dossier | The game's own rooms | Our own plain screens | Stage 4 |
| Medals and ranks shown | The game's own pictures in its rooms | Classic: the names only. Rabblings (Medals): our own drawn medals and rank badges beside the names | Our own art (`redbaron/art/README.md`); see "Our medals for the game's" below |

## What needs the missions' help

The career already takes these when a flight gives them (`rbcareer.js`, "outcome"): how badly the pilot is hurt (`injury`); each plane's share of damage by attacker; rounds landed on friends and findings judged in flight (`offences`); ground targets hit, with their class and number (`ground`, given now for layout objects); whether he led (`leader`).

## Our medals for the game's

On the Rabblings side each of the game's medals is shown with one of our own drawings (`redbaron/art/medals-NN.png`,
the `picture` of each medal in `rulesets/redbaron/career.yaml`). Each service's medals go in order of importance: gold
first, then silver, then bronze. No two medals that a pilot of one service can win share a picture. Highest first:

| Service | The game's medals, highest first | Ours |
|---|---|---|
| German | Pour le Merite with Oak Leaves; Red Eagle; Pour le Merite; House Order of Hohenzollern; Iron Cross 1st Class; Iron Cross 2nd Class | 03 gold sunburst; 07 gold ring; 04 gold flower; 01 silver star; 08 silver disc; 05 bronze oval |
| British | Victoria Cross; Distinguished Service Order; Distinguished Flying Cross; Military Cross | 03; 04; 06 silver shield; 08 |
| American | Medal of Honor; Distinguished Service Cross | 03; 01 |
| French | Legion d'Honneur; Medaille Militaire; Croix de Guerre | 07; 01; 02 bronze laurel |

The French and British medals a pilot of another service can win keep the same pictures. Our five rank badges go with
the five ranks of each service, in order.

## Pilot skill

Followed in the program (`FORMATS.md`, "Pilot skill"); the original was not run beside ours for it.

| What | The original | Ours | Why |
|---|---|---|---|
| A generic pilot's skills, the five levels, Random, a squadron's quality | The program's rules | The same (`skill.yaml`) | |
| The Enemy AI setting | A slider, raising every computer pilot's skills | Three places on it (Novice, Veteran, Ace), the same rule | The page has one choice, not a slider |
| An ace's skills | From his record, raised by the setting | The same | |
| How hard he pulls, panic, giving up a far enemy | The program's sums | The same sums in our fight | |
| How truly he leads, sees an enemy behind, waits to fire, aims | By his skills, not followed | The mean of four of his skills | Not followed in the program |
| His nerve during the fight | Falls and recovers | Stays as it began | Not followed |
| The second pair of Enemy AI figures | Scales something in the fight | Not used | Not followed |
| Our wingmen | Crewed from the day's roster | Generic pilots of our squadron's quality | The roster is not followed |
