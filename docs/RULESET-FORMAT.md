# The Rabblings ruleset format (`rabblings-ruleset/1`)

A ruleset is one YAML file (or several, laid one over another) that holds the numbers of a Rabblings war game: its craft,
their weapons, the enemy, the radar, the bases, the regions and the missions. The first game to use it is **Earth Defence**
(`edefence/`), in Theatres of War. Our own defaults are in `edefence/rules/default.yaml`; the code that reads them
is `edefence/rules.js` (`RabEDRules`). Mods are rulesets too: see `docs/EDEFENCE-MODDING.md`.

The YAML is the engine's own small reader (`mod/yaml.js`): block style, two-space indents, no tabs, `#` notes, short
`[a, b]` lists and `{a: 1}` groups. Write text in double quotes (a colour such as `"#7dffd8"` must be). Write numbers with a
leading digit (`0.5`, not `.5`). Names of fields are letters, digits and `_`.

## Units

| What | Unit |
|---|---|
| sizes | metres |
| mass | kilograms |
| speeds | km/h |
| a climb | metres a second |
| ranges on the globe | km |
| weapon ranges, in the air | metres |
| time in the air | seconds |
| time on the globe | hours (`reload`, `duration`) or minutes (`fuel`, `detectEvery`) |
| `cost` | millions; a craft lost costs `cost x game.lossPenalty` in score |

Anything left out takes a default. A number written as text (`"1200"`) is read as a number. A field the game does not know
is kept and ignored.

An `id` (and a setting's name) is a word of your own. It may not be one of the names every JavaScript object already has
(`constructor`, `toString`, `valueOf`, `hasOwnProperty`, `__proto__`, `prototype` and the like): such an entry is left out
and the problem list says so. No more than 120 UFOs are in the sky at once, whatever the missions ask for.

## The file

```yaml
format: "rabblings-ruleset/1"
id: "earth-defence"
name: "Earth Defence"
game: {...}
crafts: [...]
craftWeapons: [...]
ufos: [...]
ufoWeapons: [...]
radars: [...]
bases: [...]
regions: [...]
missions: [...]
```

Every list holds entries with an `id`, short and with no spaces, unique in its list. Entries point at each other by `id`.
If an entry points at something that is not there, the game says so in plain words and leaves that part out.

### `game`

| Field | Default | What |
|---|---|---|
| `startYear`, `startMonth`, `startDay`, `startHour` | 1999, 3, 1, 9 | the campaign's start (UTC; the page starts at 08:00 by the base's sun instead) |
| `seed` | 1999 | our own random numbers start from here |
| `engageRange` | 30 | km: how near a craft must come on the globe to start the fight |
| `detectEvery` | 30 | minutes between radar sweeps |
| `nearBase` | 0.35 | share of missions sent to the region nearest the player's base |
| `escapePenalty` | 0.5 | a UFO radar saw and that got away costs this share of its score |
| `lossPenalty` | 1 | a craft lost costs its `cost` times this |
| `months` | 12 | the campaign's length: after this many months it ends, won if the whole score reaches `winAt` (0: no end by the calendar) |
| `winAt` | 0 | the whole score the campaign must reach by its end to be won |
| `loseAt` | -1000 | a month that ends with the whole score under this loses the campaign; so does losing every interceptor |
| `ratings` | Poor, Fair, Good, Excellent | `[{at: score, name}]`: the month's rating is the last whose `at` the score reaches |

### `crafts`: our interceptors and transports

```yaml
crafts:
  - id: kestrel
    name: "ED-2 Kestrel"
    short: "Kestrel"
    role: interceptor          # interceptor | transport (a transport carries no weapons)
    model: "ed-kestrel"        # a model's name: ours in edefence/models/, or a mod's .glb of that name
    span: 12.6
    length: 18.7
    mass: 19800
    wingArea: 52               # m2, optional
    topSpeed: 1450             # km/h near the ground, in the fight
    transitSpeed: 2650         # km/h high up, flying out on the globe (1.5 x topSpeed if left out)
    climb: 240                 # m/s at sea level
    ceiling: 17000
    stall: 0                   # km/h; 0 works one out
    turn: 1.15                 # how quickly it pitches, 1 ordinary (0.3 .. 2)
    roll: 1.5                  # how quickly it rolls (0.3 .. 2)
    yaw: 1
    gLimit: 9
    fuel: 75                   # minutes of flying
    range: 2800                # km from its base it may be sent
    hardpoints: 4
    loadout:
      cannon: "cannon-27"      # a craftWeapon of kind cannon, or none
      hardpoints: ["skylark", "skylark", "longbow", "longbow"]
    hp: 60
    armour: 2                  # taken off each hit's damage (a hit always does at least a tenth)
    radar: 45                  # km: what the craft itself sees, on the globe and in the air
    cost: 45
    repair: 15                 # per cent mended an hour at the base
    eye: [0, 0.95, -5.2]       # the pilot's eye from the model's middle: right, up, back (negative is ahead)
    gear: 1.9                  # wheels below the middle, metres
    seats: 0                   # a transport's seats
```

The speeds, climb and handling are what `flight/plane.js` flies by (`RabEDRules.planeSpec` turns them into its figures):
the flight is fitted so the craft reaches its top speed and climb exactly.

### `craftWeapons`: cannon, missiles and rockets

