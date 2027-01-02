import sys,json
W=sys.argv[1];L=json.load(open('/tmp/sw/zone.json'))[W];KEY=[0x40,0x200,0x80,0x100];out=[]
for i,file,e,m,x,y,f in L:
    d=KEY[f];b=KEY[(f+2)&3];P=[(5,0),(15,d),(20,0),(20,0),(20,d),(20,d),(20,0),(20,b),(20,b),(20,b),(20,0),(20,0),(20,0)]
    late=W in('5','13','14')
    if late: P=[(400,0)]+P[1:]
    json.dump([[n,k,0,320,210] for n,k in P],open(f'/tmp/pl/i{W}_z{i}.json','w'));json.dump(json.load(open('/tmp/sw/where.json'))[W] if late else [x,y],open(f'/tmp/pl/w{W}_z{i}.json','w'))
    if late: json.dump({'flags':'00'*101,'put':1,'x':x,'y':y},open(f'/tmp/pl/g{W}_z{i}.json','w'))
    out.append(i)
print(' '.join(map(str,out)))
