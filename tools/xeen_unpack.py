"""Unpack the World of Xeen program (XEEN.DAT, the real game; XEEN.EXE is only its starter) so its tables can be read.
Our own tool. The program is packed with PKLITE; instead of reimplementing the unpacker, this runs the program's own
unpacking code in a small x86 emulator (unicorn) and saves the memory once it hands over to the game.
Usage: python3 tools/xeen_unpack.py "<game folder>/XEEN.DAT" out.bin     (pip install unicorn)
The output is the player's own game: keep it on your own machine, never commit or share it."""
import struct,sys
from unicorn import Uc,UcError,UC_ARCH_X86,UC_MODE_16,UC_HOOK_INTR,UC_HOOK_CODE
from unicorn.x86_const import *
def unpack(path):
    b=open(path,'rb').read()
    if b[:2]!=b'MZ':raise SystemExit('Not a DOS program.')
    last,pages,nrel,hpar,minal,maxal,ss,sp,ck,ip,cs,relo,ovl=struct.unpack('<13H',b[2:28])
    size=(pages-1)*512+(last or 512)-hpar*16;img=b[hpar*16:hpar*16+size]
    PSP,LOAD=0x0ff0,0x1000
    mu=Uc(UC_ARCH_X86,UC_MODE_16);mu.mem_map(0,0x100000);mu.mem_write(LOAD*16,img)
    for i in range(nrel):
        o,s=struct.unpack('<HH',b[relo+i*4:relo+i*4+4]);a=(LOAD+s)*16+o;v=struct.unpack('<H',mu.mem_read(a,2))[0];mu.mem_write(a,struct.pack('<H',(v+LOAD)&0xffff))
    psp=bytearray(256);psp[0:2]=b'\xcd\x20';psp[2:4]=struct.pack('<H',0xA000);mu.mem_write(PSP*16,bytes(psp))
    mu.reg_write(UC_X86_REG_CS,(LOAD+cs)&0xffff);mu.reg_write(UC_X86_REG_IP,ip);mu.reg_write(UC_X86_REG_SS,(LOAD+ss)&0xffff);mu.reg_write(UC_X86_REG_SP,sp)
    mu.reg_write(UC_X86_REG_DS,PSP);mu.reg_write(UC_X86_REG_ES,PSP)
    st={'n':0,'cs':None,'stub':None,'end':None}
    def intr(uc,no,_):
        if no==0x21 and uc.reg_read(UC_X86_REG_AH) in (0x4a,0x30,0x25,0x35):uc.reg_write(UC_X86_REG_EFLAGS,uc.reg_read(UC_X86_REG_EFLAGS)&~1);return
        uc.emu_stop()
    def code(uc,addr,sz,_):
        c=uc.reg_read(UC_X86_REG_CS)
        if c!=st['cs']:
            st['cs']=c
            if st['n']>100 and st['stub'] is None:st['stub']=c          # the unpacker first moves itself up out of the way
            elif st['stub'] is not None and LOAD<=c<st['stub']:            # ...and finally jumps down into the unpacked game
                st['end']=(c,uc.reg_read(UC_X86_REG_IP));uc.emu_stop()
        st['n']+=1
    mu.hook_add(UC_HOOK_INTR,intr);mu.hook_add(UC_HOOK_CODE,code)
    try:mu.emu_start((((LOAD+cs)&0xffff)<<4)+ip,0xFFFFF,count=100_000_000)
    except UcError as e:raise SystemExit('The unpacker stopped: %s'%e)
    if not st['end']:raise SystemExit('The program did not unpack (is it the PKLITE-packed XEEN.DAT?).')
    return bytes(mu.mem_read(LOAD*16,0x90000))
if __name__=='__main__':
    if len(sys.argv)!=3:raise SystemExit(__doc__)
    m=unpack(sys.argv[1]);open(sys.argv[2],'wb').write(m);print('Unpacked',len(m),'bytes to',sys.argv[2])
