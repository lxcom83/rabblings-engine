"""Builds the vanilla World of Xeen ruleset (rulesets/xeen/*.yaml) from the player's own game: the numbers the game plays by,
read from its program (XEEN.DAT, unpacked by xeen_unpack.py) and its data (DARK.CC). Our own tool.
Usage: python3 tools/xeen_ruleset.py "<game folder>"      (pip install unicorn capstone)
Give it the folder that holds XEEN.CC and DARK.CC. The CD version's program (WORLD/XEEN.DAT) is used when it is there, otherwise the
floppy one beside the archives; both hold the same tables with the same numbers. Give it a Swords of Xeen folder (SWRD.CC) and it writes
rulesets/xeen-swords/*.yaml: only what differs from World of Xeen, which the player lays over the World of Xeen files.

Where each table was found (offsets from the game's data segment, GOG version): we followed the item screen's own code
(the "%d to %d" damage line and the shop's "Buy %s for %lu gold?") to the tables it reads.
  weapon damage: dice 0x2242 x sides 0x2265     weapon price 0x2190 (words)     armour class 0x2234, price 0x21d6
  accessory price 0x21f2      other price 0x2208      power price 0x22de (words)
      material tables 0x20a6..0x218f
  spell points 0x1eb4 (words; negative = per caster level)   gems 0x1f4e   school lists 0x2010 (the casting code's own reads)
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

"""The three programs we know, told apart by where "long sword " sits. at() turns the offsets above (from the floppy version's data
segment, where they were first found) into places in each file. The CD and Swords programs are not packed, so their files are read as they
are. Each run of tables sits a fixed distance from its floppy place; the distances were found by searching for the tables themselves."""
class Program:
    def __init__(self,folder):
        cd=os.path.join(folder,'WORLD','XEEN.DAT');self.path=cd if os.path.exists(cd) else os.path.join(folder,'XEEN.DAT')
        b=open(self.path,'rb').read();sword=lambda a:b[a:a+11]==b'long sword '
        if sword(0x50aeb):self.kind='cd';self.mem=b;self.runs=[(0,0x4d89e),(0x2de2,0x4d856),(0x7210,0x4d4b2)];self.guilds=0x4d6e0
        elif sword(0x4f575):self.kind='swords';self.mem=b;self.runs=[(0,0x4c392),(0x21d6,0x4c39e),(0x2265,0x4c3a4),(0x28c8,0x4c340),(0x2de2,0x4c2e0),(0x7210,0x53022-0x7210)];self.guilds=None
        else:
            self.kind='floppy';self.mem=unpack(self.path);self.runs=[(0,0x47260)];self.guilds=0x470b0
            if self.mem[0x47260+0x3295:0x47260+0x32a0]!=b'long sword ':raise SystemExit('This XEEN.DAT is not a version these tables were found in (GOG). Nothing written.')
    def at(self,o):return o+[d for a,d in self.runs if o>=a][-1]
    def bytes(self,o,n):a=self.at(o);return self.mem[a:a+n]
    @property
    def extra(self):return 6 if self.kind=='swords' else 0   # Swords has six more weapons (the Elder weapons), before the armour

def build_swords(folder):
    """what Swords of Xeen changes. Its program holds World of Xeen's tables number for number, plus six weapons and its own quest items and
    guild stretches; so only those are written.."""
    P=Program(folder);X=P.extra;names=[];j=P.at(0x3295)
    while len(names)<34+X:k=P.mem.index(b'\0',j);names.append(P.mem[j:k].decode('latin1').strip());j=k+1
    dice,sides,cost=P.bytes(0x2242,35+X),P.bytes(0x2265,35+X),struct.unpack('<%dH'%(35+X),P.bytes(0x2190,70+2*X))
    j=P.mem.index(b'bogus\0',P.at(0x3295))+6;quest=[]
    while True:
        k=P.mem.index(b'\0',j);t=P.mem[j:k].decode('latin1');j=k+1
        if t=='Dragons' or len(quest)>120:break
        quest.append(t)
    items=['# Swords of Xeen, vanilla ruleset: what its items change from World of Xeen (rulesets/xeen/items.yaml), which it is laid over.',
      '# Read from the player\'s own game by tools/xeen_ruleset.py. Every other weapon, armour, material and price is the same in both programs.',
      'format: "rabblings-ruleset"','version: 1','game: "xeen-swords"','','weapons:']
    for i in range(34,34+X):items.append('  - id: %d\n    name: "%s"\n    damage: {dice: %d, sides: %d}\n    price: %d'%(i+1,names[i],dice[i+1],sides[i+1],cost[i+1]))
    items.append('# Special items the story hands out, by the number its scripts use (game value = 87 + id).');items.append('special_items:')
    for i,n in enumerate(quest,1):items.append('  - id: %d\n    name: "%s"'%(i,n.replace('"',"'")))
    d=[list(P.bytes(0x7210,24)[c*8:c*8+8]) for c in range(3)];o=[list(P.bytes(0x1f9b,117)[c*39:c*39+39]) for c in range(3)]
    if o[2]==list(range(39)):o[2]=[x for x in P.bytes(0x2010,120)[80:120] if x<76][:39]
    spells=['# Swords of Xeen, vanilla ruleset: what its guilds teach. Costs, schools and effects are World of Xeen\'s (rulesets/xeen/spells.yaml).',
      'format: "rabblings-ruleset"','version: 1','game: "xeen-swords"','','guilds:','  swords:   # each guild teaches a stretch [from, to) of each school\'s learning order']
    for k,sch in enumerate(['cleric','sorcerer','druid']):spells.append('    %s: {order: [%s], stretches: [%s]}'%(sch,', '.join(map(str,o[k])),', '.join('[%d, %d]'%(d[k][g*2],d[k][g*2+1]) for g in range(4))))
    return '\n'.join(items)+'\n','\n'.join(spells)+'\n'

def build(folder):
    P=Program(folder);mem=P.mem;X=P.extra;names_at=P.at(0x3295)
    u8=lambda o,n:list(P.bytes(o,n));u16=lambda o,n:list(struct.unpack('<%dH'%n,P.bytes(o,2*n)))
    # item names, in the game's order, straight after "long sword"
    names=[];j=names_at
    while len(names)<70+X:
        k=mem.index(b'\0',j);names.append(mem[j:k].decode('latin1').strip());j=k+1
    weapons,armour,acc,misc=names[0:34+X],names[34+X:47+X],names[47+X:57+X],names[57+X:69+X]
    # special (quest) items follow 'bogus': the Deed to New Castle ... up to the list of monster kinds ('Dragons')
    j=mem.index(b'bogus\0',names_at)+6;quest=[]
    while True:
        k=mem.index(b'\0',j);t=mem[j:k].decode('latin1');j=k+1
        if t=='Dragons' or len(quest)>120:break
        quest.append(t)
    # material names (burning, fiery ... wooden, leather ... might, strength ...) from DARK.CC
    mats=None
    dk=next((f for f in (os.path.join(folder,n) for n in ('DARK.CC','SWRD.CC')) if os.path.exists(f)),'')
    if dk:
        for v in cc_files(dk).values():
            if v.startswith(b'\0burning \0'):mats=[s.decode('latin1').strip() for s in v.split(b'\0')];break
    dice,sides,wcost=u8(0x2242,35+X),u8(0x2265,35+X),u16(0x2190,35+X)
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
    # the powers of other items ("wand of fireballs"): names straight after "Beast Bopper", and the spell each casts (0x28c8, one byte each, 76 = none).
    # an other item's material byte is its kind (rod, wand, potion ...), its item byte the power, its bonus byte the charges (low 6 bits)
    j=mem.index(b'Beast Bopper\0',names_at)+13;powers=['']
    while len(powers)<74:
        k=mem.index(b'\0',j);powers.append(mem[j:k].decode('latin1'));j=k+1
    pspell=u8(0x28c8,74)
    # weapons that slay one kind of monster: the six names before the powers; a weapon's bonus byte (low 6 bits) is which (the game's)
    j=mem.index(b'Dragon Slayer\0',names_at);slayers=[]
    while len(slayers)<6:
        k=mem.index(b'\0',j);slayers.append(mem[j:k].decode('latin1'));j=k+1
    w('# A weapon\'s bonus (low 6 bits) is the kind of monster it slays: three times the damage against that kind.')
    w('# monster kinds: 0 monsters, 1 animals, 2 insects, 3 humanoids, 4 undead, 5 golems, 6 dragons')
    w('weapon_slayers:')
    for i,(n,kd) in enumerate(zip(slayers,[6,4,5,2,0,1]),1):w('  - id: %d\n    name: "%s"\n    monster_kind: %d\n    damage_times: 3'%(i,n,kd))
    w('# The powers other items carry ("wand of fireballs"): an other item\'s material is its kind (the list above), its item number')
    w('# the power, its bonus the charges left. Using one casts the spell free, at the holder\'s level, and takes a charge.')
    w('# price: what the power adds to the kind\'s price (the game\'s own table, which its price sum adds)')
    w('item_powers:')
    pprice=u16(0x22de,74)
    for i in range(1,74):w('  - id: %d\n    name: "%s"\n    spell: %d\n    price: %d'%(i,powers[i].replace('"',"'"),pspell[i],pprice[i]))
    w('# Materials: the first word of an item\'s name. Elemental ones add damage of their element; metals change hitting,')
    w('# damage, armour and price; the rest add to an attribute. Price: base x (element price x 100 added, or metal factor).')
    w('materials:')
    for el,a,z in ELEMENTS:
        for i in range(a,z+1):w('  - id: %d\n    name: "%s"\n    element: "%s"\n    damage: %d\n    price_add: %d'%(i,mname(i) or '',el,elem_amt[i],elem_price[i]*100))
    for k,i in enumerate(range(37,59)):
        w('  - id: %d\n    name: "%s"\n    metal: true\n    to_hit: %d\n    damage: %d\n    armour_class: %d\n    price_factor: %d'%(i,mname(i) or '',m_hit[k],m_dmg[k],m_ac[k],m_price[k]))
    for at,a,z in ATTRS:
        for i in range(a,z+1):w('  - id: %d\n    name: "%s"\n    attribute: "%s"\n    bonus: %d'%(i,mname(i) or '',at,attr[i-59]))
    w('# Special items the story hands out, by the number its scripts use (game value = 81 + id).')
    w('special_items:')
    for i,n in enumerate(quest,1):w('  - id: %d\n    name: "%s"'%(i,n.replace('"',"'")))
    w('notes:\n  metal_prices: "wooden x1/10, leather x1/4, brass x1/2, bronze x3/4 (ids 37-40); other metals multiply the base price by price_factor"')
    return '\n'.join(Y)+'\n'

def spell_effects(mem):
    """each spell's handler, found through the casting code's own jump table (code segment 0x3b3a, table 0x281a);
    attack spells set the damage (0x9a6a: fixed, or random a..b times the caster's level), its kind (0x9a68) and the targets (0x9a66)"""
    from capstone import Cs,CS_ARCH_X86,CS_MODE_16
    md=Cs(CS_ARCH_X86,CS_MODE_16);CSB=(0x3b3a-0x1000)*16;SB=(0x3908-0x1000)*16;out={}
    tab=[struct.unpack('<H',mem[CSB+0x281a+2*i:CSB+0x281a+2*i+2])[0] for i in range(76)]
    for i,t in enumerate(tab):
        a=CSB+t;first=next(md.disasm(mem[a:a+6],a),None)
        if first is not None and first.mnemonic=='lcall' and first.op_str.startswith('0x3908'):a=SB+int(first.op_str.split(', ')[1],16)
        pushes=[];eff={};rnd=None;lvl=False;times=1
        for ins in md.disasm(mem[a:a+400],a):
            if ins.mnemonic=='push':
                try:pushes.append(int(ins.op_str,0))
                except ValueError:pass
            if ins.mnemonic=='lcall':
                if ins.op_str=='0x475c, 0x805c' and len(pushes)>=2:rnd=(pushes[-1],pushes[-2])
                elif ins.op_str=='0x2b78, 0x3b72':lvl=True
                pushes=[]
            if lvl and ins.mnemonic=='shl' and ins.op_str.startswith('ax, '):times<<=int(ins.op_str.split(', ')[1],0)   # Sparks and Shrapmetal: twice the level
            if ins.mnemonic=='mov' and ins.op_str.startswith('word ptr [0x9a6'):
                tgt,val=ins.op_str.split(', ');addr=tgt[10:16]
                if val.startswith('0x') or val.isdigit():eff[addr]=int(val,0)
                elif val=='ax':eff[addr]='calc'
            if ins.mnemonic in('retf','ret'):break
        if '0x9a68' not in eff:continue
        e={'kind':eff['0x9a68'],'targets':eff.get('0x9a66',0)}
        dmg=eff.get('0x9a6a')
        if dmg=='calc':
            if rnd and lvl:e['per_level']=[min(rnd),max(rnd)]
            elif lvl:e['per_level']=[times,times]
            elif rnd:e['kind_random']=[min(rnd),max(rnd)]
        elif isinstance(dmg,int):e['damage']=dmg
        if eff['0x9a68']=='calc' and rnd and not lvl:e['kind_random']=[min(rnd),max(rnd)]   # Elemental Storm, Prismatic Light: a random kind
        if isinstance(e['kind'],str):e['kind']=-1
        out[i]=e
    return out

def build_spells(folder):
    """spells: costs from the program (spell points 0x1eb4, words, negative = per level of the caster; gems 0x1f4e),
    each school's spell list in order (0x2010: cleric, sorcerer, druid, 40 places each, 76 = none), names from spells.xen"""
    P=Program(folder);mem=P.mem
    sp=struct.unpack('<76h',P.bytes(0x1eb4,152));gems=list(P.bytes(0x1f4e,76))
    # what each spell does was followed through the floppy program's code, so that file is read for it (GOG puts it beside the archives)
    if P.kind=='floppy':effects=spell_effects(mem)
    else:
        f=os.path.join(folder,'XEEN.DAT')
        if f==P.path or not os.path.exists(f):raise SystemExit('The spells\' effects can only be read from the floppy version\'s XEEN.DAT so far; put it beside XEEN.CC. Nothing written.')
        effects=spell_effects(unpack(f))
    lists={sch:[x for x in P.bytes(0x2010,120)[k*40:k*40+40] if x<76] for k,sch in enumerate(['cleric','sorcerer','druid'])}
    names=None
    for f in ('DARK.CC','XEEN.CC'):
        pth=os.path.join(folder,f)
        if not os.path.exists(pth):continue
        for v in cc_files(pth).values():
            if v.startswith(b'Acid Spray\0'):names=[x.decode('latin1').strip() for x in v.split(b'\0')];break
        if names:break
    Y=['# World of Xeen, vanilla ruleset: spells. Read from the player\'s own game by tools/xeen_ruleset.py. Mods override any entry by its id.',
       'format: "rabblings-ruleset"','version: 1','game: "xeen"','','spells:']
    for i in range(76):
        cost='spell_points: %d'%sp[i] if sp[i]>=0 else 'spell_points_per_level: %d'%(-sp[i])
        sch=[k for k,v in lists.items() if i in v]
        line='  - id: %d\n    name: "%s"\n    %s\n    gems: %d\n    schools: [%s]'%(i,(names[i] if names else ''),cost,gems[i],', '.join('"%s"'%k for k in sch))
        e=effects.get(i)
        if e:
            parts=['kind: %d'%e['kind'],'targets: %d'%e['targets']]
            if 'damage' in e:parts.append('damage: %d'%e['damage'])
            if 'per_level' in e:parts.append('per_level: [%d, %d]'%tuple(e['per_level']))
            if 'kind_random' in e:parts.append('kind_random: [%d, %d]'%tuple(e['kind_random']))
            line+='\n    attack: {%s}'%', '.join(parts)
        Y.append(line)
    Y.append('# attack: kind 0 physical, 2 fire, 3 electricity, 4 cold, 5 poison, 6 energy (7 and up: special effects such as sleep,')
    Y.append('# death, undead, distortion); targets 0 one monster, 1 a group, 2 all in sight; damage fixed, or per_level = a..b x caster level.')
    Y.append('# Guild price (the game\'s rule): spell points x 100, or 500 per point for spells that cost per level; Paladins, Archers and Rangers pay double.')
    clouds=[[x for x in mem[P.guilds+t*20:P.guilds+t*20+20] if x<76] for t in range(5)]
    dark=[list(P.bytes(0x7210,24)[c*8:c*8+8]) for c in range(3)]
    orders=[[x for x in P.bytes(0x1f9b,117)[c*39:c*39+39]] for c in range(3)]
    if orders[2]==list(range(39)):orders[2]=lists['druid'][:39]   # no own table for druids there: their book order
    Y.append('guild_price: {per_point: 100, per_level_point: 500, hybrid_factor: 2}')
    Y.append('guilds:')
    Y.append('  clouds:   # Clouds of Xeen: maps 28-32 each sell their own list (spell ids)')
    for t,l in enumerate(clouds):Y.append('    map_%d: [%s]'%(28+t,', '.join(str(x) for x in l)))
    Y.append('  dark:     # Darkside of Xeen: the guilds at maps 29, 31, 33, 35 teach a stretch [from, to) of each school\'s learning order')
    for k,sch in enumerate(['cleric','sorcerer','druid']):
        Y.append('    %s: {order: [%s], stretches: [%s]}'%(sch,', '.join(str(x) for x in orders[k]),', '.join('[%d, %d]'%(dark[k][g*2],dark[k][g*2+1]) for g in range(4))))
    Y.append('# Each school\'s spells in the order its guilds teach them (by id).')
    Y.append('schools:')
    for k,v in lists.items():Y.append('  %s: [%s]'%(k,', '.join(str(x) for x in v)))
    return '\n'.join(Y)+'\n'


def monster_entry(mid,r):
    """one 60-byte monster record as YAML"""
    name=r[0:16].split(b'\0')[0].decode('latin1').strip();u16=lambda o:r[o]|r[o+1]<<8;voc=r[51:60].split(b'\0')[0].decode('latin1')
    return '  - id: "%s"\n    name: "%s"\n    experience: %d\n    hit_points: %d\n    armour_class: %d\n    speed: %d\n    attacks: %d\n    strikes: %d\n    damage: %d\n    damage_type: %d\n    special: %d\n    to_hit: %d\n    ranged: %s\n    kind: %d\n    resist: [%s]\n    gold: %d\n    gems: %d\n    item_drop: %d\n    flying: %s\n    picture: %d\n    attack_sound: "%s"\n    hates: %d\n    sways: %s\n    look: %d\n    growl: %d'%(
              mid,name.replace('"',"'"),struct.unpack('<I',r[16:20])[0],u16(20),r[22],r[23],r[24],u16(26),r[28],r[29],r[30],r[31],'true' if r[32] else 'false',r[33],
              ', '.join(str(x) for x in r[34:41]),u16(42),r[44],r[45],'true' if r[46] else 'false',r[47],voc,r[25],'true' if r[48] else 'false',r[49],r[50])

LOOKS=['# hates: who it goes for (a class number, or 15 all of them). sways: its pictures go to and fro. look: painted in a special way (0 plain, 1 to 15: tints, ghosts,',
       '# shimmer; xeen/view-classic.js says which). growl: the AdLib effect it makes while it waits.']
def build_swords_monsters(folder):
    """Swords of Xeen keeps its monsters in its program (XEEN.DAT): 60-byte records, number 0 without a name, number 1 Whirlwind"""
    d=open(os.path.join(folder,'XEEN.DAT'),'rb').read();at=d.find(b'Whirlwind\0')
    while at>=0:
        n=0
        while at+(n+1)*60<=len(d) and n<255:
            nm=d[at+n*60:at+n*60+16];t=nm.split(b'\0')[0]
            if not t or any(c<32 or c>126 for c in t) or nm[len(t):].strip(b'\0'):break
            n+=1
        if n>=20:break
        at=d.find(b'Whirlwind\0',at+1)
    if at<60:raise SystemExit('The monster table is not where it was found. Nothing written.')
    Y=['# Swords of Xeen, vanilla ruleset: monsters (the game\'s own numbers). Read from the player\'s own game by tools/xeen_ruleset.py.',
       '# ids: swords_<n>, n = the place in the game\'s list (maps name monsters by it). Mods override any entry by its id.']+LOOKS+[
       'format: "rabblings-ruleset"','version: 2','game: "xeen-swords"','','monsters:']
    for k in range(n+1):Y.append(monster_entry('swords_%d'%k,d[at-60+k*60:at+k*60]))
    return '\n'.join(Y)+'\n'

def build_monsters(folder):
    """monsters: the 60-byte records of xeen.mon (Clouds) and dark.mon (Darkside), both kept in DARK.CC"""
    pth=os.path.join(folder,'DARK.CC')
    if not os.path.exists(pth):raise SystemExit('DARK.CC is needed for the monster lists.')
    files=cc_files(pth)
    def hid(n):
        n=n.upper();t=ord(n[0])
        for c in n[1:]:t=((t<<9|t>>7)&0xffff);t=(t+ord(c))&0xffff
        return t
    Y=['# World of Xeen, vanilla ruleset: monsters (the games\' own numbers). Read from the player\'s own game by tools/xeen_ruleset.py.',
       '# ids: clouds_<n> and dark_<n>, n = the place in the game\'s list (maps name monsters by it). Mods override any entry by its id.']+LOOKS+[
       'format: "rabblings-ruleset"','version: 2','game: "xeen"','','monsters:']
    DMG=['physical','fire','electricity','cold','poison','energy','magic','sleep','dragon breath']
    for world,fname in (('clouds','xeen.mon'),('dark','dark.mon')):
        b=files.get(hid(fname))
        if not b:continue
        for k in range(len(b)//60):
            Y.append(monster_entry('%s_%d'%(world,k),b[k*60:k*60+60]))
    return '\n'.join(Y)+'\n'

def build_characters(folder):
    """characters: the stat bonus table (0x2de2: 24 thresholds, words; 0x2e12: the 24 bonuses, signed bytes) and the combat rules that use it"""
    P=Program(folder);vals=list(struct.unpack('<24H',P.bytes(0x2de2,48)));bon=[signed(x) for x in P.bytes(0x2e12,24)]
    if vals[:3]!=[3,5,7]:raise SystemExit('The stat bonus table is not where it was found. Nothing written.')
    return '\n'.join(['# World of Xeen, vanilla ruleset: characters. Read from the player\'s own game by tools/xeen_ruleset.py. Mods override any entry.',
      'format: "rabblings-ruleset"','version: 1','game: "xeen"','',
      '# a stat\'s bonus: the bonus beside the first threshold above the stat (a stat under 3 gives the first bonus)',
      'stat_bonus:','  thresholds: [%s]'%', '.join(map(str,vals)),'  bonuses: [%s]'%', '.join(map(str,bon)),'',
      '# how monsters hit heroes (the game\'s rule): a physical blow rolls 1-20, plus to_hit / 4, plus 1 to to_hit; it lands at or over the',
      '# hero\'s armour class + 10 (blocking: + level / 2 + 15). A 1 always misses, a 20 always lands. Other kinds of attack always land.',
      '# Damage: one roll of 1 to damage for each strike, less Power Shield. A hero shakes off a monster\'s special attack (poison, curse ...)',
      '# with a saving throw: a roll of 1 to (luck bonus + level + 20) at or under luck bonus + level.',
      'monster_attacks:','  roll: 20','  armour_base: 10','  block_base: 15',''])

if __name__=='__main__':
    if len(sys.argv)!=2:raise SystemExit(__doc__)
    rules=os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))),'rulesets')
    if os.path.exists(os.path.join(sys.argv[1],'SWRD.CC')) and Program(sys.argv[1]).kind=='swords':
        out=os.path.join(rules,'xeen-swords');os.makedirs(out,exist_ok=True)
        for name,text in list(zip(('items.yaml','spells.yaml'),build_swords(sys.argv[1])))+[('monsters.yaml',build_swords_monsters(sys.argv[1]))]:open(os.path.join(out,name),'w').write(text);print('Wrote',os.path.join(out,name),len(text),'bytes')
        sys.exit(0)
    out=os.path.join(rules,'xeen');os.makedirs(out,exist_ok=True)
    for name,fn in (('items.yaml',build),('spells.yaml',build_spells),('monsters.yaml',build_monsters),('characters.yaml',build_characters)):
        text=fn(sys.argv[1]);open(os.path.join(out,name),'w').write(text);print('Wrote',os.path.join(out,name),len(text),'bytes')
