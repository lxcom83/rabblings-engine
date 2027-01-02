#!/bin/bash
# nall.sh W MAX [FROM TO]: use, push and pull things of one world in both
cd ~/t; w=$1; L=($(python3 near.py $w $2)); L=(${L[@]:${3:-0}:${4:-999}}); done=""
for q in ${L[@]};do rm -f /tmp/pl/${w}_n$q.json; timeout 15 python3 playo.py $w n$q 2 >/tmp/kl.txt 2>&1 || { echo "orig stopped $w $q"; tail -1 /tmp/kl.txt; break; }; done="$done $q";done
for q in $done;do echo $w n$q;done | xargs -P4 -L1 sh -c 'timeout 60 node playc.js $0 $1 > /tmp/pl/rk$0_$1.txt 2>&1'
ok=0;for q in $done;do f=/tmp/pl/rk${w}_n$q.txt; if grep -v ^win $f | grep -q "same to the end";then ok=$((ok+1));rm /tmp/pl/${w}_n$q.json; else echo "== $w n$q"; grep -v ^win $f | head -${N:-3} | cut -c1-170;fi;done;echo "$w: $ok of $(echo $done|wc -w) same"
