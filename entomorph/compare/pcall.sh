#!/bin/bash
# pcall.sh S [lines]: every played world of seed S against ours
cd ~/t; ls /tmp/pl/*_$1.json | grep -v "/i" | sed 's/.*\/\([0-9]*\)_.*/\1/' | sort -n | xargs -P4 -I{} sh -c 'timeout 50 node playc.js {} '$1' > /tmp/pl/r{}_'$1'.txt 2>&1'
for f in $(ls /tmp/pl/r*_$1.txt | sort -V); do head -${2:-4} $f | cut -c1-190; done
