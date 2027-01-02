# Entomorph: comparing with the original in step

Scripts of our own that run the original and ours side by side. They hold nothing of the game. Not needed to play, and not loaded by the page.

**What is needed:** your own copy of the CD, Linux with Wine (32-bit), Xvfb on `:5` (800 x 600, 256 colours in Wine), ImageMagick, xdotool,
Python 3 with Pillow and numpy, Node. The scripts expect to lie in `/root/t`, the engine in `/root/rabblings-engine`, the CD's files in
`/root/ento/iso` and a writable copy of them in `/root/ento/run`. They write to `/tmp/pl` and `/tmp/sw`. `boot.sh` knows the title screen by a shot
of your own (`/root/ento/shots/q1.png`). Build the two hooks with `as --32`, then `objcopy -O binary`.

| | |
|---|---|
| `go.sh` | Starts the original, puts the hook in, begins a game. Says `ready 8`. The hook holds the game's clock at 14 ms a step |
| `playo.py W S 2` | The original: world W, made-up player S. Everything in memory that matters is written out as it goes, and a picture at the end |
| `playc.js W S` | Ours with the same, compared: `same to the end`, or the first step at which anything differs, and what |
| `inp.js W SEED` | Makes up a player: random keys and clicks for some 1200 steps |
| `sample.sh` | Many worlds and made-up players in a row, one line for each. Only one script may drive the original at a time: it takes the lock `/tmp/rig.lock` |
| `saves.sh`, `saveo.py`, `savec.js` | The original's saved games: one of its own played on in both, and one written by ours played on in both |
| `near.js`, `near.py`, `nrun.sh` | Every thing that can be used: walk up to it, use it, push it, pull it |
| `zone.js`, `zone.py`, `zrun.sh` | Every region: doorways, map edges, places that set something off. In, about, and out again |
| `ent.js`, `carr.js`, `eall.sh`, `pool.sh`, `pools.sh` | Every entry of every script, started by hanging it on somebody on a fitting map (`V=3 node ent.js` makes the runs, `pools.sh 3` plays them, with three originals side by side: `/root/t2` and `/root/t3` are copies of `/root/t` with their own display, Wine folder and `-mem` number). `NOTRUN` means the script never started, so the run proves nothing |
| `peek.sh` | Pictures of both at chosen moments of a talk |
| `kall.sh`, `uall.sh` | Every spell, every item in the bag |
| `cov.py` | How much of the scripts has been run (`COV=1 node playc.js ...`) |
| `points.py` | Writes `../compare.yaml` and the two folders of pictures for `tools/compare/pairs.py` |
| `traj.js`, `task.js` | One thing's record or task in both, step by step |

`python3 tools/compare/pairs.py entomorph/compare.yaml /tmp/cmp/orig /tmp/cmp/ours` compares the pictures. They stay private.
