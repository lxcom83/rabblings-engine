# Interface skins (shared)

Interface art every game can use: toolbar icons, touch buttons, condition badges, frames, panels, checkboxes, cursors. It lives here, apart from any one game, so games and mods can share or swap it.

- `skin.js` gives buttons pictures: `data-icon="touch/attack"` on a button, then `RabSkin.apply()`. Add `data-icon-text` to keep the label beside the picture. A missing picture leaves the label.
- `skins/bronze/` painted bronze and iron, the default (icons, touch, conditions, frames, pieces). WebP with transparency.
- `skins/pixel/` the pixel-art set for a Classic look. PNG.
- Each skin's `pieces.json` lists its pieces and their sizes.

The pieces were cut from artwork sheets drawn on a flat magenta background with `tools/cut_ui_sheet.py` (`python3 tools/cut_ui_sheet.py sheet.png outdir name1,name2,...`). The prompts for new sheets are in the project's UI art list.
