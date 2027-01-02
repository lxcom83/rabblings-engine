#!/bin/bash
# go.sh: starts the original (again), quietly, up to three times. A clean environment: some of this session's variables crash Wine
cd ~/t; for k in 1 2 3;do o=$( (timeout 55 env -i HOME=/root PATH=/usr/bin:/bin DISPLAY=:5 ./boot.sh;timeout 45 env -i HOME=/root PATH=/usr/bin:/bin DISPLAY=:5 ./play.sh) 2>/dev/null | tail -1); [ "$o" = "ready 8" ] && break;done; echo "$o"
