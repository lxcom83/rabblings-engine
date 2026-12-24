# Interface skins (shared)

Interface art every game can use: toolbar icons, touch buttons, condition badges, frames, panels, checkboxes, cursors. It lives here, apart from any one game, so games and mods can share or swap it.

- `skin.js` gives buttons pictures: `data-icon="touch/attack"` on a button, then `RabSkin.apply()`. Add `data-icon-text` to keep the label beside the picture. A missing picture leaves the label.
- `skins/bronze/` painted bronze and iron, the default (icons, touch, conditions, frames, pieces). WebP with transparency.
- `skins/pixel/` the pixel-art set for a Classic look. PNG.
- Each skin's `pieces.json` lists its pieces and their sizes.

The pieces were cut from artwork sheets drawn on a flat magenta background with `tools/cut_ui_sheet.py` (`python3 tools/cut_ui_sheet.py sheet.png outdir name1,name2,...`). The prompts for new sheets are in the project's UI art list.

## The Rabblings badge and menu (`ui/menu.js`)

Every game shows the badge and opens the same menu (Master Rules, "The Rabblings badge and menu"). To add it to a game:

1. Load `../ui/menu.js` in the game's page, before `../ui/loadscreen.js`. The loading screen then shows its note about the badge by itself.
2. Call it once, when the page starts:

```
const MENU = RabMenu.create({
  game: 'mygame', title: 'My Game',
  how: HOW,                         // the game's RabOptions.game(...); leave out if it has no improvements yet
  pause(){ paused = true; },        // stop game time, creatures, timers, animations and held keys
  resume(){ paused = false; },      // carry on exactly where it was
  settings: [                       // anything else the player may change; tab is 'how', 'controls' or 'sound'
    {id:'music', tab:'sound', label:'Music', type:'range', min:0, max:10, def:8, get:()=>SET.music, set:v=>setMusic(v)},
    {id:'subs',  tab:'sound', label:'Subtitles', type:'toggle', def:true, get:()=>SET.subs, set:v=>setSubs(v)}],
  saves(box){ /* draw the saves, export and import into box */ },
  mods: {list:()=>MODS.map(m=>m.name), report:()=>REPORT},
  ownMenu(){ /* open the original game's own menu, if it has one */ }
});
```

- **`set(v)` must take effect at once and keep the value.** It is called when the player presses Apply, not before.
- **`pause()` must stop everything,** and the game must not read keys while paused: the menu already keeps key presses from reaching the page.
- **F10 opens the menu in every game** and cannot be remapped. Do not use F10 for anything else.
- **A tab the game gives nothing for is left out.** Do not add empty settings to fill one.
- **Do not build a second settings screen.** Move what the old one held into `settings`, then remove it.
- Controls are the shared set-up panel of `input/pad.js`; the Controls tab opens it when the game has called `RabPad.setup`.
- `quarantine/qmain.js` is the working example.
