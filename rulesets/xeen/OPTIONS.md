# World of Xeen: its options

Every option on the settings panel, for World of Xeen and Swords of Xeen, with the values it may have: `c` is Classic (as the game was made), `r` is Rabblings.
Written by `tools/xeen_options.js` from the panel itself. The shared mod loader does not honour a mod's `settings:` block yet; when it does, these are the names to use until the engine has
one list for every game. The keys belong to the player: a mod's choice for them will be passed over.

| Option | What it is | `c` | `r` |
|---|---|---|---|
| `screen` | Screen layout | Xeen's own frame | The whole window |
| `art` | Pictures | Original pixels | Smoothed or upscaled |
| `look` | Looking | Straight ahead | Free look |
| `move` | Moving | Square by square | Free walking |
| `light` | Light in dungeons | Dark until Light is cast | Always enough to see |
| `looks` | Light and shadow | As the game drew them | Modern looks |
| `torch` | Torchlight | Even light | Torchlight |
| `map` | Map | Explored squares | Whole map |
| `health` | Health | Gems | Numbers |
| `fight` | Combat | Fight menu | Day of the Destroyer style |
| `foes` | Monsters in a fight | Line up in front of you | Stay where they are |
| `face` | When something attacks | Turn to face it | Show where it is |
| `films` | Films and title screen | Shown | Skipped |
| `keys` | Keys | Xeen keys (WASD) | Day of the Destroyer keys |
| `wide` | The whole window | Simple toolbar | Widescreen |

`diff`, the difficulty, is one of `story` (Story), `adventurer` (Adventurer), `classic` (Classic), `expert` (Expert). `wide` counts only with `screen: r`, `torch` only with `light: r`, `foes` only with `fight: c`.
