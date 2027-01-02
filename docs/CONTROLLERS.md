# Controllers: what each control does, in every game

Checked 29 December 2026, against the code (`ui/sticks.js`, `input/sticks.yaml`, `input/pad.js`, `flight/controls.js`,
`redbaron/rbmain.js`, `rbpit.js`, `rbkeys.js`, and each game's `RabPad.setup`), with `tests/sticks.js` (hand-made devices)
and `tests/sticks_page.py` (made-up devices in a real browser: a T.Flight Hotas Neo as Chrome on Windows reports it, and an
Xbox pad).

## The rule

**A control that a device's layout gives a job is never read by anything else.** A flight stick (anything that is not a
browser "standard" gamepad, or that has a known stick maker's name) is read only through its layout in `ui/sticks.js`: no
other code reads its levers as a right stick, and its buttons 12 to 15 are not taken for a d-pad. A device that is not a
standard gamepad never gets the standard gamepad's axis meanings anywhere (`input/pad.js` included).

The owner's report (29 Dec, Red Baron 3D, a Thrustmaster stick): moving the throttle also turned the pilot's view. The cause:
`redbaron/rbpit.js` read axes 2 and 3 of *every* connected device as a gamepad's right stick, to look about. On a
Thrustmaster stick, as Chrome reports it, axis 2 is the throttle lever. The same kind of reading was in
`redbaron/rbmain.js` (shoulder buttons and triggers of every device), `rbkeys.js` (button 2 of every device) and
`flight/controls.js` (axis 2 of every device as the rudder when the Stick setup was not loaded). All of it now goes through
the device's layout.

## Layouts

Ready-made layouts are in `input/sticks.yaml` (players and modders can add their own there). Each device gets one by itself
from its name, shown and changeable in the Stick panel (and as "Stick layout" in the Controls tab of the Rabblings menu).
Anything can then be changed by moving or pressing the control wanted, saved under a name of the player's own, exported to
a small file (`.rabstick.json`) and imported on another computer. Reset goes back to the ready-made layout. Several devices
can be on at once (a stick, a separate throttle, pedals, a pad): each does what its own layout says; two throttles: the one
last moved counts; two rudders (a twist and a rocker, or pedals): they add up.

| Layout | Picked by itself for | Levers (Chrome on Windows: "wide"; Firefox: "tight") | Notes |
|---|---|---|---|
| Xbox gamepad | standard layout, "Xbox", "XInput", 045e | left stick, right stick, triggers | |
| PlayStation gamepad | standard layout, "DualShock", "DualSense", 054c | as Xbox | |
| Gamepad (any) | any other standard layout | as Xbox | |
| Rudder pedals | "pedal", "rudder", TFRP, T-Rudder | rudder 5 (tight 2) | before the sticks, so T.Flight Rudder Pedals are pedals |
| Thrustmaster TWCS throttle | "TWCS", throttle quadrants | throttle 2, rocker 5 (tight 3) | its own device beside a T.16000M |
| Thrustmaster T.Flight Hotas Neo | "Hotas Neo", "Wings of Theve" | roll 0, pitch 1, throttle 2, twist 5, rocker 6, hat 9 (tight: 0, 1, 2, 3, 4) | nothing published for the Neo: as the Hotas One; check with Step by step |
| Thrustmaster T.Flight Hotas (X, 4, One, Combat Wings) | "T.Flight", "Hotas X/4/One", "Combat Wings" | as the Neo | |
| Thrustmaster T.Flight, Xbox mode | (picked when a T.Flight shows as a standard pad) | roll 0, pitch 1, rudder 2, throttle 3, hat on buttons 12-15 | a guess: without Thrustmaster's PC driver the stick shows as an Xbox pad |
| Thrustmaster T.16000M | "T.16000", 044f b10a | roll 0, pitch 1, twist 5, throttle wheel 6, hat 9 (tight 0, 1, 2, 3) | |
| Thrustmaster TCA Sidestick | "TCA", "Sidestick", "Airbus" | as the T.16000M | |
| Logitech / Saitek X52 | "X52" | roll 0, pitch 1, throttle 2, twist 5, hat 9 | |
| Logitech / Saitek X56 stick, X56 throttle | "X56 … Stick", "X56 … Throttle" | stick: 0, 1, twist 5, hat 9; throttle: left lever 0 | two devices |
| Logitech Extreme 3D Pro | "Extreme 3D", 046d c215 | roll 0, pitch 1, twist 5, throttle 6, hat 9 (tight 0, 1, 2, 3) | |
| Joystick (no throttle lever) | (chosen by the player, or a device with under three axes) | roll 0, pitch 1, twist 5 (tight 2), hat 9 | buttons 5 and 6 held: throttle up and down |
| Stick and throttle (any) | any other device that is not a standard pad | roll 0, pitch 1, throttle 2, twist 5, rocker 6, hat 9 (tight 0, 1, 2, 3) | learns: a throttle that never moves while another lever goes far is that lever; offers the Step by step set-up once, the first time it is moved in a flight game |

Safety in every ready-made layout: a lever given a centred job (roll, pitch, rudder) that rests at an end when first seen
is not read (it is something else, most likely a throttle); a hat read as an axis (resting at 3.29) is never a lever.
A stick that shows as a standard gamepad (a T.Flight without Thrustmaster's PC driver is "Xbox 360 Controller (XInput
STANDARD GAMEPAD)", its throttle one of the "sticks"): an axis that rests at an end when first seen, or stays still away from
the middle for three seconds without the least tremble (a thumbstick springs back; a lever stays put), is taken for a lever.
It is never read as a stick or for looking (in `ui/sticks.js` and in `input/pad.js`), and a note offers the flight stick
layout once, with a Flight stick button and a hover tip ("Thrustmaster T.Flight, Xbox mode"; then check it in the Stick panel).
Thrustmaster devices get a hover note in the Stick panel: Thrustmaster says some levers and buttons only work properly on a
PC with its PC driver installed. Rumble (the stick or pad shakes for guns and hits) is in the Stick panel where the browser
gives the device an actuator; off by default, silent elsewhere.

## Input test

A live window over any game (or the engine page's Input test, `input/test.html`, with no game) shows every device the
browser gives (its name, number and layout, every axis with a bar and its number, every button, the hat), the keys held,
what the Stick setup gives (roll, pitch, rudder, throttle, each with the device and axis it came from) and what the game
gets (in Red Baron: also Torque, the rudder keys and the autopilot, the other things that turn the plane). Off on a device
stops the engine reading it, in every game. Copy puts a text snapshot on the clipboard. Turned on from the Rabblings menu's
Controls tab (Input test), the Stick panel's Input test button, or `?debug=input` in the address (`ui/inputdebug.js`).

Kept: a layout chosen for a device, and the levers found on a "gamepad" that is really a stick, stay in this browser's
settings for that device's name (not its number, which can change), across a new mission, Again, a reload and every
flight game; the same stick under another browser's name is found by its maker's and model's numbers.

## The buttons, by layout (button numbers as the Stick panel shows them, from 1)

| Action | Xbox / PlayStation gamepad | T.Flight Hotas, Neo, T.16000M, TCA, Extreme 3D, any stick and throttle | X52 | Joystick (no throttle lever) |
|---|---|---|---|---|
| Fire | A / Cross | 1 (trigger) | 1 | 1 |
| Look (held: the stick looks about) | B / Circle | 2 | 5 | 2 |
| View (next view) | Y / Triangle | 3 | 3 | 3 |
| Target | X / Square | 4 | 4 | 4 |
| Zoom (held) | Left stick press | 5 | 6 | |
| Weapon 2 (bombs, rockets, missiles) | Right stick press | 7 | 2 | 7 |
| Next weapon | LB / L1 | 12 | 7 | 12 |
| Gear | D-pad up | 8 | 8 | 8 |
| Flaps | D-pad down | 11 | 9 | |
| Pause | D-pad left | 6 | 10 | 11 |
| Menu (the game's own) | Menu / Options | 10 (T.Flight: ST) | 11 | 10 |
| Rabblings menu | View / Share | 9 (T.Flight: SE) | 12 | 9 |
| Throttle + / - (held) | (the triggers) | | | 5 / 6 |
| Hat: looking about | D-pad | the hat | the hat | the hat |

## Per game

### Red Baron 3D (`redbaron/`)

The game's own joystick rules kept: the stick flies, its button 2 held makes the stick move the camera (outside) or the
slewable view (cockpit), the hat's eight ways are the eight fixed views round the plane.

| Action | Gamepad | Flight stick |
|---|---|---|
| Pitch, roll | left stick | the stick |
| Rudder | LB / RB | twist, rocker or pedals |
| Throttle | RT more, LT less | the throttle lever (where it stands) |
| Look about | right stick | the hat (eight fixed views); button 2 held + stick: slew |
| Fixed views | d-pad (its buttons do nothing else here) | the hat |
| Fire | A | trigger |
| Stick moves the camera (held) | B | button 2 |
| Next view (F1, F3 to F8 in turn) | Y | button 3 |
| Nearest enemy (E) | X | button 4 |
| Zoom (Z, held) | left stick press | button 5 |
| Bombs (B) | right stick press | button 7 |
| Pause (P) | (d-pad is the views: Menu pauses) | button 6 |
| End Flight menu (Escape) | Menu | button 10 |
| Rabblings menu (F10) | View | button 9 |
| In menus and rooms | see below | see below |

**The rooms, books and boards, the debrief and every menu** are worked by either kind of device (`input/pad.js`, menu
mode). The focus frame is built from the room's own buttons, so a room added later is covered.

| Action | Gamepad | Flight stick |
|---|---|---|
| Move the frame | d-pad or left stick | hat or stick |
| Choose | A | trigger |
| Back out | B | button 2 |
| Turn a page (books, briefing) | LB / RB, or left / right | left / right |
| Move a slider | left / right (or up / down) on it | the same |
| Type a name | A on the box brings up letters on the screen | the same |
| Point on the planner's map | A on the map brings up a cross: move it, A marks, B leaves | the same |

Not by controller: the first screen's file chooser (the browser wants a click or a tap), and in the air the autopilot,
time compression, the map and the other keys of `rbkeys.js` (keyboard or the touch Keys pad). Tried with made-up devices
only (`tests/rbpad_page.py`), not with a real pad or stick.

### Aces Over Europe (`aces/`), Theatres of War: Air (`skies/`), Earth Defence (`edefence/`)

Flying through `flight/controls.js` and `ui/sticks.js`.

| Action | Gamepad | Flight stick | Key it presses |
|---|---|---|---|
| Pitch, roll | left stick | the stick | |
| Rudder | right stick left and right | twist, rocker or pedals | |
| Throttle | RT more, LT less | the throttle lever | |
| Fire | A | trigger | |
| View (cockpit or chase) | Y | button 3 | C |
| Pause | d-pad left | button 6 | P |
| Gear (Skies) | d-pad up | button 8 | G |
| Flaps (Skies) | d-pad down | button 11 | F |
| Missile (Earth Defence) | right stick press | button 7 | M |
| Next weapon (Earth Defence) | LB | button 12 | N |
| Back to the menu (Aces, Skies) | Menu | button 10 | Escape |
| Rabblings menu | View | button 9 | F10 |
| In the Rabblings menu | d-pad or left stick moves, A picks, B back | hat or stick moves, trigger picks, button 2 back | |

Look and Target have no use in these games yet. Not by controller: the start screens (plane and mission choice), the
Earth Defence globe and its panels.

### Aces of the Deep (`aotd/`)

`aotd/aotdpad.js` over `input/pad.js` (remapped in the Controls tab, "Keys and buttons") and `ui/sticks.js`. Checked with
made-up devices (`tests/aotd_pad.js`, `tests/aotd_pad_page.py`), not yet with a real controller.
"Point on screen" (in the Orders panel, or remapped to a button) puts a cross on the chart: the stick or d-pad moves it, A
presses, B puts it away.

| Control | At sea | In the menus |
|---|---|---|
| Left stick left, right | rudder, a quarter a step (held: repeats) | move the frame |
| Left stick up, down | time faster, slower | move the frame |
| D-pad up, down | 10 m shallower (at periscope depth: surface), deeper | move the frame |
| D-pad left, right | select tube, deck gun (D) | move the frame |
| Right stick left, right | turn the view (held: goes on) | |
| Right stick up, down | raise, lower the periscope | |
| A / Cross | lock the target; puts a crew report away; YES or NO | press |
| B / Circle | close a popup, else the control room | back (never leaves the game) |
| X / Square | fire (the selected tube, else the next) | |
| Y / Triangle | periscope depth and scope up | |
| LB, RB | station before, next (control, periscope, UZO, bridge, chart, torpedoes, damage, log, notes) | |
| LT, RT | telegraph down, up | |
| Left stick press, right stick press | crash dive, zoom | |
| View / Share | Orders: every order and station, the radio's messages, pause, end mission | |
| Menu / Options | the Rabblings menu (F10) | the Rabblings menu |

Orders (also a button on touch screens) holds the sea while it is open. A commander's name is typed from letters on screen
(A on the name box, or a tap). A flight stick: roll is the rudder, the throttle lever the telegraph (it acts when moved to
another sixth of its travel), the trigger fires (menus: presses), its button 2 goes back, the hat is the d-pad; View, Target,
Zoom, Pause, Weapon 2 (deck gun), Next weapon (select tube) and Menu (Orders) as its layout gives them.

Not by controller: pointing on the charts (a course by a press on the chart, a ship pointed at, the navigation map's PLOT
and panel), the instruments' dials (an exact course or depth), and the loading screen's file choice (browsers need a click,
tap or key to open it).

### Deep (`deep/`), Return to Arcadia 2 (`roa2/`)

No controller support yet: keyboard, mouse and touch only.

### The first-person games (`input/pad.js`): Doom, Rabblings Ascension, World of Xeen, Ultima Underworld, Thunderscape, the map builder's test play; and Quarantine (driving)

A standard gamepad gets each game's own layout (below). A flight stick or any non-standard device gets only the stick's left
and right, forward and back (axes 0 and 1), the hat as the d-pad (buttons 13 to 16 in the panel, read from the hat), and its
buttons by number; no look stick until the player picks one in the Controls panel; a lever (a throttle) counts only as it
moves from where it rested. Any button or stick can be changed in the Controls panel (Rabblings menu, Controls tab, "Keys and
buttons"). The controller always works the menus listed by each game: d-pad or stick moves, A picks, B goes back.

| Game | Gamepad defaults (button: action) | Not on the controller |
|---|---|---|
| Doom | left stick move and strafe, right stick look; d-pad move and turn; A use, RT fire, LT run, X/Y/LB/RB pistol, shotgun, chaingun, rocket launcher, left stick press fist, right stick press plasma gun, B BFG; View map, Menu menu | (all reachable; the controls panel is in the Rabblings menu, as View is the map) |
| Rabblings Ascension | left stick move, right stick look, d-pad move and turn; A use, RT or X fire, LB/RB spells, Y map, left stick press walk | spells 1 to 4 directly (LB/RB go through them) |
| World of Xeen | left stick move, right stick turn, d-pad move and turn; A attack, B face the attacker, X party, Y big map, RB use/wait, LT rest, RT cast, left stick press run, Menu the Rabblings menu; in the original's own windows the stick goes from button to button, A presses, B goes back | turn-based on/off, wait, quick spell, sound, quest list (on screen and keys) |
| Ultima Underworld | left stick move, right stick look, d-pad move and turn; A use, B menu, X jump, Y cast, LB sink, RB look at, LT map, RT attack, Menu bag, stick presses walk carefully and magic | character (on screen) |
| Thunderscape | left stick move, right stick look, d-pad move and turn; A use, Y light, LB or left stick press run, right stick press trigger log | sound (menu) |
| Map builder test play | left stick move, right stick look, d-pad move and turn; Menu back to the editor | |
| Quarantine | RT or stick forward accelerate, LT or stick back brake, stick or d-pad left/right steer; A hood guns, B special, Y next special, X jump, LB/RB look out of the windows, left stick press look ahead, d-pad up/down yes/no, right stick press eject, View map, Menu menu | horn |

Two actions on one control, on purpose: the d-pad and the left stick both move; in Red Baron the hat and the d-pad are the
fixed views. No look or view is driven by a flight device's lever in any game.

## What to try with a stick

1. Plug it in, open a flight game, press any button. The Stick panel (the Stick button, or the Rabblings menu's Controls
   tab) shows which layout it got; the bars move as each lever moves.
2. If a lever is wrong: Step by step (move each when asked), or Assign on that row. Reverse turns a lever round.
3. Save your layout under a name, and Export it to share.
