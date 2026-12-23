# Rabblings Engine — Master Rules

> **This is a copy of version 1.7.** The master copy is kept by the engine owner. If this copy and the
> master ever disagree, the master wins. Copies are replaced whole when the version changes; never edit one.

**Status:** the master set of rules for the Rabblings Engine. Version 1.7, 23 December 2026.
**Master copy:** the file in the engine owner's Google Drive (Rabblings Master Files / Games and
engine). Any other copy, including one on the website or in a project, is a copy and says which
version it is. Only the engine owner approves a change, and every change raises the version.
**Supersedes:** every earlier integration or "adding a game" document. Where another document
disagrees with this one, this one wins.
**Audience:** anyone adding to the engine or changing it, including an AI working on its own.
This document is self-contained; you should not need another one to follow it.

---

## Mission

**We preserve old games and bring them to the next generation.**

We do this with respect for the people who made them. Every player plays from a copy they own,
bought where the game is still sold, so the rightful owner is paid. The engine adds to a game;
it never replaces the purchase. We are not here to undermine anyone's work. We are here to keep
it alive.

## Vision

- **Old games stay alive when people can keep playing them and keep changing them.** A game
  nobody can run has already expired. A game nobody can modify has an expiry date.
- **One engine, many games.** Each game is first made to play exactly as it did. Then every
  game gains the same optional improvements together, built once and shared.
- **Open to modders.** Each game's rules are published as plain YAML files that anyone can read
  and override, in the way OpenXcom does it. Levels become editable too, once the engine has a
  unified level format and an editor.
- **Faithful by default.** The player chooses how modern the game feels. "Classic" always
  behaves as the original did.

## Scope

**This document covers:**

- bringing an existing older game into the engine, played from the player's own copy (Path B)
- building a brand-new game on the engine (Path A)
- the shared code every game uses
- modding, saves, the loading screen and the engine page
- how work is reviewed and when it goes live

**This document does not cover:**

- the Rabblings world, its stories or its lore
- art direction for the engine's own artwork
- the website beyond the engine pages
- any individual game's status. Those live in each game's own import document.

**What the engine ships:** our own code, our own art, and the YAML rulesets.
**What the engine never ships:** any art, audio, text, level or file from another company's
game. The player always supplies those from a copy they own. The one stated exception is a
small cover image on the engine page (see "Game assets").

---

## The rules on one screen

Every item is explained further down. If you read only one section, read this one.

1. **The owner gets paid.** Every player brings a copy they own. Nothing from an original game
   is ever shipped, hosted or bundled by us, except the one cover image allowed on a game's card.
2. **Playable first.** A game plays the same as the original, tested side by side, before any
   improvement is added.
3. **Licence before code.** Record what you read to learn the game. Learn from the player's own
   copy and the original running, not from someone else's rewrite of it.
4. **Use the shared resources wherever possible.** Build something separate only when the shared
   version cannot do the job, and then extend the shared version if you can.
5. **Decode byte-exact, with tests,** and compare against the original from day one.
6. **Every guess is marked.** Where the original's behaviour is not yet known, our stand-in is
   labelled "(ours)" and listed in the game's original-vs-ours document.
7. **One card per series.** The engine page describes and opens a game. Files are loaded on the
   game's own loading screen, in two steps: load your game, then load mods.
8. **Features live at the narrowest layer that serves them** (engine, series or title) and are
   promoted, never copied.
9. **Improvements are optional,** on the Classic / Rabblings slider.
10. **Moddable.** A data-only YAML ruleset for every game, overridden by mods the player loads.
    Mods are data too: never code.
11. **Saves** are kept locally, can be exported and imported as a file, and carry a version.
12. **Fail in words.** Every error reaches the player as a plain sentence, never a blank screen.
13. **Reviewed before it is added. Live only when the engine owner says so.**

---

## The four stages

Every imported game moves through the same four stages, in this order. A game can be live and
honestly described well before Stage 4, but it is only called finished after it.

