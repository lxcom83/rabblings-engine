# World of Xeen player

Plays Might and Magic IV: Clouds of Xeen and V: Darkside of Xeen (together, World of Xeen) from the player's own game files. It should play like the real game, with free movement and better graphics on top.

## Rules

- The player brings their own files (for example the GOG Might and Magic 1-6 pack). Nothing from the game goes in git or on any website.
- Our own code only, worked out from the player's files and the real game, not from other projects' source code. `FORMATS.md` (licence statement) says where that still has to be checked.
- The grid stays underneath. Every square you walk across counts as one step for time, food and events. Fights snap to Xeen's turn-based combat by default; the Rabblings menu (the badge, or F10) also offers turn by turn in the world (like Might and Magic VI) and real time. Spells that move you a number of squares (Jump, Teleport) still do.
- Classic mode moves one square at a time, exactly like the original. It is also how we check our rules match.

## Stages

1. **Read and walk.** Read the game files and walk the whole world in 3D, with no rules yet. Outdoor squares become smoothed terrain (mountains become hills, forest squares become scattered trees, water gets shorelines). Wall and ground textures are cut from the game's own front-on wall pictures, on the player's device.
2. **Map events.** Signs, doors, chests, teleports, shops, temples, training and quest flags.
3. **Party and rules.** Character creation, stats, items, all spells and faithful combat.
4. **Polish.** Music, saving, Classic mode, upscaled art and lighting.

## Status

Playable from a new game in Clouds, Darkside and Swords of Xeen: walking, scripts, people, shops, guilds, training, fights, spells, resting, saving and the endings. `docs/ENGINE-STATUS.md` has the table. Every scripted square of all three games (6,648 of them) has been run through the player with random answers, without an error, and the endings were played from just before them.

**Which files.** World of Xeen is GOG's Might and Magic 4-5. The CD version is the one we follow: its own XEEN.CC and DARK.CC are inside the disc image `GAME1.GOG`. Give the player the whole game folder, a zip of it, or the image alone, and it uses those; the archives lying beside the image are the floppy version's, with slightly different wording, and load on their own too. A new game's maps are inside the archives; the `.CUR` files are not needed. Saves made on either are found again.

**The original's saved games** (`wox.js`). Those found with the game (`XEENnn.WOX` with `DARKnn.WOX`, `SWRDnn.SAV`) stand in the Load menu in their own rows. Others are brought in under Saves in the Rabblings menu (Original), and any game of ours is written out there as the original's own files (For original), after saying what they cannot hold.

