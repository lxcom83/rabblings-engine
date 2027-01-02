#!/bin/bash
# pools.sh V: a round of all script entries, three originals at once -> /tmp/p{1,2,3}.log
export COV=1 V=$1; rm -rf /tmp/claim; mkdir /tmp/claim; W="0 13 10 8 1 11 31 17 30 7 14 28 29 4 12 34 9 6 23 3 32 33 2 20 21 19 5 18 15 16"
i=1; for d in t t2 t3;do (cd ~/$d; ./go.sh; ./pool.sh "$W" 99 999) > /tmp/p$i.log 2>&1 & sleep 3; i=$((i+1)); done; wait; echo ALLPOOLS > /tmp/pools.done
