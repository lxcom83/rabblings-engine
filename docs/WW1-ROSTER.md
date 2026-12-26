# The Great War by the month: roster, front and mission generator

Rabblings Skies' WW1 era follows the date. What each side flew, how high, in what numbers and where the line ran all
change month by month from mid-1915 to the Armistice. Everything here is our own: our own simplified tables, written in
our own words and numbers from published histories (sources below). Nothing is copied from any game or mod. Two old
Red Baron 3D community mods were read only for what their authors thought the stock game lacked, and that list is
rebuilt here our own way.

| Part | File | What it does |
|---|---|---|
| Roster | `data/ww1-roster.json`, `flight/roster.js` (`RabRoster`) | 59 types: each nation's front-line service by month, role, working height, crew, our model if we have one; a few squadrons and the type each flew by date |
| Front | `data/ww1-front.json` (made by `tools/make-ww1-front.js`), `levels/front.js` (`RabFront`) | the real Western Front at ten dates, 1914-18, as latitude and longitude, and 21 notable aerodromes by period; a front laid across one of our own levels (`front`, `docs/LEVEL-FORMAT.md`) that moves with the date |
| Tuning | `data/ww1-missiongen.json` | our own numbers: usual heights, the chance of meeting scouts, of their patrols over our lines, group and flight sizes, skill, the kinds of mission by role |
| Generator | `levels/missiongen.js` (`RabMissionGen`) | a `rabblings-mission/1` mission from a date, a nation, a squadron or type, a role, a kind and a seed: pure and seeded |
| Balloon | `flight/balloon.js` (`RabFlyBalloon`) | a kite balloon made in code: envelope, three tail lobes, basket and rigging, the winch cable; still in the fight, burns when hit with enough rounds |
| Skies | `skies/skcampaign.js` | the menu's Date and Side rows, the task, Generate, the briefing's two maps, the balloons in flight |

## What the old mods judged the stock game lacked, and what we do

1. **A roster that changes with the date.** `RabRoster.at(nation, date)` gives what flew that month. The generator
   meets and flies only those types, on both sides. Types without a model of ours (`"model": null`) are named in the
   brief ("Also reported") and never flown or met in the air.
2. **Heights that fit the type and the period.** Each type has a working band. The tuning has a usual band for each
   period (3,000-10,000 ft in 1915, rising to 8,000-20,000 ft by mid-1918), and a flight flies where the two overlap.
   Ground attack goes in low, and the high reconnaissance Rumplers fly above 15,000 ft.
3. **Varied two-seater missions.** Reconnaissance (photograph points behind their lines and bring the plates home),
   artillery spotting (hold a station over our side for eight minutes), ground attack (strafe and bomb a place near the
   line), and bombing (by day, or by night in the evening sky), chosen by the type's roles.
4. **Their offensive patrols over our lines.** Every mission may have one, on either side; the British lean a little
   more to it (`patrolLean`). Tests check that German missions meet Allied patrols over the German side, and the other way round.
5. **Formations that grow.** Lone hunters and pairs in 1915, flights of three to six in 1916-17, squadrons and wings of
   up to twenty or more in 1918, flown as flights of five or fewer keeping station on the first, stacked up and back.
   The player's own formation grows the same way, to two or three flights on a 1918 offensive patrol. At most 30
   aircraft are put in the air at once (`maxInAir`).
6. **Fighters scarce early on.** The chance of meeting scouts runs from 0.2 in early 1915 to 0.95 in 1918.
7. **A front that moves.** The real line at ten dates (below), and the Vale's own line moved with them.

## The real front's dates (`data/ww1-front.json`)

| From | Line |
|---|---|
| 1914-11 | The line of 1915: dug in after First and Second Ypres |
| 1916-03 | Verdun: the French pushed back to Douaumont and Fleury |
| 1916-11 | After the Somme: about 10 km gained from Thiepval to Péronne |
| 1917-03 | The Hindenburg Line: the German withdrawal of February-March 1917 (about 40 km; Bapaume, Péronne and Noyon given up) |
| 1917-06 | After Arras (Vimy, Monchy) and Messines |
| 1917-11 | Passchendaele; La Malmaison on the Chemin des Dames |
| 1918-04 | After Michael and the Lys: the salients towards Amiens and Hazebrouck |
| 1918-06 | The spring offensive at its height: on the Marne at Château-Thierry |
| 1918-09 | The Hundred Days: back to the Hindenburg Line; Saint-Mihiel taken |
| 1918-11 | The Armistice line: near Ghent, Mons, Sedan, along the Meuse |

