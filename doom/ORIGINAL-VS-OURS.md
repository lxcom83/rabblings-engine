# Doom in the Rabblings engine: the original and ours

Stage 2 is in progress. The reference is the player's own DOS release (Doom II 1.9, Final Doom 1.9), run in DOSBox.
Checked so far: Doom II MAP01's first view against DOSBox (`-warp 1 -skill 3`).

## Matches the original

- The start-up screens: the title picture (TITLEPIC), the main menu (M_DOOM and its items, with the skull cursor) and the skill menu, all drawn from the game's own pictures. A WAD with MAP01 opens Doom II's menu, which has no "Read This!".
- **Maps:** the game's own textures, flats and sky (SKY1, SKY2 or SKY3 for Doom II's three parts), with rooms lit by their light levels.
- **Things:** each thing is drawn with the game's own sprites, seen from eight angles, mirrored where the WAD mirrors them. Each thing's sprite, size and kind come from the Doom documentation's thing list (`rulesets/doom/things.yaml`). Things are placed by skill, and multiplayer-only things are left out.
- **The status bar:** the bar itself (STBAR), the ammo, health and armour in the game's red numbers, the arms panel, the face by health, the keys, and the four ammo counts and maxima. Doom II MAP01's bar matches DOSBox.
- **The weapon in hand:** the pistol sits where the original puts it with the status bar showing, and was checked against DOSBox.
- **Pickups:** health, armour, ammo, weapons, keys and the backpack, with their amounts (double ammo on "I'm too young to die" and "Nightmare!"). Each pickup has its sound and the yellow pickup flash (palette 9).
- **Doors, lifts and teleporters:** use doors (normal and fast), locked doors and their keys, lifts, walk-over lines, exits and secret exits, and the next map in Doom II's and Doom's order, including the secret maps.
- **The tally screen:** INTERPIC, the map's name picture, "Finished", and kills, items and secrets in percentages.
- **Light:** walls, floors and ceilings are drawn in the game's palette numbers through its own light tables (COLORMAP). Each room's light picks a starting table, nearer surfaces step brighter, and horizontal and vertical walls get the usual contrast. MAP01's first view matches DOSBox closely (doom/dlight.js). How quickly light steps with distance (2560) was tuned by eye against DOSBox (ours). Sprites take the same table's darkness as a brightness (ours).
- **Sizes:** the player's size, eye height and step height (radius 16, height 56, eye 41, step 24).

## Not yet

- Shooting, monsters waking, moving, attacking and dying, and the player taking damage and dying.
- Floors, ceilings, stairs and crushers that move by line action. Light changes from line actions (flicker, glow and strobe).
- Damaging floors (nukage, lava).
- Music (MUS through the OPL instruments in GENMIDI), the demos the title plays, and the help and credit screens.
- Options, saving and loading, the automap, the "Quit" message and the full-screen view (screen size).
- The tally's time as minutes and seconds (ours shows seconds), its par time, and the story texts between parts.

## Our stand-ins, marked "(ours)"

In `rulesets/doom/rules.yaml`:
- walking and running speeds, turning speed
- how long the title shows
- where the status bar's numbers sit (measured from STBAR, then checked by eye against DOSBox)

In `doom/dmain.js`:
- how fast things animate
- the sky's height on screen
- how far the weapon bobs
- how often the face looks around
- door waits (150 tics) and speeds, and lift waits (3 seconds)
- falling speed

## How it was worked out

- **Formats:** from the Unofficial Doom Specs (picture, flat, WAD, palette, colormap, sound and map formats). See `FORMATS.md`.
- **The thing list and pickup amounts:** from the Doom documentation.
- No code from id Software's GPL source release was used or read.
