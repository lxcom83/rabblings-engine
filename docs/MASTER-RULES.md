# Rabblings Engine — Master Rules

> **This is a copy of version 1.19.** The master copy is kept by the engine owner. If this copy and the master ever disagree, the master wins. Copies are replaced whole when the version changes; never edit one.

**Status:** the master set of rules for the Rabblings Engine. Version 1.19, 3 January 2027.
**Master copy:** the file in the engine owner's Google Drive (Rabblings Master Files / Games and engine). Any other copy, including one on the website or in a project, is a copy and says which version it is. Only the engine owner approves a change, and every change raises the version.
**Supersedes:** every earlier integration or "adding a game" document. Where another document disagrees with this one, this one wins.
**Audience:** anyone adding to the engine or changing it, including an AI working on its own. This document is self-contained; you should not need another one to follow it.

---

## The rules in plain words

This page is a summary for people. Everything after it is the rules in full, and where the two differ, the full rules win.

### If you play

- **Bring your own copy.** You play from a game you own. We never give out, host or bundle anyone's game (apart from a small cover picture on each game's card). Where a game is still sold, we point you to the rightful seller.
- **Your files stay yours.** They are read on your device and never uploaded or stored. We can remember where your folder is, but not what's in it.
- **Settings are always one press away.** Every game shows the small Rabblings badge. Press it and the game pauses while you remap keys or change how it plays, the sound, saves and mods. Then carry on where you left off.
- **Every game has testing tools.** The same menu has a Testing tab with a debug window, God mode and a way to jump to any level. They are off until you turn them on.
- **The game's own manual is in the menu, and you can search it.** If your copy came with a manual or help file, the same menu opens it while the game waits. If it did not, you can add your own.
- **Flight games let you choose how hard they are.** Every flight game has the same Realism panel: a Low to High slider, and each setting on its own (damage, rounds, fuel, blackouts, collisions, the sun's glare, gun jams, the flight model, torque, instruments, the enemy's skill). It is your difficulty, and it is kept apart from Classic and Rabblings.
- **Classic means classic.** The original's screens and rules are always there. Every modern improvement is optional: you choose Original or Rabblings before you start, and can change it at any time in the game.
- **Your saves are yours.** They are kept on your device, can be exported as a file, and only leave your device if you ask.
- **Nothing fails silently.** If something goes wrong, you're told in plain words.
- **You never have to sign in to play.** Only playing online with others needs a free account.

### If you make mods

- **Mods are data, never code.** YAML rules, levels, art and audio. The engine never runs anything from a mod.
- **Change only what you need.** A mod lays over the game's published rules, entry by entry. The last mod loaded wins, and you set the order with a number on the folder name, like `my-mod~2`.
- **Say how it should be played.** A mod can set the game's options, say what it needs (keyboard, touch, screen size) and what it was tested on. The player keeps the final say.
- **Full colour, at 2, 3 or 4 times the original size, or more.** New art isn't held to the old colour limits.
- **Our 3D models are yours to edit.** Every model has a name; a mod's `.glb` of the same name replaces ours, a new one joins through the game's YAML (`model:`). The conventions are in `docs/MODEL-FORMAT.md`.
- **Never ship the original's files.** Reworked material is your own responsibility, and the rights stay with the original creator.
- **We don't list or link mods.** Share yours wherever you like.

### If you build on the engine

- **Playable first.** A game must play the same as the original, checked side by side, before anything modern is added.
- **Write your own code.** Learn the game from your own copy and the original running, not from someone else's rewrite. Say what you read.
- **Mark every guess.** Where the original's behaviour isn't known yet, say so in writing.
- **Share, don't copy.** Use the engine's shared parts. Build something separate only when they truly can't do the job.
- **Best of every game, in one simulator.** Each game we bring in adds what it does well to the shared engine (take-off and landing, formations, weather, night, grading and so on), and the rest is left out. A game played in our engine still works like its original wherever it can, unless the engine owner decides to avoid something and the reason is written down.
- **Test everything,** including with broken files.
- **Every picture, model and sound we make gets a copy in the modder art library,** free for other modders who credit Rabblings. Nothing that came out of an original game goes in.
- **Multiplayer costs nothing.** It uses only free services that can't start a bill, and no game depends on it.
- **Nothing goes live until it has been independently reviewed and the engine owner says so.**

### The four stages every game goes through

1. **Read the files.**
2. **Playable, the same as the original.** This is the gate.
3. **Improvements,** each one optional. Mods and save files arrive here.
4. **Controllers, touch and phones.**

---

## Mission

**We preserve old games and bring them to the next generation.**

We do this with respect for the people who made them. Every player plays from a copy they own, bought where the game is still sold, so the rightful owner is paid. The engine adds to a game; it never replaces the purchase. We are not here to undermine anyone's work. We are here to keep it alive.

## Vision

- **Old games stay alive when people can keep playing them and keep changing them.** A game nobody can run has already expired. A game nobody can modify has an expiry date.
- **One engine, many games.** Each game is first made to play exactly as it did. Then every game gains the same optional improvements together, built once and shared.
- **Open to modders.** Each game's rules are published as plain YAML files that anyone can read and override, in the way OpenXcom does it. Levels become editable too, once the engine has a unified level format and an editor.
- **Faithful by default.** The player chooses how modern the game feels. "Classic" always behaves as the original did.

## Scope

**This document covers:**

- bringing an existing older game into the engine, played from the player's own copy (Path B)
- building a brand-new game on the engine (Path A)
- the shared code every game uses
- modding, saves, multiplayer, the loading screen and the engine page
- the fixed limits and file contracts that reviews check against
- how work is reviewed and when it goes live

**This document does not cover:**

- the Rabblings world, its stories or its lore
- art direction for the engine's own artwork
- the website beyond the engine pages
- any individual game's status. Those live in each game's own import document.

**What the engine ships:** our own code, our own art, and the YAML rulesets.
**What the engine never ships:** any art, audio, text, level or file from another company's game. The player always supplies those from a copy they own. Nothing from another company's game is shipped except the one cover image allowed on a game's card (see "Game assets").

---

## The rules on one screen

Every item is explained further down. If you are adding to the engine or changing it and read only one section, read this one. "The rules in plain words", at the top, is the version for everyone else.

1. **The owner gets paid.** Every player brings a copy they own. Nothing from an original game is ever shipped, hosted or bundled by us, except the one cover image allowed on a game's card.
2. **Playable first.** A game plays the same as the original, tested side by side, before any improvement is added.
3. **Licence before code.** Record what you read to learn the game. Learn from the player's own copy and the original running, not from someone else's rewrite of it.
4. **Use the shared resources wherever possible.** Build something separate only when the shared version cannot do the job, and then extend the shared version if you can.
5. **Decode byte-exact, with tests,** and compare against the original from day one, by eye as well as by numbers: the graphics are compared too, before the engine owner is asked to look.
6. **Every guess is marked.** Where the original's behaviour is not yet known, our stand-in is labelled "(ours)" and listed in the game's original-vs-ours document.
7. **One card per series, kept short.** The engine page names a game, says in a line how far it has come, and opens it. Everything else is on the game's own loading screen, the same one for every game: what to bring and where to buy it, then three steps: load your game, load mods, and choose Original or Rabblings.
8. **Features live at the narrowest layer that serves them** (engine, series or title) and are promoted, never copied. **Best of every game:** what works in one game is built once into the shared simulator for all of them; what doesn't is left out. Each game still behaves like its original wherever the shared feature can do so, unless the engine owner chose to avoid it, with the reason in that game's original-vs-ours document.
9. **Improvements are optional,** on the Classic / Rabblings slider. The Rabblings badge opens the settings menu in every game, so there is always an easy way to change them. The same menu has a Testing tab in every game: a debug window, God mode and a level selector, off by default.
10. **Moddable.** A data-only YAML ruleset for every game, overridden by mods the player loads. Mods are data too: never code. A mod can say which settings it is meant to be played with, and which devices it was built for; the player keeps the final say.
11. **Saves** are kept locally, can be exported and imported as a file, and carry a version.
12. **Fail in words.** Every error reaches the player as a plain sentence, never a blank screen.
13. **Multiplayer costs nothing.** It is built only from free services that cannot start a bill, players send moves and never game files, and no game depends on it.
14. **Reviewed before it is added. Live only when the engine owner says so.**
15. **Every asset we make is kept in the modder art library too:** pictures, 3D models and sounds, used or not (see "The modder art library").
16. **The original's manual and help are in the menu, searchable,** read from the player's own copy and never shipped by us (see "The original's manual in the menu").

---

## The four stages

Every imported game moves through the same four stages, in this order. A game can be live and honestly described well before Stage 4, but it is only called finished after it.

| Stage | Name | What it means |
| --- | --- | --- |
| **1** | Read the files | Decoders for the game's formats, with tests |
| **2** | Playable in our engine, the same as the original, tested | The gate. Checked side by side against the original running. The YAML ruleset is due here |
| **3** | User-friendly improvements and Rabblings slider options | Modern features, each optional. Mod loading and save export arrive here. Runs smoothly on phone-class hardware |
| **4** | UI, controllers and other devices | The shared interface skin, controller support, full touch support, and a layout for wide and tall screens. Playable on a phone |

**Improvements are built once, for every game together.** Do not write a modern feature inside one title's code. It belongs in the shared layer, or in the series layer when it only makes sense for one series (see "Where a feature lives").

**Classic always keeps the original.** Whatever Stages 3 and 4 add, the Classic setting still shows the original's own screens and plays by the original's own rules. Those screens are drawn at run time from the player's own copy. Classic never means original art bundled with the engine. The one addition is the small Rabblings badge, which keeps out of the way.

**Until a game passes Stage 2, the engine's own pages must not call it supported, playable or emulated.** Say what works and what does not, in the player's terms.

---

## Game assets: always the player's own copy

**The engine ships no art, audio, maps, text or level data from any other company's game. The player supplies their own files by folder pick, file pick or drag-and-drop.**

This rule does not bend for any of the following. Each is a trap that has caught projects before.

- **Freeware, shareware or a free download.** Free to obtain is not licensed to redistribute. Being able to download something says nothing about your right to ship it.
- **Open-sourced code.** A company releasing its source does not necessarily release the art, music and level data with it. Check what the licence covers, asset by asset, before assuming.
- **Convenience.** No auto-download, no bundled starter assets, no mirroring, no fetching from an archive, no "we'll include the demo so people can try it".

**The player's files are never stored.** Read them in the page. Never upload them, never cache them, never write them to disk or browser storage. Two things are not storage in this sense: remembering *where* a folder is (a permission handle, not the bytes), and a level or art export the player asks for, which is written to their own machine (see "Levels" and "Art and audio").

**One exception: cover art on the engine page.** A game's card may show one small image of its original cover, only to identify the game, beside the link to where it can be bought. Nothing else from an original game is ever shown or shipped. The image is removed at once if the rightful owner asks. This is the engine owner's decision and an accepted risk; it is not a licence to add screenshots or in-game art.

**If in doubt, require the upload.** It costs the player one folder pick.

---

## Licence: where the knowledge comes from

Everything contributed ships under **PolyForm Noncommercial 1.0.0**.

**Allowed:** learning a game's formats and rules from the player's own copy. That includes its data files, its program, and the original running. We read, we understand, and then we write our own code. This is our position under the law as it stands; if the law changes, this rule is revisited.

**Not allowed:**

- copying the original program's code
- pasting in decompiler output or anyone else's source
- tracing, sampling or lifting anything

**Other people's rewrites and decompiles.** Going forward, we do not learn a game from someone else's rewrite or decompile under an incompatible licence. A copyleft licence forbids adding restrictions, so nothing derived from such a project can ship under PolyForm Noncommercial. We learn the game from the player's own copy and the original running. If there is truly no other way to get a fact, ask the engine owner first and record it in the licence statement.

**Older work is checked when it is next opened.** Where existing code says it followed such a project, its position is "unchecked", not "fine". When that game is brought up to this standard, the code is compared, and anything shaped like the other project is rebuilt from the game itself.

**Why this matters.** A loader was once submitted that had been "made by reading" a copyleft decompile. Its scripts matched that project's code step for step and dozens of its addresses matched that project's list. The whole derived portion had to be rebuilt from scratch from the game's own program. Code written from someone else's source copies its shape: the same names, the same order of steps. Code written from the game itself has none of that to copy.