The lines are a few dozen points each, good to a few kilometres: enough to say which side a place was on in a given
month. They are not a survey. The aerodromes are approximate places.

## The roster (`data/ww1-roster.json`)

Dates are front-line service on the Western Front, to the nearest month; heights are typical working heights in feet.
A type may serve with several nations, each with its own dates.

| Type | Roles | In service | Height, ft | Our model |
|---|---|---|---|---|
| Fokker E.I-E.IV Eindecker | scout | DE 1915-07 to 1916-08 | 5,000-10,000 | none yet |
| Pfalz E.I-E.IV | scout | DE 1915-11 to 1916-07 | 5,000-9,000 | none yet |
| Halberstadt D.II-D.III | scout | DE 1916-07 to 1917-03 | 7,000-12,000 | none yet |
| Albatros D.I-D.II | scout | DE 1916-09 to 1917-04 | 8,000-13,000 | none yet |
| Albatros D.III | scout | DE 1917-01 to 1918-02 | 9,000-15,000 | none yet |
| Albatros D.V-D.Va | scout | DE 1917-06 to 1918-09 | 10,000-16,000 | none yet |
| Pfalz D.III-D.IIIa | scout | DE 1917-09 to 1918-07 | 9,000-15,000 | none yet |
| Fokker Dr.I | scout | DE 1917-09 to 1918-07 | 8,000-14,000 | fokker-dr1 |
| Fokker D.VII | scout | DE 1918-05 to 1918-11 | 10,000-18,000 | fokker-d7 |
| Pfalz D.XII | scout | DE 1918-08 to 1918-11 | 10,000-17,000 | none yet |
| Siemens-Schuckert D.IV | scout | DE 1918-08 to 1918-11 | 14,000-20,000 | none yet |
| Fokker E.V / D.VIII | scout | DE 1918-08 to 1918-11 | 8,000-15,000 | none yet |
| Albatros C.I-C.III | recon, spotting | DE 1915-06 to 1917-03 | 4,000-9,000 | none yet |
| LVG C.II | recon, day-bomber | DE 1915-10 to 1917-03 | 5,000-10,000 | none yet |
| Rumpler C.I | recon, spotting | DE 1916-01 to 1917-12 | 6,000-12,000 | none yet |
| AEG C.IV | spotting, recon | DE 1916-08 to 1918-11 | 3,000-8,000 | none yet |
| DFW C.V | spotting, recon | DE 1916-12 to 1918-11 | 3,000-10,000 | none yet |
| Rumpler C.IV-C.VII | recon | DE 1917-03 to 1918-11 | 15,000-21,000 | none yet |
| LVG C.V-C.VI | recon, spotting | DE 1917-09 to 1918-11 | 5,000-13,000 | none yet |
| Halberstadt CL.II-CL.IV | attack, fighter2 | DE 1917-08 to 1918-11 | 100-3,000 | none yet |
| Hannover CL.II-CL.IIIa | attack, fighter2 | DE 1917-12 to 1918-11 | 100-4,000 | none yet |
| Junkers J.I | attack, spotting | DE 1918-02 to 1918-11 | 100-2,000 | none yet |
| AEG G.IV | night-bomber, day-bomber | DE 1917-01 to 1918-11 | 6,000-12,000 | none yet |
| Gotha G.IV-G.V | night-bomber, day-bomber | DE 1917-03 to 1918-11 | 8,000-15,000 | none yet |
| Friedrichshafen G.III | night-bomber | DE 1917-03 to 1918-11 | 6,000-11,000 | none yet |
| Royal Aircraft Factory B.E.2c-e | spotting, recon, night-bomber | GB 1915-05 to 1917-09 | 3,000-8,000 | none yet |
| Royal Aircraft Factory F.E.2b-d | fighter2, recon | GB 1916-01 to 1917-07 | 6,000-11,000 | none yet |
| Royal Aircraft Factory F.E.2b (night bomber) | night-bomber | GB 1917-03 to 1918-11 | 500-6,000 | none yet |
| Airco DH.2 | scout | GB 1916-02 to 1917-06 | 7,000-11,000 | none yet |
| Airco DH.5 | scout, attack | GB 1917-05 to 1918-01 | 2,000-10,000 | none yet |
| Sopwith 1½ Strutter | fighter2, recon, day-bomber | GB 1916-05 to 1917-10; FR 1916-10 to 1918-03; BE 1917-01 to 1918-06 | 6,000-12,000 | none yet |
| Martinsyde G.100-G.102 Elephant | day-bomber | GB 1916-06 to 1917-11 | 6,000-11,000 | none yet |
| Sopwith Pup | scout | GB 1916-10 to 1917-12 | 10,000-16,000 | none yet |
| Sopwith Triplane | scout | GB 1917-02 to 1917-11 | 10,000-16,000 | none yet |
| Nieuport 17-24 | scout | FR 1916-05 to 1917-12; GB 1916-06 to 1918-01; BE 1916-08 to 1918-03 | 8,000-14,000 | none yet |
| SPAD S.VII | scout | FR 1916-09 to 1918-08; GB 1916-11 to 1918-01; BE 1917-08 to 1918-11 | 10,000-16,000 | none yet |
| Royal Aircraft Factory S.E.5-S.E.5a | scout | GB 1917-04 to 1918-11; US 1918-07 to 1918-11 | 12,000-19,000 | none yet |
| Sopwith Camel F.1 | scout | GB 1917-07 to 1918-11; US 1918-07 to 1918-11; BE 1918-03 to 1918-11 | 8,000-14,000 | sopwith-camel |
| Bristol F.2b Fighter | fighter2, recon | GB 1917-04 to 1918-11 | 10,000-17,000 | none yet |
| Sopwith Dolphin | scout | GB 1918-02 to 1918-11 | 15,000-20,000 | none yet |
| Sopwith Snipe | scout | GB 1918-09 to 1918-11 | 12,000-18,000 | none yet |
| Royal Aircraft Factory R.E.8 | spotting, recon | GB 1916-11 to 1918-11; BE 1917-07 to 1918-11 | 2,000-7,000 | none yet |
| Armstrong Whitworth F.K.8 | spotting, recon, attack | GB 1917-01 to 1918-11 | 1,000-7,000 | none yet |
| Airco DH.4 | day-bomber, recon | GB 1917-03 to 1918-11; US 1918-08 to 1918-11 | 12,000-17,000 | none yet |
| Airco DH.9 | day-bomber | GB 1918-03 to 1918-11 | 10,000-14,000 | none yet |
| Handley Page O/100-O/400 | night-bomber | GB 1917-03 to 1918-11 | 6,000-10,000 | none yet |
| Morane-Saulnier L | recon, scout | FR 1915-01 to 1916-01; GB 1915-05 to 1916-03 | 4,000-8,000 | none yet |
| Nieuport 11-16 Bébé | scout | FR 1916-01 to 1916-11; BE 1916-03 to 1917-03 | 6,000-11,000 | none yet |
| SPAD S.XIII | scout | FR 1917-06 to 1918-11; US 1918-05 to 1918-11; BE 1918-03 to 1918-11 | 10,000-17,000 | spad-xiii |
| Nieuport 28 | scout | US 1918-03 to 1918-07 | 8,000-15,000 | none yet |
| Hanriot HD.1 | scout | BE 1917-08 to 1918-11 | 8,000-14,000 | none yet |
| Voisin III-V | day-bomber, recon | FR 1915-01 to 1916-10 | 4,000-8,000 | none yet |
| Voisin VIII-X | night-bomber | FR 1916-11 to 1918-11 | 3,000-8,000 | none yet |
| Farman MF.11-F.40 | spotting, recon | FR 1915-01 to 1917-06; BE 1915-01 to 1917-12 | 3,000-7,000 | none yet |
| Caudron G.4 | recon, day-bomber | FR 1915-11 to 1917-04 | 4,000-9,000 | none yet |
| Sopwith 1B.2 (French-built 1½ Strutter bomber) | day-bomber | FR 1917-01 to 1917-12 | 6,000-11,000 | none yet |
| Breguet 14 | day-bomber, recon | FR 1917-06 to 1918-11; US 1918-05 to 1918-11; BE 1918-06 to 1918-11 | 10,000-16,000 | none yet |
| Salmson 2 A.2 | recon, spotting | FR 1918-01 to 1918-11; US 1918-04 to 1918-11 | 5,000-14,000 | none yet |
| SPAD S.XI-XVI | spotting, recon | FR 1917-09 to 1918-11; US 1918-04 to 1918-10 | 3,000-9,000 | none yet |

