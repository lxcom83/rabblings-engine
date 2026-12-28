# Red Baron 3D: our own art

Every file here is ours or was made for us. None is the game's. All of it shows on the Rabblings side of the look only
(`redbaron/rblook.js`, each option kept per player). Classic always shows the game's own pictures, read from the
player's copy. Sources: **script**, drawn by `tools/rabblings_insignia.py` (masters in `art/redbaron/`, needle angles in
`art/gauges.json`). **Gemini**, made with Gemini for us and accepted by the engine owner (masters in the Drive folder
"Red Baron 3D"). `tools/redbaron_art.py` cuts every file here to size from its master.

| File | Where it is used | Option | Source |
|---|---|---|---|
| `gauge-airspeed.png`, `gauge-altimeter.png`, `gauge-compass.png`, `gauge-rpm.png`, `gauge-fuel.png`, `gauge-oil.png`, `gauge-clock.png`, `gauge-tilt.png` | The cockpit panel: each stands in for the game's dial of that kind, where the game puts it and at its size (`rbpit.js`) | Dials | script |
| `gauge-slip.png` | Not shown yet: the game's slip gauges are level tubes, not round dials, so the game's stay | Dials | script |
| `needle-black.png`, `needle-brass.png`, `needles.json` | The needles on our dial faces (brass is the clock's minute hand). `needles.json` gives each needle's pivot and tip | Dials | Gemini (C5 needles 01 and 02) |
| `medals-01.png` to `medals-08.png` | Beside each medal's name on the career's squadron, record and debrief screens (`rbcareerui.js`). Which of ours stands for which of the game's is `picture` in `rulesets/redbaron/career.yaml` | Medals | script |
| `rank-01.png` to `rank-05.png` | Beside the rank on the squadron screen and on a promotion in the debrief: the services' ranks in order | Medals | script |
| `hangar.jpg` | Behind the aircraft in the hangar, in place of the plain sky and green floor (`rbmain.js`) | Rooms | Gemini (U2) |
| `office.jpg` | Behind the career's screens (`rbcareerui.js`) | Rooms | Gemini (U3) |
| `map-paper.jpg` | Under the mission brief (`index.html`'s styles) | Rooms | Gemini (U4) |
| `letter-01.jpg` | Under letters on conduct: reprimands, warnings, inquiries, courts martial | Rooms | Gemini (U8, 01) |
| `letter-02.jpg` | Under medal and promotion letters | Rooms | Gemini (U8, 02) |
| `letter-03.jpg` | Under any other letter | Rooms | Gemini (U8, 03) |
| `letter-04.jpg` | Under the Armistice letter | Rooms | Gemini (U8, 04) |
| `after-rough-landing.jpg` | Behind the debrief when he came down among friends | Rooms | Gemini (U9) |
| `after-helped-home.jpg` | Behind the debrief when he came down away from home and made his way back, or escaped | Rooms | Gemini (U9) |
| `after-resting.jpg` | Behind the debrief when he was wounded or disabled | Rooms | Gemini (U9) |
| `field-ploughed.jpg` | The ground's bare brown land near the plane, in place of the shared mud picture (`rblook.js`) | Ground | Gemini (G2) |
| `title-a.jpg` to `title-d.jpg` | The painted title after the game's own (`rbshell.js`) | Title | made for us (the painted title option) |
| `room-single.jpg` | Behind the Single Mission room (`rbrooms.js`) | Rooms | made with Gemini for us, accepted 28 Dec 2026 (R1) |
| `room-prefs.jpg` | Behind Preferences, Fly Now's settings and Realism Options; the last two keep the game's boards of words over it | Rooms | made with Gemini for us, accepted 28 Dec 2026 (R2) |
| `medal-case.jpg` | The medals case, both sides; the medals lie on its lid's felt (`BOX_OURS`) | Rooms | made with Gemini for us, accepted 28 Dec 2026 (R3) |
| `room-aces.jpg` | Behind Ace Preview | Rooms | made with Gemini for us, accepted 28 Dec 2026 (R4) |
| `slider-plate.png`, `slider-knob.png` | The Realism Settings slider: our brass groove over the game's track, our knob in its place (magenta keyed out) | Rooms | made with Gemini for us, accepted 28 Dec 2026 (R5) |
| `opening-1.jpg` to `opening-4.jpg` | The opening, before the title: four paintings in turn in place of the game's film we cannot draw (`rbshell.js`) | Title | made with Gemini for us, accepted 28 Dec 2026 (F1 to F4) |
| `panel-dark-wood.jpg`, `panel-light-wood.jpg`, `panel-grey-metal.jpg`, `panel-aluminium.jpg` | Our cockpit panel board, in the game's dashboard's outline, the dial holes cut in code where the game puts each dial (`rbpit.js`, `BOARD` gives each plane its board) | Dials | made with Gemini for us, accepted 28 Dec 2026 (P1 to P4) |
| `cockpit-rim.jpg` | The leather rim along the top of the dashboard | Dials | made with Gemini for us, accepted 28 Dec 2026 (P5) |
| `cockpit-side.jpg` | The fabric and frames of the cockpit's sides, beside and below the board | Dials | made with Gemini for us, accepted 28 Dec 2026 (P6) |
| `ground/village-*.jpg`, `ground/front-*.jpg`, `ground/road-*.jpg`, `ground/river-*.jpg`, `ground/rail-*.jpg`, `ground/ground.json` | Our seasons' ground (`rbground.js`): the village and the front's pictures taken part by part, the others a field with the road, water or rails laid where the game's summer picture has them | Ground | made with Gemini for us, accepted 28 Dec 2026 (G4a to c, G5a to c, G6a to c, G7a to c, G8a to c) |
| `ground/open-*.jpg`, `ground/fields-*.jpg`, `ground/woods-*.jpg`, `ground/aero-*.jpg` | The rest of our seasons' ground (`rbground.js`): our grass or fields whole (they tile), our woods where the game's summer picture has trees, our water where it has lakes and streams, its bare rock on the hills, the front's churned earth where it has shell holes, and our aerodrome's grass under the game's mown field. With these, no fill-in ground is used | Ground | made with Gemini for us, accepted 28 Dec 2026 (G1a to c, G2a to c, G3a to c, G9a to c) |

## Made for us, not used yet

- **C1, C2, C3 cockpit panels** (wooden, British, French). Their dial holes are not where the game's panels put the dials,
  and the game's dashboard picture is the whole cockpit rim as well. The blank boards P1 to P4 (above) are used instead,
  with the holes cut in code; these wait for a cockpit laid out to their own holes.
- **C5 needle set 03** (cream). Every one of our faces is light, so the dark needles read best.
- **C6 gun sights** (ring and bead, and a telescope sight). The game's sights are part of its 3D cockpit shapes, not a
  picture the panel draws. They wait for the 3D cockpit's sights to be replaced.