**Disclose up front.** Each game's import document records what was read, what was used and what was written by us, with a short record of the tools used and how each format and rule was worked out, so a review does not rely on anyone's memory. A declared dependency can be worked around; a discovered one means a rewrite. Where a third-party project is credited, that credit is deliberate and its licence was checked first.

---

## Shared resources

**Use the shared resources wherever possible. Build something separate only when the shared version cannot do the job, and then extend the shared version if you can. A game keeps its own code only for what is truly unique to it, such as how its world is stored.**

A thin per-game adapter is fine. A second copy of something the engine already provides is not.

### What exists today

| Module | Covers |
| --- | --- |
| `audio/opl.js` | OPL2 / AdLib synthesis |
| `audio/adlib.js` | AdLib instrument and music playback |
| `audio/miles.js` | Miles Sound System |
| `audio/mixer.js` | Mixing and playback |
| `audio/voc.js` | VOC sample decoding |
| `input/pad.js` | Controllers, key and button remapping |
| `mod/yaml.js` | YAML reading |
| `mod/mods.js` | The mod loader: the `MODS` layout, laying mods over a ruleset by `id`, load order and the load report |
| `mod/modfolder.js` | The older single `MOD` folder layout, kept only until the games still using it move across. Never build on it |
| `import/iso.js` | CD images and loose CD files |
| `import/zip.js` | Zip reading |
| `import/doom/wad.js`, `wadmesh.js` | WAD reading and mesh building |
| `ui/options.js` | Options screen, including the Classic / Rabblings slider |
| `ui/battlehud.js` | Combat HUD |
| `ui/skin.js` | The shared interface skin and icon set, including the Rabblings badge |
| `ui/menu.js` | The Rabblings badge and the one menu it opens: pause, the slider and its options, controls, a game's own settings, saves and mods, with nothing changed until Apply. How to add it to a game is in `ui/README.md` |
| `ui/loadscreen.js` | The loading screen every game opens to: about this game, load your game, load mods, choose how to play |
| `ui/roster.js` | Party and character lists |
| `render/upscale.js` | Sprite and texture upscaling |
| `render/weather.js` | Weather effects |
| `fx/fx.js`, `projectiles.js` | Fight effects: projectiles, hit bursts, damage numbers, target ring |
| `lib/three/` | The engine's own copy of the 3D library, served from the engine's address |
| `render/view3d.js` | The shared 3D machinery: the camera, the redraw loop, fitting the picture to the screen, flat pictures that face the player, colour tables, distance fade |
| `lib/saves.js` | Shared saves: the local store, export and import, versions and migrations |
| `lib/text.js` | The shared text decoder for old code pages |
| `lib/gamefolders.js` | Remembered folders: one-click return to a game folder and its usual mods |
| `lib/fli.js` | FLI and FLC films (Autodesk Animator): Quarantine's and Red Baron 3D's |
| `lib/avi.js` | AVI films: Cinepak pictures, PCM and Microsoft ADPCM sound (Indeo is read by name only) |
| `world/country.js`, `world/country.yaml` | The countryside laid over a Rabblings level, the same every time for a level, seed, era and date: real-size fields and their hedges, gates, farm tracks and lanes, farms, hamlets, stations, every crossing of water or a railway by its kind, the water's stretches by kind, and in WW1 the front's trenches, wire and torn ground. Plain numbers for every game that goes over open land (the land games will drive and march over it); the rules, seasons and quality settings in YAML |
| `flight/country.js` | That countryside drawn for the flight games (through `flight/world.js`'s `country` option): the fields, crops and hedges in the ground's shader, the seasons, the trenches, streams and canal cut into the ground near the camera, wire, typed bridges and fords; and `forGround` for an imported game's own ground |
| `world/routes.js` | The ways across a level's countryside as one network (roads, lanes, railway, canal, with each crossing taking only what it was built for) and the traffic on it: lorries, staff cars, carts, columns of men, trains, barges, stepped finely near the camera and roughly far off; in WW1 the guns behind the lines and their shells into no man's land |
| `flight/traffic.js` | That traffic drawn (our own models in `flight/models/traffic/`, made by `tools/rabblings_traffic.py`): instanced near and far copies, marching legs in the shader, engine smoke, gun flashes and shell bursts |
| `flight/realism.js` | Realism in the flight games: the settings, the Low to High slider, the score factor, the Realism panel, the view's blackouts, glare and readout; `flight/fight.js` and `flight/plane.js` put it into effect (see "Realism in the flight games") |
| `tools/compare/` | Picture comparison (Python, run by hand, never part of a game): `pairs.py` lines up our shots with the original's at the points in `<game>/compare.yaml`, makes the difference pictures and per-region measurements, lists only the pairs to look at and fails when one that used to match no longer does; `sheet.py` pages contact sheets of decoded pictures; `film.py` turns a screenshot sequence into a strip and finds jumps and flashes. Output stays outside the repository. How to use it: `tools/compare/README.md` |

This table is checked against the engine repository whenever the version is raised, and a branch that adds a shared module adds its row when it is merged. Where the two disagree, the repository is right: look there before asking, and never write a second copy of something it already holds.

### What is planned

These are part of the standard, and they are built before the games that depend on them. Until each one lands, ask the engine owner how to proceed rather than writing a private version.

| Planned piece | Covers |
| --- | --- |
| Shared option names | One published list of names for the options every game shares, so a mod's `settings:` block means the same in every game. Until it lands, each game's options keep their own names |
| Events for every game | The shared event language, today used by Path A games, offered to mods of imported games |
| Schemas and "Check a mod" | A JSON Schema for each ruleset, and the checking step on the engine page |
| Strings files | `strings/<language>.yaml` for mods and translations |
| Full-colour sprite sets | Declared scales, tint and glow masks, and the replacements for palette effects |
| Save pictures and the header fields new in 1.8 | The settings in effect, and the optional small picture in exported saves, and separate version numbers for the wrapper and the game's data (today `version` is the data's) |
| Original-save converters | Per game, where the format is known |
| Multiplayer | Hot seat first, then turn-based online, then live play |
| The badge and menu in every game | The menu itself exists (`ui/menu.js`). Each game adds it as its next piece of work, moves its own settings screen into it, and then removes the old one. Until a game has done so, it keeps the way into its settings that it has now. Still to come in the menu: the key caps in the controls list, and the controller's menu button |
| Picture comparison tools — **done** | Built: `tools/compare/` (see "What exists today"). Use it; do not write new pair, diff or contact-sheet scripts. What a session builds to drive the original to a spot is still saved with the game beside its list of comparison points |
| Mod loader brought up to the current rules | Size goals that warn instead of leaving files out, the safety limits, required metadata keys, settings, devices and dependencies. Until this lands, the loader still leaves out files over the size goals |
| Level and art export, the level editor | As set out under "Levels" and "Art and audio" |

**Changed in version 1.8, for branches already under way:** mods gain settings, devices, dependencies, permanent ids, YAML events, strings files and full-colour upscaled sprites; saves move to the `.rabsave` format with original-save converters; multiplayer and the fixed limits are new sections; the network rule now names outside fonts, script hosts and analytics. A branch started under 1.7 needs no rework for anything it has not yet built, and is brought up to 1.8 when it is next reviewed.

**Changed in version 1.19:** a game's original manual and help files open inside the shared Rabblings menu, on a Manual tab that can be searched (see "The original's manual in the menu"). The engine owner's decision of 3 January 2027.

**Changed in version 1.18:** our own new art inspired by another game may go in the modder art library as fan art, labelled with the game's name (see "The modder art library"). The engine owner's decision of 3 January 2027.

**Changed in version 1.17:** a copy of every picture, 3D model and sound made for us goes into the modder art library, where other modders may use it if they credit Rabblings (see "The modder art library"). The engine owner's decision of 2 January 2027.

**Changed in version 1.16:** every game gets testing tools, on a Testing tab of the shared Rabblings menu: a debug window, God mode and a level selector, as Thunderscape has (see "Testing tools in every game"). New games have them from Stage 2; a game already here gets them in its next update. The engine owner's decision of 2 January 2027.

**Changed in version 1.15:** work that is not live yet is backed up off the machine at least every 4 hours of work, when a piece of work is finished or merged, before a long job and at a session's end (see "Working on the engine").

**Changed in version 1.14:** the two copies of 1.12 and 1.13 written in parallel are joined into one. From the second copy: the picture comparison tool becomes the next shared piece to be built, and until then each game keeps its comparison setup for reuse; comparison pictures are taken with the badge hidden, by one shared switch (`RabMenu.hideBadge`); a game is not finished while anything is flagged, with a "cannot be matched" list that only the engine owner adds to; Path A names the map editor; the list of pages still fetching from outside hosts is cut to the two that remain. New in 1.14: the progress page, with each game's own `progress.yaml`, updated with every release; every game loads the original's own saves (required in Stage 3 wherever the original has saves) and writes them back where the format allows, alongside the common `.rabsave` format, which stays JSON; and every game gets full touch support and a layout for wide and tall screens in Stage 4, while the original's own interface stays available wherever possible, with its restrictions and on the devices it suits. The engine owner's decisions of 29 December 2026.

**Changed in version 1.13:** every game's own menu gets one more button, Rabblings, with the letter badge, in that menu's own style and in Classic and Rabblings alike, which opens the one shared Rabblings menu; no game keeps a panel or bar of its own for our settings (see "The Rabblings badge and menu", "The way in from the game's own menu"). The engine owner's decision of 29 December 2026.

**Changed in version 1.12:** every flight game offers the same realism settings, with a Low to High slider, kept apart from the Classic / Rabblings slider (see "Realism in the flight games"). The engine owner's decision of 27 December 2026.

**Changed in version 1.11:** option words are kept short, with explanations in a popup; the menu is drawn with the bronze kit pieces; the note under the loading screen's toggle is reworded.

**Changed in version 1.10:** the shared menu now exists as `ui/menu.js`, and every game is to add it; the engine page's cards are cut to a name, one status line and a button; what to bring and where to buy move to the top of the game's loading screen; the loading screen gains a third step, an Original / Rabblings toggle with a note that it can be changed in the game from the badge; every game uses the one shared loading screen; and the screen tells the player about the badge. A game still loading files its own way is moved across as its next piece of work.

**Changed in version 1.9:** comparing against the original now covers the graphics, with a visual check that must be done before the engine owner is asked to look (see "Compare the graphics"); and every game opens its settings through the Rabblings badge (see "The Rabblings badge and menu"). The visual check applies to every game at once, live ones included: see "Working on the engine".

### 3D code

- **The general 3D machinery is shared.** Each game supplies only its own world-builder: the part that turns that game's level data into walls, floors and objects.
- **Differences that are really settings stay settings.** Eye height, width of view and stretched old-monitor pixels are options a game sets on the shared machinery, not separate code.
- **No 3D code in a web page.** It lives in a `.js` module, never inline in `index.html`.
- **If a game truly cannot fit the shared machinery, ask before building around it.**

### Rules for all code

1. **Game-specific code stays in the game's folder.** The shared layer never learns a game's name. No `if (game === '…')` in `render/`, `audio/` or `ui/`.
2. **Settings go through `ui/options.js`,** one namespaced key per game. Do not invent a new storage key.
3. **Keys are read through `input/pad.js` from the start,** so Stage 4 adds controllers and touch without rewriting a game's controls.
4. **Tests are not optional.** Add the game's test file to `tests/`. The whole suite must still pass. A test is one file run as `node tests/<game>.js`, with no network, needing nothing beyond what the repository's README lists under "Tests". It builds its own hand-made data, never reads a real game file, prints what it checked and exits with an error if anything failed. Anything that needs a real browser is a separate, named test and says how to run it.
5. **No breaking change to a shared module without a migration note.** Say what changed, which games use it, and how each one moves across.
6. **If these rules do not cover your case, ask before inventing.** A new shared module is a decision for the engine owner, not for the game being added.

---

## Path B — bringing an older game into the engine

### Before any code: the licence check

Record the finding in the game's import document before building anything. See "Licence" above.

### Stage 1 — Read the files

Write decoders for the game's formats, with tests over hand-made data.

