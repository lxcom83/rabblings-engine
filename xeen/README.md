# World of Xeen player

Plays Might and Magic IV: Clouds of Xeen and V: Darkside of Xeen (together, World of Xeen) from the player's own game files. It should play like the real game, with free movement and better graphics on top.

## Rules

- The player brings their own files (for example the GOG Might and Magic 1-6 pack). Nothing from the game goes in git or on any website.
- Our own code only. We work from format notes and from testing against the real game, not from other projects' source code.
- The grid stays underneath. Every square you walk across counts as one step for time, food and events. Fights snap to Xeen's turn-based combat. Spells that move you a number of squares (Jump, Teleport) still do.
- Classic mode moves one square at a time, exactly like the original. It is also how we check our rules match.

## Stages

1. **Read and walk.** Read the game files and walk the whole world in 3D, with no rules yet. Outdoor squares become smoothed terrain (mountains become hills, forest squares become scattered trees, water gets shorelines). Wall and ground textures are cut from the game's own front-on wall pictures, on the player's device.
2. **Map events.** Signs, doors, chests, teleports, shops, temples, training and quest flags.
3. **Party and rules.** Character creation, stats, items, all spells and faithful combat.
4. **Polish.** Music (needs an AdLib sound-chip emulator), saving, Classic mode, upscaled art and lighting.

## Status

Stage 1 first look: `xeen/xeenlab.html` reads the player's XEEN.CC/XEEN.CUR (and DARK.CC/DARK.CUR) and builds any area in 3D: the outdoor world as smoothed terrain with scattered trees, towns open to the sky, dungeons with ceilings, objects and monsters as picture cards. Art can be shown as original pixels, smooth, or upscaled 2x/4x on the player's device.
Not yet: map events, doors that open, joining maps by their doorways, which wall number shows which picture (a guess for now), Google Drive sign-in.
Tests: `node tests/xeen.js` (hand-made files only). File notes: `xeen/FORMATS.md`.
