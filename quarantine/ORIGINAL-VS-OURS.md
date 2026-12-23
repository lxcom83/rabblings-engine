# Quarantine: the original against ours

Release built against: the CD release of Quarantine (Imagexcel / GameTek, 1994), program `SKIPIT.EXE`, as a Nero image of the whole CD (data track plus ten audio tracks). The original was run in DOSBox 0.74 beside ours. Updated 23 December 2026, after the first independent review.

## What was compared, and how

| Part | How it was checked | Result |
|---|---|---|
| Start-up order and timing | Screen captures of the original, frame by frame | Same order: GameTek, Imagexcel, title film, Drake in his cab, the cab arriving with CD track 2, the story scroll, then round again |
| The menu | Screen captures | Same picture, same lit words in the same places; Resume and Save Game passed over until a game is going |
| Where a new game starts | Read from the running game's memory | Old Kemo, square (135.5, 19.5), facing east |
| The first view, eye height and lens | Screen captures at the start square | Matched |
| The cockpit readouts | Screen captures | Money, clock, armour, bullets, compass, wayfinder, passenger camera and message strip in the original's places |
| The side windows (F1, F2, F3) | Screen captures | The left door picture (LDOOR35.IMG) with the view out of it; the right is the same picture turned over; no message strip in the side views |
| Music | A sound recording of the original | Track 2 with the cab's arrival at start-up and track 3 in Old Kemo; the other districts' tracks are ours ("district + 2") |
| Garages | Read from the player's BAY?.DAT and from the program | Every garage in every district lines up with the game's own records; each one's kind (weapon, repair, or the way out) is the game's: the program opens Weapon King for kind 3 and Repair Master otherwise, and labels kind 2 EXIT BAY. The Wharf has two ways out |
| Prices, stock, gun damage, ammunition | Read from GAME.ENC and BSTOCK.ENC as the program reads them | The program's own numbers |
| Fares and the time allowed | Read from the program | Straight distance in squares, the program's random spread, time allowed by district, $10 a second lost when late |
| Story, passengers' words, shop words | Read from the player's SKIPIT.EXE, FARE.ENC and FARE0-4.ENC | The game's own words |

## What was not compared

- **A whole playthrough in the original.** Ours goes from Old Kemo through each district's exit garage to the Underground and the ending, but the original was not played to its end.
- **Jobs.** Their order and pay were not checked against the original playing them.
- **How people and enemy vehicles move**, how often they appear, and how they choose to attack.
- **Fights.** Gun damage is the program's, but no fight was played side by side.
- **How each special weapon flies** (missiles, mines, flame and the rest).
- **The Uzi.** It is held out of a side window with Space, as the manual says, but it could not be made to show in the original through DOSBox key presses, so how it looks and what it does are ours.
- **The jump (Z).** The original jumps; its height and speed were not measured.
- **Driving speed and timing.** Timed key presses through DOSBox are not reliable, so these are soft.
- **The Save Game and Load Game screens** beyond their pictures.
- **The Underground.** It has no garages in the game's files. Where the cab comes in and where the way out is are ours. Its roads are raised: the top floor of each square is the road, with nothing to drive on below. This was checked by running the original with the Underground's map, blocks, walls, objects and floor in Old Kemo's place, which draws the same raised roads. The original was not played into the Underground the normal way. In ours the cab cannot drive off the road's edge; it slides along it (ours). People, traffic, enemies and job targets keep to the raised roads. The original's radar shows vehicles about when the Underground's roads are loaded, but how many and which kinds was not compared.

## Known differences

- The copy-protection question at start-up is left out.
- The map screen (M) is drawn by us: the program's KEMOMAP pictures are packed in a way not read yet.
- Some wall pictures differ from the original's, and objects' sizes are not checked.
- The Duck TrueMotion films (BQUAR*.AVI) are not played. They are separate from the game.

## Our stand-ins, marked "(ours)"

All are marked in `rulesets/quarantine/rules.yaml`:

- the cab's top speed, reverse speed, acceleration, braking and glide, and its jump speed
- the Uzi's rate of fire and damage
- the fare ranges and job timings marked there
- every number in `combat:` (enemy sight, shooting range, spawn rate, ram damage, bullet speed)
- the starting bullet count
- each district's music other than Old Kemo's ("district + 2")
- in a district after the first, the cab coming out of its first exit garage
- the Underground: the cab comes in at its westmost open road, and the way out is the open road farthest from there
- a job's targets: which vehicle, its hit points and its speed
