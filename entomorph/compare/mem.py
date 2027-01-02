#!/usr/bin/env python3
# mem.py: peek/poke the running original. mem.py r ADDR N | w ADDR hex | dump FILE | hero | obj i
import sys,struct,subprocess
def pid():
    for l in subprocess.run(['pgrep','-af','^PLAGUE.EXE.*16000'],capture_output=True,text=True).stdout.split('\n'):
        if l: return int(l.split()[0])
P=pid();M=open(f'/proc/{P}/mem','r+b',0)
def r(a,n): M.seek(a);return M.read(n)
def w(a,b): M.seek(a);M.write(b)
def u32(a): return struct.unpack('<I',r(a,4))[0]
def s16(a): return struct.unpack('<h',r(a,2))[0]
T=0
def obj(i):
    t=u32(0x472d10);return t+u32(t+6+i*8)
def kinds(): 
    global T;T=u32(0x472d10);b=r(T+6,8*1001);return [struct.unpack_from('<IxxH',b,i*8) for i in range(1001)]
REC=[0,260,168,26,80]
def objs():
    o={}
    for i,(off,k) in enumerate(kinds()):
        if 0<k<5: o[i]=(k,r(T+off,REC[k]))
    return o
if __name__=='__main__':
    c=sys.argv[1]
    if c=='r': print(r(int(sys.argv[2],16),int(sys.argv[3])).hex(' '))
    if c=='w': w(int(sys.argv[2],16),bytes.fromhex(sys.argv[3]))
    if c=='hero':
        b=r(obj(8),260);print('y x',struct.unpack_from('<hh',b,8),'z',struct.unpack_from('<h',b,20),'hp',struct.unpack_from('<h',b,146),'cam',s16(0x47303e),s16(0x47303c),'world',r(0x461e0b,2).hex(),s16(0x461e0b))
    if c=='dump':
        import json;json.dump({'world':s16(0x461e0b),'cam':[s16(0x47303e),s16(0x47303c)],'objs':{i:[k,b.hex()] for i,(k,b) in objs().items()}},open(sys.argv[2],'w'))