## How the missions change from 1915 to 1918

| | 1915 | 1916 | 1917 | 1918 |
|---|---|---|---|---|
| Their scout groups (mean, from the tests) | 1.5 | 4 | 7 | 16, up to 25 |
| Our own formation (mean) | 1 | 3 | 8 | 11, up to 18 |
| Usual working height (player's flight, mean) | about 6,900 ft | 8,400 ft | 10,200 ft | 14,400 ft |
| Patrols that meet a scout | about 37% | | | about 90% |

## Sources

Our own reading of these, in our own words and numbers:
- S. F. Wise, *Canadian Airmen and the First World War* (Official History of the RCAF, vol. I), chapters on 1916 and
  1918, from the Directorate of History and Heritage, Department of National Defence, Canada:
  https://www.canada.ca/content/dam/themes/defence/caf/militaryhistory/dhh/popular/airmen-ww1-9.pdf and
  https://www.canada.ca/content/dam/themes/defence/caf/militaryhistory/dhh/popular/airmen-ww1-12.pdf
  (heights of 1916 patrols, about 10,000 ft for DH.2 offensive patrols; 1918 formations of up to thirty at 12,000-15,000 ft;
  ground attack below 1,000 ft; Jagdstaffel establishment of 14; corps squadrons).
- Wikipedia, *Fokker Scourge*: https://en.wikipedia.org/wiki/Fokker_Scourge (Eindeckers in ones and twos from July 1915;
  about fifteen at the front by the end of July 1915, forty by December; the DH.2 from February 1916, the Nieuport 11 at Verdun).
