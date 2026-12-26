# X-COM Interceptor: the file formats, as read from the files

Everything here was worked out from the player's own copy (the GOG release of the 1998 Windows game), by reading
the bytes and drawing what came out. No program of the game was run, nothing was taken from anyone else's tools
or notes, and nothing of the game is kept in this repository. The reader is `xint/xintfiles.js` (RabXInt) and
the builder for Three.js is `xint/xintmodel.js` (RabXIntModel). Numbers are little-endian. "Checked on" says how
much of the player's copy each statement was tried against.

## Status

| Format | State |
| --- | --- |
| Resource DLLs (PE resource section) | Read in full |
| `XMSH` shapes | Geometry, texture points, levels of detail, points and parts read in full; some face flags are named by guess; hit-test trees are recognised and skipped |
| `XTXR` textures | Read in full, both stills and runs of frames |
| `XSPT` sprites | Read in full |
| `TARG` pictures (cockpits, sprites, screens) | Read in full as Targa; the see-through key colour of each picture is not yet known |
| GameSettings.ini and the other INI files | Read; what each key means is taken from its name, and the tech numbers are only partly understood |
| Text folder | Layout described below; no reader yet |
| Smacker films, `mfdanim.mps`, music lists (`.wtl`), saved games | Not read |

## Where things are

