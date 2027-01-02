#!/bin/bash
# boot.sh: fresh original, hooks in, new game "Bob" standing in JOEWEB
cd ~/t; pkill -f '^PLAGUE.EXE.*16000'; pkill -f 'desktop=ento,'; sleep 1; (setsid ./start.sh -nocd -debug -mem 16000 &>/dev/null &); 
for i in $(seq 20); do sleep .3; pgrep -f '^PLAGUE.EXE.*16000' >/dev/null && break; done
sleep 2
python3 -c "import orig;orig.install()"; ./clk.sh 367 349; sleep 2
for i in $(seq 12); do ./x.sh key Escape; sleep .8; python3 - <<'E2' && break
import sys;sys.path.insert(0,'/root/t')
import orig as o,numpy as n
from PIL import Image as I
o.shot('/tmp/bt.png');a=n.array(I.open('/tmp/bt.png').convert('RGB')).astype(int);b=n.array(I.open('/root/ento/shots/q1.png').convert('RGB')).astype(int)
sys.exit(0 if (abs(a-b).max(2)>0).sum()<9000 else 1)
E2
done
