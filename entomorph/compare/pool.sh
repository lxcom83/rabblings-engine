#!/bin/bash
# nrun.sh "WORLDS" MAX COUNT : eall over worlds, starting the original again when it stops (the hero may die in it)
cd ~/t; for w in $1;do mkdir /tmp/claim/$w 2>/dev/null || continue; from=0; for t in $(seq 25);do o=$(./eall.sh $w $2 $from $3); echo "$o" | grep -v "orig stopped"; s=$(echo "$o" | grep "orig stopped"); [ -z "$s" ] && break; q=$(echo $s | awk '{print $4}'); echo "$s"; L=($(python3 ent.py $w)); for i in ${!L[@]};do [ ${L[$i]} = $q ] && from=$((i+1));done; ./go.sh;done;done; echo ALLDONE
