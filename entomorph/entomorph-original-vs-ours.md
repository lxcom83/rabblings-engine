# Entomorph: the original against ours

Release built against: the CD, Windows version 1.0 (21 September 1995), the engine owner's own copy. The original was run in Wine at its own
640 x 480 in 256 colours. Updated 2 January 2027.

## How it was compared

**Step by step.** A small hook of our own holds the original's clock, so that it moves on one step (14 ms) when told to. Both games are put in the same
place with the same random numbers, given the same keys and mouse, and after every few steps **everything** is compared: every thing in the world
with every byte of its record that matters, what each is doing and its route, the story's flags, numbers and words, the camera and the random
number. One dot or one random number out of place ends a run as a failure. The scripts for it are in `compare/`.

**By picture.** The window of both, dot for dot, on every map and at the end of the runs above. The list is `compare.yaml`.

| Part | Checked | Result |
|---|---|---|
| Maps | All 34, the ground, things, creatures and people on arriving, dot for dot | Same |
| Play at random | 214 runs of about 1200 steps: walking, running, hitting, shooting, jumping, talking, the bag, on every map | Same in 212. The other 2 end in a talk that never ends, in both |
| Using things | Everything that can be used, on every map: walked up to, used, pushed, pulled | Same, but for 5 runs in which the original stopped |
| Places | 356 doorways, map edges and places that set something off: in, about and out again | Same, but for 7 in which the original stopped |
| Scripts | Each of the 1,802 ways into the 44 scripts, started on a fitting map and talked through at random, twice, with other answers and other story flags | 3,394 of 3,412 runs the same. Two of the other 18 showed one fault (the hero's stance when changing between man and bug), since put right; 16 come from the way the test starts them (from the wrong kind of thing, on a map the script is not for, or a wait the test cuts short). The original stopped or talked on for ever in another 192. More than half of all the instructions in the scripts were run |
| The story, played | The whole game, from a new game to the good ending. Ours played by keys alone, then the same 36,902 key entries in the original (452,228 steps), every record compared at every stop: the islands and villages, the three rebel bases, the ziggurat, the hive, the spiders, the Keechda halls and the Great Machine, the Thelyd stronghold and its Queen, the distillery, the palace with its arena and dungeon, the scarab, the Urthrax Queen and the chest on the mountain top. The ending was watched in both. The test puts health back when it runs low, in both games, and leaves out some errands that are not needed | Same to the last step, after eight faults were put right: scripts could not see that a fight was on; an arrow key tapped quickly moved the lit answer too soon; creatures did not forget someone who had died; Slow cast again while it was wearing off lasted too long; the Armor and Strength spells were shown but did not count in a blow; the things in the backpack changed their order after the spell book was opened; choices nested in scripts left no mark in the scripts' numbers, which gave splashes another colour; the clock ran on a little after a talk with a pause in it |
| Spells | 22 of 23, cast at people, creatures and the ground | Same. Acid Bolt stops the original |
| Items | 41, used or worn from the bag | Same |
| Panels | The bag, the spell book, quick slots, the game's own menu, options, controls, saving, loading, the main menu, the credits | Same |
| Pictures | The window at the end of 177 fixed runs (`compare.yaml`) | 175 same dot for dot; the other 2 hold leftovers of an earlier screen in the original |

**Checked again, 2 January 2027,** by another session than the one that made it, with new made-up players on all maps (`compare/sample.sh`, seeds 902 to 905): 103 runs recorded in the
original, all the same to the end in ours, and one more on each of 33 maps (seed 912) after the last change to the game: 33 of 33 the same. World 24 was left out of two, because the original itself divides by nothing there and stops. The saved games were tried both ways on
33 maps: same to the end on 32, and world 24 stops the original.

## Differences left, and why

Each is on purpose, or cannot be told by a player.

| What | Original | Ours |
|---|---|---|
| Speed on a fast computer | Draws as often as it can, but the game moves on by its 14 ms clock | One round of the game for every 14 ms |
| Places with no ground picture: outside the edge of a small map (ISLANDS, ANT_C, BEEFLY), a seam one dot wide in SHRINE1 | Whatever the last screen left there stays | Black |
| Right edge while the view moves | The last four columns can be one step behind | Always up to date |
| Three places in scripts 63, 74 and 85 jump to nowhere (a slip in the game's files) | Runs into whatever is in memory, which so far ended the script | The script ends |
| A script asks someone who is not on the map for a thing | Takes an empty place for the thing | Nothing is handed over. The game never does this in its right place |
| Mouse in lists and panels | Goes dead in some when keyboard control is chosen | Always works |
| Endless talk (two talks can lead into themselves for ever) | The program ends with an error | Keeps talking |
| Acid Bolt in the hero's own quick slot | The program crashes on its missing picture | Cast without a picture. The game never gives it to the hero |
| All fifty places for routes taken | Uses whatever is in memory | Walks straight on |
| A lasting effect whose bearer is gone | Reads an empty place | The effect ends |
| Lightning's first bounce | Its side hangs on when Windows was started | On when the page was opened |
| Bubbles in the two bars beside the window | Start from when the program was started | From when ours was |
| Music track missing (no `.cue` given) | Asks for the CD | A line says so; the opening film uses its own sound |
| Pointing at a mirrored picture | | The dot under the pointer is looked up in the picture as it is shown |
| Saved games | Thirty files on disk | Thirty places in the browser, exported and imported as `.rabsave`. The original's own saves are read and written too |
| **Rabblings button** (ours) | | On the game's own menu: the bronze badge on the bare stone between its five buttons |
| Full screen (ours, off) | A window of 520 by 360 dots | The world to the edges of a wide screen. Rules, camera and talk are those of the small window; things that sleep while out of sight wake at the wider edge |
| Frame (ours, off) | The stone frame | The same parts in our own paintings (`ui/skins/hive`), in full screen only |
| Minimap (ours, off) | None | What has been on the screen, without rooms still under their black sheets; people only while they are in view. In full screen only |
| Levers (ours, off) | A lever or door answers only from some 10 dots up or down (checked in the original at MIDWEST 1405,1629 and 1405,1614) | Easier: 24 dots more |
| Manual (ours) | A printed Rule Book | The player's own PDF, opened from the Rabblings menu |
| Keys in lists (ours, off) | Mouse only | Under How it plays, or `menuKeys: true` in `rulesets/entomorph/play.yaml`: Esc, Enter, Y and N work |
| Sharper pictures (ours, off) | Square dots | Under How it plays: crisp 2x, crisp 4x or smooth, worked out from the same picture |
| Testing tools (ours, off) | | In the Rabblings menu: Debug, God mode, Go to map. Go to arrives where the game's own scripts would, or on the open ground nearest the map's middle; the map's own scenes then start as they would. In a save written for the original only the name can say "(tested)" |
| Finger and controller (ours) | | Hold to walk and tap to use; the stick walks or moves the pointer; a box for writing names |

## Faults of the original kept as they are

- A blow at one kind of thing (sort 10) never sets it off, because the program compares the wrong number.
- A thing that is carried can lag a step behind its bearer when their order of drawing changes.
- One struck and thrown further down the screen in the same step can be struck twice.
- Below the last row of a walking map, whatever follows in the file decides where one may walk.
- Loudness never goes below 10, even with the slider at nothing; only the switch silences effects.

## Not compared

- Side errands the story does not need: each was tried on its own, not on the way through.
- Films, voices, sounds and music: which one is played when comes from the same rules, and the engine owner heard them as in the original (3 January 2027); their loudness against each other was not measured.
- Acid Bolt, because it stops the original.
- Real players' speed and feel over an evening, a real phone and a real controller (made-up touches and presses only).
- The other releases: GOG's (sold at https://www.gog.com/en/game/entomorph_plague_of_the_darkfall), the 1.1 patch, which GOG's copy is said not to have, and the Macintosh one. Only the 1995 CD was at hand.
  Songs beside the game as files (Track02.ogg and on, as some shop copies have them) were tried with a copy laid out that way by us, not with GOG's own.
