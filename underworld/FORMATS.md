# Ultima Underworld file formats, as this reader uses them

The byte layouts were taken from the community's published format notes (the "Ultima Underworld 1 and 2 Formats Specification" kept by the Underworld Adventures project) and checked against the GOG release of both games. The code is our own: none was copied. Below are the points we worked out, or found to differ, while making the games run.

- **One disc, two games.** GOG's `game.gog` is a plain CD image. `UW/` and `UW2/` hold the installed games. `import/iso.js` reads single files from it, so the 33 MB image is never loaded whole.
- **Size.** 128 height units are 4 squares; a floor step is a quarter square; a wall picture (64 dots) is one square. Wall pictures are fixed to the world from height 0, not to each floor.
- **Walls belong to the square you stand in.** A wall is drawn with the wall picture of the open square that faces it.
- **Doors.** The opening runs from a quarter to three quarters of the square and is 0.8125 high. The door picture is 64 dots tall with the top empty.
- **Triggers** with bit 1 of the flags clear go off once and are gone; with it set they stay.
- **Stairs in the second game** are a picture on a wall. The trigger stands in the solid square behind it and goes off when you walk into it.
- **Messages** (text trap): string `quality x 32 + owner` of block 9, in both games.
- **Levers** (object 353) keep their position (0 to 7) in the flags; the moving platforms of level 1 stand at position + 1.
- **Conversations.** A slot's saved notes are its whole variable area, not only the private part. `gronk_door` takes (shut, y, x) and `place_object` takes (y, x, thing): the reverse of the published notes. In `do_offer` the last word is the "yes" line and the rest are refusals.
- **UW2 creature pictures**: the offsets in every page of a creature are numbered from the creature's first picture. Colour 253 is a floor shadow.
- **UW2 `WEAP.DAT`**: eight blocks of 97 bytes: a count (31); three lengths; the order of pictures for slash, bash and stab (low five bits: picture); then 31 x and 31 y positions, measured from the bottom left of a 208 by 128 view.
- **Portraits**: `CHARHEAD.GR` picture = conversation number - 1, in both games.
