#!/usr/bin/env python3
# play.sh: from the title into the game, trying again until the game loop runs
import sys,time,subprocess;sys.path.insert(0,'/root/t')
import orig as o
from PIL import Image as I
sh=lambda c:subprocess.run(c,shell=True,cwd='/root/t')
o.w(o.V,bytes(0x54))
t=time.time()
while time.time()-t<40:
    if o.u32(o.V+0x4c): break
    o.shot('/tmp/bt.png');p=I.open('/tmp/bt.png').convert('RGB').getpixel((620,20))
    if p==(27,27,27): sh('./x.sh type Bob; sleep .3; ./clk.sh 503 550');time.sleep(3)
    else: sh('./clk.sh 283 446');time.sleep(2.5)
time.sleep(1);print('in the game' if o.u32(o.V+0x4c) else 'NOT in the game')
o.lock();o.nofade();o.travel(8,1024,1024);print('ready',o.s16(0x461e0b))
o.install2()
