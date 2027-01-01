# progress.yaml: how far a game has come

Each game keeps a `progress.yaml` in its own folder (`redbaron/progress.yaml`, `xeen/progress.yaml` ...). The website's
progress page reads these files and nothing else: nobody types figures into the page (Master Rules, "The progress page is
updated with every release"). `node tests/progress.js` checks every one.

## The fields

| Field | Needed | What it holds |
|---|---|---|
| `name` | always | The game's name as the page shows it |
| `group` | always | `"Theatres of War"`, `"Older games"` or `"Our own worlds"` |
| `listed` | always | `true` to show it on the page; `false` while the game is being built. Only the engine owner lists a game |
| `status` | always | One short line, like the engine page's card |
| `tested` | listed games | The release it was tested with: GOG release and number, CD or floppy and version, or "Our own game: no original" |
| `play` | listed games | The game's page, from the engine's top folder (`redbaron/index.html`) |
| `checks` | always | The twelve checks below, each one value |
| `parked` | optional | What the engine owner has put off on purpose, one line for each check it holds back (below) |
| `notes` | optional | A short list of lines for the game's row: what someone would want to know beyond the checks |

## The checks

Each check is `done`, `none` (not started), `n/a` (does not apply to this game) or a whole number from 1 to 99 (part done,
roughly how much). `done` only when the Definition of done in the Master Rules is met for it. A number is an estimate:
say why in a comment on the same line, and write a guess as one.

| Key | On the page | Done when |
|---|---|---|
| `files` | Reads the files | Stage 1: every file decoded, byte-exact, the release recorded, tests added |
| `plays` | Plays like the original | The game plays from start to finish by the original's rules (our own games: by its own design) |
| `compared` | Checked side by side | Stage 2's comparison: the fixed list of points, a difference picture for each, every difference fixed or listed |
| `extras` | Rabblings extras | Stage 3: the modern features planned for it are in, each optional on the slider |
| `yaml` | Rules in YAML | The ruleset is published in `rulesets/`, singly and zipped, with a README |
| `mods` | Mods load | Mods load from Step 2 of the loading screen and are laid over the ruleset, failures told in words |
| `saves` | Saves | Saved in the browser, and `.rabsave` export and import |
| `origsaves` | Original saves | The original's own saves load, and are written back where the format allows, the round trip tested |
| `menu` | Rabblings menu | The Rabblings badge and the one shared menu (`ui/menu.js`) |
| `touch` | Touch | Full touch on every Rabblings screen |
| `screens` | Wide and tall screens | A layout for wide and for tall screens on the Rabblings side |
| `controller` | Controller | A controller works in play and on every menu (`input/pad.js`, `ui/sticks.js`) |

For our own games, `files`, `compared`, `extras` and `origsaves` are `n/a`: there is no original.

## Parked for later

`parked` names, by check, what the engine owner has put off on purpose:

```
parked:
  files: "the intro film (Indeo video): later"
```

Only the engine owner parks something. Name a check only when **all** that is left of it is parked: it then counts as
done for working out the stage. Its figure, pie and place in Overall stay as they are, with a small "parked" mark and the
line given here. A check that is `done` or `n/a` cannot be parked. Take the line out when the work is taken up again.

## What the page works out

- **Overall:** the mean of the checks that apply, with `done` 100 and `none` 0.
- **The four stages:** 1 reads the files (`files`); 2 plays like the original (`plays`, `compared`); 3 Rabblings extras, mods
  and saves (`extras`, `yaml`, `mods`, `saves`, `origsaves`); 4 menus, touch, screens and controllers (`menu`, `touch`,
  `screens`, `controller`). Each stage is the mean of its checks that apply.
- **"Stage N of 4"** under a game's name: the first stage not finished (parked checks count as finished), with a thin bar of the
  Overall figure under it.
- **Still to do:** every check that applies and is not `done`.

## Every release

In the same change as a release, each game the release touched has its `progress.yaml` brought up to date against its
`ORIGINAL-VS-OURS.md` and its tests, and the independent review checks the figures against the work. The website reads
the files from the synced engine folders, so syncing the engine updates the page.

## Example

```
name: "Quarantine"
group: "Older games"
listed: true
status: "All six districts, from the first fare to the ending."
tested: "CD release (Nero image of the whole CD)"
play: "quarantine/index.html"
checks:
  files: 90        # the KEMOMAP pictures are not read
  plays: 90
  compared: 40
  ...
notes:
  - "No touch controls yet."
```