- **Verify byte-exact.** Check the output size **and** the input consumed. Never accept "it renders". A decoder once used a repeat count one too high: it filled the buffer correctly and sheared every image, and only the consumed-length check caught it.
- **What byte-exact means.** For a compressed or packed format, the decoded output matches a known-good decode byte for byte, and the decoder consumed exactly the bytes the format says it should. For a container, every entry is found, at the right offset and length. For a converter that writes a format back, such as an original save, the file written matches the original byte for byte.
- **Say which release you built against.** Different releases of the same game differ in file names, layout, version and sometimes content. Record the release and version in the game's import document and in its `FORMATS.md`.
- **Make the loader forgiving.** Recognise files by what they are, not only by name. Treat file names as case-insensitive.
- **Unknown versions.** If the player's copy is a version you have not tested, say so and carry on if you can. If you cannot read it, say which version it is and which ones work.
- **Decode text deliberately.** Old games store text in old code pages, not in anything a browser assumes. Decode every string through the right code page, using the shared decoder.

**Done when** maps, art, sound and text all load, text reads correctly in every language the release ships, the contact sheet of every decoded picture has been looked at, and the tests pass.

### Stage 2 — Playable in our engine, the same as the original, tested

The game runs start to finish and matches the original side by side: start-up order, first view, numbers, timing. Mouse and keyboard work as the original's did. Basic saving works. The game's YAML ruleset exists, because the game cannot run without it.

**Done when** a player who owns the game can play it through and recognise it, the graphics have been compared at every comparison point, and the original-vs-ours document lists what was compared and what was not. **This is the gate.**

### Compare against the original, constantly

**Run the original beside what you have built and compare them. Start in Stage 1; do not save it for the end.** The original is the specification, and it is sitting right there.

**Keep a `<game>-original-vs-ours.md` document** from day one. Every known difference goes in it, so nothing is carried only in someone's head.

**Say how much was compared.** The same document lists which screens, maps and rules were checked against the original and which were not. "Only the opening was compared" is an honest entry. Silence is not.

**Mark every guess.** Where the original's behaviour is not yet known and we use a stand-in:

- label it "(ours)" where it lives, in the ruleset or the code
- list it in the original-vs-ours document
- replace it when the original's behaviour is read, and mark the replacement "(game)"

**What to compare, roughly in order of how much it catches:**

| Check | How |
| --- | --- |
| Start-up order | Every screen from launch to the first playable moment, in sequence |
| Fixed screens, pixel for pixel | Character creation, the first map's opening view |
| Graphics everywhere else | Matched pictures of the same place in both, and a contact sheet of everything decoded. See "Compare the graphics" |
| Numbers on screen | Starting health, money, carried weight and the like |
| Rules | Read from the original's own program and data where they cannot be seen on screen |
| Audio | Not by ear. Compare spectrograms and pitch content |
| Movement and timing | Walking speed, animation rates |

### Compare the graphics

**The pictures are compared, not only the numbers. Whoever builds the game does this themselves, an AI included, before anyone else is asked to look.** The engine owner should never be the first to notice that something looks wrong.

**Look at everything once: the contact sheet.** In Stage 1, every picture the decoders produce is laid out on sheets and looked at: every wall, floor, sprite frame, portrait, font and screen. This catches the faults that need no original beside them. It is done again whenever a decoder changes.

**Screenshots of the same place in both, every time.** From Stage 2, the original is run in DOSBox, or whatever runs it faithfully, and a screenshot is taken at a chosen spot. Our engine is put at the same spot, facing the same way, in Classic, at the same picture size, with the Rabblings badge hidden, and a screenshot is taken there. The badge is hidden with the shared menu's own switch (`RabMenu.hideBadge(true)` in `ui/menu.js`), never by a game's own trick; the menu key still works while it is hidden, and the switch is for comparison pictures only, never left on for players. The two are then analysed for differences. This is required, not advised: it is the single check that finds the most faults.

**The comparison points are a fixed list, kept with the game.** Each point records how to get there in both: the map, the square or position, the facing, the time of day or light, and the save or steps used in the original. Anyone can then retake the same pair later. The list lives in the game's original-vs-ours document.

- **At least one point for every kind of screen:** the title, each menu, character creation, the character sheet, the inventory, a shop, a fight, the map, a conversation, and the first view of the game. The Rabblings badge is hidden in our screenshots, so it does not show up as a difference.
- **At least one point for every kind of place:** each tile set or texture set, indoors and outdoors, light and dark, sky showing.
- **Every creature and every object kind seen at least once in a pair,** standing in the world, not only on the contact sheet.
- **Moving things are checked in motion:** a walk cycle, an attack, a door, water, a spell. A few frames in a row from each, in order.
- **A game needs dozens of points, not a handful.** A first-person game with ten kinds of place and thirty creatures has well over fifty.

**How each pair is analysed.** Looking at two pictures side by side is not enough on its own, and neither is a number on its own. Both are done:

1. **Line them up.** Same size, same crop, the original's own picture area only. If they cannot be lined up, that is the first finding.
2. **Make a difference picture:** one laid over the other, showing only where they differ. Look at it.
3. **Measure it:** how much of the picture differs, and where. Split the picture into regions (the 3D view, each panel, the text) so a fault in one is not hidden by a good match in the rest.
4. **Name every difference.** Each area that differs is given a cause: one of the faults in the table below, a known difference already listed, or something the original does at random, such as a flickering light. "Unknown" is allowed as an answer only if it is written down as unknown.
5. **Fix it or list it.** A difference is fixed, or written in the original-vs-ours document in words, naming its comparison point. The pair and the difference picture are kept privately (see below).

**Keeping the pairs current.**

- **The pairs are retaken after any change to how things are drawn,** and whenever a decoder changes. A fix for one fault often causes another, and only retaking the same points shows it.
- **A pair that used to match and no longer does is a fault,** treated like a failing test.
- **Where the original cannot be put at an exact spot,** use the nearest it can reach and say so. An approximate pair still finds wrong colours, sizes and missing art.

**What to look for.** Each of these has shipped wrong before, in a build that passed its tests:

| Fault | What it looks like |
| --- | --- |
| Wrong colours | The wrong palette, or the right one at the wrong time of day or in the wrong place; red and blue swapped; everything too dark or too bright against the original |
| Transparency | A coloured box or fringe round a sprite; holes in something that should be solid |
| Flipped or turned | A picture upside down or mirrored; a creature facing the wrong way for its direction of travel |
| Sheared or scrambled | A picture slanted, striped, or wrapped round at the wrong width |
| Wrong size or shape | Things too big or small against the walls; pictures stretched because old-monitor pixels were not allowed for |
| Wrong position | Sprites floating above the floor or sunk into it; objects off their square; a picture shifted by its anchor point |
| Textures | A wall or floor picture misaligned, repeated at the wrong size, or with a visible seam; the wrong picture on a surface; a missing picture drawn as a blank or a stand-in |
| Order | Something drawn in front that belongs behind; a sprite showing through a wall |
| Animation | Frames out of order, the wrong speed, or a frame from another set |
| Text and screens | The wrong font, letters misplaced or cut off, a panel or button out of place |

**Before asking the engine owner to look.** No build is shown, linked or put forward for review until:

1. the contact sheet has been looked at since the last decoder change,
2. screenshots have been taken at every comparison point in the original and in ours, and analysed as set out above, since the last change to how anything is drawn,
3. every difference found is either fixed or written in the original-vs-ours document, in words, naming the comparison point, with its picture kept privately.

A build that goes to the engine owner with a plain graphic fault that is not on that list has skipped this step, and it goes back.

**A game is not finished while anything is still flagged.** Every difference and every open issue on a game's list is cleared, and the game is played through once more with the comparison pairs retaken, before the work moves to another game. A pass that finds new things adds them to the list; the game stays open until a pass ends with the list empty, apart from what is set out next.

**"Cannot be matched" is its own list, and only the engine owner adds to it.** Some differences cannot be closed: the original cannot be driven to that spot, the original's own behaviour there is a fault, or the files do not hold what is needed. Such an item is proposed with three things written down: what differs, why it cannot be matched, and what was tried. It moves to the "cannot be matched" list only when the engine owner agrees to that item by name; nobody moves one there alone, and "it is hard" or "it would take long" is not a reason. The list is kept in the original-vs-ours document and shown in the game's public "not working" list, in words. A game whose only remaining items are on that list may be called finished. An item comes back off the list if a way to match it is found later.

**Say what was and was not compared.** The original-vs-ours document lists the pairs made, by screen and place, and what has not been compared yet. "Looks right" with no pair behind it is a guess, and is marked as one.

**The comparison pictures are never published.** A picture of the original running is the original's art. Pairs and contact sheets stay in the working session and the engine owner's own storage. They never go into the repository, the website or a public review.

**Two traps.**

- *Version mismatch produces false differences.* Confirm you are comparing the same version before chasing anything.
- *Timed key presses through an emulator are unreliable.* Visual and numeric comparisons can be trusted. Treat timing results as soft and verify them another way.

Where one emulator will not run the original faithfully, use whatever does. The rule is "compare against the original", not "use one particular tool".

### Stage 3 — User-friendly improvements and Rabblings slider options

Only after Stage 2. Free movement, widescreen, a better map, a quest journal, sharper sprites, modern combat options and the like.

- **Every one is optional, on the Classic / Rabblings slider.** Classic behaves as the original did. No feature is always on.
- **New art replaces the old on the Rabblings side.** Wherever the engine has its own new picture for something in the original (a texture, a dial face, a screen, a medal, a model), choosing Rabblings, on the slider or the loading screen's toggle, uses ours in its place. Where we have nothing new yet, the original's own is shown. Classic always shows the original's own. Each new set of art joins the option that covers it (such as Pictures or Cockpit), so a player can still mix. (Engine owner, 27 December 2026.)
- **Mod loading arrives here.** See "Modding".
- **Save export and import arrive here.** See "Saves".
- **Speed work happens here.** The game runs smoothly on phone-class hardware, even though touch controls do not arrive until Stage 4. See "Treating the player properly".
- **New screens use the shared skin from the start.** A screen the original never had, such as a quest journal, is drawn with the shared interface skin, not a one-off look.

### Realism in the flight games

**Every flight game offers the same realism settings.** They are the player's own difficulty: how the planes fly and fight. They are not an improvement and never sit on the Classic / Rabblings slider, which is about how the game looks and what modern help it adds. The two are kept apart, on screen and in the code. (Engine owner, 27 December 2026.)

**The settings.** Each is on or off, or one of a few levels, and each is applied by the shared flight and fight code (`flight/realism.js`, `flight/fight.js`, `flight/plane.js`), never by a game's own copy:

| Setting | Its choices |
| --- | --- |
| Damage | On, or Off: the player's plane cannot be hurt (the ground still stops it) |
| Rounds | Limited: each gun carries its belt and stops when it is empty; or Unlimited |
| Fuel | Limited: the engine burns fuel by the throttle and a holed tank leaks; or Unlimited |
| G-force | On: a hard pull greys and then blacks out the view and the pilot's hands go, a hard push reddens it, and both come back when the load eases; or Off |
| Collisions | On: planes that touch hurt each other, and buildings and trees are solid; or Off |
| Sun glare | On: looking near the sun whites out the view and hides planes in it; or Off |
| Gun jams | On: long bursts and firing under load can jam a gun, which clears after a while; or Off |
| Flight model | Authentic, Intermediate (the stall softened, not removed: spins slow to start and quick to stop) or Easy (the wing cannot be pulled past its stall) |
| Torque | On: the engine's twist and a rotary's gyroscope; or Off |
| Instruments | The plane's own dials, or a plain readout as well |
| Enemy skill | From the least to the most, the same number the fight already takes |

- **The slider comes first.** A Low to High slider sets every setting at once; the player can then change any one alone, and the slider says when the mix is their own.
- **The score counts it.** Each easier setting multiplies a mission's score. A game that had such figures uses its own, read from it and kept in its ruleset, marked as every figure is; our own games use the engine's, marked "(ours)" (`flight/realism.yaml`).
- **A game that had realism settings shows its own screens for them.** In Classic the original's own slider and options pages are drawn from the player's copy, every box working, and they set the shared settings. A game with no such screen opens the shared Realism panel from its start screen.
- **Kept per device, per game,** through `ui/options.js`'s store. Words a word or two, explanations in hover popups, every control big enough to tap.
- **Faithful by default.** An imported game starts where the original started. Our own games start where they flew before the settings existed.

