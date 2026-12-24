# Interface skins (shared)

Interface art every game can use: toolbar icons, touch buttons, condition badges, frames, panels, checkboxes, cursors. It lives here, apart from any one game, so games and mods can share or swap it.

- `skin.js` gives buttons pictures: `data-icon="touch/attack"` on a button, then `RabSkin.apply()`. Add `data-icon-text` to keep the label beside the picture. A missing picture leaves the label.
- `skins/bronze/` painted bronze and iron, the default (icons, touch, conditions, frames, pieces). WebP with transparency.
- `skins/pixel/` the pixel-art set for a Classic look. PNG.
- Each skin's `pieces.json` lists its pieces and their sizes.

The pieces were cut from artwork sheets drawn on a flat magenta background with `tools/cut_ui_sheet.py` (`python3 tools/cut_ui_sheet.py sheet.png outdir name1,name2,...`). The prompts for new sheets are in the project's UI art list.

## The Rabblings badge and menu (`menu.js`)

Every game shows the bronze letter badge in the top right corner and opens the one shared menu from it (Master Rules 1.9).

- **Open it** with the badge, with the menu key **`** (Backquote, the key left of 1, the same in every game and never remappable), or with a controller's Menu button.
- **Tabs**: How it plays (the Classic / Rabblings slider, its options and difficulty), Controls, Sound and screen, Saves, Mods. A tab a game has nothing for yet is left out.
- **Paused**: the game's `pause()` and `resume()` hold its clock, timers and creatures; the menu also suspends every sound context on the page (load `menu.js` before the game's own scripts). No key reaches the game while it is open.
- **Apply means now**: every change is a draft until Apply. Resume or Leave with changes not applied asks first.
- **Controls**: with `pad:true` the tab shows and changes the shared controller module's actions (`input/pad.js`): two keys and two controller buttons each, the touch buttons choice, and "Back to the usual controls". The old Controls panel now opens this tab.
- A game adds its entries with `RabMenu.create({...})`; see the top of `menu.js`. Today: `thunder/tmenu.js`, `quarantine/qmenu.js`, `underworld/uwmenu.js`, `doom/drabmenu.js`, `xeen/xmenu.js`.
