# MechWarrior 2 module: licence statement

**What was read.** A player's own copy of MechWarrior 2: 31st Century Combat for DOS (Activision, 1995, version 1.0): its data files, its programs `MW2.EXE` and `MW2SHELL.EXE`, and the game running in DOSBox: its screen, and its memory while it ran (where mechs stand, what each is doing, orders, hits, shots, control values, options, behaviour lists, radar and place tables, message texts, blasts). For some comparisons values in that memory were changed, to hold an enemy still or weaken one part of it. The copy was a reduced one with no CD music and no films. On 2 January 2027 a second copy, with the image of its CD, was read and run in the same way for the films and music: every call the front end's program makes to its film player was read from a disassembly.

**Ghost Bear's Legacy.** The same was done with a player's own copy of the expansion (Activision, 1995): its data files, the image of its CD with films, voices and music, its programs `MW2.EXE` and `MW2SHELL.EXE` as a disassembly, and the game and its front end running in DOSBox, screen and memory. The installer it came in was unpacked and never run.

**The second look (31 December 2026).** The front ends' programs of both games were read again for what they play and when, and the sound library's own log (its variable `AIL_DEBUG`) was taken while the originals ran. One song was recorded from the running original to fit the tone and loudness of ours. No log, recording or picture of the original is part of this module.

**What was not used.** No source code, rewrite, decompile, wiki or format notes by anyone else went into this module.

**What was looked at.** On 2 January 2027, at the owner's request, the public description and notes of the MechWarrior 2 Enhanced Renderer Mod by furious-pixel (github.com/furious-pixel/mw2-enhanced-renderer-mod, GPL-2.0-or-later) were read to see what it does for players. Nothing of it is used here: no code, shader, font, picture, data or figure. The films were read from the original's own program, which that mod does not touch.

**What is ours.** All code in `mw2/` (the comparison scripts in `mw2/compare/` included), `import/cue.js`, `tests/mw2.js`, `tests/mw2_fixture.js` and `tools/mw2_ruleset.js`. The programs were read to learn what the numbers mean; no code of theirs is copied or translated line by line.

**What is in the rulesets.** Numbers, file names, mission titles, weapon and mech names. No art, sound, levels, briefings or other story text.

**Words typed into our code.** The short instrument lines and menu labels, such as "External camera engaged", were noted from the running game's screen or from the program's list of messages, radio replies included. Everything longer, such as orders, briefings and descriptions, is read from the player's own copy.

**Tools.** Node, Python, the Capstone disassembler, DOSBox, Chrome. Written by Claude (Anthropic) for the engine's owner.

**Third-party parts.** Only what the engine already ships (three.js r128). MechWarrior is a trademark of its owners; this module is not connected with them. Players bring their own copy.