### Stage 4 — UI, controllers and other devices

- **The shared interface skin,** as the Rabblings setting. Classic always keeps the original's own screens.
- **Controllers,** through `input/pad.js`, with the key and button set-up screen.
- **Phone and tablet touch controls,** as on-screen buttons declared `data-icon="touch/<name>"` and drawn by `ui/skin.js`. Buttons meet a minimum size that a thumb can hit.
- **Every game gets full touch support on the Rabblings side.** Everything the game can do with a keyboard or mouse can be done by touch, on every screen: menus, maps, inventories, fights, and every key-only prompt, which also gets a button. Nothing needs a keyboard to be reached.
- **The original's own interface is always there when possible, with its limits.** A player can always choose to play with the original's own screens and controls (Classic), wherever the game can show them. They then play with the original's restrictions, and on the devices that interface suits: a keyboard-and-mouse screen may be offered only where there is a keyboard and mouse, and a screen that cannot fit a phone may be offered only on larger screens. The game says plainly, in a line, which devices Classic needs and what it lacks there, never hides Classic without saying so, and points to the Rabblings side where Classic cannot work. The engine owner's decision of 29 December 2026.
- **Every game fits any screen shape.** On the Rabblings side the game uses the whole of a wide screen (desktop, laptop, a phone held sideways) and a tall one (a phone held upright), with its panels, maps and buttons laid out for that shape rather than the original's picture stretched or boxed. On Classic the original's own screen is kept at its own shape, with the spare space filled tidily beside it, and nothing the player needs falls outside the screen; where a device cannot show it that way, the rule above on the original's own interface applies. The engine owner's decision of 29 December 2026.
- **Remapping never leaves a control unreachable.** If two actions are given the same key or button, say so and keep the old setting until the player resolves it.

**Use the shared artwork that already exists.** If the icon set does not cover what a game needs, raise it. Do not draw a substitute, fall back to a text label or an emoji, or borrow an icon that means something else. Put the missing icon on that game's art-needed list. Interface art is commissioned as generic Rabblings stock and joins the shared skin, so one request serves every game that follows.

---

## Path A — building a new game on the engine

**Format.** Plain YAML: one `game.yaml`, one `maps/<id>.yaml` per map, optional `events/<id>.yaml`. Make it and test-play it in the map editor, which exports and imports it as a zip. The engine's "Making games" page has the hard rules, a working template and a checklist.

**Map format.** One format, versioned additively, **never forked**. Each map declares a `model:` and the loader dispatches on it. New capabilities arrive as optional fields; absent means old behaviour, and a loader that does not know a field ignores it.

**Creatures.** The engine has art for these: gnawling, kilnborn, cinderling, warden, weaveleech, tallyman, kilnking, bloatmaw, flenser, hollowed, wretchmonger. A name outside that list is not drawn unless the game brings its own creature, with its own art, in its YAML.

**Art.** Must be yours or the engine's. Nothing traced, sampled or lifted from another game.

**Done when** the game plays start to finish from its zip, with no file outside the format, and the test suite passes.

---

## The engine page and the loading screen

### One card per series

A game with more than one title in its series is listed once, under the series name. The card is short, and has four parts:

1. **The series name.**
2. **One honest status line.** How far it has come, in the player's terms, in a sentence or two.
3. **One line saying what comes next:** load your game, add mods, and choose how to play.
4. **One button to open it.**

- **The engine page is a menu, not a manual.** No card carries a block of text. The full status, what to bring and where to buy the game are on the game's own loading screen, which is the next thing the player sees (see "The loading screen").
- **No files are taken on the engine page.** Choosing a game only opens it.
- **The list says once, above the cards, that none of the games is finished yet,** for as long as that is true.

**Every game that has passed Stage 2 is listed.** Once a game passes the Stage 2 gate and is approved to go live, it gets its entry in the engine page's list of games in the same change. A live game is never left reachable only by a direct address. A game that has not passed Stage 2 may be listed too, but only labelled as an early test, with its status line saying what works and what does not.

**Store links are checked once a year.** Every game's link is opened and confirmed to still lead to the rightful owner's own listing. A dead link is fixed or removed.

**If no licensed seller exists,** the game's loading screen says "No licensed seller could be found" and leaves it at that. It never points to an unlicensed download. The player still needs their own copy.

### The loading screen

**Everything a player chooses before a game starts is on the game's own loading screen, not on the engine page.** Every game opens to the same screen, drawn by the shared loading screen (`ui/loadscreen.js`). No game builds its own, and none takes files anywhere else.

**At the top — about this game.** Three short lines, before any step:

- **How far it has come.** The honest status in full: what works today and what does not, in the player's terms.
- **Bring.** The exact files or folder the player needs, by name.
- **Buy it.** The link to where the game is still sold. This sends buyers to the rightful owner; we take no money and no cut from the link.

Then three steps.

**Step 1 — Load your game.** The player's own copy.

- Take the files three ways: a folder picker, a file picker and drag-and-drop.
- Accept more than one go. The player can add another folder and the screen updates.
- Show what was found, per title in the series, with required files marked found or missing.
- Let the player choose which title to play. Where titles combine, say so and load them together.
- Take the game as it was sold where we can: a zip, and for a game that came on a CD, the CD image itself (`.iso` and the like, on its own or inside a zip; `discs: true`). A player on a computer where nothing can be installed must still be able to play from the image, with nothing copied out of it until the game reads a file.
- Show a progress bar whenever the player waits: while a zip or a disc is opened, and from Start until the game is ready. A player must never be left wondering whether anything is happening.

**Step 2 — Load mods for this game.** Optional, and skippable with one click.

- Take one or more mod zips or folders, in more than one go.
- List the mods found and the order they will apply in.
- Report any broken file in a plain sentence, and carry on with the rest.

**Step 3 — Choose how to play.** One toggle button with two sides: **Original** and **Rabblings**.

- **Original** is the game as it was made, with nothing added. **Rabblings** is the game with every Rabblings improvement switched on. They are the two ends of the Classic / Rabblings slider, and the toggle sets the same kept settings the slider does.
- **The slider itself stays in the game's menu,** where each improvement can be set on its own. A player who has made their own mix there sees the toggle say so, with neither side lit.
- **Under the toggle, a note with the badge beside it:** "Change this any time in the game with this button", followed by the picture of the Rabblings badge. The note appears only in a game that has the badge; the engine page says the same once every listed game has it.
- **A game with no Rabblings features yet shows no toggle,** and says so in one line.
- **Mods loaded in Step 2 are used.** The Start button says how many, and a second button starts without them.
- **A part a game does not have yet is said in one line,** not left as a control that does nothing: a game that cannot load mods yet says so in Step 2.

**Both file steps:**

- Offer remembered folders first, so a returning player gets their game and their usual mods back in one click.
- Say plainly what happens to the files: read in the page, never uploaded, never stored. If folders are remembered, say that the location is kept and the files are not.

Because mods load in their own step, it does not matter whether a game arrives as a folder, a zip or a CD image. A modder shares only their mod, never a copy of the game.

### The Rabblings badge and menu

**Every game shows the same small Rabblings badge, and it opens the same menu.** There is always an easy way to change the settings, and it is in the same place in every game.

**The badge.**

- **It is the bronze Rabblings badge from the shared skin** (three drawings, listed below), generic Rabblings stock. No game draws its own, recolours it or swaps it for another icon.
- **It sits in the top right corner** of the game, and of the loading screen. A game moves it only when the original's own screen has something the player needs in that corner, and then to the nearest free corner.
- **It is always reachable.** By mouse or touch on the badge; by one key, F10, the same in every game; and by the menu button on a controller. The controller button and full touch support arrive with Stage 4; before that, mouse and key are enough.
- **Three drawings of it exist, and the more detailed one always comes first.** No drawing is shrunk below its range, because it turns into a smudge.

| Drawing | Skin name | Used at | Where |
| --- | --- | --- | --- |
| Full badge, with the name on its ribbon | `buttons/menu-badge-full` | 96 pixels and up | The loading screen, the menu's own heading, the engine page |
| Plain badge, cog and letter, no ribbon | `buttons/menu-badge` | 64 to 96 pixels | A large button, as on a tablet or a big screen |
| Letter badge, the letter alone | `buttons/menu-badge-letter` | 28 to 64 pixels | The normal corner button, drawn at 48 on a desktop screen; and beside the note under the loading screen's toggle |

- **The badge is never drawn smaller than 28 pixels.** The letter badge is the smallest there is. Where a screen seems to have no room for it, the game makes room: it moves the badge to another corner or into the margin, and does not shrink it or swap in a cruder drawing.
- **Touch.** On touch screens its pressable area is at least a thumb wide, as for all touch buttons, whichever drawing is shown.
- **In Classic it keeps out of the way.** Where the screen has room beside the original's picture, the badge sits in that margin and not on the picture. Where there is no margin, it fades after a few seconds without input and comes back when the mouse moves, the screen is touched or any key is pressed. It never covers something the player needs to see.
- **It must be visible on any background,** light or dark, so it is drawn with a thin light rim.

**The menu.** Pressing the badge pauses the game and opens one shared menu, drawn with the shared skin. Everything in it can be changed there and then, with the game held still behind it:

| Tab | What it holds |
| --- | --- |
| How it plays | The Classic / Rabblings slider at the top, always. Under it, one row for each option the slider covers, and the difficulty. "Play as the mod intends" appears here when a mod has set them |
| Controls | A list of every action. Choose one and press a new key or controller button. The touch layout. "Back to the usual controls" |
| Sound and screen | Music, effects and voice. Text size and the display options |
| Saves | The game's saves, and export and import as a file |
| Mods | What is loaded, in what order, and the load report |
| Manual | The original's manual and help files, searchable (see "The original's manual in the menu") |
| Testing | Debug, God mode and Go to (see "Testing tools in every game") |

Along the bottom, on every tab: **Apply**, **Back to defaults**, **The game's own menu** (where the original has one), **Leave game**, and **Resume**.

- **The slider is always kept.** Classic at one end and the full Rabblings Engine at the other is how every game offers its improvements. No game replaces it with a list of switches, hides it, or moves it off the first tab.
- **Words are kept short.** An option's two sides are a word or two each, such as "Original" and "Full screen". Anything that needs explaining goes in a popup shown on hover, on focus, or on a tap of the small "?" beside the name, never in a line of text under every row.
- **The settings are this game's only.** The menu never offers to switch to another game or another title. That is done on the loading screen.

**Paused means paused.**

- **Everything stops while the menu is open:** game time, creatures, timers, spell and poison effects, animations and anything that counts down. Nothing can hurt the player or run out while they are changing a setting.
- **The player never has to leave the game to change something.** Remapping keys, changing how it plays, sound, screen and every other setting are all done from this menu, mid-game, without going back to a title screen and without losing progress.
- **Resume puts the game back exactly where it was:** the same moment, the same view, nothing skipped.
- **While a key is being remapped, key presses go to the menu only.** The game does not see them, so choosing a new key never fires an action.
- **A bad set of controls can always be undone.** The menu has a "back to the usual controls" choice, and the badge itself and its key can never be remapped away or left unreachable.
- **A multiplayer match in progress is the one case that cannot pause.** The menu still opens and every setting still works, and it says plainly that the game is carrying on.

- **One menu, built once.** It lives in the shared layer. A game adds its own entries to it; it does not build a second menu, and it does not hide a setting anywhere the badge cannot reach.
- **The original's own menus are kept.** In Classic they work as they did. The badge is beside them, never in place of them.

**The way in from the game's own menu** (version 1.13, 29 December 2026, the engine owner's decision).

