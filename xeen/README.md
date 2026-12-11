# World of Xeen player

Plays Might and Magic IV: Clouds of Xeen and V: Darkside of Xeen (together, World of Xeen) from the player's own game files. It should play like the real game, with free movement and better graphics on top.

## Rules

- The player brings their own files (for example the GOG Might and Magic 1-6 pack). Nothing from the game goes in git or on any website.
- Our own code only. We work from format notes and from testing against the real game, not from other projects' source code.
- The grid stays underneath. Every square you walk across counts as one step for time, food and events. Fights snap to Xeen's turn-based combat by default; Settings also offers turn by turn in the world (like Might and Magic VI) and real time. Spells that move you a number of squares (Jump, Teleport) still do.
- Classic mode moves one square at a time, exactly like the original. It is also how we check our rules match.

## Stages

1. **Read and walk.** Read the game files and walk the whole world in 3D, with no rules yet. Outdoor squares become smoothed terrain (mountains become hills, forest squares become scattered trees, water gets shorelines). Wall and ground textures are cut from the game's own front-on wall pictures, on the player's device.
2. **Map events.** Signs, doors, chests, teleports, shops, temples, training and quest flags.
3. **Party and rules.** Character creation, stats, items, all spells and faithful combat.
4. **Polish.** Music (needs an AdLib sound-chip emulator), saving, Classic mode, upscaled art and lighting.

## Status

Stage 1 first look: `xeen/index.html` reads the player's XEEN.CC/XEEN.CUR (and DARK.CC/DARK.CUR) and builds any area in 3D: the outdoor world as smoothed terrain with scattered trees, towns open to the sky, dungeons with ceilings, objects and monsters as picture cards. Art can be shown as original pixels, smooth, or upscaled 2x/4x on the player's device.
Not yet: map events, doors that open, joining maps by their doorways, which wall number shows which picture (a guess for now), Google Drive sign-in.
Tests: `node tests/xeen.js` (hand-made files only). File notes: `xeen/FORMATS.md`.

## Combat (combat.js)

Fights live in their own file, `combat.js`, so the way they run can be swapped without touching the rest of the player. The page hands it what it needs; it never reaches into the page.

- **Combat style** (Settings): the Classic fight menu, or the Day of the Destroyer style (Might and Magic VI): real time where the monsters stand, archers and casters shooting from afar (the game's own monster data says who shoots and with what), a crosshair and target ring, Enter or a click to attack with whoever is ready (close up, or with a bow from afar), K to cast, heroes recovering between actions, and B to switch turn-based on and off.
- **Monsters in a fight**: line up in front of the party as Xeen drew them, or fight from where they stand.
- **When something attacks**: turn to face it, or keep your view; a red marker always shows where an unseen hit came from. T (or the ◎ button) faces the last attacker.
- **Difficulty**: Story, Adventurer, Classic, Expert. The monsters' own Xeen numbers stay the baseline in every setting; difficulty changes how soon they come for you, how hard they hit, how many join in, whether they go round the party (Expert) and how quickly the party recovers. Ranged attacks and retreating are still to come.
- The hit and damage numbers are still our own stand-ins until the game's are read.

## Screen layouts (layout.js)

Settings, Screen layout:
- **Xeen frame (Classic):** the view sits inside Xeen's own stone frame, read from your game files (`back.raw`), with its buttons (`main.icn`), the party's faces (`charNN.fac`) and health gems (`hpbars.icn`), at the 4:3 shape the game was drawn for. The minimap sits in the frame's top-right panel. The buttons work: attack, cast, rest, big map, purse, party, the movement arrows, and the purple gem opens Settings. Bash, dismiss and quests are not in yet.
- **Widescreen:** the view fills the screen, the party down the left with health and spell bars (in a row on phones), a compass and the purse top right, and buttons bottom right, in the shared bronze art (`ui/`).
- **Simple toolbar:** the toolbar along the top, as before. The default, and best on phones.
The ☰ button opens the toolbar in the other two.