| Stage | Name | What it means |
| --- | --- | --- |
| **1** | Read the files | Decoders for the game's formats, with tests |
| **2** | Playable in our engine, the same as the original, tested | The gate. Checked side by side against the original running. The YAML ruleset is due here |
| **3** | User-friendly improvements and Rabblings slider options | Modern features, each optional. Mod loading and save export arrive here. Runs smoothly on phone-class hardware |
| **4** | UI, controllers and other devices | The shared interface skin, controller support, phone and tablet touch controls. Playable on a phone |

**Improvements are built once, for every game together.** Do not write a modern feature inside
one title's code. It belongs in the shared layer, or in the series layer when it only makes
sense for one series (see "Where a feature lives").

**Classic always keeps the original.** Whatever Stages 3 and 4 add, the Classic setting still
shows the original's own screens and plays by the original's own rules.

**Until a game passes Stage 2, the engine's own pages must not call it supported, playable or
emulated.** Say what works and what does not, in the player's terms.

---

## Game assets: always the player's own copy

**The engine ships no art, audio, maps, text or level data from any other company's game. The
player supplies their own files by folder pick, file pick or drag-and-drop.**

This rule does not bend for any of the following. Each is a trap that has caught projects
before.

- **Freeware, shareware or a free download.** Free to obtain is not licensed to redistribute.
  Being able to download something says nothing about your right to ship it.
- **Open-sourced code.** A company releasing its source does not necessarily release the art,
  music and level data with it. Check what the licence covers, asset by asset, before assuming.
- **Convenience.** No auto-download, no bundled starter assets, no mirroring, no fetching from
  an archive, no "we'll include the demo so people can try it".

**The player's files are never stored.** Read them in the page. Never upload them, never cache
them, never write them to disk or browser storage. Two things are not storage in this sense:
remembering *where* a folder is (a permission handle, not the bytes), and a level or art export
the player asks for, which is written to their own machine (see "Levels" and "Art and audio").

**One exception: cover art on the engine page.** A game's card may show one small image of its
original cover, only to identify the game, beside the link to where it can be bought. Nothing
else from an original game is ever shown or shipped. The image is removed at once if the
rightful owner asks. This is the engine owner's decision and an accepted risk; it is not a
licence to add screenshots or in-game art.

**If in doubt, require the upload.** It costs the player one folder pick.

---

## Licence: where the knowledge comes from

Everything contributed ships under **PolyForm Noncommercial 1.0.0**.

**Allowed:** learning a game's formats and rules from the player's own copy. That includes its
data files, its program, and the original running. We read, we understand, and then we write
our own code. This is our position under the law as it stands; if the law changes, this rule is
revisited.

**Not allowed:**

- copying the original program's code
- pasting in decompiler output or anyone else's source
- tracing, sampling or lifting anything

**Other people's rewrites and decompiles.** Going forward, we do not learn a game from someone
else's rewrite or decompile under an incompatible licence. A copyleft licence forbids adding
restrictions, so nothing derived from such a project can ship under PolyForm Noncommercial. We
learn the game from the player's own copy and the original running. If there is truly no other
way to get a fact, ask the engine owner first and record it in the licence statement.

**Older work is checked when it is next opened.** Where existing code says it followed such a
project, its position is "unchecked", not "fine". When that game is brought up to this
standard, the code is compared, and anything shaped like the other project is rebuilt from the
game itself.

**Why this matters.** A loader was once submitted that had been "made by reading" a copyleft
decompile. Its scripts matched that project's code step for step and dozens of its addresses
matched that project's list. The whole derived portion had to be rebuilt from scratch from the
game's own program. Code written from someone else's source copies its shape: the same names,
the same order of steps. Code written from the game itself has none of that to copy.

**Disclose up front.** Each game's import document records what was read, what was used and
what was written by us, with a short record of the tools used and how each format and rule was
worked out, so a review does not rely on anyone's memory. A declared dependency can be worked
around; a discovered one means a rewrite. Where a third-party project is credited, that credit
is deliberate and its licence was checked first.

