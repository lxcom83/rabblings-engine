# World of Xeen: its options

Every option on the settings panel, for World of Xeen and Swords of Xeen, with the values it may have: `c` is Classic (as the game was made), `r` is Rabblings.
Written by `tools/xeen_options.js` from the panel itself. These are the names for the `settings:` block of a mod's `metadata.yaml`, until the engine has one list for every game:

```
settings:
  slider: classic       # every option below at once: classic or rabblings; what follows is laid over it
  light: "r"            # or "rabblings"
  panels: "floating"
  diff: "expert"
  required: [light]     # optional: the player is told when he changes one of these
```

They hold while the mod is loaded. The player may change any of them (they are marked M in the Rabblings menu, and one button under Mods puts them back); his own settings are kept apart
and come back when the mod is gone. Of several mods the last loaded wins. What is unknown or not allowed is left out and named in the load report with its line. `keys`, sound, music, speech
and its text belong to the player: a mod's choice for them is passed over.

| Option | What it is | `c` | `r` |
|---|---|---|---|
| `screen` | Screen layout | Xeen frame | Panels |
| `art` | Pictures | Original | Sharper |
| `wear` | Surfaces | As drawn | Weathered |
| `look` | Looking | Fixed | Free look |
| `move` | Moving | By square | Free walk |
| `light` | Light in dungeons | Dark | Lit |
| `looks` | Light and shadow | Original | Modern |
| `torch` | Torchlight | Even | Torchlight |
| `map` | Map | Explored | Whole map |
| `health` | Health | Gems | Numbers |
| `fight` | Combat | Fight menu | Alt-combat system |
| `foes` | Monsters in a fight | Line up | Stay put |
| `face` | When something attacks | Turn to face | Show where |
| `films` | Films and title screen | Shown | Skipped |
| `keys` | Keys | Xeen keys | Alt-combat keys |

`diff`, the difficulty, is one of `story` (Story), `adventurer` (Adventurer), `classic` (Classic), `expert` (Expert). Monsters whose `hates` is 15 (they go for everybody) strike the whole party on `classic` and `expert`, one hero on `story` and `adventurer`. `panels`, how the panels stand (it counts only with `screen: r`), is `framed` or `floating`. `torch` counts only with `light: r`, `foes` only with `fight: c`.

Retired, and still read: `wide` (Full screen layout). Its `c`, the toolbar, now means `panels: floating`, its `r` `panels: framed`.