- **Wherever a game has its own menu** (its Escape, pause, end-flight or options menu, or for a game of our own its menu screen), that menu gets **one** extra button, labelled **Rabblings**, with the letter badge (`buttons/menu-badge-letter`) on it, drawn in the original's own style (its box, its button, its font and colours) so that it fits that menu. It is there in **both Classic and Rabblings**, and wherever that menu appears (after a crash too).
- **It opens the one shared Rabblings menu** (`ui/menu.js`): the bronze skin, the tabs, the Classic / Rabblings slider on the first tab where the game has one, and Apply, Back to defaults, The game's own menu, Leave game and Resume. `RabMenu.mark(button)` puts the badge and the word on a game's own button.
- **The original's buttons stay where they are.** The new one goes under them, in the first free place inside the same box; only where the box has no room left are its buttons set a little closer, by as little as fits, and the game's notes say so.
- **No home-made Rabblings panels anywhere.** Every extra of ours lives in the Rabblings menu, as a setting in its tabs or as a clearly labelled action (a row with a button that does it at once, such as View, Hide, Keys or Stick). No game keeps a bar, box or panel of its own for our settings.
- **Every way in opens the same menu.** The round badge in the corner (kept on the game screens where it makes sense), F10, the Rabblings button in the game's own menu, and a Rabblings row in a game's own list of controls all open the one shared Rabblings menu, looking the same in every game: the Classic / Rabblings slider at the top of How it plays, the detail options under it (each with its "?" popup, finer choices behind Customise on a page of their own with Back), the bronze tabs, and Apply, Back to defaults, Leave game and Resume along the bottom. No game opens a panel of its own from any of them, and no game restyles the menu.
- **The badge stays as above** (the corner, F10, fading in Classic): the button in the game's own menu is one more way in, not a replacement. Where a game's own key was F10, that key moves to a free one, and the game's notes say so.
- **It is there from the first playable build.** A Stage 2 game shows the badge even if its menu holds only sound, controls and saves so far. Entries a game does not have yet are left out, not shown greyed. The slider joins the menu with the game's first improvement, in Stage 3, and is never left out after that.
- **Apply means now.** The moment the player presses Apply in the menu, the running game changes to match: the new keys work, the picture, sound and way of playing follow the new settings, and the player sees it in the game behind the menu before they resume. No reload, no restart, no going back to the title screen.
- **Nothing changes until they press it.** While the player is still choosing, the game keeps its old settings. Resume, or leaving the menu, without pressing Apply puts everything back as it was, and the menu says so first if there are changes not yet applied.
- **The settings are kept.** What was applied is saved at once and is still there next time the game is opened.
- **The rare setting that cannot change mid-game** says so before it is chosen, and says when it will take effect. A game may not use this to avoid the work: it is for settings that truly cannot change while a level is loaded.

### The original's manual in the menu

