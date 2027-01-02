#!/bin/bash
# peek.sh W S tick,tick..: pictures of the original at those waited ticks of the part that uses the thing -> /tmp/pk_o*.png, and ours /tmp/pk_m*.png
cd ~/t; w=$1; s=$2; E=$(for p in $(pgrep -f "eall.sh");do [ "$(readlink /proc/$p/cwd)" = /root/t ] && echo $p;done | head -1); for k in $(seq 80);do pgrep -f "/t/go.sh|^/bin/bash ./go.sh" >/dev/null; [ -n "$E" ] && break; sleep 1; E=$(for p in $(pgrep -f "eall.sh");do [ "$(readlink /proc/$p/cwd)" = /root/t ] && echo $p;done | head -1);done
[ -n "$E" ] && kill -STOP $E; while for p in $(pgrep -f playo.py);do [ "$(readlink /proc/$p/cwd)" = /root/t ] && break 1;done; [ "$(readlink /proc/$p/cwd 2>/dev/null)" = /root/t ];do sleep .3;p=;done
python3 - $w $s $3 <<'P'
import json,sys,shutil
w,s,t=sys.argv[1:];L=json.load(open(f'/tmp/pl/i{w}_{s}.json'));i=[k for k,p in enumerate(L) if p[1]&0x8000][0]
L[i]=L[i][:7]+[[int(x) for x in t.split(',')]];json.dump(L,open(f'/tmp/pl/i{w}_pk.json','w'))
for a in 'wg': shutil.copy(f'/tmp/pl/{a}{w}_{s}.json',f'/tmp/pl/{a}{w}_pk.json')
P
rm -f /tmp/pl/p${w}_pk*; timeout 40 python3 playo.py $w pk 2 2>&1 | tail -1 | cut -c1-100
[ -n "$E" ] && kill -CONT $E
C=$(echo $3 | sed 's/,/||i===/g'); sed "s#if(S.over===7#if(rows.length\&\&(i===$C)){S.shot('../../../tmp/pl/pkm'+i);}&#" playc.js > _pk.js; rm -f /tmp/pl/pkm*; node _pk.js $w $s >/dev/null
python3 -I - $w $3 <<'P'
import sys,glob
from PIL import Image
w,t=sys.argv[1:];t=t.split(',');im=Image.new('RGB',(400*len(t),560))
for k,x in enumerate(t):
  for j,f in enumerate((glob.glob(f'/tmp/pl/p{w}_pk_*_{x}o.png')+[None])[:1]+[f'/tmp/pl/pkm{x}.png']):
    try: im.paste(Image.open(f).convert('RGB').crop((60,30,580,390)).resize((396,276)),(400*k,280*j))
    except Exception as e: print(x,j,'none')
im.save('/tmp/pk.png')
P