```yaml
craftWeapons:
  - id: cannon-27
    name: "27 mm cannon"
    kind: cannon               # cannon | missile | rocket
    rate: 1700                 # rounds a minute
    damage: 4                  # a round
    speed: 1050                # m/s
    range: 1800
    ammo: 180
    reload: 1                  # hours to rearm at the base
    guns: [0.85]               # metres right of the middle, one a gun
    look:
      colour: "#ffd27a"
  - id: skylark
    name: "Skylark"
    kind: missile
    guided: true               # false: it flies straight where it was aimed
    damage: 40
    speed: 820
    range: 5000
    minRange: 300
    lock: 1.5                  # seconds the target must be held in the seeker before it can be fired
    seeker: 30                 # degrees either side of the nose the seeker sees
    turn: 30                   # degrees a second it can turn
    ammo: 1                    # a hardpoint's worth
    reload: 2
    look:
      colour: "#ffffff"
```

A cannon is fired with Fire and goes through the flight engine's own guns (`flight/fight.js`); its damage there is already
less the UFO's armour. A missile's or rocket's `ammo` is per hardpoint, so two Skylarks on two hardpoints is two shots.

### `ufos`

```yaml
ufos:
  - id: warden
    name: "Warden"
    size: medium               # small | medium | large | huge (sets the hit radius and the model if none is given)
    model: "ufo-warden"
    wreck: "ufo-warden-wreck"  # the crashed copy; <model>-wreck if left out
    radius: 13                 # how near a round must pass to hit, metres (from the size if left out)
    hp: 130
    armour: 3
    speed: 1900                # km/h on the globe
    combatSpeed: 850           # km/h in the fight
    escapeSpeed: 2900          # km/h when it runs
    agility: 1                 # how quickly it turns and changes speed (0.05 .. 5)
    altitude: [600, 3000]      # metres above the ground it keeps to
    weapons: ["pulse"]         # ufoWeapons
    behaviour:
      kind: harvester          # scout | harvester | attack | supply
      fleeAt: 0.45             # runs when its hull is down to this share
      aggression: 0.5
      evade: 0.4               # how hard it jinks, and its chance to shake off a missile
      fleeAfter: 120           # runs after this many seconds of fighting (0 never)
    downed: crash              # crash: a wreck and a crash site; land: it comes down under control, intact
    stealth: 0.15              # taken off radar's chance to see it
    score: 140
    crew: 6
```

The behaviours, as `edefence/air.js` flies them:

| Kind | What it does |
|---|---|
| `scout` | never fires; jinks away when a craft comes near; runs at its first real hit or after `fleeAfter` seconds |
| `harvester` | goes about its business; once hit, turns and fights for a while if it is armed, then carries on or runs |
| `attack` | hunts the craft and fires whenever it can; breaks away when too close |
| `supply` | holds its course; its turrets fire at anything in range |

Small and medium UFOs aim their weapons within a cone ahead of them; large and huge ones have turrets that fire any way.

### `ufoWeapons`

```yaml
ufoWeapons:
  - id: pulse
    name: "Pulse emitter"
    damage: 4
    rate: 48                   # shots a minute
    range: 1400
    speed: 1300                # m/s
    accuracy: 0.55             # 1 aims true at where the craft will be
    burst: 1                   # shots a time
    look:
      colour: "#7dffd8"
      size: 3                  # how big the bolt is drawn
```

### `radars` and `bases`

```yaml
radars:
  - id: long-range
    name: "Long-range radar"
    range: 2100                # km round the base
    detect: 0.4                # its chance a sweep to see a UFO in range (less the UFO's stealth)
bases:
  - id: southern-cross
    name: "Southern Cross"
    lat: -33.6
    lon: 150.7
    start: true                # the site offered first
    radars: ["long-range", "short-range"]
    crafts: ["kestrel", "kestrel", "heron"]
```

The bases are the sites a campaign may start from; the player picks one. A UFO radar has seen stays tracked while any
radar, or a craft chasing it, still reaches it.

### `regions` and `missions`

```yaml
regions:
  - id: europe
    name: "Europe"
    box: [36, 70, -10, 40]     # south, north, west, east, degrees
    land: true                 # missions here pick places on land (false: anywhere in the box)
missions:
  - id: survey
    name: "Survey"
    ufo: warden
    behaviour: harvester       # overrides the UFO's own
    perMonth: 5                # how many a month, on average (60 at most: more is read as 60, and said)
    months: [1, 2, 3]          # calendar months it comes in (all if left out)
    regions: ["europe", "asia"]   # or ["all"]
    duration: 9                # hours over the ground
    waypoints: 4               # places it visits; a harvester or supply ship may land at some
    from: 0                    # months into the campaign before it starts
```

## Layering: how a mod changes a ruleset

Rulesets are laid over each other in order, ours first, the way OpenXcom's rulesets layer:

- **An `id` already there** changes only the fields written. A group (such as `behaviour` or `loadout`) changes field by
  field too; a list (such as `weapons`) is replaced whole.
- **A new `id`** adds an entry.
- **`extends: <id>`** starts a new entry as a copy of another, then the fields written win. Its name, if not given, is the
  other's with the new id after it.
- **`delete: true`** on an entry takes it away.
- **A top-level `delete`** does the same for a list of ids: `delete: {ufos: ["bastion"], missions: ["assault"]}`.
- `game` changes field by field; any other top-level value replaces ours.

```yaml
format: "rabblings-ruleset/1"
crafts:
  - id: kestrel
    topSpeed: 1600             # only this changes
ufos:
  - id: gleaner
    extends: warden            # a copy of the Warden...
    name: "Gleaner"
    hp: 200                    # ...tougher
missions:
  - id: raid
    delete: true
```

After layering, everything is checked: numbers read and kept within sense, defaults filled in, and anything that points at
a missing entry named in words (a mission sending a deleted UFO is left out, and said).
