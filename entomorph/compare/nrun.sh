#!/bin/bash
# nrun.sh "WORLDS" MAX COUNT : nall over worlds, starting the original again when it stops (the hero may die in it)
cd ~/t; for w in $1;do from=0; for t in 1 2 3 4 5 6;do o=$(./nall.sh $w $2 $from $3); echo "$o" | grep -v "orig stopped"; s=$(echo "$o" | grep "orig stopped"); [ -z "$s" ] && break; q=$(echo $s | awk '{print $4}'); echo "$s"; L=($(python3 near.py $w $2)); for i in ${!L[@]};do [ ${L[$i]} = $q ] && from=$((i+1));done; ./go.sh;done;done; echo ALLDONE
