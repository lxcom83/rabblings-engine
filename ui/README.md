# Interface skins (shared)

Interface art every game can use: toolbar icons, touch buttons, condition badges, frames, panels, checkboxes, cursors. It lives here, apart from any one game, so games and mods can share or swap it.

- `skin.js` gives buttons pictures: `data-icon="touch/attack"` on a button, then `RabSkin.apply()`. Add `data-icon-text` to keep the label beside the picture. A missing picture leaves the label.
- `skins/bronze/` painted bronze and iron, the default (icons, touch, conditions, frames, pieces). WebP with transparency.
- `skins/pixel/` the pixel-art set for a Classic look. PNG.
- `skins/bone/` roots, bone and carved stone: frame corners and lengths, a compass, portrait ovals, tubes, buttons. WebP.
- `skins/gargoyle/` a dark frame of stone, roots and carved beams: gargoyle corners, lengths for every side, a T piece, a horned head. WebP.
- `skins/hive/` weathered stone and moss: beetle and bone corners with lengths to go between, a low bar, glass tubes standing and lying with four liquids, round buttons in five states, spell slots in four, plates and rows, a round claw button, a thumb ring with its knob, and claw, shell and wisp icons. WebP, sizes in `pieces.json`. First used by Entomorph.
- `skins/spells/` spell effects with clear backgrounds: bolts, orbs, flames, water, wind, stars, a net, skulls, a storm. WebP.
- Each skin's `pieces.json` lists its pieces and their sizes.

The pieces were cut from artwork sheets drawn on a flat magenta background with `tools/cut_ui_sheet.py` (`python3 tools/cut_ui_sheet.py sheet.png outdir name1,name2,...`). The prompts for new sheets are in the project's UI art list.

## The Rabblings badge and menu (`ui/menu.js`)

Every game shows the badge and opens the same menu (Master Rules, "The Rabblings badge and menu"). To add it to a game:

0. The Testing tab every game needs comes from `ui/testing.js`: its first lines show how; add `...TEST.settings` to the settings below.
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
  ownMenu(){ /* open the original game's own menu, if it has one */ },
  leave(){ /* save, then go back to the engine page. If the game could not be kept: return {why, file(), go()} and the menu asks first */ }
});
```

- **A choice that has to wait** (for the end of a fight, say): give `how.waits(k)`, which returns a short sentence while it would wait. The menu shows it before the player chooses. `how.choose` may return a sentence to show instead of "Applied."
- **A mod's settings:** give `how.from(k)`, and `from()` on a row of `settings`, returning a short sentence where a mod made that choice (or an empty string): the row is marked M with the sentence in its popup. `mods.layered()` says whether any are in effect and `mods.meant()` puts them back the mods' way: the Mods tab then has the button. `RabMods.settings` (`mod/mods.js`) reads the mods' `settings:` blocks; the game keeps the player's own apart. Xeen does all of it (`xeen/settings.js`).
- **The badge's place:** a corner of the window, or, where that lies badly with the game's own panels, a box of the game's: `MENU.seat({x,y,w,h}, 44)`. The badge sits in the middle of the box and the whole box can be pressed; the game draws the box. `MENU.seat(null)` puts it back in its corner.
- **`set(v)` must take effect at once and keep the value.** It is called when the player presses Apply, not before.
- **`pause()` must stop everything,** and the game must not read keys while paused: the menu already keeps key presses from reaching the page.
- **F10 opens the menu in every game** and cannot be remapped. Do not use F10 for anything else.
- **Customise:** a setting with `under: 'art'` leaves the first page and sits behind a Customise button beside the option `art` of `how`. Use it for finer choices that belong to one option.
- **Two sliders, never one.** The **Look** slider (Classic to Rabblings, from `how`) is the first thing on How it plays; it holds only how the game looks and the modern help it adds, never anything that makes the game easier or harder. A flight game's difficulty is the **Realism** slider (Low to High) on a Realism tab of its own: give `realism: RabFlyRealism.menu({game, apply: s => { if (fight) fight.realism = s; }})` (`flight/realism.js`). Every realism setting is a row of its own under that slider (short words, hover tips, big enough to tap); the slider sets them all at once and says "Your own mix." when one is changed alone; Apply puts the whole set into effect at once, mid-flight too. A game's own places, figures and extra settings (Red Baron's Start) go in `menu()`'s `places`, `keep`, `start`, `extra`, or a game gives `realism: {settings, places, get(), set(s), ...}` itself (see the comment at the top of `ui/menu.js`).
- **A controller works the whole menu** through `input/pad.js`'s menu mode (the page's `RabPad.setup` lists `.rab-menu`): the d-pad or stick moves between the buttons, LB and RB change tab, A presses. Each slider's ends (the Realism slider's five places) are buttons too, so the d-pad reaches a slider from the tabs and A sets it; Left and Right move a slider that has the focus.
- **Picture styles** (upscaling and smoothing) are the player's choice in every game: `RabUpscale.setting({under, get, set})` of `render/upscale.js` gives the row.
- **Overlays** (wear on walls and doors) are the player's own mix too: `RabWeather.settings({under, get, set})` of `render/weather.js` gives the rows, `RabWeather.wear(kept, material, intensity)` what to draw.
- **Both at once, for a game in 3D:** `render/view3d.js` does all of it. With its own renderer: `LOOK = V.lookRows(HOW, {game, layers: RabWeather.STONE})`, put `...LOOK.rows` in `settings`, and make each texture with `V.texture(canvas, {material:'auto', name})`; every picture is drawn again as soon as the player chooses. A game that draws for itself calls `RabView3D.pictures(THREE, redraw)` and `adopt`s its textures (`ascension/demo/index.html`). The options are `textures` (Pictures) and `RabWeather.OPTION` (Surfaces) in every game, and Classic leaves both off.
- **The mouse belongs to the game:** `create` keeps the browser's right-click menu shut and stops the side buttons leaving the page. The right button cancels or goes back one step: give `cancel()` for whatever Escape would close. A game that uses the right button itself calls `preventDefault()` on `contextmenu` and is left alone.
- **Pausing:** load `lib/clock.js` before every other script; `RabClock.pause()` and `resume()` then stop and start the page's timers, frames and clock, and `hold(true|false)` of `audio/mixer.js` its sound.
- **Saves:** `RabMenu.savesFor({...})` gives `tab` for `saves` and `leave`, which keeps the game before it leaves.
- **A tab the game gives nothing for is left out.** Do not add empty settings to fill one.
- **Do not build a second settings screen.** Move what the old one held into `settings`, then remove it.
- Controls are the shared set-up panel of `input/pad.js`; the Controls tab opens it when the game has called `RabPad.setup`.
- `quarantine/qmain.js` is the working example.

## The turning pad (`ui/turnpad.js`)

On-screen movement for every game that goes by squares: walk, turn a quarter, sidestep, use. `RabTurnPad.create({parent, form, width, step(id)})`, or `hold(id, down)` in place of `step` for a game that walks while a key is down.

- `form: 'round'` for a phone held upright: the wheel `touch/turn-pad`. Up and down walk, the sides sidestep, the upper corners turn, the compass is use, the lower corners are spare. `form: 'keys'` for a phone held sideways: six keys (`touch/key-...`) and two spare ones under them. `pad.set({form, width})` changes one into the other.
- The spare keys are the game's: `spare: [{id: 'run', word: 'Run', icon: 'actions/move'}, null]`, and `pad.spare([...])` at any time, so that a fight can put something else there. Left empty they are blank and do nothing.
- Real buttons, never under 48 pixels, that light when pressed and repeat while held. Call `pad.release()` when a menu opens, so nothing stays held.
- `node tests/turnpad.js` tries both forms.

## bronze.js: a play screen's parts

What the play screens in the bronze skin share, at every size: a hero's card, the purse, action buttons, the plate with an enemy's life, the parchment that words
and choices stand on (the page's `#msg` box while `body` has the class `rab-bronze`), a parchment with a table, and the heroes' page. A layout decides where they
go and gives its own element the classes `rab-play bronze`. World of Xeen has two layouts on it: `xeen/phone.js` and `xeen/wide.js`. How to call each part is at the
top of the file. Checked by `tests/xeen_wide.js` and `tests/xeen_page.js`.

## The Rules download on the loading screen

A game with a ruleset gives `RabLoad.create` its folders under `rulesets/` (`rules: ['doom']`, or several, as Xeen's
`['xeen', 'xeen-swords']`). The loading screen then shows a **Rules** button at the top, with a hover popup saying what
it is; it downloads the game's ruleset as one zip (`<game>-rules.zip`), made in the page by `RabZip.make`
(`import/zip.js`). Only the files `rulesets/index.json` lists are fetched: our own YAML and READMEs, never anything of a
game's. After adding or removing a ruleset file, run `node tools/rulesets_index.js` (`tests/shared.js` fails until the
list is current). `tests/rules_page.py` checks the button and the zip on every game's page.