- Wikipedia, *Operation Alberich*: https://en.wikipedia.org/wiki/Operation_Alberich (the withdrawal of 9 February to 20 March 1917).
- Wikipedia, *German spring offensive*: https://en.wikipedia.org/wiki/German_spring_offensive (21 March to 18 July 1918;
  the Lys from 9 April; the Marne reached on 3 June).
- Wikipedia, *Hundred Days Offensive*: https://en.wikipedia.org/wiki/Hundred_Days_Offensive (from Amiens on 8 August 1918 to Mons).
- For each type's service dates, roles and heights: the type's own Wikipedia article (for example
  https://en.wikipedia.org/wiki/Airco_DH.2, https://en.wikipedia.org/wiki/Albatros_D.III, https://en.wikipedia.org/wiki/Fokker_D.VII,
  https://en.wikipedia.org/wiki/Fokker_Dr.I), with the standard reference books' general picture. Dates are to the
  nearest month and often approximate: entry into service came squadron by squadron over several months.

## What is still needed

The roster has 59 types, and four have models (Camel, SPAD XIII, Fokker Dr.I, Fokker D.VII), so the generator can fly
only from mid-1917 to the Armistice. Escort waits for a two-seater model. The models most wanted next, in order:
1. **DFW C.V** and **R.E.8**: the most common two-seaters of 1917-18. They give escort, intercept-a-two-seater,
   spotting and reconnaissance missions on both sides.
2. **Albatros D.III / D.V**: the German scout of 1917, from Bloody April to the Dr.I.
3. **S.E.5a** and **Bristol F.2b**: the other half of the RFC's 1917-18 fighters, and a two-seat fighter.
4. **DH.4 / DH.9** and **Breguet 14**: day bombers, for escort and bombing.
5. **Fokker Eindecker**, **DH.2**, **Nieuport 11/17**: the 1915-16 war, which can be briefed now but not flown.
6. **Halberstadt CL.II**: German ground attack in 1918.
7. **Gotha G.V** and **Handley Page O/400**: night bombing.
