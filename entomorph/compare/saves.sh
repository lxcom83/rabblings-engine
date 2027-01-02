#!/bin/bash
# saves.sh "WORLDS" SEED: on each world the original plays, and saves; both take that save up and play on; then ours saves and both take that up
exec 9>/tmp/rig.lock; flock -n 9 || { echo "the original is in use by another run"; exit 1; }
cd ~/t; s=$2; for w in $1; do T=/tmp/pl/s$w; for try in 1 2; do ok=1
  node inp.js $w $s; cp /tmp/pl/i${w}_$s.json $T.a; node inp.js $w $((s+1)); cp /tmp/pl/i${w}_$((s+1)).json $T.b
  timeout 60 python3 playo.py $w $s 9 </dev/null >/tmp/so.txt 2>&1 || ok=0
  [ $ok = 1 ] && { python3 -c "
import sys;sys.path.insert(0,'/root/t')
import orig as o,shutil
o.lock();o.call(0x4227bb,0,0);shutil.copy('/root/ento/run/SAVE0.DAT','$T.dat')" </dev/null || ok=0; }
  [ $ok = 1 ] && { timeout 90 python3 saveo.py $T.dat $T.json $T.b </dev/null >/tmp/so.txt 2>&1 || ok=0; }
  [ $ok = 1 ] && { r=$(SAVE=$T.ours timeout 90 node savec.js $T.dat $T.json $T.b 2>&1 | head -4 | cut -c1-200); echo "$w from the original: $r"; timeout 90 python3 saveo.py $T.ours $T.json2 $T.a </dev/null >/tmp/so.txt 2>&1 || ok=0; }
  [ $ok = 1 ] && { echo "$w from ours: $(timeout 90 node savec.js $T.ours $T.json2 $T.a 2>&1 | head -4 | cut -c1-200)"; break; }
  echo "$w: the original stopped"; ./go.sh 9>&- </dev/null >/dev/null 2>&1; done; rm -f $T.json $T.json2 /tmp/pl/${w}_$s.json; done; echo finished
