# Thunderscape player

Open `index.html` and give it your own copy of Thunderscape on its loading screen: the GOG folder's `game.gog`, or the loose `THUNDER.DAT`, `THUNDER.GLB` and `.MAP` files. Add the installed game's `SHAPE`, `SOUND` and `MUSIC` folders for the start-up screens, sound effects and music (the easiest way is to drop the whole game folder). Step 2 of the loading screen takes mods (see `rulesets/thunderscape/README.md`). Nothing is uploaded.

What was compared with the original, what was not, and every stand-in of ours: `ORIGINAL-VS-OURS.md`.

Works now: all 22 maps in 3D (sloped floors, walls, slabs, objects), walking with steps and walls, the map scripts' scenes, character speech, questions with answer buttons, flags and links between maps, blocks (lifts, steps, levers, plaques) that scripts move, door states, and the game's own light: darker and brighter squares, fade with distance, and scripted lights that blink, pulse and flicker (fire pits, lightning, glowing machines). River currents and slides carry the party, wading lowers the view, script-moved walls slide open, secret walls vanish, pit traps and weak floors give way under the party, scripts build walls, levers change picture, and doors slide open when you use them (shut doors block the way, locked ones stay shut, and doors you open shut again after a while). The Light button (or B) switches between the game's light, a smoothed version, and bright with no darkness. Press E or Space (or Use on a phone) to use the square in front of you. L opens the Trigger log.

Sound effects, looping sounds (rivers, fires, machines), spoken lines and the CD music (add the game's `MUSIC` folder; each map has its own explore and fight tracks) play.

The classic screen (the default; add `?lab=1` for the old test view): start-up films, the main menu, Create Party with the original's screens, the adventure frame with compass, portraits and buttons, story text and gold answer words in the 3D window, as in the original. The party is the game's own four with their starting gear, or the ones you make; Theros joins if you allow him. Click a portrait for the character sheet with the paper doll and four pouches (take items out, put them on, Drop, Use potions); right-click a portrait to make that character active.

Fights use the original's Combat Menu along the bottom: each character is given an order (attack options, defend options, stealth, missile, cast spell, inventory, talk, repeat last orders; F1-F9 pick by place), then the round is fought. Click a creature to make it the target. Spells use the Cast Spell panel with power, and can be cast from the Adventure Screen too. Experience raises levels; health and mana come back slowly out of a fight. The automap (M) with its journal, Options (O), four save places with pictures (the disk button; kept in this browser by the engine's shared saves, and games saved before are brought in once), shops, healing water, books, the death screens and the ending film all work. Fights, spells, levels, shops, quick characters and companions follow the program's own rules, read from MAIN.EXE's code (see `FORMATS.md`); the few numbers still our own are marked "(ours)" in the YAML rulesets in `rulesets/thunderscape`, so they can be changed or modded. The format notes are in `FORMATS.md`.

## Code

| File | What it does |
| --- | --- |
| `index.html` | The page: the screen's parts and the modules, nothing else |
| `tmain.js` | The game itself: loading, the world in 3D on the shared view, scripts, the party, fights, spells, shops, saves, music and sound |
| `thunder.js` | THUNDER.DAT, THUNDER.GLB, maps, pictures, texts and triggers |
| `../import/smk.js` | Smacker films (shared) |
| `front.js` | The start-up screens and the 320x200 screen |
| `gen.js` | Create Party |
| `hud.js` | The adventure frame |
| `combat.js` | The fight rules read from MAIN.EXE |
| `screens.js` | Automap, journal, Options and the load and save screens |

It runs on the engine's shared pieces: `ui/loadscreen.js`, `render/view3d.js`, `audio/mixer.js`, `import/iso.js`, `lib/saves.js`, `lib/text.js`, `mod/mods.js`, `ui/options.js` and `input/pad.js`.
