# Engine audit, 25 December 2026

A look at three things an outside checklist raised and that were judged worth doing: how safe saves are, what a
Three.js upgrade would take, and one shared way for every game to ask a level about its ground. Each part says what was
checked, what was found, what was changed, and what is still to do.

## 1. Saves

**Checked:** by reading every place a game calls `RabSaves.save`, and by running the node tests of each game with the
new guard on.

**Changed:** `lib/saves.js` now looks through what it is given before it writes. Anything that is not plain data (a
function, a class instance, a typed array, a Map or Set, a Date, NaN or Infinity, a value that loops back on itself) is
named in the console as `RabSaves: ...` with its path, and the list comes back from `save()` as `notPlain`. A save that
cannot be written at all gives a clear error and not a broken file. No save that was kept before is refused now: the
guard reports, it does not block. Tests: `tests/shared.js`.

**Found:**

| Game | Uses the shared save | What it stores |
|---|---|---|
| Doom maps | Yes | Plain data, built for the save |
| Thunderscape | Yes | Plain data, built for the save |
| Quarantine | Yes | Plain data, built for the save |
| Ultima Underworld I and II | Yes | Plain data, built for the save |
| World of Xeen | Yes | Plain data, built for the save |
| Star Trail | **No** | Its own `localStorage` keys (`roa2/roa2story.js`, `roa2hud.js`, `roa2classic.js`, `roa2classicfight.js`, `roa2instantui.js`) |
| Blade of Destiny | **No** | Its own `localStorage` keys (`roa1/roa1front.js`, `roa1fight.js`) |

None of the node tests of the five games on the shared save set off the guard.

**Still to do:** move Star Trail and Blade of Destiny to the shared save, so the Master Rules' one save format holds for
them too, and so their saves get the same guard, export and version field. Their settings (not saves) can stay where
they are. This was not done here: both games are being worked on in another session.

## 2. Three.js: where we are and what an upgrade takes

**Where we are:** every page loads `lib/three/three.min.js`, release 128 (April 2021), as a plain script. 10 pages and one build
tool name that file.

**Why it matters:** the plain-script build was dropped from Three.js (deprecated at release 150, gone by about 160).
Newer releases are loaded as modules only. Batched drawing (`BatchedMesh`, from about release 158) and WebGPU need a
newer release. Nothing in the engine needs either today.

**What would break, counted in our own code (the library and tests left out):**

| What | Where | Count |
|---|---|---|
| Hand-written shaders (`ShaderMaterial`) | `underworld/view.js`, `doom/dlight.js`, `xeen/view3d.js`, `render/terrain.js`, `render/models.js`, `render/sky.js`, `render/particles.js`, `render/looks.js` | 12 in 8 files |
| Patched built-in shaders (`onBeforeCompile`) | `ascension/demo/index.html`, `thunder/tmain.js` | 2 in 2 files |
| Old colour settings (`outputEncoding`, `sRGBEncoding`, `texture.encoding`) | 4, 5 and 6 files | 5, 11 and 10 uses |
| Script tags for `three.min.js` | 10 pages and one build tool | 12 |

The colour settings were renamed at release 152 (`outputColorSpace`, `SRGBColorSpace`, `texture.colorSpace`), and the
default changed with them, so every page would look brighter or duller until each is set by hand. The two patched
built-in shaders are the most fragile: they cut into Three.js's own shader text, which changes between releases. The 12
hand-written shaders mostly carry over, but any that include Three.js's shader pieces (fog, lights) must be read again.

**How to do it when the time comes (not now):**

1. Put the Three.js global behind one file of ours (`lib/three/index.js`) that every page loads, so the release is
   changed in one place.
2. Move to the last release that still has a plain-script build, fix the colour settings page by page against
   screenshots taken before.
3. Only then move to modules and the current release, one game at a time.

Pixel ratio is already capped at 2 on every page that sets it (4 pages), so phones do not draw more than they need.
The only instanced drawing is the ground cover in `render/terrain.js`; there is no batched drawing. Levels are merged
into a few meshes when they are built, which does the same job for walls and floors. Instancing would help only where many copies of one model stand about
(trees, props), and no game has been measured to need it.

**Decision:** stay on 128 until a game needs something newer. Nothing was changed.

## 3. One way to ask a level about its ground

**Found:** the games keep levels in three shapes, and each answers "what is under this point, and can I stand there?"
in its own code.

| Shape | Games | Where the answer lives now |
|---|---|---|
| Squares | World of Xeen, Star Trail, Blade of Destiny, the editor's grid maps | `editor/model.js` (`solid`, `canStep`), each game's own map code |
| Rooms of any outline, each with a floor and a ceiling | Doom maps, Ascension | `import/doom/wadmesh.js` (`sectorAt`, `heights`), then again in `doom/dmain.js`, `doom/dcombat.js` (`canStand`) and `ascension/demo/index.html` (`floorAt`, `slide`) |
| Height fields | Thunderscape, Ultima Underworld | `thunder/tmain.js` (`floorAt`), `underworld/view.js` |

So a walking monster, a falling item or an automap written for one game cannot be used in another without being
written again. Ascension and the Doom player already hold two copies of nearly the same rule.

**Built (first step):** `lib/ground.js`, `RabGround`. It holds no level data and draws nothing. A game wraps what it
already has in one of three adapters (`rooms`, `squares`, `heights`) and gets back the same four questions:

- `at(x, y)`: the floor, ceiling, light and id under a point, or nothing.
- `canStand(x, y, {z, climb, drop, head, radius})`: does a body fit there, coming from height `z`.
- `step(x, y, ...)`: the floor it would stand on, or nothing.
- `rest(x, y, ...)`: the highest floor under a round body that may not hang over anything, or nothing.

Units stay the level's own. Tests: `tests/ground.js` (23 checks: steps, low ceilings, drops, wide bodies at walls and
edges, squares, a slope, and Cinderfall's real rooms through the adapter).

**Two games use it (second step, same day):**

- **Doom maps:** where a monster may stand (`canStand` in `doom/dcombat.js`): a step of 24 up or down and room for its
  height. Walls and other monsters are still checked in the Doom code.
- **Ascension:** the floor under the player and every monster (`floorAt` in the game page).

Neither game's rule changed. `tests/ground.js` writes each old rule out again and compares it with the new one at
20,000 random places; they agree everywhere. Ascension's browser tests (Cinderfall walked start to end, Kilnworks won)
pass. Doom was run in a browser on Freedoom's first map for a minute with every monster woken: 18 of 24 walked, the
same count as before the change. Doom has no browser test of its own in `tests/`, which is a gap.

**Next steps, in order of value:**

1. A `blocked(x1, y1, x2, y2)` question (walls, shut doors, rails), so the player's sliding and Doom's wall checks can
   move across too.
2. The editor's test play (`editor/play.js`) onto `RabGround.squares`, which makes a walking monster work on grid maps.
3. Thunderscape and Underworld onto `RabGround.heights` once the first two have settled the shape.
4. A browser test for the Doom page.

What was looked at and left out as low value for this engine: a capsule body with a mesh-based collision library (the
levels are squares, rooms and height fields, which answer faster and more exactly than a triangle search), and a
retro/modern material switch (the looks slider already does that).