---

## Shared resources

**Use the shared resources wherever possible. Build something separate only when the shared
version cannot do the job, and then extend the shared version if you can. A game keeps its own
code only for what is truly unique to it, such as how its world is stored.**

A thin per-game adapter is fine. A second copy of something the engine already provides is not.

### What exists today

| Module | Covers |
| --- | --- |
| `audio/opl.js` | OPL2 / AdLib synthesis |
| `audio/miles.js` | Miles Sound System |
| `audio/mixer.js` | Mixing and playback |
| `audio/voc.js` | VOC sample decoding |
| `input/pad.js` | Controllers, key and button remapping |
| `mod/yaml.js` | YAML reading |
| `mod/modfolder.js` | Mod overrides (being upgraded to the layout in this document) |
| `import/iso.js` | CD images and loose CD files |
| `import/doom/wad.js`, `wadmesh.js` | WAD reading and mesh building |
| `ui/options.js` | Options screen, including the Classic / Rabblings slider |
| `ui/battlehud.js` | Combat HUD |
| `ui/skin.js` | The shared interface skin and icon set |
| `render/upscale.js` | Sprite and texture upscaling |
| `render/weather.js` | Weather effects |

### What is planned

These are part of the standard, and they are built before the games that depend on them. Until
each one lands, ask the engine owner how to proceed rather than writing a private version.

| Planned piece | Covers |
| --- | --- |
| Shared 3D machinery | The camera, the redraw loop, fitting the picture to the screen, flat pictures that face the player, colour tables, distance fade |
| Mod loader | The "load mods" step, the `MODS` layout, load order and the load report. It replaces the older single `MOD` folder in one deliberate change, with a note telling modders how to move an existing mod across |
| Shared saves | Local store, export and import, versions and migrations |
| Shared text decoder | Old code pages (CP437, CP850 and others) |
| Remembered folders (`lib/gamefolders.js`) | One-click return to a game folder and its usual mods |

### 3D code

- **The general 3D machinery is shared.** Each game supplies only its own world-builder: the
  part that turns that game's level data into walls, floors and objects.
- **Differences that are really settings stay settings.** Eye height, width of view and
  stretched old-monitor pixels are options a game sets on the shared machinery, not separate
  code.
- **No 3D code in a web page.** It lives in a `.js` module, never inline in `index.html`.
- **If a game truly cannot fit the shared machinery, ask before building around it.**

### Rules for all code

1. **Game-specific code stays in the game's folder.** The shared layer never learns a game's
   name. No `if (game === '…')` in `render/`, `audio/` or `ui/`.
2. **Settings go through `ui/options.js`,** one namespaced key per game. Do not invent a new
   storage key.
3. **Keys are read through `input/pad.js` from the start,** so Stage 4 adds controllers and
   touch without rewriting a game's controls.
4. **Tests are not optional.** Add the game's test file to `tests/`. The whole suite must still
   pass.
5. **No breaking change to a shared module without a migration note.** Say what changed, which
   games use it, and how each one moves across.
6. **If these rules do not cover your case, ask before inventing.** A new shared module is a
   decision for the engine owner, not for the game being added.

---

## Path B — bringing an older game into the engine

### Before any code: the licence check

Record the finding in the game's import document before building anything. See "Licence"
above.

### Stage 1 — Read the files

Write decoders for the game's formats, with tests over hand-made data.

- **Verify byte-exact.** Check the output size **and** the input consumed. Never accept "it
  renders". A decoder once used a repeat count one too high: it filled the buffer correctly
  and sheared every image, and only the consumed-length check caught it.
- **Say which release you built against.** Different releases of the same game differ in file
  names, layout, version and sometimes content. Record the release and version in the game's
  import document and in its `FORMATS.md`.