**Where there is an original manual or help file, it opens inside the shared Rabblings menu, on a Manual tab, and it can be searched** (version 1.19, 3 January 2027, the engine owner's decision). A player should never have to leave the game to look up a key, a spell or a gauge.

- **What counts:** the printed manual as a PDF or text, the game's own help file (such as a Windows `.HLP`), the readme, quick-reference cards, and the maps and booklets that came in the box. Installation help that no longer applies goes last, or is left out.
- **Read from the player's own copy, like everything else of the original's.** The manual is the game company's work. We never ship it, host it, put its words or pages in the repository or on the website, or fetch it from an archive, and it is not stored. Having a copy ourselves changes nothing: it is for our own testing. The one exception is a manual whose licence lets us pass it on (Freedoom's, for example), with its licence beside it.
- **Found by itself.** The game lists the names its manuals go by, in the editions we know (the disc, the shops' downloads), and the tab shows each one that is there. The loading screen asks for nothing extra.
- **Add your own.** Where the copy has none, the tab says so in a line and has one button, "Add manual", for the player's own PDF or text file. It is used for that visit; we may remember where it is, never what is in it.
- **Searchable, every one.** One search box looks through all the game's documents at once. It ignores capitals, finds part of a word, and lists each place found with its document, its page or heading and a few words around it. Choosing one opens that place with the words marked, with Next and Previous.
- **Pages that are only pictures** (scanned manuals with no text in them) can still be turned and enlarged. The tab says plainly that this one cannot be searched, and the search still covers the rest.
- **Contents, links and pictures work** where the document has them, and the place the player was reading is kept until the game is closed.
- **The game stays paused,** as on every other tab, and the manual is the same in Classic and Rabblings.
- **Every device.** Touch, mouse, keyboard and controller can all scroll, turn pages, enlarge and search; text follows the menu's text size.
- **Built once.** The reader, its search and its file formats are one shared part in `ui/` and `import/`. A game adds only its list of file names. A format not read yet is added there, for every game.
- **When:** a new game has it by the end of Stage 3. A game already here gets it in its next update. A game with no manual or help file in any copy we know says so in its `progress.yaml`, and still has "Add manual".

### Testing tools in every game

**Every game has a Testing tab in the shared Rabblings menu, with at least these three** (version 1.16, 2 January 2027, the engine owner's decision). They are for testing, and for cheating when the player feels like it. Thunderscape is the pattern (`thunder/tmain.js`, the settings with `tab:'test'`).

| Tool | What it does | What it means in each kind of game |
| --- | --- | --- |
| **Debug** | A small window in a corner that shows where the player is and how the game is running, with the last few problems found | Role-playing and first-person games: map, square, height, facing. Flight and sea games: place, height or depth, speed, heading, the mission and its clock, what the nearest enemy is doing. All: frames a second |
| **God mode** | The player cannot be lost | Role-playing games: no lasting harm, a strong party. Flight games: no damage, no crash, rounds and fuel never run out. Submarines: no damage, air, battery and fuel never run out, torpedoes reloaded. Strategy games: the player's side is not destroyed and can afford anything |
| **Go to** | Start at any level at once | Maps or floors; missions, patrols or dates of a campaign; any film or screen worth reaching for a test |

- **New games** have all three by the end of Stage 2, because that is when testing starts.
- **Games already here** get them in their next update, whatever that update is for. A release of a game without them says so in its `progress.yaml`, under what is still to do.
- **Off by default, every time the game is opened.** They are never remembered as on, and never part of Classic or Rabblings.
- **They say what they did.** A saved game or a campaign record made with God mode or Go to is marked as tested with, so that a real career is not mistaken for one. A game's own scoreboard does not take it.
- **Not in a multiplayer match,** unless every player in it has agreed.
- **Add more where they help** (Free look, Win this mission, Give money). Anything useful to more than one game is built into `ui/` and shared.
- **The automatic tests use the same switches** where they can, so the tools are kept working.

---

## Modding

**The model is OpenXcom's: YAML files control all the rules.** When a game is brought in, we create the common YAML files for it. A modder takes a copy of those files, alters them, and loads their version as a mod.

### Rulesets

- **Every game ships `rulesets/<game>/` as plain YAML,** read from the game itself so the rebuilt version behaves correctly. The engine loads it at every start. It is due in Stage 2.
- **Each ruleset carries a version number,** raised whenever its contents change.
- **Data only.** Numbers and rules: creatures and their values, items, spells, characters, which music plays where. No art, no audio, no embedded files, no base64, ever.
- **Names and short labels are allowed.** Items, spells, creatures, characters and short on-screen phrases may be listed, so modders can change them. This is the one kind of text a ruleset holds, and it stays in the ruleset.
- **No descriptions, story text or dialogue.** Those are read from the player's own files as the game runs.
- **Ids are permanent.** Every entry a mod can reach carries an `id` that never changes once published, because mods and saves depend on it. An entry that is renamed keeps its old id in an `aliases:` list, and the engine reads the old id as the new one. An entry that is removed stays in the file marked `retired: true`, so a mod or save that names it is told what happened rather than failing. A ruleset published before 1.8 with entries that have no `id` is given them when its game is next opened; until then, those entries behave as the merge rule says, and are replaced outright.
- **A README beside it** names each file and what it controls.
- **The file set is per game.** Ship what that game's rules need. `characters.yaml` and `spells.yaml` are a reasonable floor.
- **Published on the engine page,** each file singly and as one zip.

The YAML describes and references; it does not carry. A reference can be pointed somewhere else. A blob cannot.

### What a mod is

A mod is a folder, usually zipped, loaded in Step 2 of the loading screen.

```
my-mods.zip
  MODS/
    bigger-monsters~1/
      metadata.yaml     id, name, version, author, ruleset version it was built on
      monsters.yaml     overrides the ruleset's monsters.yaml
    new-music~2/
      metadata.yaml
      music.yaml        points at the files below
      music/
        theme.ogg
    total-conversion~10/
      metadata.yaml
      items.yaml
      levels/
      art/
```

- **A mod is data, never code.** YAML, levels, art and audio only. The engine never runs anything from a mod.
- **A mod never contains the original game's files unchanged.** Untouched art, audio and text always come from the player's own copy.
- **A mod may contain reworked material:** a level that began as an export of an original one, or art the modder exported and recoloured or reworked. See "Levels" and "Art and audio".
- **`MODS` holds one subfolder per mod.**
- **Matching is by file name.** A YAML file in a mod lays over the ruleset file of the same name.
- **Merging is by `id`.** Within a file, a list whose entries carry an `id` merges entry by entry. An existing `id` changes only the values written. A new `id` adds an entry. Anything without an `id` replaces the default outright.
- **Deleting an entry.** An entry with an `id` and `delete: true` removes that entry.
- **Keep only what you changed.** A modder starts from a copy of our file. We recommend deleting every entry they did not touch, because our files are still being corrected against the originals, and a full copy would silently undo later fixes. A full copy still loads.
- **Each mod carries a `metadata.yaml`:** `id`, `name`, `version`, `author`, and the ruleset version it was built on, so the loader can warn when ours has moved on. It may also carry the settings the mod is meant to be played with and the devices it was built for (see "Mod settings" and "Devices").
- **The YAML points at resources; it does not contain them.** New levels, music and art sit in the mod's own subfolders and are referenced by relative path.
- **New content is added only through mods.** New races, classes and the like come from YAML in a mod, never from an in-game button.

### Sharing mods

- **The engine and its website never list, link to, host or recommend mods.** Not a directory, not a "featured mods" box, not a download link. We cannot check what a mod contains, and a link from us would look like approval of it.
- **Modders share their work in their own places,** such as a Discord server or a forum, and host it wherever they choose. Those places are theirs to run.
- **The engine page may say that mods exist** and explain how to load one. It never says where to get one.
- **Example mods we write ourselves are not covered by this.** They are the engine's own work, hold nothing from any original game, and live with the modding guide to show how a mod is put together.

### Load order

- **The last mod loaded wins.**
- **Modders set the order with `~` and a number** on the end of the folder name: `bigger-monsters~1`, `new-music~2`, `total-conversion~10`. A higher number loads later.
- **Why `~`.** It never needs encoding in a web address, it is legal in folder names on every system and inside a zip, and it rarely appears in a real name. `#` would be cut off silently wherever a path is treated as a web address.
- **The number is compared as a number, never as text.** As text, `~10` sorts before `~2`.
- **No number** means no stated preference. Those mods load first, in codepoint order of their names.
- **Equal numbers** fall back to codepoint order of the name.
- **Digits after the final `~` only.** A folder ending in `~` with no digits, or `~` followed by something that is not a number, is a mistake. Say so in the load report; do not guess.
- **Sort explicitly.** Never rely on the zip's own entry order, file dates or a locale-aware comparison.
- **Mods can depend on other mods.** A mod's `metadata.yaml` may carry `requires:` (mods it needs, by `id`, with the lowest version that works), `conflicts_with:` (mods it cannot run beside) and `load_after:` (mods it expects to load before it). Each is a list of mod ids; `requires` may give a version after the id, as in `requires: [kilnworks-remaster 1.2, new-music]`.
  - A required mod that is missing, or too old, means this mod is not loaded, and the load report names what is needed.
  - Two mods that conflict are both named, and the player chooses which to keep.
  - The `~` number still decides the order. `load_after` never reorders anything: when the order breaks it, the load report says so, so the player or modder can fix the numbers.
- **Report the resolved order** where the player and the modder can see it: the mods loaded, in the order applied, by name and number.
- **A broken file is skipped, not fatal.** It is left out and the reason reported, with the line number for YAML. The rest of the mod still applies.
- **Unsafe zips are refused.** The loader rejects any entry whose path leaves the mod's folder, any link, and any zip that breaks a safety limit, and says why. Size is a goal, not a bar: a mod larger than the size goals still loads, with a warning. The exact rules and figures are under "Fixed limits".

### Mod settings

**A mod says how it is meant to be played.** Its `metadata.yaml` may carry a `settings:` block naming the engine's options, Rabblings settings included, that load by default whenever the mod is loaded. The mod then plays the way its maker intended, without the player hunting through the options screen.

```
settings:
  slider: rabblings
  sprites:
    upscale: orig     # the mod brings its own 4x art, so the engine does not smooth it
  movement:
    free: true
  combat:
    quicker: false
  required: [movement.free]     # optional: settings this mod depends on
```

- **The keys are the engine's own option names.** Options every game shares have one name across all games, from the shared list of option names; a game's own options are named in that game's list. Each game publishes its full list, with allowed values and what each one does, beside its ruleset on the engine page. The names in the example above only show the shape. A key that is later renamed gets a migration, as saves do.
- **A mod's settings block is honoured once the game has published its option list.** Before that, the block is read, listed in the load report as not yet supported, and changes nothing.
- **They are defaults, not locks.** The options screen marks each one as set by the mod. The player can change any of them, and one button puts them back as the mod intends.
- **Some settings are never the mod's to set:** text size, controls and key mapping, volume, subtitles, the touch layout, and anything that tunes performance for the player's own device. These belong to the player and to the access rules. A mod that lists one has it ignored and named in the load report.
- **The player's own settings are kept apart.** A mod's settings sit on top of them while the mod is loaded. When the mod is removed, the player's own settings return untouched.
- **A setting a mod truly depends on** may be named in the block's `required:` list, written as `group.name`. The player can still change it; the engine warns that the mod may not work as built. It warns, and never refuses.
- **Several mods: the last loaded wins,** setting by setting, as with everything else. The load report lists every setting two mods disagreed on and which one won.
- **An unknown key or a value that is not allowed** is skipped and named in the load report, with its line number. The rest of the mod still applies.

### Devices

**Not every mod plays on every device, and a mod says which ones it was made for.** Its `metadata.yaml` may carry a `devices:` block:

```
devices:
  needs: [keyboard, mouse]
  min_screen: 1024x600
  aimed_at: desktop and laptop computers
  tested_on:
    - desktop, Chrome, keyboard and mouse
    - laptop, Firefox, controller
```

- **`needs`** lists what the mod cannot be played without, from this list: `keyboard`, `mouse`, `touch`, `controller`. **`min_screen`** is the smallest screen it fits, in pixels. These are things the engine can check on the player's device.
- **`aimed_at`** says in the modder's own words what the mod is meant for. It is shown to the player as written; the engine does not try to check it, because a browser cannot tell a laptop from a desktop.
- **`tested_on`** lists what the modder actually played it on: the kind of device, the browser and the controls.
- **When the device lacks something the mod needs,** or its screen is smaller than `min_screen`, the mods step says so in plain words before the mod loads, for example that it needs a keyboard and none was found. The player may load it anyway.
- **A mod that declares nothing** is treated as untested and the mods step says that too.
- **When a device cannot hold a mod's art,** the engine says so in words, never with a blank screen. It may shrink the art to fit, and says so in the load report.
- **The engine page's own games are held to the four stages.** This section is about mods, which the engine does not review or host, so their reach is the modder's call.

### Events without code

**Mods change what happens through one shared event language written in YAML,** never through code. It is the same language as a Path A game's `events/<id>.yaml`, and it lives at the same place in a mod: an `events/` folder inside the mod's own subfolder, one `events/<id>.yaml` for each map or subject. There is one path and one language, for new games and mods alike.

- **An event is a trigger, optional conditions, and actions:** when the party steps on this square, if they carry the brass key and the lever is down, open the door and play this sound.
- **A mod's events add to the original's own behaviour, and can switch parts of it off.** An original's own scripts, such as a door that opens on a switch or an event set for a certain day, are read from the player's copy as the game runs. Each game publishes the ids of the ones a mod may switch off. To replace one, a mod switches it off and adds its own. A mod never edits the original's script itself.
- **Every trigger, condition and action comes from a published list.** Common ones, such as stepping on a square, a timer, an item being used or a flag being set, live in the shared layer. A game or series adds its own to the list and documents them beside its ruleset.
- **Nothing in an event is run as code.** There are no expressions to evaluate, no scripts and no file or network access. Values are plain numbers, names, ids and flags.
- **Events cannot hang the game.** One event can set off another only up to a fixed limit. Past it, the chain stops and the load report or an on-screen note names the event.
- **An event naming something that does not exist** is skipped and named, with its line number.

### Checking a mod

- **Every ruleset publishes a schema,** written as JSON Schema: a machine-readable description of each file, its fields and the values allowed. Modders' own editors can use it to flag mistakes as they type.
- **The engine page has a "Check a mod" step.** The modder chooses their mod and sees every problem the loader would report, with file names and line numbers, before anyone plays it. It runs the same checks as the loader, in the page. The mod is never uploaded.

### Text and translations

- **Text a mod adds lives in `strings/<language>.yaml`,** such as `strings/en.yaml` and `strings/de.yaml`, keyed by `id`, in UTF-8. A mod's rules files refer to its own new text by `id` rather than holding it. Our rulesets keep their names and short labels where they are (see "Rulesets").
- **A translation can be a mod of its own.** It carries only a strings file, for our rulesets' names and labels or for another mod's text, and loads like any other mod.
- **A missing string falls back to English,** then to the `id` itself, and the load report lists what was missing.
- **From the original, a strings file holds names and short labels only,** the same kind of text a ruleset may hold. A modder's own new writing may be of any length. The original's descriptions, story text and dialogue are never copied into one. They are read from the player's copy, through the right code page, as always.

### Levels

- **Converting original levels into our format is a core part of modding.** Once the engine has a unified level format and a level editor, it will include a tool that converts an original level from the player's own copy into our format. Without it there is no level modding: it is the only way a modder can see how a level was made and alter it.
- **A level file holds layout only.** It references the game's art, sound and text and never contains them, so a level cannot be played without a copy of the original game.
- **A mod may include a level that began as an export.** The modder alters it and loads it as part of their mod.
- **We never host exported levels.** The engine and its website do not publish them.
- **What a modder does with an exported level is their own responsibility.**

### Who owns exported and reworked material

- **The rights stay with the original creator.** A level or a piece of art exported from an original game, and anything reworked from it, is derived from the original owner's work. Exporting or reworking it does not change who owns it.
- **The engine claims no rights in it and grants none.** Our licence covers our own code, art and rulesets only.
- **A modder's use of it rests on fair use, in the engine owner's view.** That is an opinion, not legal advice, and the law differs from country to country. Each modder is responsible for their own use.
- **If the rightful owner objects,** we remove anything of theirs that we control and do not argue the point on a modder's behalf.

### Art and audio

- **Exporting original art is part of modding too.** The engine will include a tool that exports art from the player's own copy, so a modder can recolour or rework it. It is treated the same way as an exported level.
- **A mod may include art the modder has reworked.** It is loaded from the mod's own folder.
- **We never host exported or reworked original art.** The engine and its website do not publish it.
- **What a modder does with exported art is their own responsibility.**
- **Recommended, not required:** where a change is only a recolour, ship it as a palette or colour table for the engine to apply to the player's own copy. The mod then carries no original art at all.

### Upscaled and full-colour sprites

**A mod's sprites may be any size multiple of the original and in full colour.** They are never cut back to the original's palette.

**Scale.**

- **Each sprite set in a mod declares one whole-number `scale:`,** such as 2, 3 or 4, against the original. Every frame in the set is exactly the original frame's size multiplied by it. A 32 by 48 original at scale 3 is 96 by 144. A frame of any other size is refused and named in the load report.
- **Whole numbers only.** At 2.5 times, pixels no longer line up with the original's grid, edges shimmer, and the frames a mod did not replace cannot be matched cleanly.
- **A sprite is drawn at the original's size in the world.** A 4-times sprite has more detail, not more body. Positions, hit areas, anchor points and reach stay as the original had them, and a mod changes those only through its YAML, never through the size of an image.
- **Anchor points are the original's, multiplied by the scale.** A modder only gives one when moving it.
- **Different scales may be mixed,** between mods and within one mod, one scale for each set. The engine upscales every lower-scale set, and any original frames still in use, to the highest scale in use, with the player's chosen upscaling method, so everything on screen sits together. A lower-scale set is always brought up from its own art by the smallest whole-number step that reaches or passes the highest scale, then drawn at the size it should be, so no set is ever stretched by a part-number.
- **Frames a set leaves out** fall back to the original, upscaled the same way. The load report lists them, so a half-finished mod still plays and its maker knows what is left.

**Colour.**

- **Replacement art is full-colour PNG or WebP with an alpha channel.** Any colour is allowed, and soft edges.
- **Transparency comes from the alpha channel only.** An original often marks one palette colour as see-through; replacement art never relies on a colour like that.

**What the palette used to do.** Old games use the palette for effects, and full-colour art does not respond to palette changes. Each effect has a defined replacement:

| The original's palette trick | What a full-colour mod does |
| --- | --- |
| Colour variants: the same creature in several colours, or team colours | One image per variant, or one image plus a greyscale tint mask that the engine recolours with each variant's colour from the YAML |
| Colour cycling: flowing water, flickering fire, glowing runes | Real animation frames, or a glow mask that the engine pulses |
| Darkness and distance fade, from colour tables | Nothing. The engine darkens full-colour art by multiplying, so it fades and lights as the original sprites do |
| Flashes: damage, freezing, poison | Nothing. The engine tints full-colour art from shared settings |
| A whole-screen colour map: everything turned grey, inverted, or washed one colour | Nothing. The engine applies the same effect to the finished picture, so full-colour art is changed with everything else |
| A see-through shimmer or blur drawn through a colour table | Nothing. The engine draws the effect from the sprite's shape, in full colour. A mod may supply its own mask for it |

**A mod that leaves out a variant or an animation the original had still loads.** The load report names what will look different. The engine never invents one.

**Who owns it.** The engine's own upscaling is done in memory from the player's copy and never stored, like every other player file. Art reworked from an exported original falls under "Who owns exported and reworked material". Art drawn new is the modder's own.

### What the website gains, in the same change

- The game's ruleset files listed, with what each one controls.
- A worked example of overriding one entry by `id`.
- The `MODS` layout, and how levels, music and art are referenced by path.
- A download link to that game's ruleset, singly and zipped.
- The game's full list of options, with allowed values, for a mod's `settings:` block.
- The game's schema, its list of event triggers, conditions and actions, and the "Check a mod" step.

---

## Fixed limits

These are the exact figures and contracts the rest of this document refers to. Some are goals to aim for and some are fixed safety limits; each says which it is. Only the engine owner changes them, and a change raises the version.

**Mod sizes are goals, not limits.** A modder aims to stay within these. A mod that truly needs more is still loaded.

| Size goal | Aim for |
| --- | --- |
| Unpacked size of one mod | 512 MB |
| One art or audio file | 64 MB |
| One YAML file | 1 MB |

- **Over a goal, the mod still loads.** The load report names each file or mod that is over, by how much, and the mods step tells the player before loading that it is larger than usual and may be slow or not fit on a small device. The player decides.
- **A goal is passed only when there is no way around it.** Splitting a mod in two, a more compact file format, or leaving out frames the mod did not change come first. "Check a mod" shows a modder where they stand against each goal.
- **The device has the last word.** When a device truly cannot hold a file, the engine says so in words and carries on with the rest. It never hangs and never shows a blank screen (see "Sprites and device limits").
- **The goals are reviewed from real mods.** When good mods keep passing a goal, the goal is raised.

**Mod safety limits are fixed.** These guard against a damaged or hostile zip, not against a large mod, and nothing passes them.

| Safety limit | Value |
| --- | --- |
| Number of entries in one zip | 20,000 |
| Folder depth | 12 |

- **A backslash in a path is read as `/`,** since zips made on Windows often use it. The path is then checked like any other.
- **Refused outright:** any entry whose path is absolute, contains `..` or a drive letter; any link; any nested zip; any entry outside a `MODS/<mod>/` folder. The reason is given in words.
- **One exception, for now:** an older single `MOD` folder is still read as one mod, with a note in the load report saying how to move it into `MODS`. This ends when the games still using it have moved across, and `mod/modfolder.js` is removed in the same change.
- **A zip over a safety limit is refused whole,** and the reason is given in words.
- **Never run or opened as a page:** anything in a mod. Files of a type the loader does not know are ignored and listed.

**`metadata.yaml`.**

| Key | Required | Holds |
| --- | --- | --- |
| `id` | yes | Lower-case letters, digits and hyphens. Permanent |
| `name` | yes | The name shown to players |
| `version` | yes | The mod's own version |
| `author` | yes | Who made it |
| `ruleset` | yes | The ruleset version it was built on |
| `game` | no | Which title in a series the mod is for, such as `uw1` |
| `settings` | no | See "Mod settings" |
| `devices` | no | See "Devices" |
| `requires`, `conflicts_with`, `load_after` | no | See "Load order" |

A mod with a required key missing is not loaded, and the load report says which key. The older `MOD` folder, which has no `metadata.yaml`, is the one exception. A key the loader does not know is ignored and listed.

**Mod art and audio.** Art is PNG or WebP. Audio is OGG, MP3 or WAV. Nothing else is loaded.

**Sprites and device limits.** Every device has a largest picture size it can hold. When a sprite set at its declared scale would pass that size or the game's memory budget, the engine lowers the scale of that set alone to the highest whole number that fits, and draws it at that scale. It is not scaled back up to match the others, which keep their own scale. It never fails to draw, and the load report says which sets were lowered and to what.

**`.rabsave` contents.** One JSON text file. The goal is to stay under 8 MB; a larger save still opens, with a note that it is unusually large.

| Field | Required | Holds |
| --- | --- | --- |
| `format`, `version` | yes | That this is a Rabblings save, and the save-format version |
| `game`, `id` | yes | The game, and the fingerprint of the player's copy |
| `ruleset`, `mods`, `settings` | yes | What was loaded: ruleset version, mods in order, settings in effect |
| `saved`, `label`, `played` | yes | Date, name and play time |
| `data` | yes | The game's own state, with its own version |
| `picture` | no | A small picture, in exported files only, aiming to stay under 100 KB |

- **Unknown fields are kept and ignored,** so a save from a newer engine still opens in an older one where its state can be read, and is written back without losing them.
- **A save written before a field existed still loads.** `settings` and `played` are new in 1.8; an older save without them opens, and gains them when it is next saved.
- **Field names follow the shared save code.** Once the 1.8 header lands, where this table and `lib/saves.js` differ, the code is corrected or the table is, in the same change; they are never left apart.

**Text from outside.** Every string read from the player's files, a mod, a save or another player is treated as plain text. It is escaped before it reaches the page and is never placed into the page as markup, a link target, a style or a script.

---

## Saves

**Saving is shared engine behaviour, not something each game invents.** A player should never be asked to sign in to play on their own.

| Tier | Who | What it is | Stage |
| --- | --- | --- | --- |
| **Local store** | Everyone, always | The live save. Instant, works offline, needs no account | 2 |
| **Save file** | Everyone, no account | Export and import. A backup, and a way between devices | 3 |
| **Account sync** | Signed-in players | Saves kept with the player's Rabblings account | Later |

- **The local store is always the source of truth.** Sync is a copy made afterwards. Play never waits on the network.
- **The save file tier must never be skipped.** It survives a player clearing site data, and it is the only way a bug report can arrive with the exact state that broke.
- **Keying.** Saves are keyed by game plus a hash of one small identifying file from the player's copy. Not the whole game, which may be hundreds of megabytes, and not a folder path.
- **Different releases.** Two releases of the same game may identify differently. When a save exists for another release of the same game, offer it; do not hide it.
- **Never silently discard a save you cannot read.** Say which version it is and what happened.
- **Two devices.** Last write wins on a timestamp, but when the account's save is newer than the local one, tell the player and let them choose.

### One save format for every game

**Every game saves in the same outer format, the `.rabsave`, with that game's own state inside it.** No single layout could hold every game's state, so the shared part is the wrapper and what is true of every save. The shared save code owns the wrapper; each game owns its body.

- **The header is the same for every game:** the save-format version, the game, the release (the identifying hash above), the ruleset version, the mods that were loaded in order, the settings in effect, the date, the play time, and a name.
- **The body is the game's own state,** with its own version number. Its migrations live in the game's module, as an ordered chain. Migrations of the header live in the shared layer.
- **A `.rabsave` is one plain JSON text file.** It is readable in a bug report, a modder can look inside it, and it never carries code.
- **The picture is optional, small, and only in exported files.** It is never kept in the local store, which lives in the browser's own storage and holds only a few megabytes.
- **When the local store is full,** the player is told in words, nothing already saved is lost, and they are offered an export.
- **Saves exported before 1.8 still load.** Moving them to the newer header is a migration, like any other.
- **A save file the player imports is untrusted.** It is checked the way a mod is: a damaged or unsafe file is refused in words, never run, never allowed to hang the page.
- **What was loaded.** Because the header records the ruleset version, the mods in order and the settings in effect, a bug report can be reproduced exactly and a missing mod can be named on loading. A save that needs a mod the player has not loaded says which one before it opens.

### The original games' own saves

**Every game loads the original's own save files, and saves back to them where the format allows.** The player can carry on from a save made in the original, and take their progress back to it. The converter lives in the game's module and is due in Stage 3. Inside the engine, every game also saves and loads in the one common format, the `.rabsave` (a JSON text file, see "One save format for every game"). The engine owner's decision of 29 December 2026.

- **Import** lets a player bring a save from their own original copy and carry on in the engine.
- **Export** lets a player take their progress back to the original, run in an emulator. It respects the original, and it is the strongest test that we have read the game correctly.
- **Round trip, byte-exact where the format allows.** An original save converted to ours and straight back, with nothing played in between, matches the original byte for byte, except in fields the game's `FORMATS.md` lists as time stamps, unused padding or leftover memory. Those are named one by one, never waved through as a group. It is held to the same standard as the decoders, with tests.
- **The converter is required wherever the original has saves.** Stage 3 is not passed without it. Where the format cannot yet be read, the game says so in words and carries on; a format that truly cannot be read goes on the "cannot be matched" list only when the engine owner agrees, as for any other difference. Loading comes first; writing back follows wherever the format allows.
- **Export says what it cannot carry.** Anything the original never had, such as a free-movement position, a journal entry, or an item or class a mod added, cannot be written in the old format. The exporter lists what will be lost before it writes anything, and loses nothing silently.
- **An original save file is the player's file.** It is read, converted, and not kept, like every other file of theirs. The progress it becomes is the player's own and is saved like any other.
- **Series hand-overs.** Where titles in a series passed characters on in the originals, the character part of the body belongs to the series layer, so a party exported from one title can be imported into the next, as the originals allowed.

**The promise on screen:**

> Your game files stay on this device and are never uploaded. Your saved progress is yours, and only leaves this device if you ask it to.

Keep that promise literally true.

---

## Multiplayer

**Multiplayer is built only from what costs the engine owner nothing.** Whether to spend money on it is decided on 24 March 2027, from how many players actually use it. Until then, nothing is built that needs paying for, and nothing is built in a way that could start a bill.

**What is supported, cheapest first:**

| Kind | How it works | Suits |
| --- | --- | --- |
| **Hot seat** | Everyone plays on one screen. No network at all | Every turn-based game, such as Realms of Arkania battles |
| **Turn-based online** | Moves are passed between players through the Rabblings account service, inside its free allowance | Party games, battles, Rabblings Skirmish, Thy Will Be Mud |
| **Live, player to player** | Browsers connect straight to each other, so game traffic never passes through a paid server. The account service only introduces the players | Real-time play, where the players' own networks allow a direct connection |

- **Free allowances only, with no way to overspend.** Every service used stays on a free plan, or behind a hard spending cap of zero. Reaching a free limit stops new multiplayer matches; it never starts charges.
- **Reaching a limit fails in words.** The player is told multiplayer is full for now and that hot seat and single-player still work. A match already under way is finished where possible. The same goes for a free service that is asleep or unreachable: free plans can pause when unused, so the player is told multiplayer is waking up or unavailable, never left on a frozen screen.
- **Finding a direct route is allowed; relaying is not.** Live play needs a small "what is my address" lookup (STUN) to connect two browsers. One free, unlimited lookup service may be used, named in one place in the shared multiplayer code. A relay that carries game traffic (TURN) is not used before the review, even where a free allowance exists. No other outside server is contacted, and none is added by a game or a mod.
- **The player is told** before a live match that their network address is visible to the other players and to the lookup service.
- **No paid relay before the review.** Some home networks block a direct connection between players. Until the review decides otherwise, those players are told plainly that live play cannot connect on their network; turn-based online still works for them.
- **Online play needs a free Rabblings account,** because the account service is what connects the players. Hot seat and everything single-player never need one.
- **The engine works fully without multiplayer.** No game depends on it, and no single-player feature waits on the network.

**What the rules require, whatever the cost decision:**

- **Players send moves, never game files.** Each player brings their own copy of the game, as always. Nothing from anyone's original game is ever sent over the network.
- **Every machine must reach the same result.** Because only moves are sent, each player's browser plays them out for itself. Game logic in a multiplayer game uses random numbers from a shared seed, whole-number or fixed-point arithmetic wherever a result decides what happens, and a fixed order for everything that occurs in the same moment. Nothing that decides the game may depend on frame rate, the clock or the browser.
- **Each game records whether it meets this.** Its original-vs-ours document carries one line: "same result on every machine: yes, no, or not checked". A game is offered for online play only when the answer is yes. Using the original's own random number table, where it has one, also keeps the original's recorded demos in step.
- **Drift is caught, not hidden.** Players' machines compare a short check of the game state at set points. When they differ, the match stops and says so in words.
- **No free-text chat.** Players may use a fixed set of ready-made messages. Typed chat would need moderating, and it is not built.
- **Everyone must match before a match starts:** the same game release, ruleset version, mods in the same order, and the settings in effect. The `.rabsave` header already records all of these, so the engine compares them and says plainly what differs.
- **Multiplayer is network use the player starts,** like syncing saves (see "The network rule, in full").
- **The engine and its website never link to other multiplayer clients** or to communities for playing the originals online, for the same reason they never link to mods.

**The review on 24 March 2027** looks at how many players used each kind of multiplayer, how close the free allowances came to their limits, and how many players could not connect live. The engine owner then decides whether to expand it, keep it as it is, or remove it.

---

## Where a feature lives: the three layers

Put code at the **narrowest level that serves the need**, and promote it when a second consumer appears.

| Layer | Serves | Lives in |
| --- | --- | --- |
| **Engine** | Every game | `audio/`, `render/`, `input/`, `ui/`, `mod/`, `import/`, `fx/`, `lib/` |
| **Series** | Every title in one series | the series module |
| **Title** | One game only | a subfolder of the series module |

- **The test:** count what it serves. More than one series means the engine layer. More than one title in one series means the series layer. Exactly one title means the title layer.
- **New features for a series go in the series layer,** never in one of its titles.
- **Promote, never duplicate.** When a second series needs a feature, move it to the engine layer. Do not copy it sideways.
- **Name a series module for the series,** not for one of its titles.

---

## Treating the player properly

### Fail in words — from the first line of code

**Nothing fails silently and nothing fails to a blank screen.**

- A file that cannot be read: name the file and say why.
- A game version that is not supported: say which it is and which ones work.
- A broken mod: skip that file, name it, give the line, and carry on.
- A save that cannot be opened: say so, and never throw it away.
- Long jobs show progress in words, so a slow load never looks like a frozen page.

### Speed — Stage 3

- **The page is usable before the game files are.** The loading screen appears at once.
- **Decode on demand.** Read a level, a sprite set or a piece of music when it is needed.
- **Hold a steady frame rate on phone-class hardware.** Smooth is the default; prettier is an option.
- **Never block the page.** Long work is split up or moved off the main thread.

### Access — Stages 3 and 4

- Text can be made larger without breaking the layout.
- Nothing is told by colour alone.
- Nothing is told by sound alone, where the game has the words.
- Every control can be remapped.
- Touch buttons are big enough to hit and do not cover what the player needs to see.

---

## Working on the engine

- **Several sessions work on the engine at once,** each game on its own branch.
- **Announce shared-layer changes before they land.** A change to `render/`, `audio/` or `ui/` lands underneath whoever is mid-flight in a game. Check which branches are active first.
- **Any game can be reopened,** to add something new or to bring it up to this standard. When it is, its tests are run again, it is re-checked against the original, and it goes through review before going live again.
- **Existing games are brought up to this standard.** Work that predates this document is not exempt from it.
- **The visual check does not wait for a game to be reopened.** Every game already live or in progress gets the contact sheet and matched pairs of "Compare the graphics" as its next piece of work, before any new feature. What is found is fixed, or listed in that game's original-vs-ours document.
- **Back up work that is not live yet** (version 1.15, 29 December 2026, the engine owner's decision). A working session can be stopped without warning, and work that exists only in it is lost; this has happened. So anything not yet released is copied off the machine, to the engine owner's backup folder (Google Drive, `AI_TEMP`, one subfolder per game, plus Engine and Website):
  - **When:** at least every **4 hours of work**, and also whenever a piece of work is finished or merged, before a long job (a full playthrough, a long test run), and at the end of a session. Four hours, not eight: a stop costs at most half a day's work that way, and a backup takes minutes.
  - **What:** every commit not yet on `main`, as a git bundle (split into parts under the upload limit, with a note on how to join them), plus anything made that is not in git (art, recordings, notes). Never the player's game files.
  - **Tidying:** the folder is for backups only, and its keeper may add and remove things in it freely. Once work is live, its older backups can go; keep at least the latest one for each repository.

---

## The modder art library

**Every asset generated for Rabblings is copied into one library, sorted so that other modders can find and use it** (version 1.17, 2 January 2027, the engine owner's decision). This covers art from Gemini, models from our Blender scripts, sounds and pictures from our own code, and anything else made for us, whether a game uses it yet or not. The game keeps its own working copy; the library's is for everybody.

- **Where:** the `rabblings-art` repository. Until that is public, and for anyone who cannot reach it, the folder "Modder art library" in the engine owner's Google Drive (Rabblings Master Files), which has the same folders; the library's keeper moves what arrives there into the repository.
- **Three parts, each sorted by kind, one folder for each set:**

| Part | Kinds | Files |
| --- | --- | --- |
| `2d/` | interface, icons, sprites, effects, textures, scenes, portraits, badges, sheets (whole, uncut) | PNG, WebP, JPG, SVG |
| `3d/` | aircraft, ships, vehicles, characters, buildings, nature, scifi | GLB, with its pictures inside |
| `sounds/` | effects, ambience, interface, music, voices | WAV, OGG, MP3, FLAC |

- **When:** in the same piece of work that makes or accepts the asset, and at the latest with the release that first uses it. Whole sheets go in `2d/sheets`, so that unused pieces are not lost.
- **How:** `python3 tools/library.py add <place> ...` in the library, which writes the set's `set.json` (title, what it is, how it was made, the date), checks it and brings the catalogue up to date. The library's `ADDING.md` has the details.
- **Licence:** Creative Commons Attribution 4.0 (CC BY 4.0): anyone may use it for anything, and must credit Rabblings: "Art by Rabblings (rabblings.com), CC BY 4.0". The code stays under PolyForm Noncommercial.
- **Never in it:** anything from an original game, or traced, painted over, sharpened or recoloured from one; other people's work, even when they let us use it (such as permitted music); the Rabblings logos and badges; real people; hateful symbols.
- **Fan art is welcome** (version 1.18): our own new work inspired by another game goes in, added with `--fan "Name of the game"`. The page and the download then say that it is fan art, that the game's owners did not make or approve it, and that our licence covers our work, not their designs. If an owner objects, the piece comes down.
- **Public only on the engine owner's word,** like everything else.

---

## Review, and going live

Work is reviewed independently before it is added: by the engine owner, or by an AI reviewing work it did not write. The reviewer reads the actual branch or patch, not the author's summary, and checks it against "Rejected outright". Verdicts come back as "safe", "safe with fixes" plus a list, or "not yet".

### What a submission contains

| Item | Why |
| --- | --- |
| The module itself | In its own folder, structured per this document |
| `FORMATS.md` | Every format decoded and **how it was worked out** |
| A licence statement | What you read, what you used, what you wrote yourself, and the tools used to work it out |
| Tests | Over hand-made data, added to `tests/`, with the whole suite passing |
| `rulesets/<game>/` | Plain YAML, data only, with a README naming each file |
| `<game>-original-vs-ours.md` | What matches the original, what does not, what is still a guess |
| A short honest status | What works and what does not |

Submissions arrive as a pull request against `github.com/lxcom83/rabblings-engine`, or as a zip of the module plus a patch against a named commit.

**By submitting work to the engine, you agree that the engine owner may use, change and relicense it in any way, and you confirm it is your own work, or work you have the right to submit, with every third-party part named.** Your contribution is still published under PolyForm Noncommercial 1.0.0 for everyone else. The same terms are kept in `CONTRIBUTING.md` in the engine repository.

- **You keep the copyright in what you wrote.** You give the engine owner a permanent right to use, change and relicense it; you do not hand over ownership, and you may use your own work elsewhere.
- **These terms apply to work that is accepted.** Work that is rejected, or that you withdraw before it is accepted, is not used and stays yours alone. Once work has been accepted, the permission cannot be taken back.

### What the review checks

1. **Licence.** Nothing derived from an incompatible source. No assets shipped, except the one cover image allowed on a game's card.
2. **Security.** No `eval`. No network calls while loading or playing, except to the engine's own files, and nothing fetched from outside hosts (the exceptions are under "The network rule, in full"). Any text read from the player's files, a mod, a save or another player is escaped before it reaches the page (see "Fixed limits").
3. **Robustness.** Parsers fail cleanly on damaged input. Feed them corrupt files in bulk and confirm nothing hangs: for each format, at least an empty file, a file cut short at every point in its header, a file with every length and count field set to its largest value, and a few hundred files with random bytes changed. Each must end in an error in words within a second or two, never a hang, a crash or a blank screen. Zips are checked against "Fixed limits". A game whose tests predate this standard is brought up to it when the game is next opened.
4. **Tests.** The game's own tests pass, and so does every other game's.
5. **Shared resources.** Used wherever possible; no private copies.
6. **Faithfulness.** The comparison against the original is real and current, and every guess is marked. The reviewer looks at the matched pictures, not only the list of them. They are sent to the reviewer privately, never attached to a pull request.
7. **Modding.** Ruleset present and data only. Nothing from a mod is ever run as code.

### Rejected outright

- Any asset from the original game, however it is licensed, except the one cover image allowed on a game's card.
- Code derived from an incompatible licence.
- `eval`, anything that uploads a player's files, or a network call while loading or playing other than to the engine's own files. The exceptions are under "The network rule, in full".
- A ruleset with art, audio, descriptions, story text or binary data in it.
- Anything that runs code from a mod.
- A private copy of something the shared layer already provides.

### The network rule, in full

The engine makes no network calls while loading or playing, except to fetch its own files. Four things are outside that rule because the player starts them: following a link to a store, signing in, syncing saves to their own account, and playing a multiplayer match. A multiplayer match may reach two outside services and no others: the Rabblings account service, which introduces the players and carries turn-based moves, and one address-lookup service (see "Multiplayer").

- **"Its own files" means files served from the engine's own address.** Scripts, fonts and styles fetched from anyone else's servers are not the engine's own files, even when free and well known. They are copied into the engine and served from there.
- **No outside analytics or tracking,** on any engine page.
- **The site's own page counter** may count that a page was opened. It runs once when the page opens, never while a game is loading or playing, and never sends anything about the player's files, saves or mods.
- **Known gap, to be closed:** two pages still fetch fonts from an outside host: the engine page on the website, which takes them with the site's own header, and `tiling/`. New work must not add to the list. Each page is brought into line when it is next opened, and struck from this list in the same change.

### Going live

Fixes are applied, the reviewer confirms, and **the engine owner decides when it goes live.** Nothing ships because it is finished. It ships because it is finished, reviewed and approved.

### The progress page is updated with every release

**The engine page links to one progress page that shows, for every listed game, how far it has come:** a grid of every game against the same checks (reads the files, plays like the original, checked side by side, Rabblings extras, rules in YAML, mods load, saves, original saves, Rabblings menu, touch, wide and tall screens, controller), each marked done, part done (a small pie showing roughly how much), not started, or doesn't apply. Each game's row opens to show its status in a line, the release it was tested with (GOG release and number, CD or floppy and version, or the player's own disc image), what is still to do, and links to the game and its full page. Under the grid, the four stages are explained in plain words.

- **The figures come from the game's own files, never from memory.** Each game keeps a `progress.yaml` in its own folder: a value for each check (`done`, `none`, `n/a`, or a percentage for part done), the tested-with line, and its status line. The progress page reads these files; nobody types figures into the page itself.
- **Every release updates it.** In the same change as a release, every game the release touched has its `progress.yaml` brought up to date against its original-vs-ours document and its tests, and the progress page is rebuilt. The independent review checks that these figures match the work, as part of the release.
- **A game is listed when the engine owner says so.** A game being built may keep its `progress.yaml` with `listed: false` until then.
- **The figures are honest.** A check is done only when the definition of done for it is met; "part done" is a fair estimate, and a guess is written as one in the game's original-vs-ours document. The engine owner's decision of 29 December 2026.

---

## Definition of done

| Item | Done when |
| --- | --- |
| Path A — new game | Plays start to finish from its zip; nothing outside the YAML format; suite passes |
| Licence | Finding recorded; nothing derived from an incompatible licence; no asset shipped, except the one cover image allowed on a game's card |
| Stage 1 — files | Decoders byte-exact on size *and* consumed length; every decoded picture looked at on a contact sheet; release and version recorded; text decoded through the right code page; tests added; suite passes |
| Stage 2 — playable | Plays through and matches the original side by side, graphics included: screenshots taken at a fixed list of comparison points in the original and in ours, covering every kind of screen and place and every creature and object, each pair analysed with a difference picture, and every difference fixed or listed, and nothing left flagged except items the engine owner has agreed cannot be matched; comparison pictures taken with the badge hidden; original-vs-ours document current and listing what was and was not compared; every guess marked; YAML ruleset shipped with a README; mouse and keyboard and local saves working; engine pages honest |
| Stage 3 — improvements | Modern features present, each optional on the slider; mod loading working; `.rabsave` export and import working; schema, option list and event list published; runs smoothly on phone-class hardware |
| Stage 4 — UI and devices | Full touch support on every Rabblings screen; the original's own interface kept wherever possible, with the devices it needs stated; laid out for wide and tall screens on the Rabblings side, Classic kept at its own shape; shared interface skin on the Rabblings setting, original screens kept on Classic; controller and touch working from the shared icon set; playable on a phone; access rules met |
| Shared resources | Used wherever possible; anything separate is justified and unique to the game |
| Feature placement | At the narrowest layer that serves it; promoted, never duplicated |
| Engine page | One short card for the series: its name, one honest status line, one button, and no block of text. No files taken on the engine page. Every game past Stage 2 listed. No original asset, except the one cover image allowed on a game's card. Store link checked within the last year |
| Loading screen | The shared screen, the same in every game. At the top: full status, what to bring, where to buy. Three steps: load your game, load mods, choose how to play (one Original / Rabblings toggle, with the note and badge under it saying it can be changed in the game). Shows what was found and what is missing. Tells the player about the badge |
| Manual | The original's manual and help files open in the menu from the player's own copy, and one search covers them all; "Add manual" where there is none; nothing of them in the repository or on the site. New games by Stage 3; a game already here in its next update |
| Testing tools | A Testing tab in the shared menu: Debug, God mode and Go to, off at every start, never counted as a real career, tested. New games from Stage 2; a game already here in its next update |
| Badge and menu | The Rabblings badge in every game from Stage 2, reachable by mouse and key, and by touch and controller from Stage 4; one shared menu; the game fully paused while it is open (except in a multiplayer match); keys remapped and every setting changed from it mid-game, taking effect the moment Apply is pressed; no setting out of its reach |
| Modding | Stage 2: ruleset published, singly and zipped, with a README, ids permanent. Stage 3: mods load as data only; schema, option list, event list and the ids of the original's scripts a mod may switch off published; mod settings and device needs honoured; website modding pages updated. A game already live is brought up to this when it is next opened |
| Saves | Local store from Stage 2; `.rabsave` export and import from Stage 3; nothing silently discarded. Original saves loaded from Stage 3, and written back where the format allows, with the round trip tested |
| Multiplayer | Optional. Where built: costs nothing and cannot start a bill; moves only; every machine reaches the same result, with drift caught; fails in words when a service is full, asleep or unreachable |
| Assets | Every picture, model and sound made for it is in the modder art library, or listed as held back with the reason |
| Errors | Every failure reported in words, from the first line of code |
| Review | Independently reviewed; live only on the engine owner's say; each touched game's `progress.yaml` and the progress page brought up to date in the same release |