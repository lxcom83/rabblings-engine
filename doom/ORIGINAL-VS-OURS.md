# Doom in the Rabblings engine: the original and ours

Stage 2 is in progress. The reference is the player's own DOS release (Doom II 1.9, Final Doom 1.9), run in DOSBox.
Checked so far: Doom II MAP01's first view against DOSBox (`-warp 1 -skill 3`). TNT and Plutonia load and play their MAP01, and leaving a map shows the tally and starts the next.

## Matches the original

- The start-up screens: the title picture (TITLEPIC), the main menu (M_DOOM and its items, with the skull cursor) and the skill menu, all drawn from the game's own pictures. A WAD with MAP01 opens Doom II's menu, which has no "Read This!".
- **Maps:** the game's own textures, flats and sky (SKY1, SKY2 or SKY3 for Doom II's three parts), with rooms lit by their light levels.
- **Things:** each thing is drawn with the game's own sprites, seen from eight angles, mirrored where the WAD mirrors them. Each thing's sprite, size and kind come from the Doom documentation's thing list (`rulesets/doom/things.yaml`). Things are placed by skill, and multiplayer-only things are left out.
- **The status bar:** the bar itself (STBAR), the ammo, health and armour in the game's red numbers, the arms panel, the face by health, the keys, and the four ammo counts and maxima. Doom II MAP01's bar matches DOSBox.
- **The weapon in hand:** the pistol sits where the original puts it with the status bar showing, and was checked against DOSBox.
- **Pickups:** health, armour, ammo, weapons, keys and the backpack, with their amounts (double ammo on "I'm too young to die" and "Nightmare!"). Each pickup has its sound and the yellow pickup flash (palette 9).
- **Doors, lifts and teleporters:** use doors (normal and fast), locked doors and their keys, lifts, walk-over lines, exits and secret exits, and the next map in Doom II's and Doom's order, including the secret maps.
- **The tally screen:** INTERPIC, the map's name picture, "Finished", and kills, items and secrets in percentages.
- **Light:** walls, floors and ceilings are drawn in the game's palette numbers through its own light tables (COLORMAP), so light falls off in the game's own steps of colour. Which table a surface uses is ours (see below). Sprites take the same table's darkness as a brightness (ours).
- **Fighting** (doom/dcombat.js), with the game's numbers in `rulesets/doom/monsters.yaml`:
  - **Each weapon:** its frames, flash, sound, ammo use and damage per pellet (pistol 5 × 1d3; shotgun 7 pellets; super shotgun 20; chaingun; fist and berserk; rockets with their blast; plasma; BFG as a missile).
  - **Monsters:** their health, speed, pain chance, sight, pain and death sounds, attack (hitscan pellets, missiles, melee, the lost soul's charge), death and gib frames, and the drops they leave (a dropped clip gives half).
  - **Barrels** explode, with blast damage falling off over 128 units. Cyberdemons and Spider Masterminds take no blast damage.
  - **The player:** armour takes a third of the damage (green) or half (blue). The pain flash is red, the face winces and dies, and Space after dying starts the map again from a pistol start.
- **Rooms that move**, from the line specials in `rulesets/doom/lines.yaml`, as the Doom documentation lists them: doors (normal, stay open, close, close for 30 seconds, and the fast ones), lifts (and the ones that keep going until stopped), floors raising and lowering to the neighbouring floors and ceilings, ceilings, crushers going up and down until stopped, stairs built step by step along rooms that share a floor picture, and the donut. A door coming down on the player goes back up and tries again. Every moving-room special used in Doom II, TNT and Plutonia has an entry, and a test checks it stays that way.
- **Room lights:** flicker, strobe (slow, fast and in step), glow and fire flicker by the room's special, and line actions that set lights to a level, the brightest or dimmest neighbour, or start blinking. All waits count the game's 35 tics a second, so they stop when the game pauses.
- **Hurting floors** (5, 10 and 20 every 32 tics) and the radiation suit that keeps them off (the 20-point floors still get through now and then). Crushers hurt 10 every 4 tics.
- **Power-ups:** invulnerability (30 s), radiation suit (60 s), light amplification (120 s, everything full bright), berserk (health to 100, the fist does ten times the damage, for the level).
- **The sky** sits as the game draws it: with the status bar showing, screen row y shows sky row y+16, wrapping at 128. Plutonia's first sky really is pale with grey clouds (checked in DOSBox).
- **Music:** each map's MUS song, the title song (once) and the tally's, played on the shared AdLib chip with the game's own GENMIDI instruments. Timing and notes match DOSBox (MAP01, recorded through its Sound Blaster); DMX sounds each note an octave above its MIDI number, which we measured and copied.
- **The automap** (Tab): lines appear once seen, walls red, steps brown, ceiling changes yellow, the player's arrow white, the level's name at the foot in the game's font; + and - zoom, 0 shows the whole map, F stops following; the computer map shows the rest in grey. Its starting zoom matches DOSBox. Kept in the shared automap memory (ui/automap.js).
- **Menus**, drawn with the game's own pictures where it places them (checked against DOSBox): main, new game and skill, options (end game, messages, graphic detail, screen size, mouse sensitivity, sound volume), sound volume with its two sliders, load and save game with six slots and the slot boxes, typing a save's name, and the yes-or-no questions.
- **Screen size** 3 to 11 as the game sizes it: 11 drops the status bar, 10 fills above it, smaller sizes shrink the view in the middle with the game's border flat and bevels round it, and the weapon shrinks with it.
- **Saving and loading** in six slots, kept in this browser by the shared saves: the map, skill, the player's place and kit, moved floors and ceilings, changed lights, used switches, crushers, every monster and item, dropped items and what the automap has seen.
- **Controllers** and key changes through the shared controls (input/pad.js).
- **Sizes:** the player's size, eye height and step height (radius 16, height 56, eye 41, step 24).

## Not yet

- Monsters as the original moves them: ours step in eight directions and go round what is in the way, but the original's choice of direction, its reaction times, its infighting and its sound travelling through rooms are not matched yet. Arch-vile resurrection, the Pain Elemental's souls coming through walls, revenant missiles homing, the Icon of Sin, Commander Keen and the boss brain are not in.
- Comparing a fight with DOSBox for damage taken and time taken.
- Crushers hurt the player but nothing else yet: monsters and items under them are not crushed, and the ceiling does not slow down on something under it. Floors rising into the player do not stop.
- Monsters under a closing door do not make it go back up (the player does).
- Floors that change their picture or kind as they move (the donut ring, "raise and change"), and the "lower to the shortest lower texture" target, which is a fixed 64 for now.
- Room special 11 (E1M8's floor that ends the level when health falls to 10) and the 20-point floors that also flicker.
- Partial invisibility does not yet spoil monsters' aim.
- Music: the bass comes out with a stronger low note and fewer overtones than the original (the shared chip's FM depth), and the GENMIDI instruments' second voice ("double voice") is not played yet.
- The demos the title plays, and the help and credit screens.
- The automap's own marks (M), grid (G) and cheat views; monsters and items on the map
- Graphic detail "low" is kept as a setting but the view is not drawn at half width yet; the help screens (Read This) are not in
- The game's pick-up and door messages ("Picked up a stimpack." and the rest): their words live in the game's program, which we do not read, so only our own short messages show
- The questions the menus ask (quit, end game, nightmare, saving with no game) use plain words of ours for the same reason
- Saves keep the moving floors' targets but not a door's wait before closing, and missiles in flight are not saved
- The tally's time as minutes and seconds (ours shows seconds), its par time, and the story texts between parts.

## Our stand-ins, marked "(ours)"

In `doom/dlight.js`:
- how light fades with distance: which light table a surface uses, from the room's light and how far away it is. Ours is a smooth curve set by eye against DOSBox's MAP01 first view (falling over about 100 map units, rounded to a table). It is a stand-in: the original's own fade is still to be measured from the game running, and until then our rooms are a little brighter close up and a little darker far off than the original's

In `rulesets/doom/rules.yaml`:
- walking and running speeds, turning speed
- how long the title shows
- where the status bar's numbers sit (measured from STBAR, then checked by eye against DOSBox)

In `doom/dmain.js`:
- mouse sensitivity's effect (5 is the speed we tuned)
- which lines the automap counts as seen (the game marks lines as it draws them; we mark lines of rooms in sight, in front, within 1600 units)
- how fast things animate
- how far the weapon bobs
- how often the face looks around
- lift waits (3 seconds) and the pause before a perpetual lift turns round
- falling speed
- in `doom/dcombat.js`: how often monsters look and attack, how far a shot's noise wakes them (1200 units), how they pick a way round things, the pistol's spread after the first shot, and how hitscan monsters' aim misses
## How it was worked out

- **Formats:** from the Unofficial Doom Specs, a free plain-text description of the file formats (picture, flat, WAD, palette, colormap, sound and map formats), and the MUS and GENMIDI format notes. See `FORMATS.md`.
- **Seen and measured from the original running in DOSBox** (Doom II 1.9, TNT and Plutonia): the first views, the weapon's place, the status bar, the sky, the automap, the menus and their positions, the screen sizes and border, and the music (its octave and timing).
- **The numbers in the rulesets** (things and pickups, monsters' health, speed, pain chance and attacks, weapons' damage, line specials, room specials, power-up times, level names and songs) were written from the author's general knowledge of the game. That knowledge comes from public documentation such as the Doom Wiki (CC BY-SA) and the Unofficial Doom Specs, which in turn describe the original program. They are facts, written as plain numbers in our own YAML; no text or table was copied from those sources. They have not yet been checked against the original program one by one, and that check is part of finishing Stage 2.
- **Light fade:** the original's own fade was not used; ours is a stand-in (see above).
- No code from id Software's GPL source release or from any other Doom source port was copied or pasted. The code is ours.