- **Make the loader forgiving.** Recognise files by what they are, not only by name. Treat file
  names as case-insensitive.
- **Unknown versions.** If the player's copy is a version you have not tested, say so and carry
  on if you can. If you cannot read it, say which version it is and which ones work.
- **Decode text deliberately.** Old games store text in old code pages, not in anything a
  browser assumes. Decode every string through the right code page, using the shared decoder.

**Done when** maps, art, sound and text all load, text reads correctly in every language the
release ships, and the tests pass.

### Stage 2 — Playable in our engine, the same as the original, tested

The game runs start to finish and matches the original side by side: start-up order, first
view, numbers, timing. Mouse and keyboard work as the original's did. Basic saving works. The
game's YAML ruleset exists, because the game cannot run without it.

**Done when** a player who owns the game can play it through and recognise it, and the
original-vs-ours document lists what was compared and what was not. **This is the gate.**

### Compare against the original, constantly

**Run the original beside what you have built and compare them. Start in Stage 1; do not save
it for the end.** The original is the specification, and it is sitting right there.

**Keep a `<game>-original-vs-ours.md` document** from day one. Every known difference goes in
it, so nothing is carried only in someone's head.

**Say how much was compared.** The same document lists which screens, maps and rules were
checked against the original and which were not. "Only the opening was compared" is an honest
entry. Silence is not.

**Mark every guess.** Where the original's behaviour is not yet known and we use a stand-in:

- label it "(ours)" where it lives, in the ruleset or the code
- list it in the original-vs-ours document
- replace it when the original's behaviour is read, and mark the replacement "(game)"

**What to compare, roughly in order of how much it catches:**

| Check | How |
| --- | --- |
| Start-up order | Every screen from launch to the first playable moment, in sequence |
| Fixed screens, pixel for pixel | Character creation, the first map's opening view |
| Numbers on screen | Starting health, money, carried weight and the like |
| Rules | Read from the original's own program and data where they cannot be seen on screen |
| Audio | Not by ear. Compare spectrograms and pitch content |
| Movement and timing | Walking speed, animation rates |

**Two traps.**

- *Version mismatch produces false differences.* Confirm you are comparing the same version
  before chasing anything.
- *Timed key presses through an emulator are unreliable.* Visual and numeric comparisons can be
  trusted. Treat timing results as soft and verify them another way.

Where one emulator will not run the original faithfully, use whatever does. The rule is
"compare against the original", not "use one particular tool".

### Stage 3 — User-friendly improvements and Rabblings slider options

Only after Stage 2. Free movement, widescreen, a better map, a quest journal, sharper sprites,
modern combat options and the like.

- **Every one is optional, on the Classic / Rabblings slider.** Classic behaves as the original
  did. No feature is always on.
- **Mod loading arrives here.** See "Modding".
- **Save export and import arrive here.** See "Saves".
- **Speed work happens here.** The game runs smoothly on phone-class hardware, even though
  touch controls do not arrive until Stage 4. See "Treating the player properly".
- **New screens use the shared skin from the start.** A screen the original never had, such as
  a quest journal, is drawn with the shared interface skin, not a one-off look.

### Stage 4 — UI, controllers and other devices

- **The shared interface skin,** as the Rabblings setting. Classic always keeps the original's
  own screens.
- **Controllers,** through `input/pad.js`, with the key and button set-up screen.
- **Phone and tablet touch controls,** as on-screen buttons declared `data-icon="touch/<name>"`
  and drawn by `ui/skin.js`. Buttons meet a minimum size that a thumb can hit.
- **Remapping never leaves a control unreachable.** If two actions are given the same key or
  button, say so and keep the old setting until the player resolves it.

**Use the shared artwork that already exists.** If the icon set does not cover what a game
needs, raise it. Do not draw a substitute, fall back to a text label or an emoji, or borrow an
icon that means something else. Put the missing icon on that game's art-needed list. Interface
art is commissioned as generic Rabblings stock and joins the shared skin, so one request serves
every game that follows.

