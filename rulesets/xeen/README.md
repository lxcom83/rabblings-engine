# Vanilla World of Xeen ruleset

The rules and numbers World of Xeen plays by, as YAML, the way OpenXcom ships its ruleset. The game's pictures, sounds, maps,
scripts and story still come from the player's own files. Mods override any entry here by its `id`, or add new ones (`mod/MOD-FOLDER.md`).

| File | What it holds |
|---|---|
| `items.yaml` | Weapons (damage dice, price), armour (armour class, price), accessories and other items (price), all 130 materials |
| `spells.yaml` | All 76 spells (spell points, or points per level; gems; which schools) and each school's spell list |
| `monsters.yaml` | All Clouds and Darkside monsters: hit points, armour, speed, attacks, damage and type, resistances, gold, picture, attack sound, and how the special ones are painted |
| `characters.yaml` | The stat bonus table (what a stat of 13 or 18 is worth) and how monsters hit heroes |

Ids are for good: an entry keeps its `id`, and one that goes is marked `retired: true` rather than taken out. `OPTIONS.md` lists the game's options and
their values.

Built by `tools/xeen_ruleset.py` from the GOG release of the game (it checks the version before writing). The tables were found
by following the game's own code: the item screen, the shop and the casting screen. The player reads these files each time it starts.

The tool uses the CD version's program (`WORLD/XEEN.DAT`) when it is there. The tables were first found in the floppy version's; both
hold the same numbers. What each attack spell does is still followed through the floppy program's code.

`../xeen-swords` holds only what Swords of Xeen changes: its monsters, six weapons, its quest items and its guilds.

Version 2 of `monsters.yaml` added `hates`, `sways`, `look` and `growl`.
