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

Playable from a new game in Clouds, Darkside and Swords of Xeen: walking, scripts, people, shops, guilds, training, fights, spells, resting, saving and the endings (as text). `docs/ENGINE-STATUS.md` has the table. Every scripted square of all three games (5,148 of them) has been run through the player with random answers, without an error.

**Which files.** World of Xeen is GOG's Might and Magic 4-5. The CD version is the one we follow: its starting files are in the `WORLD` folder and its own XEEN.CC and DARK.CC are inside the disc image `GAME1.GOG`. Give the player the whole game folder and it uses those; the archives lying beside the image are the floppy version's, with slightly different wording. The floppy version's files beside them still load on their own, but GOG's floppy `DARK.CUR` is somebody's half-played game. Saves made on either are found again.

**Classic** (the slider's left end) plays as the original does:
- One square or a quarter turn at a time; monsters move when the party steps. Ten minutes a step outdoors, one indoors.
- Shops, gates, chests and levers wait for the space bar or a tap on the view. Squares with flag 16 act by themselves.
- Space at a locked door or grate picks it, B (or the frame's bash button) breaks it down.
- Dark maps are black until someone casts Light. The map needs a Cartographer and shows only the squares stood on.
- A fallen party goes back to its last save.

**Not in yet:** the original's own screens for the character sheet, shops, spells and fights (ours are plain boxes); the films and the CD's speech; the Warzone's battles; tavern tips and rumours; several saves and naming them; identifying and repairing goods; which class may use what; death as something worse than unconscious.

**Files:** `index.html` the player; `xeen.js` reads the game's files; `ground.js` water, forest and mountains; `doors.js` walls, locks and bashing; `places.js` the ways into towns, towers and mines; `heroes.js` hit points, training, taverns and temples; `rules.js` the ruleset; `script-data.js` script tables; `combat.js`, `layout.js`, `sound.js`, `music.js`.

**Tests:** `node tests/xeen.js` (rules and readers) and `node tests/xeen_page.js` (the player in a real browser, needs Playwright). Both use hand-made files only.

**Where the numbers came from:** measured in the original in DOSBox, or read from the game's program, except two places whose own comments say they follow ScummVM's records: `script-data.js`, and the item power prices in `rulesets/xeen/items.yaml`. Those should be redone from the game itself to keep the "our own work" rule above.

## Combat (combat.js)

Fights live in their own file, `combat.js`, so the way they run can be swapped without touching the rest of the player. The page hands it what it needs; it never reaches into the page.

- **Combat style** (Settings): the Classic fight menu, or the Day of the Destroyer style (Might and Magic VI): real time where the monsters stand, archers and casters shooting from afar (the game's own monster data says who shoots and with what), a crosshair and target ring, Enter or a click to attack with whoever is ready (close up, or with a bow from afar), K to cast, heroes recovering between actions, and B to switch turn-based on and off.
- **Monsters in a fight**: line up in front of the party as Xeen drew them, or fight from where they stand.
- **When something attacks**: turn to face it, or keep your view; a red marker always shows where an unseen hit came from. T (or the ◎ button) faces the last attacker.
- **Difficulty**: Story, Adventurer, Classic, Expert. The monsters' own Xeen numbers stay the baseline in every setting; difficulty changes how soon they come for you, how hard they hit, how many join in, whether they go round the party (Expert) and how quickly the party recovers. Ranged attacks and retreating are still to come.
- Hits, damage, saving throws and resistances follow the game's rules (`rulesets/xeen`). Swords of Xeen uses the same ones with its own additions (`rulesets/xeen-swords`). Without a ruleset, simple stand-ins of our own are used.

## Screen layouts (layout.js)

Settings, Screen layout:
- **Xeen frame (Classic):** the view sits inside Xeen's own stone frame, read from your game files (`back.raw`), with its buttons (`main.icn`), the party's faces (`charNN.fac`) and health gems (`hpbars.icn`), at the 4:3 shape the game was drawn for. The top-right panel shows the game's name; click it for the map. The buttons work: attack, cast, rest, big map, purse, party, the movement arrows, and the purple gem opens Settings. Dismissing a hero is done at a tavern.
- **Widescreen:** the view fills the screen, the party down the left with health and spell bars (in a row on phones), a compass and the purse top right, and buttons bottom right, in the shared bronze art (`ui/`).
- **Simple toolbar:** the toolbar along the top, with buttons for casting and quests. The default, and best on phones.
The ☰ button opens the toolbar in the other two.