---

## Path A — building a new game on the engine

**Format.** Plain YAML: one `game.yaml`, one `maps/<id>.yaml` per map, optional
`events/<id>.yaml`. Zip it and load it with "Load .zip" in the map builder. The engine's
"Making games" page has the hard rules, a working template and a checklist.

**Map format.** One format, versioned additively, **never forked**. Each map declares a
`model:` and the loader dispatches on it. New capabilities arrive as optional fields; absent
means old behaviour, and a loader that does not know a field ignores it.

**Creatures.** The engine has art for these: gnawling, kilnborn, cinderling, warden,
weaveleech, tallyman, kilnking, bloatmaw, flenser, hollowed, wretchmonger. A name outside that
list is not drawn unless the game brings its own creature, with its own art, in its YAML.

**Art.** Must be yours or the engine's. Nothing traced, sampled or lifted from another game.

**Done when** the game plays start to finish from its zip, with no file outside the format, and
the test suite passes.

---

## The engine page and the loading screen

### One card per series

A game with more than one title in its series is listed once, under the series name. The card
tells the truth in five parts:

1. **The series name,** and which titles in it are covered.
2. **An honest status line.** What works today and what does not, in the player's terms.
3. **What the player needs to bring.** The exact files or folder, by name.
4. **Where to buy it,** where the game is still sold. This sends buyers to the rightful owner.
   We take no money and no cut from the link.
5. **One button to open it.**

**Every game that has passed Stage 2 is listed.** Once a game passes the Stage 2 gate and is
approved to go live, it gets its entry in the engine page's list of games in the same change.
A live game is never left reachable only by a direct address. A game that has not passed
Stage 2 may be listed too, but only labelled as an early test, with its status line saying
what works and what does not.

**Store links are checked once a year.** Every card's link is opened and confirmed to still
lead to the rightful owner's own listing. A dead link is fixed or removed.

**If no licensed seller exists,** the card says "No licensed seller could be found" and leaves
it at that. It never points to an unlicensed download. The player still needs their own copy.

### The loading screen

**Files are loaded on the game's own loading screen, not on the engine page.** It has two
steps.

**Step 1 — Load your game.** The player's own copy.

- Take the files three ways: a folder picker, a file picker and drag-and-drop.
- Accept more than one go. The player can add another folder and the screen updates.
- Show what was found, per title in the series, with required files marked found or missing.
- Let the player choose which title to play. Where titles combine, say so and load them
  together.

**Step 2 — Load mods for this game.** Optional, and skippable with one click.

- Take one or more mod zips or folders, in more than one go.
- List the mods found and the order they will apply in.
- Report any broken file in a plain sentence, and carry on with the rest.

**Both steps:**

- Offer remembered folders first, so a returning player gets their game and their usual mods
  back in one click.
- Say plainly what happens to the files: read in the page, never uploaded, never stored. If
  folders are remembered, say that the location is kept and the files are not.

Because mods load in their own step, it does not matter whether a game arrives as a folder, a
zip or a CD image. A modder shares only their mod, never a copy of the game.

---

## Modding

**The model is OpenXcom's: YAML files control all the rules.** When a game is brought in, we
create the common YAML files for it. A modder takes a copy of those files, alters them, and
loads their version as a mod.

### Rulesets

- **Every game ships `rulesets/<game>/` as plain YAML,** read from the game itself so the
  rebuilt version behaves correctly. The engine loads it at every start. It is due in Stage 2.
- **Each ruleset carries a version number,** raised whenever its contents change.
- **Data only.** Numbers and rules: creatures and their values, items, spells, characters,
  which music plays where. No art, no audio, no embedded files, no base64, ever.
- **Names and short labels are allowed.** Items, spells, creatures, characters and short
  on-screen phrases may be listed, so modders can change them.
- **No descriptions, story text or dialogue.** Those are read from the player's own files as
  the game runs.
