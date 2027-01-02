#!/bin/bash
# sample.sh "WORLDS" SEED...: one made-up player for each world and seed in both games, compared after every second part.
# Only one may drive the original at a time, and an old recording is never used for a new run.
exec 9>/tmp/rig.lock; flock -n 9 || { echo "the original is in use by another run"; exit 1; }
cd ~/t; L="$1"; shift; same=0; n=0
for s in "$@"; do for w in $L; do node inp.js $w $s >/dev/null; rm -f /tmp/pl/${w}_$s.json
  for try in 1 2 3; do timeout 90 python3 playo.py $w $s 2 </dev/null >/tmp/so.txt 2>&1 && break; rm -f /tmp/pl/${w}_$s.json; ./go.sh 9>&- </dev/null >/dev/null 2>&1; done
  n=$((n+1)); o=$(timeout 90 node playc.js $w $s 2>&1 | grep -v ^win); if echo "$o" | grep -q "same to the end"; then same=$((same+1)); rm -f /tmp/pl/${w}_$s.json; else echo "== world $w seed $s"; echo "$o" | head -${N:-6} | cut -c1-200; fi; done; done
echo "$same of $n the same"
