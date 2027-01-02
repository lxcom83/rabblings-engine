#!/bin/bash
# start.sh [game args]: the original in Wine on :5
W="env -i HOME=/root PATH=/usr/bin:/bin DISPLAY=:5 WINEPREFIX=/root/ento/wp WINEARCH=win32 WINEDEBUG=${WD:--all}"
cd ~/ento/run
$W /usr/lib/wine/wine explorer /desktop=ento,800x600 PLAGUE.EXE "$@" > ~/ento/wine.log 2>&1 &