| File | Holds |
| --- | --- |
| Resources/xobjects1.dll, xobjects2.dll | Shapes (`XMSH`), textures (`XTXR`), sprites (`XSPT`) |
| Resources/CockpitA.dll, CockpitB.dll, CockpitC.dll | The three craft's cockpits (`TARG`) |
| Resources/CockpitMisc.dll | Cockpit parts all three share (`TARG`) |
| Resources/SpritesDLL.dll | Sprites of the base and map screens (`TARG`) |
| Resources/WrappersDLL.dll | Full screens, frames and portraits (`TARG`) |
| 3DObjects/*.tga | Suns, lens flares and reticles as loose Targa files |
| GameSettings.ini | Craft, weapons, modules, research and difficulty figures |
| Think.ini, MPSettings.INI, NetSettings.ini | The alien side's strategy, multiplayer missions, network settings |
| Text/*.txt | Every string of the game |

## Resource DLLs

The art DLLs are ordinary Windows DLLs with almost no code: the data is in the resource section. The reader
walks the standard three-level resource directory (type, name, language) and keeps the type, the name, and
where the bytes are.

- The types are the makers' own four-letter names: `XMSH`, `XTXR`, `XSPT` and `TARG`.
- In the two object DLLs the names are strings with quote marks stored as part of the name (`"NAME"`); the
  reader takes the quotes off. Names are matched without regard to case. In the picture DLLs the names are numbers.
- Each `XMSH`, `XTXR` and `XSPT` resource repeats its own name in its first 12 bytes, in lower or mixed case.
- These resources are memory images of the makers' own structures: gaps between fields are filled with the
  byte `CD`, which is what their compiler's debug build put in memory nobody had written to. A run of `CD` is
  therefore padding, never data.

Checked on: all 16 DLLs and programs of the copy; 4,442 resources listed, all 4,440 game resources read.

## XMSH: a shape

### Head (112 bytes)

| At | Type | What |
| --- | --- | --- |
| 0 | 12 chars | Name, zero-ended |
| 12 | 4 chars | `MSH` and a zero |
| 32 | f32 | Radius of the sphere round the shape |
| 40 | 6 x f32 | Box: least x, y, z, then greatest x, y, z |
| 64 | u32 | How many numbers the shape uses for its points and panel slots: one more than the highest. Equal to the count of points on 284 of the 297 shapes |
| 68 | 4 x i32 | Offsets of up to four hit-test trees, -1 for none (only the bases and big stations have them) |
| 84 | 4 x i32 | Offsets of up to four levels of detail, finest first, -1 for none. The first is always 112 |

### A level of detail

All offsets in a level are counted from the level's own start.

| At | Type | What |
| --- | --- | --- |
| 0 | f32 | The distance up to which this level is drawn. The last level of a shape has 100,000,000 |
| 4 | u32 | 0 |
| 8, 12 | u32, u32 | Count and offset of vertices |
| 16, 20 | u32, u32 | Count and offset of edges |
| 24, 28 | u32, u32 | Count and offset of texture names |
| 32, 36 | u32, u32 | Count and offset of points |
| 40 | u32 | Offset of the tree of faces |

- **Vertex** (32 bytes): place (3 x f32), normal (3 x f32), texture point (2 x f32). A corner that needs two
  normals or two texture points is stored twice. Texture points may run outside 0 to 1: the pictures repeat.
- **Edge** (16 bytes): two vertex numbers (u32, u32), then 8 bytes the game fills in itself. Edge 0 is never used.
- **Texture name** (32 bytes): a zero-ended name, the name of an `XTXR` resource in either object DLL.
- **Point** (64 bytes): place (3 x f32), three axes (9 x f32), a number (i32) and a parent's number or -1 (i32).
  On a craft the points sit at the engine nozzles (their third axis pointing backwards) and at the gun and
  turret mounts; on a base they sit where the modules go.

### The tree of faces

The faces are held in a tree that divides the shape with planes, as the game sorts them for drawing.

- **Node** (64 bytes): a plane (normal and distance, 4 x f32; all zero on a leaf), a box (6 x f32), the offsets
  of the node in front and the node behind (i32, i32; -1 for none), a zero, the count of faces that follow this
  node (u32), a part number (i32) and 4 bytes of padding. The node's faces come straight after it.
- A part number of -1 means the hull itself. Any other number matches a point's number: the faces under that
  node are a part that moves about that point (a turret, a rotating section). The reader hands the number down
  to the nodes beneath.
- **Face** (40 bytes and 4 for each corner): normal (3 x f32), distance (f32), flags (u32), a colour (4 bytes,
  red green blue and 255), a float that is non-zero only on self-lit faces, a float that grows with the face's
  size, the number of its texture in the level's list (i32, -1 for a face of plain colour), the count of
  corners (u32), then one i32 for each corner.
- A corner number names an **edge**, not a vertex. A positive number is the edge walked forwards and the
  corner is its first vertex; a negative number is that edge walked backwards and the corner is its second
  vertex. That is how two faces share an edge without it being stored twice.
- Faces have from 3 to 36 corners, and may be dented, so they are cut into triangles by clipping ears in
  the face's own plane.

### Face flags (partly guessed)

| Bits | Seen on | Taken to mean |
| --- | --- | --- |
| top bit (0x80000000) | Engine ends, light bars, gun tubes, domes; always with the first float set | The face lights itself |
| 0x20000000 | Base module panels only | A panel the game repaints |
| 0x100, with a number in the low 8 bits | Base module panels, the belt cards, the shock wave | A slot number the program addresses |
| 0x00204000 to 0x00220000 | A few lights on the alien ships | Lights that blink; the pattern is not decoded |

The colour of a textured face looks like the colour its makers' modelling tool drew it in and is ignored. It is
used only for the 63 faces that have no texture.

### Axes

x is across, y is up and z is forward: on every craft the engine points are at the least z and point along -z.
The system is left-handed, and a face's corners run so that (b - a) x (c - a) points along its normal. For
Three.js the reader turns z round and winds each triangle afresh from the face's normal.

### Hit-test trees

Where present, each is a small head (a count and a margin) and 32-byte nodes of axis-aligned planes with two
offsets. Three are given with growing margins. They are not needed to draw the shapes and are not read.

Checked on: all 297 shapes (554 levels, 33,012 faces). Every one reads to its end and draws; every texture
name is found; the names of the craft match the program's own list of shape names.

## XTXR: a texture

| At | Type | What |
| --- | --- | --- |
| 0 | 12 chars | Name |
| 12 | 4 chars | `TXR` and a zero |
| 32, 34 | u16, u16 | Width, height (16 to 256, powers of two, not always square) |
| 38 | u16 | Kind: 0 a still, 1 a run of frames, 2 a still in which colour 0 is see-through |
| 40 | 4096 x u16 | 16 shades of 256 colours, brightest first, each colour 5 bits of red, green and blue (red highest) |
| 8232 | 16 bytes | Still: four u32 offsets from the file's start, of the picture and its three smaller copies. Frames: u32 count, u32 delay, 8 spare bytes |
| 8248 | bytes | The pictures, one byte a pixel, top row first |

- Every texture has its own colours: there is no shared palette. The 16 shades are the same 256 colours growing
  darker, which is how the game lit its faces. We take the brightest shade and light the face ourselves.
- A still is followed by its half, quarter and eighth-size copies. A run of frames has full-size frames only.
- How the layout was found: the sizes. A 256x256 still is 95,288 bytes and a 128x128 one 30,008; the difference
  is 256x256 less 16x16, which only fits a picture with three smaller copies and a fixed 8,208 bytes of colours
  and offsets.

Checked on: all 799 (783 stills, 11 runs of frames, 5 with a see-through colour).

## XSPT: a sprite

| At | Type | What |
| --- | --- | --- |
| 0 | 12 chars | Name |
| 12 | 4 chars | `SPT` and a zero |
| 32, 36 | i32, i32 | Width and height of the whole sprite |
| 40, 44 | i32, i32 | Its centre |
| 48 | f32 | A scale |
| 52, 56 | u32, u32 | The count of frames, twice |
| 60 | u32 each | The offset of each frame from the file's start |

A frame is five i32 (x and y inside the sprite, width, height, bytes in a row) and then its rows, each pixel a
u16 of 5 bits a colour with 0 see-through. A row may be longer than the width by one spare pixel. Only the
part of each frame that is not empty is stored.

Checked on: all 10.

## TARG: the pictures of the cockpits, sprites and screens

Each is a complete Targa file. The kinds found: plain true colour at 16, 24 and 32 bits, run-length true colour
at 16 bits, and 8 bits with a 256-colour map. Rows run bottom-up unless the head says otherwise. 16-bit pixels
are 5 bits a colour.

Not yet known: which colour of a picture is see-through. Cockpit panels and gauges are filled with a flat
bright key colour that changes from picture to picture, so it is most likely chosen in the program by picture
number. The numbers group by DLL (12000 upwards for the cockpits, 5000 upwards for the screens).

Checked on: all 3,244, and the 12 loose Targa files of 3DObjects that are not empty.

## The INI files

Ordinary INI text: `[Section]` headings, `Key=Value` lines, comments after `;`. `RabXInt.ini` reads any of them
and `RabXInt.settings` sorts GameSettings.ini's sections into kinds by their names and keys:

| Kind | Sections | Recognised by | Keys |
| --- | --- | --- | --- |
| difficulty | 5 | has `StartingTreasury` | StartingTreasury, ExchangeRate |
| ships | 21 | name begins `SHIP_` | Side, ProdTime, Cost, Materials, SellPrice, StockCost, StockManufactureTime, TechRequired, MaxBeamWeapons, MaxMissileWeapons, SpecialSystemMounts, HitPoints, CargoCapacity, Restrictions. The player's three craft add MaintCost, RollRate, YawRate, PitchRate, AngularDamp, LockSpeed, MaxSpeed |
| beams | 9 | has `WeaponClass` and `EnergyCost` | Side, WeaponClass, Cost, ProdTime, Size, Range, Damage, EnergyCost, HitPoints, RepairRate, RateOfFire, Speed, RechargeRate, Penalty, Materials, SellPrice, TechRequired, TechRequired2, TechItem |
| launchers | 10 | has `AmmoType` | Side, Cost, ProdTime, Size, AmmoType, Rounds, HitPoints, RepairRate, RateOfFire, Materials, SellPrice, tech keys |
| missiles | 10 | has `ImpactDamage` | Side, WeaponClass, ProdTime, Cost, Size, Speed, Range, Duration, ProximityDamage, ImpactDamage, HitPoints, RepairRate, Penalty, Materials, SellPrice, tech keys |
| mines | 3 | has `Side` and `Damage`, none of the above | Side, ProdTime, Cost, Size, Damage, HitPoints, Range, Materials, SellPrice, tech keys |
| systems | 23 | has `Side`, none of the above | Armour, shields, engines, ECM, sensors, cloak, jump drive, tractor beam, probes: Side, ProdTime, Cost, Size, EnergyCost, RechargeRate, HitPoints, RepairRate, Penalty, Range, Materials, SellPrice, Special, tech keys |
| modules | 68 | name begins `M_` | Base modules of both sides: Side, Cost, ProdTime, SizeClass, Maintenance, HitPoints, TechRequired, TechRequired2, and Rounds on missile defences |
| research | 71 | name begins `R_` | Level, FileSize, Prereq1 to 3, HardwareYield1 and 2, ModuleYield1 and 2, TechYield1 to 8 |
| tables | 39 | everything else | Rank advancement and salvage by difficulty, recharge and detection curves (keys a to h), sensor settings, afterburners, mission scores, hit points of the stations |

- The file's own comments say which units some figures are in (speeds in metres a second, penalties in thousandths).
- Tech numbers (`TechRequired`, `Prereq`, `TechYield`) are places in a list the program keeps, not in the INI.
  For the beam weapons and launchers the number is two more than the place of the matching research section in
  the INI's own order, so the program's list has entries the INI does not; the full list is not yet decoded.
- The research sections give no names or descriptions: those are in the Text folder under the same `R_` names.
- The 21 ships, in the INI's order, match the program's own run of craft shape names (the player's three craft,
  the freighters, six alien types, the drone, three pirate and three corporate craft and one large ship), which
  is how a `SHIP_` section is tied to its shape. This pairing is read from the order alone and should be
  confirmed in play.

Checked on: GameSettings.ini (259 sections), Think.ini (34), MPSettings.INI (18), NetSettings.ini (28).

## The Text folder (layout only)

- `LangFile1.txt`: lines of `NAME "text"`, with comment lines beginning `/`. Menus are one string of nested
  lists, each entry followed by its command number in square brackets. `%d` and `%s` mark where the program
  puts numbers and words.
- `short1.txt`, `news1.txt`: records that begin `@NAME` on a line of their own, followed by `@key=value` lines
  (a found name, a researched name and text for research; a headline and text for news). Comments begin `;`.
- `Names1.txt`, `starcorp1.txt`: plain lists under `[Section]` headings.

## Not decoded

- **Smacker films** (`Animations/*.smk`) and `mfdanim.mps`, which begins `MPSR` and packs 113 Smacker films for
  the cockpit displays. The engine has no Smacker reader yet.
- **Music lists** (`Loops/*.wtl`) that say in what order the music pieces play. The pieces are standard WAV.
- **Saved games** and the scratch surfaces in Temp.
- The **program's own tables**: the list that ties shapes to craft, picture numbers to screens, and the full
  list of research numbers are inside `Interceptor.exe` and were only looked at as strings.

## The Rabblings look

Nothing above changes for it: the upgrade is done in the page from the same files and never stored.

- **Normals** are worked out afresh. Corners at the same place are joined, and each corner takes the normals of
  the faces round it that lie within a set angle (42 degrees unless told otherwise) of its own, each weighted by
  the angle it makes at that corner. Sharper edges stay hard. Self-lit faces are kept apart from the hull.
- **Refining**: on a hull of up to 6,000 triangles each triangle becomes four. The middle of an edge that two
  triangles share, and that bends less than the set angle, is lifted towards the rounded surface the normals at
  its ends describe. Both triangles get the same new corner, so no gap opens. Hard edges and open edges keep
  their middle where it was, so a box stays a box.
- **Pictures** are enlarged four times (twice above 256 pixels a side, never past 1,024) by Scale2x and a light
  blur, the way Red Baron's cockpits are, then filtered with mipmaps.
- **Materials**: the hull is lit per pixel with a metal sheen; self-lit faces are drawn brighter and get a soft
  additive halo in the mean colour of their texture.
- On Low the hull is not refined, pictures are enlarged twice only and the light is per vertex.
