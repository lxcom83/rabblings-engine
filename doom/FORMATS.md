# Doom: the formats this module reads

All are read from the player's own WAD at run time. Nothing from the game is kept or shipped. The formats are as the
Unofficial Doom Specs describe them. Each one was checked against the player's DOOM2.WAD (title screen, status bar
and an Imp sprite drawn correctly; 138 sprite names, 107 flats, 32 maps, 14 palettes).

| What | Where | Layout |
| --- | --- | --- |
| WAD | the file | `IWAD`/`PWAD`, lump count, directory offset; 16-byte entries (offset, size, 8-letter name). Read by `import/doom/wad.js` |
| Palettes | PLAYPAL | 14 × 768 bytes of RGB: 0 normal, 1-8 red (pain, berserk), 9-12 yellow (pickup), 13 green (radiation suit) |
| Light tables | COLORMAP | 34 × 256: 0 brightest to 31 darkest, 32 invulnerability, 33 black |
| Pictures (patches, sprites, menu and status bar graphics) | any lump | width, height, left and top offsets (int16); one 32-bit offset per column; each column is posts of (top row, length, a padding byte, pixels, a padding byte), ended by 255 |
| Flats | between F_START and F_END (also FF_ in PWADs) | 64 × 64 raw palette indices |
| Sprites | between S_START and S_END (also SS_) | 4 letters for the thing, a frame letter, a rotation 0-8 (0 for all angles); a second frame and rotation pair draws the same picture mirrored |
| Wall textures | TEXTURE1, TEXTURE2, PNAMES | each texture is patches placed on a canvas (composited by `import/doom/wadmesh.js`) |
| Sounds | DS* lumps | format 3, sample rate, sample count, then 8-bit unsigned samples with 16 bytes of padding at each end |
| Maps | MAPxx / ExMy markers | THINGS, LINEDEFS, SIDEDEFS, VERTEXES, SECTORS (read by `import/doom/wad.js`) |