**Classic** (the slider's left end) plays as the original does:
- One square or a quarter turn at a time; monsters move when the party steps. Ten minutes a step outdoors, one indoors.
- Shops, gates, chests and levers wait for the space bar or a tap on the view. Squares with flag 16 act by themselves.
- Space at a locked door or grate picks it, B (or the frame's bash button) breaks it down.
- Dark maps are black until someone casts Light. The map shows only the squares a Cartographer has stood on.
- A fallen party goes back to the title, as in the original. Load there lists the ten places and, in empty ones, the automatic game and any put aside (ours).
- The browser keeps the game by itself. Another game never takes that place before the one in it has been put aside; the Rabblings menu, under Saves, plays those again or puts them in files.

- Every screen is the original's own, drawn while you play from your files: the town's rooms, hero sheets, belongings, spells, quests and notes, the map, the control panel, fights, signs, messages and people. The same keys work, and every button can be tapped.
- Fights run on the original's rules and screen: up to three monsters in the party's square, everyone in order of speed. Treasure is shared out once no monster is in view.
- The other layouts keep their own boxes, with the same rules behind them.

**Speech.** World of Xeen's CD version has people speak. Add GOG's `MUSIC` folder (choosing the whole game folder does) and they do: the maps' scripts say which track and from when to when. An image of the disc with its sound in it does as well: a `.bin` with its `.cue` (choose both, or a zip of both), or a `.nrg`. An `.iso`, and GOG's `.GOG` files, hold no sound.

- The window on the world is painted from the game's own flat pictures as the original paints it (`view-classic.js`), and matches it dot for dot wherever we compared the two.
- It starts as the original does: the company signs, the opening film, the title picture and its menus, ten places to save, Adventurer or Warrior. Films play at towers, mines, dungeons, the sphinx and the town gates; the endings end with the score. A key, a click or a tap skips a film, but not an ending, as in the original. The CD's `INTRO.CC` holds most of them.
- (ours) World of Xeen always begins in Vertigo, as the CD does. Outside Classic a new game may begin in Castleview on the Darkside instead.
- Swords of Xeen has its own title, credits, winning and losing pictures, and its four special shops.
- Sound: the game's recorded sounds, its songs and the AdLib effects (steps, doors, blows, spells), the last two played as its Sound Blaster Pro driver plays them, read from the driver in your files. Arrows and spells are seen to fly. Where the original says nothing, Classic says nothing.

**Not in yet, or not the original's:** `tests/` and our comparison say what was checked. `ORIGINAL-VS-OURS.md` lists what was compared with the original, what was not, and every stand-in of ours. A program pressing a player's keys has played both games in ours from New Game to their endings; the original was not played through, and no person has done so in ours.

**Loading, mods and saves.** The game's own page asks for the files (step 1) and mods (step 2, a `MODS` folder or zip; see `rulesets/xeen/README.md`). The Rabblings menu, under Saves, puts any save in a `.rabsave` file and brings one back.

**Files:** `index.html` the page; `main.js` the player, which ties the rest together on the engine's shared loading screen, saves, mods, 3D view, mixer and AdLib chip; `settings.js` how it plays, on the shared panel; `wayin.js` the Rabblings button in the game's own menus; `ways.js` a button (Go on, Back, OK) for every painted window the original leaves by a key alone; `phone.js` and `wide.js` the play screens of phones and of computers and tablets, on the shared parts of `ui/bronze.js`; `view-classic.js` Classic's window on the world; `view3d.js` and `build3d.js` the 3D world of the other layouts; `effects.js` which AdLib effect goes with what; `rest.js`; the films: `film.js` (the player), `films-world.js`, `films-endings.js`, `films-places.js`, `opening.js`, `screens-start.js`; `xeen.js` reads the game's files; `ground.js` water, forest and mountains; `doors.js` walls, locks and bashing; `places.js` the ways into towns, towers and mines; `heroes.js` hit points, training, taverns and temples; `health.js` conditions, wounds and what the hours do; `goods.js` who may use what, making things, smiths; `spells.js` what spells do to heroes; `rules.js` the ruleset; `script-data.js` script tables; `warzone.js`; `saves.js` named saves; `old-saves.js` saves from older versions put right; `speech.js` the CD's spoken lines; `combat.js`, `layout.js`, `sound.js`, `music.js`.
Fights by the original's rules: `fight-rules.js` (dice and decisions only), `fight-world.js` (monsters, bows and treasure on the map), `screens-fight.js` (the picture and the buttons).
Classic's screens: `program.js` (words and window edges from the player's XEEN.DAT), `screen.js` (the 320 by 200 picture: windows, lettering, buttons, keys), `frame.js`, `screens-town.js`, `screens-hero.js`, `screens-magic.js`, `screens-map.js`, `screens-talk.js`, `screens-inn.js` (the tavern's book and making heroes), and `classic.js` between them and the page.

**Tests:** `node tests/xeen.js` (rules and readers), `node tests/xeen_page.js` and `node tests/xeen_classic_page.js` (the player and Classic's painted screens in a real browser, need Playwright), `node tests/xeen_damage.js` (damaged files by the thousand). All use hand-made files; the last can also be given a folder of your own.

**Where the numbers came from:** measured in the original in DOSBox, or read out of the player's own CD program (`WORLD/XEEN.DAT`) with our own disassembler; each file says at its top which place its rules came from, and `FORMATS.md` records the exact release and has the licence statement. What is marked (ours) is a stand-in of ours; (game) means read from the original. The licence statement also says where another project's records were followed before 23 December 2026 and what has not been checked since.

## Combat (combat.js)

Fights live in their own file, `combat.js`, so the way they run can be swapped without touching the rest of the player. The page hands it what it needs; it never reaches into the page.

- **Combat style** (Rabblings menu, How it plays): Classic, which in Xeen's own frame is the original's fight screen (above) and in the other layouts a menu, or the Alt-combat system (the way Might and Magic VI fights): real time where the monsters stand, archers and casters shooting from afar (the game's own monster data says who shoots and with what), a crosshair and target ring, Enter or a click to attack with whoever is ready (close up, or with a bow from afar), K to cast, heroes recovering between actions, and B to switch turn-based on and off.
- **Monsters in a fight**: line up in front of the party as Xeen drew them, or fight from where they stand.
- **When something attacks**: turn to face it, or keep your view; a red marker always shows where an unseen hit came from. T (or the round button with four points) faces the last attacker.
- **Difficulty**: Story, Adventurer, Classic, Expert. The monsters' own Xeen numbers stay the baseline in every setting; difficulty changes how soon they come for you, how hard they hit, how many join in, whether they go round the party (Expert) and how quickly the party recovers. Ranged attacks and retreating are still to come.
- Hits, damage, saving throws and resistances follow the game's rules (`rulesets/xeen`). Swords of Xeen uses the same ones with its own additions (`rulesets/xeen-swords`). Without a ruleset, simple stand-ins of our own are used (marked (ours) in the code).

## Screen layouts (layout.js)

Rabblings menu, How it plays, Screen layout:
- **Xeen frame (Classic):** the view sits inside Xeen's own stone frame, read from your game files (`back.raw`), with its buttons (`main.icn`), the party's faces (`charNN.fac`) and health gems (`hpbars.icn`), at the 4:3 shape the game was drawn for. The top-right panel shows the game's name; click it for the map. The buttons work: attack, cast, rest, big map, purse, party, the movement arrows, and the purple gem opens Settings. 
- **Panels:** the Rabblings screen, in the shared bronze art (`ui/bronze.js`): `wide.js` on computers and tablets, `phone.js` on phones and in any window as small as one. *Panels* in the Rabblings menu sets them round the view (Framed) or over it (Floating); a small window, or one not clearly wider than high, always floats. New players start here.  In a fight the phone has Spell, Item, Turns, Block, Flee, and Face (by turns Wait); a tap on a face lets that hero act next, or opens his page.
A phone, and a tablet held upright, cut Xeen's frame in pieces and set them for the hand (`phone.js`); on a tablet every dot stays a whole or half pixel. The toolbar of older versions is gone: whoever had it has the panels, floating, and its Game files button is under Saves in the Rabblings menu. While the menu is open the game's own clock (`clock.js`) stands still, and with it monsters, fights, films, windows that wait and all sound; Resume carries on from the same moment. The names of maps, the map list, coordinates and flying are tools for making the page: add `?dev` to the address to see them.