- **A README beside it** names each file and what it controls.
- **The file set is per game.** Ship what that game's rules need. `characters.yaml` and
  `spells.yaml` are a reasonable floor.
- **Published on the engine page,** each file singly and as one zip.

The YAML describes and references; it does not carry. A reference can be pointed somewhere
else. A blob cannot.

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

- **A mod is data, never code.** YAML, levels, art and audio only. The engine never runs
  anything from a mod.
- **A mod never contains the original game's files unchanged.** Untouched art, audio and text
  always come from the player's own copy.
- **A mod may contain reworked material:** a level that began as an export of an original one,
  or art the modder exported and recoloured or reworked. See "Levels" and "Art and audio".
- **`MODS` holds one subfolder per mod.**
- **Matching is by file name.** A YAML file in a mod lays over the ruleset file of the same
  name.
- **Merging is by `id`.** Within a file, a list whose entries carry an `id` merges entry by
  entry. An existing `id` changes only the values written. A new `id` adds an entry. Anything
  without an `id` replaces the default outright.
- **Deleting an entry.** An entry with an `id` and `delete: true` removes that entry.
- **Keep only what you changed.** A modder starts from a copy of our file. We recommend
  deleting every entry they did not touch, because our files are still being corrected against
  the originals, and a full copy would silently undo later fixes. A full copy still loads.
- **Each mod carries a `metadata.yaml`:** `id`, `name`, `version`, `author`, and the ruleset
  version it was built on, so the loader can warn when ours has moved on.
- **The YAML points at resources; it does not contain them.** New levels, music and art sit in
  the mod's own subfolders and are referenced by relative path.
- **New content is added only through mods.** New races, classes and the like come from YAML in
  a mod, never from an in-game button.

### Load order

- **The last mod loaded wins.**
- **Modders set the order with `~` and a number** on the end of the folder name:
  `bigger-monsters~1`, `new-music~2`, `total-conversion~10`. A higher number loads later.
- **Why `~`.** It never needs encoding in a web address, it is legal in folder names on every
  system and inside a zip, and it rarely appears in a real name. `#` would be cut off silently
  wherever a path is treated as a web address.
- **The number is compared as a number, never as text.** As text, `~10` sorts before `~2`.
- **No number** means no stated preference. Those mods load first, in codepoint order of their
  names.
- **Equal numbers** fall back to codepoint order of the name.
- **Digits after the final `~` only.** A folder ending in `~` with no digits, or `~` followed
  by something that is not a number, is a mistake. Say so in the load report; do not guess.
- **Sort explicitly.** Never rely on the zip's own entry order, file dates or a locale-aware
  comparison.
- **Report the resolved order** where the player and the modder can see it: the mods loaded, in
  the order applied, by name and number.
- **A broken file is skipped, not fatal.** It is left out and the reason reported, with the
  line number for YAML. The rest of the mod still applies.
- **Unsafe zips are refused.** The loader rejects any entry whose path leaves the mod's folder,
  any link, and any zip that unpacks beyond a stated size cap, and says why.

### Levels

- **Converting original levels into our format is a core part of modding.** Once the engine
  has a unified level format and a level editor, it will include a tool that converts an
  original level from the player's own copy into our format. Without it there is no level
  modding: it is the only way a modder can see how a level was made and alter it.
- **A level file holds layout only.** It references the game's art, sound and text and never
  contains them, so a level cannot be played without a copy of the original game.
- **A mod may include a level that began as an export.** The modder alters it and loads it as
  part of their mod.
- **We never host exported levels.** The engine and its website do not publish them.
- **What a modder does with an exported level is their own responsibility.**

### Who owns exported and reworked material

- **The rights stay with the original creator.** A level or a piece of art exported from an
  original game, and anything reworked from it, is derived from the original owner's work.
  Exporting or reworking it does not change who owns it.
- **The engine claims no rights in it and grants none.** Our licence covers our own code, art
  and rulesets only.
