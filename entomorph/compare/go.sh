#!/bin/bash
# go.sh: starts the original (again), quietly, up to three times
cd ~/t; for k in 1 2 3;do o=$( (timeout 55 ./boot.sh;timeout 45 ./play.sh) 2>/dev/null | tail -1); [ "$o" = "ready 8" ] && break;done; echo "$o"
