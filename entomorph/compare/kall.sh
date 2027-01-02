#!/bin/bash
# kall.sh "WORLDS" "IDS" [level]: record in the original and compare
cd ~/t; done=""; for w in $1;do for q in $2;do python3 kast.py $w -$q ${3:-1}; rm -f /tmp/pl/${w}_k$q.json; timeout 12 python3 playo.py $w k$q 1 >/tmp/kl.txt 2>&1 || { echo "orig stopped $w $q"; tail -1 /tmp/kl.txt; break 2; }; done="$done $w:k$q";done;done
for x in $done;do echo ${x/:/ };done | xargs -P4 -L1 sh -c 'timeout 60 node playc.js $0 $1 > /tmp/pl/rk$0_$1.txt 2>&1'
for x in $done;do f=/tmp/pl/rk${x/:/_}.txt; grep -v ^win $f | grep -q "same to the end" && echo -n "$x ok; " || { echo; echo "== $x"; grep -v ^win $f | head -${N:-3} | cut -c1-170; };done;echo