- **A modder's use of it rests on fair use, in the engine owner's view.** That is an opinion,
  not legal advice, and the law differs from country to country. Each modder is responsible
  for their own use.
- **If the rightful owner objects,** we remove anything of theirs that we control and do not
  argue the point on a modder's behalf.

### Art and audio

- **Exporting original art is part of modding too.** The engine will include a tool that
  exports art from the player's own copy, so a modder can recolour or rework it. It is treated
  the same way as an exported level.
- **A mod may include art the modder has reworked.** It is loaded from the mod's own folder.
- **We never host exported or reworked original art.** The engine and its website do not
  publish it.
- **What a modder does with exported art is their own responsibility.**
- **Recommended, not required:** where a change is only a recolour, ship it as a palette or
  colour table for the engine to apply to the player's own copy. The mod then carries no
  original art at all.

### What the website gains, in the same change

- The game's ruleset files listed, with what each one controls.
- A worked example of overriding one entry by `id`.
- The `MODS` layout, and how levels, music and art are referenced by path.
- A download link to that game's ruleset, singly and zipped.

---

## Saves

**Saving is shared engine behaviour, not something each game invents.** A player should never
be asked to sign in to play.

| Tier | Who | What it is | Stage |
| --- | --- | --- | --- |
| **Local store** | Everyone, always | The live save. Instant, works offline, needs no account | 2 |
| **Save file** | Everyone, no account | Export and import. A backup, and a way between devices | 3 |
| **Account sync** | Signed-in players | Saves kept with the player's Rabblings account | Later |

- **The local store is always the source of truth.** Sync is a copy made afterwards. Play never
  waits on the network.
- **The save file tier must never be skipped.** It survives a player clearing site data, and it
  is the only way a bug report can arrive with the exact state that broke.
- **Keying.** Saves are keyed by game plus a hash of one small identifying file from the
  player's copy. Not the whole game, which may be hundreds of megabytes, and not a folder path.
- **Different releases.** Two releases of the same game may identify differently. When a save
  exists for another release of the same game, offer it; do not hide it.
- **Versioning.** Every save carries a `version`. Migrations live in the shared layer, as an
  ordered chain.
- **What was loaded.** Every save records the ruleset version and the mods that were loaded, in
  order, so a bug report can be reproduced and a missing mod can be named on loading.
- **Never silently discard a save you cannot read.** Say which version it is and what happened.
- **Two devices.** Last write wins on a timestamp, but when the account's save is newer than
  the local one, tell the player and let them choose.
- **The original game's own saves.** Where the format is known, reading them is worth doing as
  a Stage 3 feature, especially between titles in a series.

**The promise on screen:**

> Your game files stay on this device and are never uploaded. Your saved progress is yours, and
> only leaves this device if you ask it to.

Keep that promise literally true.

---

## Where a feature lives: the three layers

Put code at the **narrowest level that serves the need**, and promote it when a second consumer
appears.

| Layer | Serves | Lives in |
| --- | --- | --- |
| **Engine** | Every game | `audio/`, `render/`, `input/`, `ui/`, `mod/`, `import/`, `lib/` |
| **Series** | Every title in one series | the series module |
| **Title** | One game only | a subfolder of the series module |

- **The test:** count what it serves. More than one series means the engine layer. More than
  one title in one series means the series layer. Exactly one title means the title layer.
- **New features for a series go in the series layer,** never in one of its titles.
- **Promote, never duplicate.** When a second series needs a feature, move it to the engine
  layer. Do not copy it sideways.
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
- **Hold a steady frame rate on phone-class hardware.** Smooth is the default; prettier is an
  option.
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
- **Announce shared-layer changes before they land.** A change to `render/`, `audio/` or `ui/`
  lands underneath whoever is mid-flight in a game. Check which branches are active first.
- **Any game can be reopened,** to add something new or to bring it up to this standard. When
  it is, its tests are run again, it is re-checked against the original, and it goes through
  review before going live again.
