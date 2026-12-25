# World of Xeen: its options

Every option on the settings panel, for World of Xeen and Swords of Xeen, with the values it may have: `c` is Classic (as the game was made), `r` is Rabblings.
Written by `tools/xeen_options.js` from the panel itself. The shared mod loader does not honour a mod's `settings:` block yet; when it does, these are the names to use until the engine has
one list for every game. The keys belong to the player: a mod's choice for them will be passed over.

| Option | What it is | `c` | `r` |
|---|---|---|---|
| `screen` | Screen layout | Xeen frame | Full screen |
| `art` | Pictures | Original | Sharper |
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
| `wide` | Full screen layout | Toolbar | Widescreen |

`diff`, the difficulty, is one of `story` (Story), `adventurer` (Adventurer), `classic` (Classic), `expert` (Expert). With `fight: r`, monsters whose `hates` is 15 (they go for everybody) strike the whole party on `classic` and `expert`, one hero on `story` and `adventurer`. `wide` counts only with `screen: r`, `torch` only with `light: r`, `foes` only with `fight: c`.
