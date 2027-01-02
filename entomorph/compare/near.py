# near.py W max : made-up players that walk up to things, use them, push and pull; all pushable ones, others one of each name
import sys,json
W,M=sys.argv[1],int(sys.argv[2]);L=json.load(open('/tmp/sw/near.json'))[W];seen=set();out=[]
KEY=[0x40,0x200,0x80,0x100]
for i,name,c,fl,x,y,f in L:
    k=(name,c)
    if not fl and (k in seen or len([o for o in out])>=M): continue
    seen.add(k);d=KEY[f];b=KEY[(f+2)&3]
    late=W in('5','13','14')
    P=[[6,0],[10,d],[6,0],[4,0x8000],[20,0],[20,0],[4,0x8000],[10,0],[20,d],[20,d],[20,b],[20,b],[10,0],[4,0x8000],[20,0],[15,b],[20,0],[20,0]]
    if late: P=[[400,0]]+P[1:]
    json.dump([[n,k,0,320,210] for n,k in P],open(f'/tmp/pl/i{W}_n{i}.json','w'));json.dump(json.load(open('/tmp/sw/where.json'))[W] if late else [x,y],open(f'/tmp/pl/w{W}_n{i}.json','w'))
    if late: json.dump({'flags':'00'*101,'put':1,'x':x,'y':y},open(f'/tmp/pl/g{W}_n{i}.json','w'))
    out.append(i)
print(' '.join(map(str,out)))