- **Existing games are brought up to this standard.** Work that predates this document is not
  exempt from it.

---

## Review, and going live

Work is reviewed independently before it is added: by the engine owner, or by an AI reviewing
work it did not write. The reviewer reads the actual branch or patch, not the author's summary,
and checks it against "Rejected outright". Verdicts come back as "safe", "safe with fixes" plus
a list, or "not yet".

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

Submissions arrive as a pull request against `github.com/lxcom83/rabblings-engine`, or as a zip
of the module plus a patch against a named commit.

**By submitting work to the engine, you agree that the engine owner may use, change and
relicense it in any way, and you confirm it is your own work, or work you have the right to
submit, with every third-party part named.** Your contribution is still published under
PolyForm Noncommercial 1.0.0 for everyone else. The same terms are kept in `CONTRIBUTING.md` in
the engine repository.

### What the review checks

1. **Licence.** Nothing derived from an incompatible source. No assets shipped, except the one
   cover image allowed on a game's card.
2. **Security.** No `eval`. No network calls while loading or playing, except to the engine's
   own files. Any text read from the player's files or from a mod is escaped before it reaches
   the page.
3. **Robustness.** Parsers fail cleanly on damaged input. Feed them corrupt files in bulk and
   confirm nothing hangs. Zips are checked for escaping paths, links and oversized contents.
4. **Tests.** The game's own tests pass, and so does every other game's.
5. **Shared resources.** Used wherever possible; no private copies.
6. **Faithfulness.** The comparison against the original is real and current, and every guess
   is marked.
7. **Modding.** Ruleset present and data only. Nothing from a mod is ever run as code.

### Rejected outright

- Any asset from the original game, however it is licensed, except the one cover image allowed
  on a game's card.
- Code derived from an incompatible licence.
- `eval`, anything that uploads a player's files, or a network call while loading or playing
  other than to the engine's own files.
- A ruleset with art, audio, descriptions, story text or binary data in it.
- Anything that runs code from a mod.
- A private copy of something the shared layer already provides.

### The network rule, in full

The engine makes no network calls while loading or playing, except to fetch its own files.
Three things are outside that rule because the player starts them: following a link to a store,
signing in, and syncing saves to their own account.

### Going live

Fixes are applied, the reviewer confirms, and **the engine owner decides when it goes live.**
Nothing ships because it is finished. It ships because it is finished, reviewed and approved.

---

## Definition of done

| Item | Done when |
| --- | --- |
| Path A — new game | Plays start to finish from its zip; nothing outside the YAML format; suite passes |
| Licence | Finding recorded; nothing derived from an incompatible licence; no asset shipped except the one cover image on the card |
| Stage 1 — files | Decoders byte-exact on size *and* consumed length; release and version recorded; text decoded through the right code page; tests added; suite passes |
| Stage 2 — playable | Plays through and matches the original side by side; original-vs-ours document current and listing what was and was not compared; every guess marked; YAML ruleset shipped with a README; mouse and keyboard and local saves working; engine pages honest |
| Stage 3 — improvements | Modern features present, each optional on the slider; mod loading working; save export and import working; runs smoothly on phone-class hardware |
| Stage 4 — UI and devices | Shared interface skin on the Rabblings setting, original screens kept on Classic; controller and touch working from the shared icon set; playable on a phone; access rules met |
| Shared resources | Used wherever possible; anything separate is justified and unique to the game |
| Feature placement | At the narrowest layer that serves it; promoted, never duplicated |
| Engine page | One card for the series: titles covered, honest status, what to bring, where to buy, one button. Every game past Stage 2 listed. At most one small cover image. Store link checked within the last year |
| Loading screen | Two steps: load your game, load mods. Shows what was found and what is missing |
| Modding | Ruleset published singly and zipped; mods load as data only; website modding pages updated |
| Errors | Every failure reported in words, from the first line of code |
| Review | Independently reviewed; live only on the engine owner's say |
