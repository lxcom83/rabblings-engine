"""Builds the vanilla World of Xeen ruleset (rulesets/xeen/*.yaml) from the player's own game: the numbers the game plays by,
read from its program (XEEN.DAT, unpacked by xeen_unpack.py) and its data (DARK.CC). Our own tool.
Usage: python3 tools/xeen_ruleset.py "<game folder>"      (pip install unicorn)

Where each table was found (offsets from the game's data segment, GOG version): we followed the item screen's own code
(the "%d to %d" damage line and the shop's "Buy %s for %lu gold?") to the tables it reads.
  weapon damage: dice 0x2242 x sides 0x2265     weapon price 0x2190 (words)     armour class 0x2234, price 0x21d6
  accessory price 0x21f2      other price 0x2208      material tables 0x20a6..0x21?? (see MATERIALS below)
Only rules and numbers go in the ruleset, with the items' short names so modders can find them."""
import os,sys,struct
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from xeen_unpack import unpack

def cc_files(path):
    """the CC archive reader, minimal: names are 16-bit hashes; the directory is lightly encrypted"""
    b=open(path,'rb').read();n=struct.unpack('<H',b[:2])[0];d=bytearray(b[2:2+n*8]);k=0xac
    for i in range(len(d)):d[i]=((d[i]<<2|d[i]>>6)+k)&255;k=(k+0x67)&255
    out={}
    for i in range(n):
        h,o0,o1,o2,s0,s1=struct.unpack('<HBBBBB',bytes(d[i*8:i*8+7]));off=o0|o1<<8|o2<<16;size=s0|s1<<8
        out[h]=bytes(x^0x35 for x in b[off:off+size])
    return out

def signed(v):return v-256 if v>127 else v

def build(folder):
    mem=unpack(os.path.join(folder,'XEEN.DAT'))
    DS=0x47260
    if mem[DS+0x3295:DS+0x32a0]!=b'long sword ':raise SystemExit('This XEEN.DAT is not the version these tables were found in (GOG). Nothing written.')
    u8=lambda o,n:list(mem[DS+o:DS+o+n]);u16=lambda o,n:list(struct.unpack('<%dH'%n,mem[DS+o:DS+o+2*n]))
    # item names, in the game's order, straight after "long sword"
    names=[];j=DS+0x3295
    while len(names)<70:
        k=mem.index(b'\0',j);names.append(mem[j:k].decode('latin1').strip());j=k+1
    weapons,armour,acc,misc=names[0:34],names[34:47],names[47:57],names[57:69]
    # material names (burning, fiery ... wooden, leather ... might, strength ...) from DARK.CC
    mats=None
    dk=os.path.join(folder,'DARK.CC')
    if os.path.exists(dk):
        for v in cc_files(dk).values():
            if v.startswith(b'\0burning \0'):mats=[s.decode('latin1').strip() for s in v.split(b'\0')];break
    dice,sides,wcost=u8(0x2242,35),u8(0x2265,35),u16(0x2190,35)
    ac,acost,xcost,mcost=u8(0x2234,14),u16(0x21d6,14),u16(0x21f2,11),u16(0x2208,22)
    elem_amt,elem_price=u8(0x20a6,37),u8(0x20cb,37)
    m_hit,m_dmg,m_ac,m_price=[signed(x) for x in u8(0x20f0,22)],[signed(x) for x in u8(0x2106,22)],[signed(x) for x in u8(0x211c,22)],u8(0x2132,22)
    attr=u8(0x2148,72)
    ELEMENTS=[('fire',1,8),('electricity',9,15),('cold',16,20),('poison',21,25),('energy',26,33),('magic',34,36)]
    ATTRS=[('might',59,68),('intellect',69,76),('personality',77,84),('speed',85,92),('accuracy',93,98),('luck',99,104),
           ('hit_points',105,109),('spell_points',110,115),('armour_class',116,120),('thievery',121,130)]
    mname=lambda i:(mats[i] if mats and i<len(mats) else None)
    Y=[]
    w=Y.append
    w('# World of Xeen, vanilla ruleset: items and materials.')
    w('# Read from the player\'s own game by tools/xeen_ruleset.py. Mods override any entry by its id.')
    w('format: "rabblings-ruleset"\nversion: 1\ngame: "xeen"\n')
    w('weapons:')
    for i,n in enumerate(weapons,1):
        w('  - id: %d\n    name: "%s"\n    damage: {dice: %d, sides: %d}\n    price: %d'%(i,n,dice[i],sides[i],wcost[i] if i<len(wcost) else 0))
    w('armour:')
    for i,n in enumerate(armour,1):
        w('  - id: %d\n    name: "%s"\n    armour_class: %d\n    price: %d'%(i,n,ac[i],acost[i]))
    w('accessories:')
    for i,n in enumerate(acc,1):w('  - id: %d\n    name: "%s"\n    price: %d'%(i,n,xcost[i]))
    w('other:')
    for i,n in enumerate(misc,1):w('  - id: %d\n    name: "%s"\n    price: %d'%(i,n,mcost[i] if i<len(mcost) else 0))
    w('# Materials: the first word of an item\'s name. Elemental ones add damage of their element; metals change hitting,')
    w('# damage, armour and price; the rest add to an attribute. Price: base x (element price x 100 added, or metal factor).')
    w('materials:')
    for el,a,z in ELEMENTS:
        for i in range(a,z+1):w('  - id: %d\n    name: "%s"\n    element: "%s"\n    damage: %d\n    price_add: %d'%(i,mname(i) or '',el,elem_amt[i],elem_price[i]*100))
    for k,i in enumerate(range(37,59)):
        w('  - id: %d\n    name: "%s"\n    metal: true\n    to_hit: %d\n    damage: %d\n    armour_class: %d\n    price_factor: %d'%(i,mname(i) or '',m_hit[k],m_dmg[k],m_ac[k],m_price[k]))
    for at,a,z in ATTRS:
        for i in range(a,z+1):w('  - id: %d\n    name: "%s"\n    attribute: "%s"\n    bonus: %d'%(i,mname(i) or '',at,attr[i-59]))
    w('notes:\n  metal_prices: "wooden x1/10, leather x1/4, brass x1/2, bronze x3/4 (ids 37-40); other metals multiply the base price by price_factor"')
    return '\n'.join(Y)+'\n'

if __name__=='__main__':
    if len(sys.argv)!=2:raise SystemExit(__doc__)
    out=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'rulesets','xeen');os.makedirs(out,exist_ok=True)
    text=build(sys.argv[1]);open(os.path.join(out,'items.yaml'),'w').write(text);print('Wrote',os.path.join(out,'items.yaml'),len(text),'bytes')
