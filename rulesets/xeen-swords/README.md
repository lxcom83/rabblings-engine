# Vanilla Swords of Xeen ruleset

What Swords of Xeen changes from World of Xeen, as YAML. The game first reads `../xeen`, then lays these files over it, then any mods. Pictures, sounds, maps,
scripts and story come from the player's own files.

| File | What it holds |
|---|---|
| `items.yaml` | Its own six weapons, its quest items |
| `spells.yaml` | What its guilds teach |
| `monsters.yaml` | All 151 of its monsters, `swords_0` to `swords_150` |

Built by `tools/xeen_ruleset.py` from the player's own copy (its `XEEN.DAT` and `SWRD.CC`). Everything not listed here (materials, armour, spell costs, stat bonuses)
is the same in both programs. Version 2 added the monsters.

A mod for this game only says `game: "xeen-swords"` in its `metadata.yaml`; one for World of Xeen only says `game: "xeen"`; without either it is laid over both.
